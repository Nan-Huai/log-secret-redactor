import { setFlagsFromString } from 'node:v8';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Fastest Log Secret Redactor (make.fun u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
//
// Required semantics: three sequential whole-text replacements, in order
//   (1) /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g                 -> [KEY]
//   (2) /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g -> [EMAIL]
//   (3) /\b(?:\d{4}[- ]?){3}\d{4}\b/g                     -> [CARD]
// each pass seeing the previous pass's output, every other byte untouched.
//
// Passes 1 and 3 are plain regex replaces. Pass 2 is the expensive regex
// (the engine retries the local part at almost every position), so it is
// done by expanding around each '@' instead, which is exactly equivalent:
// for a given '@' the local part must be the maximal run of local-part
// characters ending at the '@' (a shorter start with the same '@' can only
// win if the longest fails, and it fails exactly when the domain part does),
// and the domain part ends after the letter run following the rightmost dot
// that has at least one domain character before it and at least two letters
// after it -- precisely where the greedy regex with backtracking lands.
// Resuming after a match (or just past a failed '@') mirrors replace(g)'s
// left-to-right, non-overlapping scan, including cases like a@b.co1 ->
// [EMAIL]1 and a@b.com.x@y.org -> [EMAIL][EMAIL].
//
// The text is handled as latin1: input is valid UTF-8 with no BOM/NUL and
// every pattern character is ASCII, so one char is one byte, matches are the
// same as on the decoded text, and non-ASCII bytes pass through unchanged
// (CR, line ends and a missing final newline included).
//
// This program runs once per test in a fresh process, so JIT tier-up never
// pays for itself: the background compiler threads cost more CPU than the
// optimized code saves on a single 1-2 MB pass. --no-opt keeps the small
// email loop interpreted and leaves the heavy scanning to the regex engine.
setFlagsFromString('--no-opt');

const name = readdirSync('/input').find((f) => f.endsWith('.in'));

// Pass 1: keys.
let s = readFileSync('/input/' + name, 'latin1')
  .replace(/(?:sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');

// Character classes for pass 2, indexed by latin1 char code.
const LOCALC = new Uint8Array(256); // [A-Za-z0-9._%+-]
const DOMC = new Uint8Array(256);   // [A-Za-z0-9.-]
const ALPHA = new Uint8Array(256);  // [A-Za-z]
for (let c = 0; c < 256; c++) {
  const al = (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  const dg = c >= 48 && c <= 57;
  ALPHA[c] = al ? 1 : 0;
  LOCALC[c] = al || dg || c === 46 || c === 95 || c === 37 || c === 43 || c === 45 ? 1 : 0;
  DOMC[c] = al || dg || c === 46 || c === 45 ? 1 : 0;
}

// Pass 2: emails, by expanding around each '@'.
const n = s.length;
let out = '';
let pos = 0;     // search for the next '@' from here
let prevEnd = 0; // output is settled up to here; a local run may not cross it
while (true) {
  const a = s.indexOf('@', pos);
  if (a === -1) break;
  let ls = a;
  while (ls > prevEnd && LOCALC[s.charCodeAt(ls - 1)]) ls--;
  let candEnd = -1;
  if (ls < a) {
    // Scan the domain run once, remembering the end of the letter run after
    // the rightmost usable dot.
    let dotOk = false, alphaRun = 0;
    const dStart = a + 1;
    for (let i = dStart; i < n; i++) {
      const c = s.charCodeAt(i);
      if (!DOMC[c]) break;
      if (c === 46) { dotOk = i > dStart; alphaRun = 0; }        // '.'
      else if (ALPHA[c]) { if (dotOk && ++alphaRun >= 2) candEnd = i + 1; }
      else { dotOk = false; alphaRun = 0; }                      // digit or '-'
    }
  }
  if (candEnd !== -1) {
    out += s.slice(prevEnd, ls) + '[EMAIL]';
    prevEnd = candEnd;
    pos = candEnd;
  } else {
    pos = a + 1;
  }
}
out += s.slice(prevEnd);

// Pass 3: cards. (Unrolled form of \b(?:\d{4}[- ]?){3}\d{4}\b -- same
// language and same match extent at every start position.)
s = out.replace(/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, '[CARD]');

writeFileSync('/output/' + name.slice(0, -3) + '.out', s, 'latin1');
