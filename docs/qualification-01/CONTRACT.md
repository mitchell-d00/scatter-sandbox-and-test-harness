# Scatter sandbox qualification 01

This contract was written before executing the new checks on 13 December 2026.
Baseline: `90c67717abb55846084993c71a7c0e32d2c1ce06`.

Scope: the shipped five-repository, in-tab simulation. No credentials, real
repository adapter, live writes, cross-tab persistence or production authorization
gateway are exercised or certified. No broad publisher is invoked.

Acceptance requires:

1. The existing five native tests pass unchanged.
2. Every nonempty subset of the five synthetic targets produces one correctly
   ordered receipt per selected target, correct byte hashes for verified writes,
   and no effect on unselected targets. Replay must skip already-created branches.
3. Empty and unknown selections cannot execute. Changed payloads, even with a
   recomputed digest, cannot change repository, base, branch, file path, bytes,
   target membership/order, or the canonical format. Rejection precedes effects.
4. Missing and wrong readbacks are failures. Correct readback is required for
   verification. Moved bases, pre-existing branches and blocked writes keep their
   distinct outcomes. Separate sandboxes and the testing lab remain independent.
5. Browser checks exercise real DOM controls at 320, 390, 768, 1024 and 1440 CSS
   pixels: empty initial state, selection/preview invalidation, frozen selection,
   mixed outcomes, inspection, JSON download, replay, discard, isolated controls,
   reset/reload and no horizontal document overflow or application errors.
6. Public HTML and all three loaded assets must match the pinned baseline bytes.
   The browser suite records whether it used direct HTTPS or an intercepted
   secure origin serving those exact bytes. An intercepted run does not establish
   a direct-live TLS/browser journey, iPad hardware or Safari compatibility.

First results are retained before any repair. A repair, if needed, receives a
separate revision and the same checks. Counts describe these bounded controls;
they are not the native34, human studies or independent certification.

Repeat native checks with `node --test --test-reporter=tap tests/*.test.mjs`.
The optional browser runner is `python tools/qualify-browser.py --output DIR`;
it requires Python Playwright and Chromium (`--chromium PATH`). It loads local
static bytes at an intercepted HTTPS origin and makes no live repository writes.
