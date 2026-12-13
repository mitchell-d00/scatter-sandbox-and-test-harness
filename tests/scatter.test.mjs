import assert from 'node:assert/strict';
import test from 'node:test';
import { checkControls, createSandbox, freeze, preview, runFrozen, sha256 } from '../site/scatter.mjs';

test('the five browser lab controls pass', async () => {
  const results = await checkControls();
  assert.equal(results.length, 5);
  assert.deepEqual(results.filter(result => !result.pass), []);
});

test('selection is explicit, deterministic and limited to known synthetic repositories', () => {
  assert.deepEqual(preview([]).targets, []);
  assert.throws(() => preview(['unknown']), /Unknown synthetic repository/);
  const forward = preview(['atlas-index', 'field-notes']);
  assert.deepEqual(forward, preview(['field-notes', 'atlas-index', 'field-notes']));
  assert.equal(forward.targets.length, 2);
});

test('a new digest does not admit an altered synthetic plan', async () => {
  const batch = await freeze(preview(['field-notes']));
  const payload = batch.payload.replace('Updated overview', 'Changed overview');
  const forged = { payload, sha256: await sha256(payload) };
  const sandbox = createSandbox();
  await assert.rejects(runFrozen(forged, sandbox), /does not match the synthetic repository plans/);
  assert.equal(sandbox.inspect('field-notes').hasBranch, false);
});

test('verified receipts bind the batch and the bytes read back from branch storage', async () => {
  const batch = await freeze(preview(['atlas-index']));
  const sandbox = createSandbox();
  const result = await runFrozen(batch, sandbox);
  const [receipt] = result.receipts;
  const [file] = receipt.files;
  assert.equal(result.batchSha256, batch.sha256);
  assert.equal(receipt.status, 'verified');
  assert.equal(file.readbackSha256, await sha256(sandbox.read('atlas-index', receipt.branch, file.path)));
  assert.equal(file.readbackSha256, file.expectedSha256);
});

test('failed readback is preserved as a failure', async () => {
  const sandbox = createSandbox();
  sandbox.read = () => 'unexpected bytes';
  const result = await runFrozen(await freeze(preview(['field-notes'])), sandbox);
  assert.equal(result.receipts[0].reason, 'readback_mismatch');
  assert.equal(result.receipts[0].status, 'failed');
});
