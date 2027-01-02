// One namespace per application. Only reviewed configuration may select tables.
function tables(prefix) {
  if (typeof prefix !== 'string' || !/^[a-z][a-z0-9_]{0,31}$/.test(prefix)) {
    throw new TypeError('Invalid passkey table prefix');
  }
  return { keys: prefix + '_passkeys', sessions: prefix + '_sessions', proofs: prefix + '_challenges' };
}

// For an app-owned, reviewed migration. Never applied at request time.
export function passkeySchema(prefix) {
  const { keys, sessions, proofs } = tables(prefix);
  return `CREATE TABLE ${keys} (
  id TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL,
  created INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE ${sessions} (
  digest TEXT PRIMARY KEY,
  passkey TEXT NOT NULL REFERENCES ${keys}(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX ${sessions}_passkey ON ${sessions}(passkey);
CREATE TABLE ${proofs} (
  digest TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('pending','approved','register','login')),
  challenge TEXT,
  expires INTEGER NOT NULL
);
CREATE INDEX ${proofs}_expiry ON ${proofs}(expires);`;
}

// Operator tooling only. A multi-user app must also match the independently
// verified owner. No public route accepts an approval, prefix or owner hash.
export function passkeyApprovalSql(prefix, code, ownerHash) {
  const { proofs } = tables(prefix);
  if (typeof code !== 'string' || !/^[0-9a-f]{24}$/.test(code) ||
      (ownerHash !== undefined && (typeof ownerHash !== 'string' || !/^[0-9a-f]{64}$/.test(ownerHash)))) {
    throw new TypeError('Invalid passkey approval');
  }
  return `UPDATE ${proofs} SET kind='approved'
    WHERE kind='pending' AND expires>unixepoch() AND substr(digest,1,24)='${code}'
    ${ownerHash ? "AND owner_hash='" + ownerHash + "'" : ''}
    AND (SELECT count(*) FROM ${proofs} WHERE substr(digest,1,24)='${code}')=1`;
}

export function createD1PasskeyStore(db, prefix) {
  const { keys, sessions, proofs } = tables(prefix);
  const stmt = (sql, ...values) => db.prepare(sql).bind(...values);
  const changed = async statement => (await statement.run()).meta.changes === 1;
  const dropSession = (owner, digest) => stmt(`DELETE FROM ${sessions} WHERE digest=?
    AND passkey IN (SELECT id FROM ${keys} WHERE owner_hash=?)`, digest, owner);
  return {
    expiry(owner, digest) {
      return stmt(`SELECT s.expires FROM ${sessions} s JOIN ${keys} p ON p.id=s.passkey
        WHERE s.digest=? AND p.owner_hash=? AND s.expires>unixepoch()`, digest, owner).first('expires');
    },
    async logout(owner, session, proof) {
      await db.batch([
        dropSession(owner, session),
        stmt(`DELETE FROM ${proofs} WHERE owner_hash=? AND digest=?`, owner, proof)
      ]);
    },
    async rotate(owner, previous, digest, id, seconds) {
      const results = await db.batch([
        dropSession(owner, previous),
        stmt(`INSERT INTO ${sessions}(digest,passkey,expires)
          SELECT ?,id,unixepoch()+? FROM ${keys} WHERE id=? AND owner_hash=?`, digest, seconds, id, owner)
      ]);
      return results[1].meta.changes === 1;
    },
    async begin(owner, previous, digest, kind, challenge, seconds) {
      await db.batch([
        stmt(`DELETE FROM ${proofs} WHERE expires<=unixepoch() OR (digest=? AND owner_hash=?)`, previous, owner),
        db.prepare(`DELETE FROM ${sessions} WHERE expires<=unixepoch()`),
        stmt(`INSERT INTO ${proofs}(digest,owner_hash,kind,challenge,expires) VALUES(?,?,?,?,unixepoch()+?)`,
          digest, owner, kind, challenge, seconds)
      ]);
    },
    state(owner, digest) {
      return stmt(`SELECT kind FROM ${proofs} WHERE digest=? AND owner_hash=? AND expires>unixepoch()`,
        digest, owner).first('kind');
    },
    register(owner, digest, challenge, seconds) {
      return changed(stmt(`UPDATE ${proofs} SET kind='register',challenge=?,expires=unixepoch()+?
        WHERE digest=? AND owner_hash=? AND kind='approved' AND expires>unixepoch()`,
        challenge, seconds, digest, owner));
    },
    consume(owner, digest, kind) {
      return stmt(`DELETE FROM ${proofs} WHERE digest=? AND owner_hash=? AND kind=? AND expires>unixepoch()
        RETURNING challenge`, digest, owner, kind).first('challenge');
    },
    async credentials(owner) {
      return (await stmt(`SELECT id FROM ${keys} WHERE owner_hash=?`, owner).all()).results;
    },
    credential(owner, id) {
      return stmt(`SELECT id,public_key AS publicKey,counter FROM ${keys} WHERE id=? AND owner_hash=?`,
        id, owner).first();
    },
    add(owner, id, publicKey, counter) {
      return changed(stmt(`INSERT OR IGNORE INTO ${keys}(id,owner_hash,public_key,counter) VALUES(?,?,?,?)`,
        id, owner, publicKey, counter));
    },
    advance(owner, id, previous, counter) {
      return changed(stmt(`UPDATE ${keys} SET counter=? WHERE id=? AND counter=? AND owner_hash=?`,
        counter, id, previous, owner));
    }
  };
}
