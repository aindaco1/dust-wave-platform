export function createBrowserKey(): Promise<{ publicKey: string; privateKey: CryptoKey }>;
export function signBrowserChallenge(privateKey: CryptoKey, challenge: string): Promise<string>;
export function validBrowserKey(publicKey: unknown): Promise<boolean>;
export function verifyBrowserProof(publicKey: unknown, challenge: unknown, signature: unknown): Promise<boolean>;
