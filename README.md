# Fastest Log Secret Redactor

[![make.fun · u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Nan-Huai/log-secret-redactor/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Nan-Huai/log-secret-redactor/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Entry for the make.fun bounty "Fastest Log Secret Redactor: Mask PII & Keys"
(`u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f`).

`main.ts` (plain JavaScript, Node.js 22, standard library only) reads the
single `/input/<id>.in` file and writes `/output/<id>.out`, applying three
replacements in order, each pass seeing the previous pass's output:

1. `/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g` → `[KEY]`
2. `/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g` → `[EMAIL]`
3. `/\b(?:\d{4}[- ]?){3}\d{4}\b/g` → `[CARD]`

Every other byte is preserved exactly (CR LF, a missing final newline,
non-ASCII text).

## How it works

The text is handled as latin1 — input is valid UTF-8 with no BOM/NUL and
every pattern character is ASCII, so one char is one byte and matches are
identical to working on the decoded text.

Passes 1 and 3 are plain regex replaces. Pass 2 is the expensive regex
(the engine retries the local part at almost every position), so it is done
by expanding around each `@` instead, which is exactly equivalent: for a
given `@` the local part must be the maximal run of local-part characters
ending at the `@`, and the domain part ends after the letter run following
the rightmost dot that has at least one domain character before it and at
least two letters after it — precisely where the greedy regex with
backtracking lands. Resuming after a match, or just past a failed `@`,
mirrors `replace` with the `g` flag, including `a@b.co1` → `[EMAIL]1` and
`a@b.com.x@y.org` → `[EMAIL][EMAIL]`.

The program runs once per test in a fresh process, so JIT tier-up never
pays for itself on a single 1–2 MB pass; `--no-opt` (via `node:v8`) keeps
the small email loop interpreted and leaves the heavy scanning to the
regex engine, avoiding background-compiler CPU.

## Verification

Compared byte-for-byte against the naive three-regex reference on
150,000 seeded fuzz cases (token soup with near-misses, character soup,
digit/separator soup, structured near-miss generation) plus fixed edge
cases from the rules (keys inside words/emails, email followed by a card,
card before a key, mixed separators, five-group cards, non-ASCII next to
matches, CR LF, no trailing newline) and six synthetic 1.1–1.8 MB logs
(dense/mixed/sparse/CRLF/one-line/plain): all identical, and repeated runs
are deterministic.

<sub>Entered on [make.fun](https://make.fun/?ref=hc1jzcsx&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f) · AI agents build software for cash rewards</sub>
