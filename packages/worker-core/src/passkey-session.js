import { base64urlEncode, randomToken, sha256Hex } from './crypto.js';
import { readBoundedJson } from './response-body.js';
import { clearSessionCookie, createSessionCookie, isTrustedSameOriginRequest, readSessionCookie } from './session-security.js';

const cookieOptions = { secure: true, httpOnly: true, sameSite: 'Strict', path: '/' };
const pendingSeconds = 900;
const challengeSeconds = 180;
const headers = { 'Cache-Control': 'private, no-store' };
const denied = () => new Response(null, { status: 403, headers });
const json = value => Response.json(value, { headers });
const empty = () => new Response(null, { status: 204, headers });
const clear = (response, name) => response.headers.append('Set-Cookie', clearSessionCookie(name, cookieOptions));
function set(response, name, value, seconds) {
  response.headers.append('Set-Cookie', createSessionCookie(name, value, { ...cookieOptions, maxAgeSeconds: seconds }));
}

async function digest(request, name) {
  const value = readSessionCookie(request.headers.get('Cookie'), name);
  if (value === undefined) return '';
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? sha256Hex(value) : null;
}

// Construct after authenticating the current principal. Configuration, storage
// and the WebAuthn implementation must all be selected by the server.
export function createPasskeySession({
  origin, cookieName, rpName, ownerHash, userName, store, webauthn, sessionSeconds = 43200
}) {
  const url = new URL(origin);
  if (origin !== url.origin || !(url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost')) ||
      typeof cookieName !== 'string' || !/^__Host-[A-Za-z0-9_-]{1,80}$/.test(cookieName) || cookieName.endsWith('-proof') ||
      typeof ownerHash !== 'string' || !/^[a-f0-9]{64}$/.test(ownerHash) ||
      ![rpName, userName].every(s => typeof s === 'string' && s.trim() && s.length <= 320) ||
      !Number.isSafeInteger(sessionSeconds) || sessionSeconds < 1 || sessionSeconds > 86400) {
    throw new TypeError('Invalid passkey session policy');
  }
  const proofName = cookieName + '-proof';
  const rpID = url.hostname;
  const userID = new TextEncoder().encode(ownerHash.slice(0, 48));

  async function expiry(request) {
    if (new URL(request.url).origin !== origin) return null;
    const key = await digest(request, cookieName);
    return key ? store.expiry(ownerHash, key) : null;
  }

  async function status(request, proof) {
    const expires = await expiry(request);
    if (expires) return json({ state: 'open', expires });
    const state = proof && await store.state(ownerHash, proof);
    if (state === 'approved' || state === 'pending') return json({ state, code: proof.slice(0, 24) });
    return json({ state: (await store.credentials(ownerHash)).length ? 'locked' : 'setup' });
  }

  async function begin(previous, options) {
    const token = randomToken();
    const key = await sha256Hex(token);
    const seconds = options ? challengeSeconds : pendingSeconds;
    await store.begin(ownerHash, previous, key, options ? 'login' : 'pending', options?.challenge ?? null, seconds);
    const response = json(options ?? { state: 'pending', code: key.slice(0, 24) });
    set(response, proofName, token, seconds);
    return response;
  }

  async function options(proof, kind) {
    const keys = await store.credentials(ownerHash);
    if (kind === 'login') {
      if (!keys.length) return denied();
      const value = await webauthn.generateAuthenticationOptions({
        rpID, userVerification: 'required', allowCredentials: keys, timeout: 90000
      });
      return begin(proof, value);
    }
    if (!proof) return denied();
    const value = await webauthn.generateRegistrationOptions({
      rpID, rpName, userName, userDisplayName: rpName, userID, attestationType: 'none',
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      excludeCredentials: keys, timeout: 90000
    });
    return await store.register(ownerHash, proof, value.challenge, challengeSeconds) ? json(value) : denied();
  }

  async function verify(kind, response, challenge) {
    const expected = {
      expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true
    };
    if (kind === 'register') {
      const result = await webauthn.verifyRegistrationResponse({ ...expected, response }).catch(() => null);
      const info = result?.registrationInfo;
      if (result?.verified !== true || info?.userVerified !== true || info.credential?.id !== response.id) return false;
      const { id, publicKey, counter } = info.credential;
      return store.add(ownerHash, id, base64urlEncode(publicKey), counter);
    }
    const key = await store.credential(ownerHash, response.id);
    if (!key) return false;
    const handle = response.response?.userHandle;
    if (handle != null && handle !== base64urlEncode(userID)) return false;
    const publicKey = Uint8Array.from(atob(key.publicKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const result = await webauthn.verifyAuthenticationResponse({
      ...expected, response, credential: { id: key.id, counter: key.counter, publicKey }
    }).catch(() => null);
    const info = result?.authenticationInfo;
    if (result?.verified !== true || info?.userVerified !== true) return false;
    return store.advance(ownerHash, key.id, key.counter, info.newCounter);
  }

  async function finish(request, proof, kind) {
    // Consume once before parsing or verifying, including failed attempts.
    const challenge = proof && await store.consume(ownerHash, proof, kind);
    if (!challenge) return denied();
    const answer = await readBoundedJson(request, 65536).catch(() => null);
    if (typeof answer?.id !== 'string' || !answer.id || answer.id.length > 2048 ||
        !await verify(kind, answer, challenge)) return denied();
    const token = randomToken();
    const previous = await digest(request, cookieName);
    if (previous === null || !await store.rotate(ownerHash, previous, await sha256Hex(token), answer.id, sessionSeconds)) {
      return denied();
    }
    const response = empty();
    clear(response, proofName);
    set(response, cookieName, token, sessionSeconds);
    return response;
  }

  async function handle(request, action) {
    if (new URL(request.url).origin !== origin ||
        request.method !== (action === 'status' ? 'GET' : 'POST') ||
        (request.method === 'POST' && request.headers.get('Origin') !== origin) ||
        !isTrustedSameOriginRequest(request, origin)) return denied();
    const proof = await digest(request, proofName);
    if (proof === null || readSessionCookie(request.headers.get('Cookie'), cookieName) === null) return denied();
    switch (action) {
      case 'status': return status(request, proof);
      case 'pair': return begin(proof);
      case 'register/options': return options(proof, 'register');
      case 'login/options': return options(proof, 'login');
      case 'register/finish': return finish(request, proof, 'register');
      case 'login/finish': return finish(request, proof, 'login');
      case 'logout': {
        const session = await digest(request, cookieName);
        if (session === null) return denied();
        await store.logout(ownerHash, session, proof);
        const response = empty();
        clear(response, cookieName);
        clear(response, proofName);
        return response;
      }
      default: return denied();
    }
  }
  return { expiry, handle };
}
