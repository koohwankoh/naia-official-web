/* NAIA 10.0.10: browser-scoped multi-tab session lifecycle.
 * This coordinates the existing client-side login UI; it is not server authentication. */
(() => {
  'use strict';
  const KEY = 'naia_browser_auth_1010', MARK = 'naia_browser_auth_tab_1010';
  const FALLBACK = 'naia_browser_auth_fallback_1010';
  const GATE = 'naia-auth-1010-start', PRESENCE = 'naia-auth-1010-tab';
  const blank = () => ({ id: '', admin: null, member: null, updatedAt: 0 });
  const listeners = new Set();
  const read = (store, key) => { try { return JSON.parse(store.getItem(key) || 'null'); } catch (_) { return null; } };
  const write = (store, key, value) => { try { if (value == null) store.removeItem(key); else store.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const uid = () => typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  const valid = s => s && typeof s.id === 'string' && typeof s.updatedAt === 'number' && (s.admin || s.member);
  let state = blank(), ready = false, release = null, starting = null;
  let useLocks = !!(navigator.locks && navigator.locks.query);
  let bc = null;
  try { bc = new BroadcastChannel('naia-auth-1010'); } catch (_) {}
  const emit = () => listeners.forEach(fn => { try { fn(state); } catch (_) {} });
  function remember() {
    write(sessionStorage, MARK, state.id || null);
    if (!useLocks) write(sessionStorage, FALLBACK, valid(state) ? state : null);
  }
  function receive(next) {
    state = valid(next) ? next : blank();
    remember();
    emit();
  }
  function publish(next) {
    state = valid(next) ? next : blank();
    if (useLocks) write(localStorage, KEY, valid(state) ? state : null);
    remember();
    if (bc) bc.postMessage({ type: 'state', state });
  }
  function update(patch) {
    // Read the latest state so sequential changes in different tabs don't use stale role data.
    const base = useLocks && ready ? (read(localStorage, KEY) || blank()) : state;
    const next = { ...base, ...patch, updatedAt: Date.now() };
    next.id = next.admin || next.member ? (base.id || uid()) : '';
    publish(next);
  }
  function logout() { publish(blank()); }
  function clearLegacy() {
    ['naia_admin_session_v1','naia_current_member_v1'].forEach(k => {
      try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (_) {}
    });
  }
  function continuity(s) {
    if (!valid(s) || read(sessionStorage, MARK) !== s.id) return false;
    const nav = performance.getEntriesByType('navigation')[0];
    // Same-tab reload/navigation is allowed; a fresh visit or restored closed tab isn't.
    if (nav && nav.type === 'reload') return true;
    if (nav && nav.type === 'back_forward') return false;
    try { return !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (_) { return false; }
  }
  function acquire() {
    if (starting) return starting;
    starting = (async () => {
      if (useLocks) {
        try {
          await navigator.locks.request(GATE, async () => {
            const active = (await navigator.locks.query()).held.some(l => l.name === PRESENCE);
            const saved = read(localStorage, KEY);
            if (!active && !continuity(saved)) {
              write(localStorage, KEY, null);
              state = blank();
            } else state = valid(saved) ? saved : blank();
            await new Promise((resolve, reject) => {
              navigator.locks.request(PRESENCE, { mode: 'shared' }, () => {
                const hold = new Promise(done => { release = done; });
                resolve();
                return hold;
              }).catch(reject);
            });
          });
        } catch (_) { useLocks = false; }
      }
      if (!useLocks) {
        const cached = read(sessionStorage, FALLBACK);
        state = continuity(cached) ? cached : blank();
        // Older browsers: ask currently open tabs; never revive a durable localStorage login.
        if (bc) {
          bc.postMessage({ type: 'request' });
          await new Promise(resolve => setTimeout(resolve, 350));
        }
      }
      if (useLocks) state = read(localStorage, KEY) || blank();
      clearLegacy();
      remember();
      ready = true;
      emit();
    })().finally(() => { starting = null; });
    return starting;
  }
  if (bc) bc.onmessage = ({data}) => {
    if (!data) return;
    if (data.type === 'request' && ready && valid(state)) bc.postMessage({ type: 'reply', state });
    else if (data.type === 'state' && !useLocks) receive(data.state);
    else if (data.type === 'reply' && !useLocks && !ready && valid(data.state)) receive(data.state);
  };
  window.addEventListener('storage', e => {
    if (useLocks && (e.key === KEY || e.key === null) && ready) receive(read(localStorage, KEY));
  });
  window.addEventListener('pagehide', () => {
    if (release) { release(); release = null; }
    ready = false;
  });
  window.addEventListener('pageshow', e => { if (e.persisted) acquire(); });
  window.addEventListener('focus', () => { if (useLocks && ready) receive(read(localStorage, KEY)); });
  const initial = acquire();
  window.NAIA_SESSION = {
    ready: initial,
    get: () => state,
    update,
    logout,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
