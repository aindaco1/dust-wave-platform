import type { PasskeyStore } from './passkey-session.js';
/** The D1 subset used by the store. The consumer owns the connection and migrations. */
interface Statement {
  bind(...values: unknown[]): Statement;
  first(column?: string): Promise<unknown>;
  all(): Promise<{ results: unknown[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export function createD1PasskeyStore<S extends Statement>(db: {
  prepare(sql: string): S;
  batch(statements: S[]): Promise<{ meta: { changes: number } }[]>;
}, prefix: string): PasskeyStore;
export function passkeySchema(prefix: string): string;
/** Trusted offline operator only. Always provide the verified owner hash in multi-user applications. */
export function passkeyApprovalSql(prefix: string, code: string, ownerHash?: string): string;
