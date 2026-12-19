import { execFileSync } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkProfile } from '../tools/macos-development/profile.mjs';

const args = process.argv.slice(2);
const requireExplicit = args[0] === '--require-explicit';
if (requireExplicit) args.shift();
if (process.platform !== 'darwin' || args.length !== 1 || !args[0] || args[0].startsWith('-')) {
  console.error('Usage on macOS: node scripts/check-mac-development.mjs [--require-explicit] path/to/Development.app');
  process.exit(2);
}

const app = resolve(args[0]);
const temp = mkdtempSync(join(tmpdir(), 'mac-development-'));
const run = (file, args, input) => execFileSync(file, args,
  { input, encoding: 'utf8', stdio: 'pipe', maxBuffer: 8 * 1024 * 1024 });
const raw = (plist, key) => run('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', '-'], plist).trim();
const list = (plist, key) => JSON.parse(run('/usr/bin/plutil', ['-extract', key, 'json', '-o', '-', '-'], plist));
let stage = 'verifying the app signature';
try {
  run('/usr/bin/codesign', ['--verify', '--strict', '--deep', app]);
  const cert = join(temp, 'signer');
  const signed = run('/usr/bin/codesign', ['-d', '--extract-certificates=' + cert, '--entitlements', '-', '--xml', app]);
  const leaf = readFileSync(cert + '0');
  const certificate = new X509Certificate(leaf);
  stage = 'reading the embedded Mac development profile';
  const profile = run('/usr/bin/security', ['cms', '-D', '-i', join(app, 'Contents/embedded.provisionprofile')]);
  const count = Number(raw(profile, 'DeveloperCertificates'));
  let certificateMatches = false;
  for (let i = 0; i < count; i++) {
    if (leaf.equals(Buffer.from(raw(profile, 'DeveloperCertificates.' + i), 'base64'))) {
      certificateMatches = true;
      break;
    }
  }
  stage = 'checking local provisioning and identifiers';
  const hardware = JSON.parse(run('/usr/sbin/system_profiler', ['-json', 'SPHardwareDataType'])).SPHardwareDataType[0];
  checkProfile({
    platform: list(profile, 'Platform'), expiration: raw(profile, 'ExpirationDate'),
    devices: list(profile, 'ProvisionedDevices'), device: hardware.provisioning_UDID,
    teams: list(profile, 'TeamIdentifier'), prefixes: list(profile, 'ApplicationIdentifierPrefix'),
    pattern: raw(profile, 'Entitlements.com\\.apple\\.application-identifier'),
    team: raw(signed, 'com\\.apple\\.developer\\.team-identifier'),
    appID: raw(signed, 'com\\.apple\\.application-identifier'),
    bundle: raw(readFileSync(join(app, 'Contents/Info.plist')), 'CFBundleIdentifier'),
    certificateMatches,
    development: /^CN=Apple Development:/m.test(certificate.subject)
      && Date.parse(certificate.validFrom) <= Date.now() && Date.now() < Date.parse(certificate.validTo),
  }, Date.now(), { requireExplicit });
  console.log(requireExplicit
    ? 'Verified Apple Development signing and an explicit App ID profile for this Mac.'
    : 'Verified Apple Development signing and a matching profile for this Mac.');
} catch (error) {
  console.error(error.code === 'ERR_ASSERTION' ? error.message : 'Failed while ' + stage + '.');
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
