// Consumer-owned repair policy. Evaluate each clip in its own cache namespace.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, request] = process.argv.slice(2);
const load = name => import(pathToFileURL(path.join(root, 'engine', name + '.mjs')));
const { auditLanguages, guardGeneratedLanguage } = await load('language-guard');
const { verifyModel } = await load('models');
const { whisperDirectory, whisperManifest } = await load('whisper');
// Fail before discovery could copy a model into the app's store.
await verifyModel(whisperDirectory, { inventory: whisperManifest });
const samples = JSON.parse(await readFile(request, 'utf8'));
const scratch = path.dirname(request);
const repairs = new Map();

for (const lang of ['en', 'es']) {
  const group = samples.filter(r => r.lang === lang);
  const cue = (r, id, text) => ({ id, start: 0, end: r.ms, text });
  const inspect = async texts => (await auditLanguages(
    texts.map((text, i) => cue(group[i], i + 1, text)), lang, scratch)).flags;
  const flags = await inspect(group.map(r => r.raw));
  const reference = await inspect(group.map(r => r.reference));
  const hasEnglish = (list, id) => list.some(f => f.id === id && f.language === 'en');
  const additions = (list, id) => lang === 'es' && hasEnglish(list, id) && !hasEnglish(reference, id);
  const results = [];
  for (const [i, r] of group.entries()) {
    const id = i + 1;
    const subset = flags.filter(f => f.id === id);
    const result = { repaired: r.raw, flagged: !!subset.length,
      unresolved: false, newEnglish: additions(flags, id) };
    if (subset.length) {
      const directory = path.join(scratch, lang + id);
      await mkdir(directory, {mode: 0o700});
      const checked = await guardGeneratedLanguage([cue(r, id, r.raw)],
        {expectedLanguage: lang, flags: subset},
        {video: r.audio, stream: 0, durationMs: r.ms, directory, repair: true});
      if (!checked.checks.length || checked.checks.some(c => c.detail)) {
        throw new Error('The local repair model did not complete its checks');
      }
      result.repaired = checked.cues[0].text;
      result.unresolved = !!checked.unresolved.length;
    }
    results.push(result);
  }
  const post = await inspect(results.map(r => r.repaired));
  results.forEach((r, i) => { r.remainingEnglish = additions(post, i + 1); });
  results.forEach((r, i) => repairs.set(group[i], r));
}
await writeFile(path.join(scratch, 'repairs.json'), JSON.stringify(samples.map(r => repairs.get(r))), {mode: 0o600, flag: 'wx'});
