// Last-Line Deduper: keep each distinct line once, at its last occurrence,
// in the order of those last occurrences. Byte-exact: lines are compared as
// raw bytes, so BOMs, U+2028/U+2029, accents in either composition, trailing
// blanks and case all stay distinct, and nothing is decoded or normalized.
//
// Method: one backward scan over the input buffer. Bytes are hashed as they
// are passed (FNV-1a over the reversed line, so collisions planted for the
// usual forward 32-bit hashes do not line up), and each completed line is
// looked up in an open-addressing table that stores its hash and start
// offset. A hash hit is always verified byte for byte before a line is
// treated as a duplicate, so correctness never depends on hash strength.
// The first time a line is met going backward is its last occurrence, so
// kept lines are copied into the output buffer from its end, which leaves
// them in forward order with no second pass and no string allocation.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in"));
let buf = readFileSync(inDir + "/" + name);
let n = buf.length;
if (n > 0 && buf[n - 1] !== 10) {
  // The rules promise a single trailing LF; tolerate its absence anyway.
  buf = Buffer.concat([buf, Buffer.from("\n")]);
  n = buf.length;
}

// Size the table from a sample of the file: count line feeds in the first
// 64 KiB and scale up. The table grows (rehashing from stored hashes) if
// distinct lines turn out to fill more than 65% of it, so a misleading
// sample costs time, never correctness.
const sampleLen = Math.min(n, 65536);
let sampleLf = 0;
for (let i = 0; i < sampleLen; i++) if (buf[i] === 10) sampleLf++;
const estLines = sampleLen > 0 ? Math.ceil((sampleLf * n) / sampleLen) + 16 : 16;
let cap = 1024;
while (cap < estLines * 0.6) cap <<= 1;
let mask = cap - 1;
// Interleaved [hash, start + 1] pairs; start + 1 == 0 marks an empty slot.
let table = new Int32Array(cap * 2);
let distinct = 0;

const out = Buffer.allocUnsafe(n);
let pos = n;
let end = n - 1; // index of the LF that ends the current line
let h = 2166136261 | 0;
let prevStart = -1;
let prevLen = -1;

for (let i = n - 2; i >= -1; i--) {
  const b = i >= 0 ? buf[i] : 10;
  if (b !== 10) {
    h = Math.imul(h ^ b, 16777619);
    continue;
  }
  const start = i + 1;
  const len = end - start;
  let dup = false;
  // A repeat of the line just below is common; settle it without a probe.
  if (len === prevLen && len <= 64 && len > 0 && buf[start] === buf[prevStart]) {
    dup = true;
    for (let j = 1; j < len; j++) {
      if (buf[prevStart + j] !== buf[start + j]) {
        dup = false;
        break;
      }
    }
  }
  if (!dup) {
    let hh = h ^ len;
    hh ^= hh >>> 16;
    let idx = (hh & mask) * 2;
    for (;;) {
      const ts = table[idx + 1];
      if (ts === 0) {
        table[idx] = hh;
        table[idx + 1] = start + 1;
        distinct++;
        break;
      }
      if (table[idx] === hh) {
        const s = ts - 1;
        let eq = true;
        for (let j = 0; j < len; j++) {
          if (buf[s + j] !== buf[start + j]) {
            eq = false;
            break;
          }
        }
        // The stored line must end where this one does: same length.
        if (eq && buf[s + len] === 10) {
          dup = true;
          break;
        }
      }
      idx = (idx + 2) & (cap * 2 - 1);
    }
  }
  if (!dup) {
    pos -= len + 1;
    if (len > 64) buf.copy(out, pos, start, end + 1);
    else for (let j = 0; j <= len; j++) out[pos + j] = buf[start + j];
    if (distinct > cap * 0.65) {
      const old = table;
      const oldCap = cap;
      cap <<= 1;
      mask = cap - 1;
      table = new Int32Array(cap * 2);
      for (let k = 0; k < oldCap; k++) {
        const ts = old[k * 2 + 1];
        if (ts === 0) continue;
        const oh = old[k * 2];
        let ni = (oh & mask) * 2;
        while (table[ni + 1] !== 0) ni = (ni + 2) & (cap * 2 - 1);
        table[ni] = oh;
        table[ni + 1] = ts;
      }
    }
  }
  prevStart = start;
  prevLen = len;
  end = i;
  h = 2166136261 | 0;
}

process.umask(0o022);
mkdirSync(outDir, { recursive: true, mode: 0o755 });
writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", out.subarray(pos));
