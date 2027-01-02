export type PasskeyStatus = { state: 'open'; expires: number } | { state: 'setup' | 'locked' }
  | { state: 'pending' | 'approved'; code: string };
export function createPasskeyClient(options: {
  scope: string;
  /** GET for the empty path. POST JSON otherwise. Reject redirects and all unsuccessful responses. */
  request(path: string, body?: unknown): Promise<unknown>;
  webauthn: Pick<typeof import('@simplewebauthn/browser'), 'startAuthentication' | 'startRegistration'>;
  browser?: Window;
}): {
  status(): Promise<PasskeyStatus>;
  authorize(kind: 'pair' | 'register' | 'login'): Promise<void>;
  logout(): Promise<void>;
  watch(lock: () => void): () => void;
  watchOpen(expires: number, lock: () => void, refresh: () => void): () => void;
};
