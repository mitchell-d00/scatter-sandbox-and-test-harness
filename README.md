# Scatter

[28 December evidence crosswalk](https://github.com/mitchell-d00/B-Tests/blob/c1d5e4df736dac8085cecd1656e5fadbb0625f9e/docs/research/native-growth-20261228/README.md) links this MIT project to the dated MPLPB/Nabu research record and current stress replay. This repository keeps its own implementation, formats and qualification scope.
The crosswalk retains Scatter as a synthetic browser simulation; it does not claim live Git writes or credentials.

Scatter is a sandbox and test harness for coordinated repository updates.

**[Open the interactive Scatter site](https://mitchell-d00.github.io/scatter-sandbox-and-test-harness/index.html)** · [Run locally](#run-locally)

The public site is a browser simulation with five synthetic repositories. All updates and receipts stay in the tab. The simulation uses no credentials and makes no live repository writes.

## Try the demo

1. Pick repositories or use **Select sample batch** to exercise all five repositories.
2. Select **Preview selected** and expand a repository to review its proposed file and base revision.
3. **Freeze reviewed plan** records a SHA-256 over the exact targets, base revisions, branch names, paths, and file bytes.
4. **Run frozen batch** checks current simulated state and records what happened for each repository. The sample verifies two writes, skips the changed base and existing branch, and records one policy-blocked failure.
5. Inspect or download the receipts. Run the batch again to see how existing branches affect a replay, or use **Reset demo** to clear the tab’s state.

The **Testing lab** runs five controls in a separate in-memory sandbox. It checks empty selection, changed payload bytes, mixed outcomes, file readback, and repeated execution.

## Run locally

Serve the static site on localhost so Web Crypto is available.

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory .
```

Open [localhost:3000](http://localhost:3000). Run the automated checks with Node.js 20 or later.

```sh
node --test
```

## Retained qualification

The [sandbox qualification report](docs/qualification-01/REPORT.md) records the
pinned browser demonstration, all 31 target subsets, altered-plan controls and
seven deliberately broken code copies. Its first harness failure and corrected
rerun are retained separately. Browser checks cover five Chromium viewport sizes;
they do not establish Safari or physical iPad compatibility. The four original
build packets are preserved as history, separate from current results.

Repeat the additional mutation controls with Node.js 20 or later:

```sh
node tools/qualify-mutations.mjs /tmp/scatter-mutations-new
```

The output directory must not already exist. The runner changes only disposable
copies and expects the tests to reject every deliberately broken copy.

To publish the demo on GitHub Pages, open this repository’s **Settings → Pages**, choose **Deploy from a branch**, and save `main` with the `/ (root)` folder. The root `index.html` opens the dashboard, and `site/` contains its assets.

## License

Scatter is released under the [MIT License](LICENSE).
