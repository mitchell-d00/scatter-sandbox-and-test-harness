# Scatter sandbox qualification 01 · 13 December 2026

The shipped five-repository browser simulation passed this bounded qualification.
No application repair was needed. The test harness's first process-launch failure
and separate correction are retained. This was Al's qualification under Mitchell's
direction, not an independent audit or a live multi-repository publication test.

Tested application: `90c67717abb55846084993c71a7c0e32d2c1ce06`.
The four application files remain byte-for-byte unchanged in this qualification.

| Check | Result | Retained evidence |
| --- | --- | --- |
| Original native tests | 5/5 | `first-results/native-original-five.tap` |
| Added native acceptance checks | 22/22 | `first-results/native-expanded.tap` |
| All nonempty selections | 31/31 subsets, within one native check | Exact targets, effects, receipts, readback hashes and replay asserted. |
| Rehashed altered plans | 11/11 mutation types, within the 22 native checks | Repository, base, branch, path, bytes, extra file, unknown/duplicate/reordered target, format and extra property. |
| Browser DOM checks | 95/95: 19 at each of 320, 390, 768, 1024 and 1440 CSS pixels | `first-results/browser/summary.json`, five unedited screenshots and downloaded JSON receipts. |
| Deliberately broken code copies | 7/7 detected by behavioral assertion failures | `final-mutations/summary.json` and per-mutant TAP. |
| Published application bytes | 4/4 match baseline | `first-results/public-assets.json` |
| Offline history viewer | Exit 0; 48 plans printed | `first-results/offline-inspector.json` and complete stdout/stderr. |

These rows overlap and must not be added into a single benchmark score. In the
sample batch, two targets verify, two skip and one reports a policy-blocked
failure. That last failure is an expected control outcome, not a failed test.

## First harness failure and bounded correction

The default native runner initially reported only two test-file wrappers in this
restricted environment. It did not expose individual assertion results. Direct
file execution exposed the original five and added 22 passing tests; a separate
single-process `--test-isolation=none` replay also passed 27/27.

The first mutation run returned **0/7 established detections**. Child process
launches were blocked with `EPERM`, and no behavioral assertion failures were
captured. `first-results/mutations/` preserves that output. No mutation was
credited merely for exiting nonzero.

The runner was changed to retain launch errors and execute each test file
directly. With permitted process execution, all seven syntax-valid broken copies
caused named behavioral assertion failures. `mutation-rerun/` retains that run;
`final-mutations/` repeats it with the final Node-20-compatible runner path lookup.
The product code and the acceptance assertions were unchanged by this correction.

The seven code changes bypassed the digest, canonical plan, moved-base, existing
branch, blocked-write and readback checks, or detached a receipt from its batch
digest. All were caught. This establishes sensitivity to those seven faults,
not exhaustive correctness or resistance to every possible mutation.

## Browser and publication boundary

Chromium 156.0.8078.79 exercised the real HTML, modules, styles and DOM at an
intercepted secure origin. Only the four local assets were served; other requests
were rejected and logged. All 95 checks passed with no application errors or
unexpected requests. Selection invalidation, frozen controls, plan inspection,
mixed outcomes, JSON download, replay, discard, isolated lab controls, reset,
reload and document overflow were checked. The five screenshots were visually
inspected, including the 320-pixel layout. This does not measure physical touch
usability, Safari or an actual iPad.

The public HTML and three assets were fetched separately with normal TLS
verification and matched the baseline hashes. A direct Chromium HTTPS visit was
also attempted with normal certificate validation; this environment stopped at
`ERR_CERT_AUTHORITY_INVALID`. The exact error is retained in
`first-results/direct-live-browser.json`. The intercepted flow is not presented
as a successful direct-live browser journey.

## Build history and repeatability

The four original supplied ZIPs and full inventories are retained separately in
`build-inputs/`. [Build lineage](BUILD-LINEAGE.md) distinguishes the rejected
publisher, earlier Python simulation, fixture mutations and current browser code.
It records older prototype gaps without rewriting their sources or claiming
their saved results as fresh executions. No live repository target was written.

From the qualification revision, repeat native checks with:

```sh
node --test-reporter=tap tests/scatter.test.mjs
node --test-reporter=tap tests/qualification.test.mjs
node tools/qualify-mutations.mjs /tmp/scatter-mutations-fresh
```

The optional browser command is:

```sh
python tools/qualify-browser.py --output /tmp/scatter-browser-fresh
```

It requires Python Playwright and a Chromium executable; override its path with
`--chromium`. Output directories must be fresh. The hosted workflow separately
runs native tests and mutations on Node 20 and 24; its results must be checked on
the exact publication revision rather than inferred from this local run.

Evidence ZIP publication, hash and reproducible verification instructions are in
[the handoff contract](HANDOFF-CONTRACT.md). Existing research holds are unaffected.
