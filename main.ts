import { readFileSync, writeFileSync, readdirSync } from "node:fs";

// Bulk IBAN checksum validator: one pass over the raw bytes.
// Spaces are skipped and a-z upper-cased as they come; the mod-97
// remainder of the rearranged number is accumulated for characters
// from position 4 on, then the first four characters' expansion is
// folded in at the end of the line. No strings are built per line.

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in"));
const data = readFileSync(inDir + "/" + name);

let out = Buffer.allocUnsafe(Math.max(65536, data.length));
let olen = 0;
const POW6 = 1000000 % 97; // 10^6 mod 97, digits in first-4 expansion

function emit(c0, c1, valid) {
  if (olen + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, olen);
    out = bigger;
  }
  out[olen] = c0;
  out[olen + 1] = c1;
  out[olen + 2] = 32;
  if (valid) {
    out[olen + 3] = 86; // V
    out[olen + 4] = 65; // A
    out[olen + 5] = 76; // L
    out[olen + 6] = 73; // I
    out[olen + 7] = 68; // D
    out[olen + 8] = 10;
    olen += 9;
  } else {
    out[olen + 3] = 73; // I
    out[olen + 4] = 78; // N
    out[olen + 5] = 86; // V
    out[olen + 6] = 65; // A
    out[olen + 7] = 76; // L
    out[olen + 8] = 73; // I
    out[olen + 9] = 68; // D
    out[olen + 10] = 10;
    olen += 11;
  }
}

const len = data.length;
let i = 0;
while (i < len) {
  let count = 0;      // stripped length
  let c0 = 88, c1 = 88; // 'X','X' until two leading letters are seen
  let head = 0;       // first four chars packed for the final fold-in
  let rem = 0;
  let ok = true;
  let b;
  while (i < len && (b = data[i]) !== 10) {
    i++;
    if (b === 32) continue;
    if (b >= 97 && b <= 122) b -= 32;
    const idx = count++;
    if (idx < 2) {
      if (b < 65 || b > 90) { ok = false; break; }
      if (idx === 0) c0 = b; else c1 = b;
      head = head * 100 + (b - 55);
    } else if (idx < 4) {
      if (b < 48 || b > 57) { ok = false; break; }
      head = head * 10 + (b - 48);
    } else {
      if (count > 34) { ok = false; break; }
      if (b >= 48 && b <= 57) {
        rem = rem * 10 + (b - 48);
      } else if (b >= 65 && b <= 90) {
        rem = rem * 100 + (b - 55);
      } else { ok = false; break; }
      if (rem > 100000) rem %= 97;
    }
  }
  if (!ok) {
    // Answer is already decided; skip to the end of the line.
    // If either leading char was not a letter the code stays XX.
    if (count <= 2) { c0 = 88; c1 = 88; }
    const nl = data.indexOf(10, i);
    i = nl === -1 ? len : nl;
    emit(c0, c1, false);
  } else {
    if (count < 2) { c0 = 88; c1 = 88; }
    const valid =
      count >= 15 && count <= 34 && (rem * POW6 + head) % 97 === 1;
    emit(c0, c1, valid);
  }
  i++; // consume the LF (or step past EOF)
}

writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", out.subarray(0, olen));
