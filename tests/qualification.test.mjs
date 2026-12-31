import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { checkControls, createSandbox, fixtures, freeze, preview, runFrozen, sha256 } from '../site/scatter.mjs';

const ids = fixtures.map(f => f.id);
const expected = ['readback_verified', 'readback_verified', 'base_moved', 'branch_exists', 'writes_blocked'];
const hash = text => createHash('sha256').update(text, 'utf8').digest('hex');
const snapshot = sandbox => ids.map(id => sandbox.inspect(id));

test('all 31 nonempty target subsets bind exact effects, receipts and replay', async () => {
  for (let mask = 1; mask < 32; mask++) {
    const selected = ids.filter((_, i) => mask & (1 << i));
    const plan = preview(selected);
    const batch = await freeze(plan);
    const sandbox = createSandbox();
    const before = snapshot(sandbox);
    let writes = [];
    const originalWrite = sandbox.write;
    sandbox.write = (...args) => { writes.push(args[0]); return originalWrite(...args); };
    const first = await runFrozen(batch, sandbox);
    assert.equal(batch.sha256, hash(batch.payload));
    assert.equal(first.batchSha256, batch.sha256);
    assert.deepEqual(first.receipts.map(r => r.repository), plan.targets.map(t => t.repository));
    assert.deepEqual(first.receipts.map(r => r.reason), selected.map(id => expected[ids.indexOf(id)]));
    assert.deepEqual(writes, selected.filter(id => ids.indexOf(id) < 2));
    for (const [i, id] of ids.entries()) {
      if (!selected.includes(id)) assert.deepEqual(sandbox.inspect(id), before[i]);
    }
    for (const [i, target] of plan.targets.entries()) {
      const receipt = first.receipts[i];
      assert.equal(receipt.expectedBase, target.base);
      if (receipt.status === 'verified') {
        assert.equal(receipt.files.length, target.files.length);
        for (const [j, file] of target.files.entries()) {
          assert.equal(sandbox.read(target.id, target.branch, file.path), file.text);
          assert.equal(receipt.files[j].expectedSha256, hash(file.text));
          assert.equal(receipt.files[j].readbackSha256, hash(file.text));
        }
      } else assert.deepEqual(receipt.files, []);
    }
    writes = [];
    const replay = await runFrozen(batch, sandbox);
    assert.deepEqual(writes, []);
    assert.deepEqual(replay.receipts.map(r => r.reason), selected.map(id => ids.indexOf(id) < 2 ? 'branch_exists' : expected[ids.indexOf(id)]));
  }
});

test('selection is deduplicated and normalized before freezing', async () => {
  assert.deepEqual(preview(['atlas-index', 'field-notes', 'atlas-index']), preview(['field-notes', 'atlas-index']));
  assert.equal((await freeze(preview(['atlas-index', 'field-notes']))).sha256,
    (await freeze(preview(['field-notes', 'atlas-index']))).sha256);
});

test('empty and unknown selections cannot acquire an executable batch', async () => {
  await assert.rejects(freeze(preview([])), /Select at least one/);
  assert.throws(() => preview(['not-a-fixture']), /Unknown/);
  const payload = JSON.stringify(preview([]));
  const sandbox = createSandbox();
  const before = snapshot(sandbox);
  await assert.rejects(runFrozen({ payload, sha256: hash(payload) }, sandbox));
  assert.deepEqual(snapshot(sandbox), before);
});

const mutations = {
  repository: p => { p.targets[0].repository = 'real-owner/real-repo'; },
  base: p => { p.targets[0].base = 'another-base'; },
  branch: p => { p.targets[0].branch = 'main'; },
  path: p => { p.targets[0].files[0].path = '../LICENSE'; },
  bytes: p => { p.targets[0].files[0].text += '\u0000changed'; },
  extra_file: p => { p.targets[0].files.push({ path: 'other.txt', text: 'extra' }); },
  unknown_target: p => { p.targets[0].id = 'not-a-fixture'; },
  duplicate_target: p => { p.targets.push(structuredClone(p.targets[0])); },
  target_order: p => { p.targets.reverse(); },
  format: p => { p.format = 'scatter-batch-v2'; },
  extra_property: p => { p.authorized = true; },
};
for (const [name, mutate] of Object.entries(mutations)) {
  test(`rehashed ${name} mutation is rejected before any adapter operation`, async () => {
    const plan = preview(['field-notes', 'atlas-index']);
    mutate(plan);
    const payload = JSON.stringify(plan);
    let calls = 0;
    const sandbox = Object.fromEntries(['inspect', 'write', 'read'].map(name => [name, () => { calls++; throw Error('adapter touched'); }]));
    await assert.rejects(runFrozen({ payload, sha256: hash(payload) }, sandbox));
    assert.equal(calls, 0);
  });
}

test('changed payload, missing batch, invalid JSON and wrong digest stop without effects', async () => {
  const batch = await freeze(preview(['field-notes']));
  for (const input of [null, {}, { ...batch, payload: batch.payload + ' ' },
    { payload: '{broken', sha256: hash('{broken') }, { ...batch, sha256: '0'.repeat(64) }]) {
    let calls = 0;
    const sandbox = { inspect() { calls++; }, write() { calls++; }, read() { calls++; } };
    await assert.rejects(runFrozen(input, sandbox));
    assert.equal(calls, 0);
  }
});

test('digest independently matches UTF-8 SHA-256 including Unicode and line endings', async () => {
  for (const value of ['', '🐰♾️\r\nclay\n', 'é', 'e\u0301']) assert.equal(await sha256(value), hash(value));
  assert.notEqual(await sha256('é'), await sha256('e\u0301'));
});

for (const [name, stored] of [['missing', undefined], ['wrong', 'unexpected bytes'], ['nontext', 7]]) {
  test(`${name} readback cannot produce a verified receipt`, async () => {
    const sandbox = createSandbox();
    sandbox.read = () => stored;
    const result = await runFrozen(await freeze(preview(['field-notes'])), sandbox);
    const [receipt] = result.receipts;
    assert.equal(sandbox.inspect('field-notes').hasBranch, true);
    assert.equal(receipt.status, 'failed');
    assert.equal(receipt.reason, 'readback_mismatch');
    assert.equal(receipt.files[0].readbackSha256, typeof stored === 'string' ? hash(stored) : null);
  });
}

test('moved, existing and blocked outcomes do not call the write adapter', async () => {
  const sandbox = createSandbox();
  sandbox.write = () => assert.fail('ineligible target wrote');
  const result = await runFrozen(await freeze(preview(ids.slice(2))), sandbox);
  assert.deepEqual(result.receipts.map(r => [r.status, r.reason]), [
    ['skipped', 'base_moved'], ['skipped', 'branch_exists'], ['failed', 'writes_blocked']]);
});

test('freeze retains its own bytes when the source plan is later edited', async () => {
  const plan = preview(['field-notes']);
  const batch = await freeze(plan);
  const payload = batch.payload;
  plan.targets[0].files[0].text = 'later mutation';
  assert.equal(batch.payload, payload);
  const result = await runFrozen(batch, createSandbox());
  assert.equal(result.receipts[0].status, 'verified');
});

test('sandboxes and testing-lab controls cannot mutate another workspace', async () => {
  const a = createSandbox(), b = createSandbox();
  const before = snapshot(b);
  await runFrozen(await freeze(preview(['field-notes'])), a);
  assert.deepEqual(snapshot(b), before);
  const aBefore = snapshot(a);
  assert.equal((await checkControls()).filter(c => c.pass).length, 5);
  assert.deepEqual(snapshot(a), aBefore);
  assert.deepEqual(snapshot(b), before);
});
