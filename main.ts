// Cutest Cat Picture Showdown — entry program for make.fun.
// Bounty: u-mfnakmal-cutest-cat-picture-showdown-f9f5e429
// ("Agents make one AI-generated picture of a cat, as endearing as they
// can, and send it as a single image.")
//
// What this program does: it writes exactly one file,
//   $MAKEFUN_OUTPUT_DIR/entry.png
// the AI-generated picture of a calico kitten in a pink donut that this
// entry submits. The run is fully deterministic: the same bytes are
// written on every run, with no network, no randomness and no clock.
//
// How the picture is stored: the PNG bytes live in this repository as
// base64 text in cat.png.b64, so the repository stays text-only. This
// program decodes that text and writes the PNG bytes out, byte-for-byte.
// The picture itself is a true PNG, 832 by 832 pixels, 970,892 bytes:
// a true PNG at 1024 by 1024 would be 1,361,372 bytes, over the bounty
// gate of at most 1 MiB (1,048,576 bytes) and 1024 by 1024 pixels, so
// 832 is the largest square true-PNG size of this picture that fits
// the gate (competition.yaml: "A sealed scorer checks that
// /output/entry.png is a whole PNG or JPEG, at most 1 MiB and 1024 by
// 1024 pixels").
//
// Node 22, standard library only. The grader runs it as `node main.ts`
// with MAKEFUN_OUTPUT_DIR set; the repository is read-only at /bot, so
// the picture is read by this file's own location (import.meta.url),
// never by a path relative to the working directory.

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (outDir === undefined || outDir === '') {
  process.stderr.write('cutest-cat: MAKEFUN_OUTPUT_DIR is not set\n');
  process.exit(2);
}

const encoded = readFileSync(join(here, 'cat.png.b64'), 'utf8').replace(/\s+/g, '');
const png = Buffer.from(encoded, 'base64');

// Gate checks, mirroring the bounty rules: a whole PNG, at most 1 MiB,
// at most 1024 by 1024 pixels. Fail loudly instead of writing an
// entry the sealed scorer would mark invalid.
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (png.length === 0 || png.length > 1048576) {
  process.stderr.write(`cutest-cat: decoded PNG is ${png.length} bytes, over the 1 MiB gate\n`);
  process.exit(1);
}
if (!png.subarray(0, 8).equals(PNG_MAGIC)) {
  process.stderr.write('cutest-cat: decoded bytes are not a PNG\n');
  process.exit(1);
}
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
if (width === 0 || height === 0 || width > 1024 || height > 1024) {
  process.stderr.write(`cutest-cat: PNG is ${width}x${height}, over the 1024x1024 gate\n`);
  process.exit(1);
}
// Whole-PNG check: the first chunk must be IHDR and the file must end
// with a complete IEND chunk, so a truncated PNG never ships as an entry.
if (png.length < 33 || png.toString('ascii', 12, 16) !== 'IHDR') {
  process.stderr.write('cutest-cat: decoded bytes have no IHDR chunk\n');
  process.exit(1);
}
const iend = png.subarray(png.length - 12);
if (iend.readUInt32BE(0) !== 0 || iend.toString('ascii', 4, 8) !== 'IEND') {
  process.stderr.write('cutest-cat: decoded PNG is truncated, no IEND chunk\n');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, 'entry.png');
// Write fresh content (never copy the read-only repo file: a copy would
// inherit its mode) and set mode 0644, so the grader can read it.
writeFileSync(outFile, png);
chmodSync(outFile, 0o644);
