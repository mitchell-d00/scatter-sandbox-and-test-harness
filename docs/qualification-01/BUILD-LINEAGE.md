# Retained build packets

Mitchell supplied four ZIPs as the inputs used to build Scatter. The exact
archives, SHA-256 values, sizes and every member hash are in
`build-inputs/inventory.json`. All four pass ZIP CRC inspection. The outer
inspection packet matches the earlier delivered SHA-256
`20b9579d996135b7c8c561c4316913b4a5765eb8cff85fdd98e34a6b0a212b86`.

| Packet | Retained role |
| --- | --- |
| `1-scatter-sandbox-inspection-2026-12-13.zip` | Rejected broad publisher source, saved cleanup proposals, and the subsequent Scatter design proposal. |
| `3-scatter-test-for-testing-2026-12-13.zip` | Earlier network-disabled Python simulation with sample plans. |
| `2-scatter-test-for-testing-2026-12-13-2.zip` | Python simulation plus generated fixture scenarios and saved simulated results. |
| `4-scatter-test-for-testing-2026-12-13-3.zip` | Fixture mutation generator, differential pairs, scenarios and saved simulated results. |

That role sequence follows the packet contents and user account. File numbering
and ZIP timestamps are not independently verified build chronology or proof that
each saved result was executed. Historical saved results are not new test runs.

After Mitchell explicitly allowed a safe offline inspection, Al read `inspect.py`
and ran only that viewer in a disposable copy with isolated Python and a minimal
environment. It exited zero and printed 48 saved repository plans. Its stdout and
stderr are retained. The broad publisher and the attached Python simulation and
fixture-generator entry points were not executed in this qualification. Original
rejection text and source remain intact inside the inspection packet.

## What changed in the browser implementation

Static inspection of the Python publisher in packets 2 and 4 shows:

| Older prototype | Current browser demonstration at `90c67717` |
| --- | --- |
| `preview(plans, None)` selects every plan, despite the docstring's empty-selector wording. | UI starts with no targets; empty plans cannot execute. |
| `expected_hash` is optional; the frozen list records paths while proposed content is loaded later. | Execution requires the frozen payload digest and the canonical synthetic plan, including exact bytes. |
| `readback()` returns a constant and is not called by `execute()`. | Branch storage is reread and independently hashed before a verified receipt. Wrong or missing bytes fail. |
| `apply_changes()` generates a receipt without retaining the new branch in adapter state. | Created branches stay in that tab's sandbox; replay skips them. |
| `special_contract` and reasons are carried as metadata without a corresponding execution gate. | The fixed demo has explicit moved-base, existing-branch and blocked-write outcomes. It has no general third-party-license policy engine. |

The earlier mutation generator mutates input fixtures. The new qualification
also mutates executable guards in disposable copies and requires the tests to
detect the broken behavior. Those are two different kinds of challenge.

The browser version is a separately inspectable JavaScript implementation, not a
claim that the old Python prototype or original broad publisher passed today's
contracts. The full proposed real-repository maintenance product remains broader
than this fixed simulation. Live API errors, revoked credentials, branch
protection enforcement, real PR creation, permission races and arbitrary policy
or source-file transformations require a separately reviewed live adapter and
explicitly scoped tests. Mitchell offered two potential live test repositories;
none was needed or mutated during this sandbox qualification.
