// One client per mounted sign-in gate. Only an opaque sign-out marker is
// shared across tabs. A signal may lock the view, never open it.
export function createPasskeyClient({ scope, request, webauthn, browser = globalThis }) {
  if (typeof scope !== 'string' || !/^[a-zA-Z0-9_.-]{1,100}$/.test(scope)) throw new TypeError('Missing application scope');
  const key = scope + '.sign-out';
  let channel;
  let revision = 0;
  let previous;
  function marker() {
    try { return browser.localStorage.getItem(key); } catch { return null; }
  }

  function watch(lock) {
    previous = marker();
    const close = () => {
      revision++;
      previous = marker();
      lock();
    };
    const changed = () => { if (marker() !== previous) close(); };
    try {
      channel = new browser.BroadcastChannel(key);
      channel.addEventListener('message', close);
    } catch { /* Restricted contexts still use storage events and server rechecks. */ }
    browser.addEventListener('storage', changed);
    browser.addEventListener('pageshow', changed);
    return () => {
      revision++;
      channel?.close();
      channel = undefined;
      browser.removeEventListener('storage', changed);
      browser.removeEventListener('pageshow', changed);
    };
  }

  function watchOpen(expires, lock, refresh) {
    const resume = () => { if (!browser.document.hidden) refresh(); };
    const timer = browser.setTimeout(lock, Math.max(0, expires * 1000 - Date.now()));
    browser.addEventListener('pageshow', resume);
    browser.document.addEventListener('visibilitychange', resume);
    return () => {
      browser.clearTimeout(timer);
      browser.removeEventListener('pageshow', resume);
      browser.document.removeEventListener('visibilitychange', resume);
    };
  }

  async function logout() {
    revision++;
    try { browser.localStorage.setItem(key, browser.crypto.randomUUID()); } catch { /* Optional. */ }
    previous = marker();
    try { channel?.postMessage('lock'); } catch { /* Never block server revocation. */ }
    // The caller hides private UI first and keeps it hidden if revocation fails.
    await request('/logout', {});
  }

  async function status() {
    const state = await request('');
    if (state?.state === 'locked' || state?.state === 'setup') return state;
    if (state?.state === 'open' && Number.isSafeInteger(state.expires)) {
      return state.expires * 1000 > Date.now() ? state : { state: 'locked' };
    }
    if (['pending', 'approved'].includes(state?.state) && /^[a-f0-9]{24}$/.test(state.code)) return state;
    throw new Error('Invalid passkey session state');
  }

  async function authorize(kind) {
    if (!['pair', 'register', 'login'].includes(kind)) throw new TypeError('Invalid passkey action');
    const ticket = revision;
    if (kind === 'pair') {
      await request('/pair', {});
    } else {
      const optionsJSON = await request('/' + kind + '/options', {});
      if (ticket !== revision) return;
      const answer = kind === 'register'
        ? await webauthn.startRegistration({ optionsJSON })
        : await webauthn.startAuthentication({ optionsJSON });
      if (ticket === revision) await request('/' + kind + '/finish', answer);
    }
  }

  return { status, authorize, logout, watch, watchOpen };
}
