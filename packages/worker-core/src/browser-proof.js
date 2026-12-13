// Standalone so a consumer can serve this entry directly as a browser module.
const curve = { name: 'ECDSA', namedCurve: 'P-256' };
const algorithm = { name: 'ECDSA', hash: 'SHA-256' };
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));

function message(challenge) {
  if (typeof challenge !== 'string' || !/^[\w-]{43}$/.test(challenge)) throw new TypeError('Invalid challenge');
  return new TextEncoder().encode('dustwave.browser-proof.v1.' + challenge);
}

export async function createBrowserKey() {
  const pair = await crypto.subtle.generateKey(curve, false, ['sign', 'verify']);
  const publicKey = encode(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { publicKey, privateKey: pair.privateKey };
}

export async function signBrowserChallenge(privateKey, challenge) {
  return encode(await crypto.subtle.sign(algorithm, privateKey, message(challenge)));
}

async function importKey(value) {
  if (typeof value !== 'string' || value.length !== 88) return null;
  const bytes = decode(value);
  if (bytes.length !== 65 || bytes[0] !== 4 || encode(bytes) !== value) return null;
  return crypto.subtle.importKey('raw', bytes, curve, false, ['verify']);
}

export async function validBrowserKey(publicKey) {
  try { return Boolean(await importKey(publicKey)); } catch { return false; }
}

export async function verifyBrowserProof(publicKey, challenge, signature) {
  if (typeof signature !== 'string' || signature.length !== 88) return false;
  try {
    const key = await importKey(publicKey);
    return !!key && await crypto.subtle.verify(algorithm, key, decode(signature), message(challenge));
  } catch {
    return false;
  }
}
