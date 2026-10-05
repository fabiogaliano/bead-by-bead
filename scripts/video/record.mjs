/**
 * Records the shot list to a numbered frame sequence.
 *
 *   node scripts/video/record.mjs [wide|tall] [outDir]
 */
import { createDirector } from './director.mjs';
import { story } from './story.mjs';

const format = process.argv[2] ?? 'wide';
const outDir = process.argv[3] ?? `/tmp/beads-frames/${format}`;

const d = await createDirector({ format, outDir });
console.log(`recording "${format}" → ${outDir}`);

const startedAt = Date.now();
await story(d);
const { frames, seconds } = await d.finish();

console.log(
  `done: ${frames} frames, ${seconds.toFixed(1)}s of video in ` +
    `${((Date.now() - startedAt) / 1000).toFixed(0)}s real`
);
