import re, json, html, subprocess, time
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo

root = 'https://www.wakeupnews.co.kr/news/'
feed = Path('news.js')
def read(url):
    return subprocess.check_output(['curl','-fsSL','--retry','1','--max-time','15',url]).decode()

def clean(s):
    return html.escape(' '.join(html.unescape(s).split()))

def article(i, health):
    url = root+'articleView.html?idxno='+i
    page = read(url)
    def meta(key):
        m = re.search(r'(?:property|name)="'+key+r'"\s+content="([^"]*)"',page)
        return html.unescape(m[1]) if m else ''
    title = meta('og:title').split(' - 웨이크업')[0]
    if not title: raise ValueError(i)
    key = re.sub(r'\s','',title).upper()
    group = next((g for k,g in [('AI퍼스트','ai'),('천자문','han'),('도덕경','tao'),('한국음식','food'),('전통음악','music'),('건강생활','health'),('웰빙','health'),('웰니스','health')] if k in key), 'health' if health else None)
    if not group: return
    stamp = datetime.fromisoformat(re.search(r'"datePublished"\s*:\s*"([^"]+)',page)[1]).astimezone(ZoneInfo('Asia/Seoul'))
    image = meta('og:image')
    if not re.fullmatch(r'https://(?:cdn|www)\.wakeupnews\.co\.kr/news/[\w./%-]+',image): image=''
    return dict(url=url,title=clean(title),author=clean(meta('author')),date=stamp.strftime('%Y.%m.%d %H:%M'),stamp=int(stamp.timestamp()),thumbnail=image,summary=[clean(meta('og:description')[:185])],group=group)

rows = {a['url'].split('=')[-1]:a for a in json.loads(feed.read_text().split(' = ',1)[1])} if feed.exists() else {}
ids = {}
if not rows:
    for line in Path('index.html').read_text().splitlines():
        if line.strip().startswith(('const INITIAL_CATALOG =','const SPECIAL_ARTICLES_10 =','const LIT_ARTICLES_10 =')):
            for a in json.loads(line.split(' = ',1)[1].rstrip(';')):
                m = re.search(r'wakeupnews.co.kr/news/articleView.html\?idxno=(\d+)',a.get('articleUrl') or a.get('url') or '')
                if m: ids[m[1]]=a.get('category')=='wellness'
for section in ['','S1N1','S1N2','S1N8']:
    source = read(root+'articleList.html?'+('sc_section_code='+section+'&' if section else '')+'view_type=sm')
    blocks = re.findall(r'<li class="altlist-[^"]+-item">(.*?)</li>',source,re.S)
    if not blocks: raise ValueError('목록 조회 실패')
    for block in blocks:
        m = re.search(r'idxno=(\d+)',block)
        if m and re.search('건강·웰니스|AI퍼스트|천자문|도덕경|한국음식|전통음악|건강생활|웰빙',re.sub(r'\s','',block),re.I):
            ids[m[1]]='건강·웰니스' in block
for i,health in ids.items():
    if i in rows and rows[i]['thumbnail']: continue
    try:
        a=article(i,health)
        if a: rows[i]=a
    except Exception as err: print(i,err)
    time.sleep(.25)
data=sorted(rows.values(),key=lambda a:(a['stamp'],int(a['url'].split('=')[-1])),reverse=True)
assert data
feed.write_text('window.naiaNews = '+json.dumps(data,ensure_ascii=False,indent=1)+'\n')
