/** Implement using atomic, owner-scoped operations. Expiries use Unix seconds. */
export interface PasskeyStore {
  expiry(owner: string, digest: string): Promise<number | null>;
  logout(owner: string, session: string, proof: string): Promise<void>;
  rotate(owner: string, previous: string, digest: string, id: string, seconds: number): Promise<boolean>;
  begin(owner: string, previous: string, digest: string, kind: 'pending' | 'login', challenge: string | null, seconds: number): Promise<void>;
  state(owner: string, digest: string): Promise<string | null>;
  register(owner: string, digest: string, challenge: string, seconds: number): Promise<boolean>;
  consume(owner: string, digest: string, kind: 'login' | 'register'): Promise<string | null>;
  credentials(owner: string): Promise<{id: string}[]>;
  credential(owner: string, id: string): Promise<{id: string; publicKey: string; counter: number} | null>;
  add(owner: string, id: string, publicKey: string, counter: number): Promise<boolean>;
  advance(owner: string, id: string, previous: number, counter: number): Promise<boolean>;
}
export type PasskeyAction = 'status' | 'logout' | 'pair' | `${'register' | 'login'}/${'options' | 'finish'}`;
export function createPasskeySession(options: {
  origin: string;
  cookieName: string;
  rpName: string;
  /** Opaque, stable SHA-256 hex digest from an already verified application identity. */
  ownerHash: string;
  userName: string;
  store: PasskeyStore;
  webauthn: Pick<typeof import('@simplewebauthn/server'),
    'generateRegistrationOptions' | 'generateAuthenticationOptions' |
    'verifyRegistrationResponse' | 'verifyAuthenticationResponse'>;
  sessionSeconds?: number;
}): {
  expiry(request: Request): Promise<number | null>;
  handle(request: Request, action: PasskeyAction): Promise<Response>;
};
