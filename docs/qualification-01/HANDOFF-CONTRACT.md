# Scatter qualification 01 · handoff contract

Repository: <https://github.com/mitchell-d00/scatter-sandbox-and-test-harness>

Tested application baseline: `90c67717abb55846084993c71a7c0e32d2c1ce06`.
Qualification source and replay tools: `0f9e0b7012ca79bfff1a6e24dee6d46a7c82694d`.
Evidence publication commit: `618b6a1331b6d74506656d28fbd0260322a3e2d8`.

ZIP path: `docs/qualification-01/evidence.zip`.

Literal immutable ZIP URL:
<https://raw.githubusercontent.com/mitchell-d00/scatter-sandbox-and-test-harness/618b6a1331b6d74506656d28fbd0260322a3e2d8/docs/qualification-01/evidence.zip>

SHA-256: `5af6683218c6e9ed5acc88ef80859f9a903578ec11dbf59b0ccb0cf5b74f4dde`.
ZIP size: 2,123,101 bytes. Exact inventory: 86 members, including a manifest
covering all 85 payload hashes. The ZIP retains source, executable tests,
unaltered build archives, first results, the harness correction and its rerun.

Verify a downloaded copy without executing its contents:

```sh
python tools/verify-evidence.py evidence.zip --sha256 5af6683218c6e9ed5acc88ef80859f9a903578ec11dbf59b0ccb0cf5b74f4dde
```

The extraction's `REPRODUCE.md` gives native, mutation and optional browser replay
commands. Normal code uses no credentials and makes no live repository writes.
Historical archived publisher source is for inspection, not execution.

Results: original 5/5 native tests; added 22/22 native checks, including all 31
nonempty subsets and 11 rehashed input-mutation types; 95/95 browser assertions
across five widths; 7/7 deliberately broken code copies detected. These counts
overlap and must remain separate. Four public assets match the application pin.
The first mutation harness's 0/7 established detections remains retained; its
process-launch failure was repaired without changing product code or assertions.

Direct Chromium access to the public site hit this environment's certificate
error. The 95 browser checks use the exact published bytes at an intercepted
secure origin. Physical iPad/Safari and production GitHub-write behavior are
unestablished. The earlier Python prototypes' static gaps remain recorded in
BUILD-LINEAGE.md; their saved outcomes are not current qualification passes.

The scoped draft PR records its exact reporting head and hosted CI separately.
No merge, Nabu release entry, live adapter test or research hold restart is
asserted by this handoff. Mitchell offered two prospective live target repos;
neither was needed or written. A live adapter needs its own reviewed,
hash-frozen plan with explicit full repository names.
