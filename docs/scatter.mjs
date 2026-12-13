export const fixtures = Object.freeze([
  { id: 'field-notes', title: 'Field Notes', base: 'a2e105c', condition: 'Ready', state: 'ready' },
  { id: 'atlas-index', title: 'Atlas Index', base: 'b60d8e1', condition: 'Ready', state: 'ready' },
  { id: 'river-ledger', title: 'River Ledger', base: 'd117f83', currentBase: 'da8219e', condition: 'Base moved', state: 'moved' },
  { id: 'paper-trail', title: 'Paper Trail', base: '892e1f4', condition: 'Branch exists', state: 'existing' },
  { id: 'archive-core', title: 'Archive Core', base: 'e13ba77', condition: 'Writes blocked', state: 'blocked' },
].map(Object.freeze));

const branch = 'scatter/refresh-readme';
const format = 'scatter-batch-v1';

export async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function preview(ids) {
  const selected = new Set(ids);
  const targets = fixtures.filter(fixture => selected.has(fixture.id)).map(fixture => ({
    repository: 'scatter-demo/' + fixture.id,
    id: fixture.id,
    base: fixture.base,
    branch,
    files: [{ path: 'README.md', text: '# ' + fixture.title + '\n\nUpdated overview from the Scatter browser demonstration.\n' }],
  }));
  if (targets.length !== selected.size) throw new Error('Unknown synthetic repository.');
  return { format, targets };
}

export async function freeze(plan) {
  if (!plan.targets.length) throw new Error('Select at least one repository.');
  const payload = JSON.stringify(plan);
  return { payload, sha256: await sha256(payload) };
}

export function createSandbox() {
  const records = new Map(fixtures.map(fixture => [fixture.id, {
    base: fixture.currentBase ?? fixture.base,
    blocked: fixture.state === 'blocked',
    branches: new Map(fixture.state === 'existing' ? [[branch, new Map()]] : []),
  }]));

  return {
    inspect(id) {
      const record = records.get(id);
      return {
        base: record.base,
        blocked: record.blocked,
        hasBranch: record.branches.has(branch),
      };
    },
    write(id, targetBranch, files) {
      records.get(id).branches.set(targetBranch, new Map(files.map(file => [file.path, file.text])));
    },
    read(id, targetBranch, path) {
      return records.get(id).branches.get(targetBranch)?.get(path);
    },
  };
}

export async function runFrozen(batch, sandbox) {
  if (!batch || typeof batch.payload !== 'string' || await sha256(batch.payload) !== batch.sha256) {
    throw new Error('Frozen batch digest did not match. No changes were attempted.');
  }
  const { format: version, targets } = JSON.parse(batch.payload);
  if (version !== format || !Array.isArray(targets) || !targets.length ||
      batch.payload !== JSON.stringify(preview(targets.map(target => target.id)))) {
    throw new Error('Frozen batch does not match the synthetic repository plans.');
  }

  const receipts = [];
  for (const target of targets) {
    const current = sandbox.inspect(target.id);
    const receipt = {
      repository: target.repository,
      expectedBase: target.base,
      observedBase: current.base,
      branch: target.branch,
      files: [],
    };
    if (current.base !== target.base) {
      receipts.push({ ...receipt, status: 'skipped', reason: 'base_moved' });
      continue;
    }
    if (current.hasBranch) {
      receipts.push({ ...receipt, status: 'skipped', reason: 'branch_exists' });
      continue;
    }
    if (current.blocked) {
      receipts.push({ ...receipt, status: 'failed', reason: 'writes_blocked' });
      continue;
    }

    sandbox.write(target.id, target.branch, target.files);
    for (const file of target.files) {
      const stored = sandbox.read(target.id, target.branch, file.path);
      receipt.files.push({
        path: file.path,
        expectedSha256: await sha256(file.text),
        readbackSha256: typeof stored === 'string' ? await sha256(stored) : null,
      });
    }
    const verified = receipt.files.every(file => file.readbackSha256 === file.expectedSha256);
    receipts.push({ ...receipt, status: verified ? 'verified' : 'failed', reason: verified ? 'readback_verified' : 'readback_mismatch' });
  }
  return { format: 'scatter-receipts-v1', batchSha256: batch.sha256, receipts };
}

export async function checkControls() {
  const mixed = await freeze(preview(fixtures.map(fixture => fixture.id)));
  const sandbox = createSandbox();
  const first = await runFrozen(mixed, sandbox);
  const replay = await runFrozen(mixed, sandbox);
  const guarded = createSandbox();
  let alteredRejected = false;
  let emptyRejected = false;
  try {
    await runFrozen({ ...mixed, payload: mixed.payload.replace('Updated overview', 'Changed overview') }, guarded);
  } catch (error) {
    alteredRejected = error.message.includes('digest did not match') && !guarded.inspect('field-notes').hasBranch;
  }
  try {
    await freeze(preview([]));
  } catch (error) {
    emptyRejected = error.message.includes('Select at least one');
  }
  return [
    { name: 'Empty selection stays empty', pass: emptyRejected },
    { name: 'Changed payload is refused before writes', pass: alteredRejected },
    { name: 'Mixed batch preserves all five outcomes', pass: first.receipts.map(receipt => receipt.reason).join() === 'readback_verified,readback_verified,base_moved,branch_exists,writes_blocked' },
    { name: 'Written files match their planned bytes', pass: first.receipts.flatMap(receipt => receipt.files).length === 2 && first.receipts.flatMap(receipt => receipt.files).every(file => file.expectedSha256 === file.readbackSha256) },
    { name: 'A replay skips branches already written', pass: replay.receipts.slice(0, 2).every(receipt => receipt.reason === 'branch_exists') },
  ];
}
