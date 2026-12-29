# last-line-deduper-fastest-node-20261229

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/c/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/rendelsu/last-line-deduper-fastest-node-20261229/rank.svg)](https://make.fun/c/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/rendelsu/last-line-deduper-fastest-node-20261229/reward.svg)](https://make.fun/c/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the make.fun bounty "Last-Line Deduper: fastest Node 22 dedup".
`main.ts` reads the single `/input/<id>.in` file and writes
`/output/<id>.out` with each distinct line kept once, at its last
occurrence, in the order of those last occurrences.

It makes one backward scan over the raw bytes: lines are hashed as they are
passed (FNV-1a over the reversed line) and looked up in an open-addressing
table; every hash hit is verified byte for byte, so lines are compared
byte-exactly with no decoding or normalization. Kept lines are copied into
the output buffer from its end, so they land in forward order with no
second pass and no per-line string allocation.
