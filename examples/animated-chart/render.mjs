import { open, copyFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import {
  createProductVideoOutputDirectory, createProductVideoRenderPlan, executeProductVideoRenderPlan
} from '../../packages/product-video-core/src/index.js';
import { chartFrame, readSeries, video } from './chart.mjs';

async function loadCsv(file) {
  const handle = await open(file, 'r');
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > 32768) throw new Error('Choose a CSV file up to 32 KiB.');
    return readSeries(new TextDecoder('utf-8', { fatal: true }).decode(await handle.readFile()));
  } finally {
    await handle.close();
  }
}

async function render(file = new URL('sample.csv', import.meta.url)) {
  const platform = resolve(import.meta.dirname, '../..');
  if (process.cwd() === platform || process.cwd().startsWith(platform + sep)) {
    throw new Error('Run from a project or scratch folder outside the Platform checkout.');
  }
  const series = await loadCsv(file);
  const sharp = createRequire(resolve('package.json'))('sharp');
  const workRoot = 'chart-renders';
  const outputDir = await createProductVideoOutputDirectory({
    workRoot, targetPath: join(workRoot, new Date().toISOString().replaceAll(':', '-'))
  });
  const framesDir = await createProductVideoOutputDirectory({ workRoot, targetPath: join(outputDir, 'frames') });
  const paths = [];
  for (let i = 0; i < video.frameCount; i++) {
    const path = join(framesDir, `frame-${String(i).padStart(5, '0')}.png`);
    await sharp(Buffer.from(chartFrame(series, i))).png().toFile(path);
    paths.push(path);
  }
  const plan = createProductVideoRenderPlan({
    captureManifest: video, framesDir, outputDir, name: 'chart', formats: ['webm']
  });
  const evidence = await executeProductVideoRenderPlan(plan);
  await copyFile(paths.at(-1), join(outputDir, 'chart.png'));
  await writeFile(join(outputDir, 'render.json'), JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx' });
  for (const path of paths) await unlink(path);
  await rmdir(framesDir);
  console.log(outputDir);
}

if (process.argv.length > 3 || process.argv[2] === '--help') {
  console.log('Usage: node render.mjs [data.csv]   (requires Sharp, FFmpeg and FFprobe)');
  if (process.argv.length > 3) process.exitCode = 1;
} else {
  render(process.argv[2]).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
