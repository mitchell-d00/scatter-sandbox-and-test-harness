import { checkControls, createSandbox, fixtures, freeze, preview, runFrozen } from './scatter.mjs';

const get = id => document.getElementById(id);
const controls = ['reset', 'sample', 'preview', 'freeze', 'run', 'download', 'test'];
const reasons = {
  readback_verified: 'Written bytes verified',
  base_moved: 'The base revision changed',
  branch_exists: 'The target branch already exists',
  writes_blocked: 'Repository policy blocked writes',
  readback_mismatch: 'Written bytes did not match the plan',
};

let sandbox = createSandbox();
let plan = null;
let batch = null;
let runs = [];
let busy = false;

function element(name, text, className) {
  const node = document.createElement(name);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

for (const fixture of fixtures) {
  const row = element('label', undefined, 'target');
  const checkbox = element('input');
  checkbox.type = 'checkbox';
  checkbox.value = fixture.id;
  const identity = element('span', undefined, 'target-id');
  identity.append(element('strong', fixture.title), element('code', 'scatter-demo/' + fixture.id));
  const condition = element('span', fixture.condition, 'tag ' + fixture.state);
  row.append(checkbox, identity, condition);
  get('targets').append(row);
}
const boxes = Array.from(get('targets').querySelectorAll('input'));
const selected = () => boxes.filter(box => box.checked).map(box => box.value);

function renderControls() {
  const count = selected().length;
  for (const id of controls) get(id).disabled = busy;
  get('preview').disabled ||= !count || Boolean(batch);
  get('freeze').disabled ||= !plan || Boolean(batch);
  get('run').disabled ||= !batch;
  get('download').disabled ||= !runs.length;
  get('sample').disabled ||= Boolean(batch) || count === boxes.length;
  for (const box of boxes) box.disabled = busy || Boolean(batch);
  get('selection').textContent = count + ' selected';
}

function renderPlan() {
  const body = get('plan-body');
  get('plan-state').textContent = batch ? 'Frozen' : plan ? 'Preview' : 'No plan';
  body.replaceChildren();
  if (!plan) {
    body.append(element('p', 'Select targets and preview the proposed changes here.', 'empty'));
    return;
  }
  if (batch) {
    body.append(element('div', 'Batch SHA-256', 'meta'), element('code', batch.sha256, 'digest'));
    const discard = element('button', 'Discard freeze', 'text-button');
    discard.type = 'button';
    discard.addEventListener('click', () => {
      if (busy) return;
      batch = null;
      get('feedback').textContent = 'Freeze discarded. Existing receipts remain available.';
      renderPlan();
      renderControls();
    });
    body.append(discard);
  }
  for (const target of plan.targets) {
    const detail = element('details');
    detail.append(element('summary', target.repository + ' · ' + target.files.length + ' file'));
    detail.append(element('p', 'Base ' + target.base + ' · ' + target.branch, 'meta'));
    for (const file of target.files) detail.append(element('code', file.path), element('pre', file.text));
    body.append(detail);
  }
}

function renderReceipts() {
  const body = get('receipt-body');
  if (!runs.length) {
    body.replaceChildren(element('p', 'Run a frozen batch to see its receipts.', 'empty'));
    return;
  }
  body.replaceChildren();
  for (const [index, result] of [...runs.entries()].reverse()) {
    const counts = ['verified', 'skipped', 'failed'].map(status => result.receipts.filter(receipt => receipt.status === status).length + ' ' + status);
    const group = element('div', undefined, 'run-group');
    group.append(element('h3', 'Run ' + (index + 1) + ' · ' + counts.join(' · ')), element('code', result.batchSha256, 'digest'));
    for (const receipt of result.receipts) {
      const detail = element('details');
      const summary = element('summary');
      summary.append(element('span', receipt.repository), element('span', receipt.status, 'tag ' + receipt.status));
      detail.append(summary, element('p', reasons[receipt.reason]));
      detail.append(element('p', 'Expected base ' + receipt.expectedBase + ' · Observed base ' + receipt.observedBase, 'meta'));
      for (const file of receipt.files) {
        detail.append(element('strong', file.path), element('div', 'Planned SHA-256', 'meta'), element('code', file.expectedSha256, 'digest'));
        detail.append(element('div', 'Readback SHA-256', 'meta'), element('code', file.readbackSha256 ?? 'Unavailable', 'digest'));
      }
      group.append(detail);
    }
    body.append(group);
  }
}

const updateSelection = () => {
  if (plan) get('feedback').textContent = 'Selection changed. Preview the new selection before freezing.';
  plan = null;
  renderPlan();
  renderControls();
};

for (const box of boxes) box.addEventListener('change', updateSelection);

get('sample').addEventListener('click', () => {
  for (const box of boxes) box.checked = true;
  updateSelection();
});

get('preview').addEventListener('click', () => {
  plan = preview(selected());
  get('feedback').textContent = 'Preview ready. Expand a repository to review its proposed file.';
  renderPlan();
  renderControls();
});

async function perform(action) {
  if (busy) return;
  busy = true;
  renderControls();
  try {
    await action();
  } catch (error) {
    get('feedback').textContent = error.message;
  } finally {
    busy = false;
    renderControls();
  }
}

get('freeze').addEventListener('click', () => perform(async () => {
  batch = await freeze(plan);
  get('feedback').textContent = 'Plan frozen. Run the batch to check the current synthetic repository state.';
  renderPlan();
}));

get('run').addEventListener('click', () => perform(async () => {
  runs.push(await runFrozen(batch, sandbox));
  renderReceipts();
  get('feedback').textContent = 'Run ' + runs.length + ' complete. Each target has a receipt below.';
}));

get('download').addEventListener('click', () => {
  const file = new Blob([JSON.stringify({ runs }, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = element('a');
  link.href = url;
  link.download = 'scatter-receipts.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

get('test').addEventListener('click', () => perform(async () => {
  const results = await checkControls();
  const list = element('ul', undefined, 'results');
  for (const result of results) {
    const row = element('li');
    row.append(element('span', result.name), element('span', result.pass ? 'Pass' : 'Fail', 'tag ' + (result.pass ? 'verified' : 'failed')));
    list.append(row);
  }
  const status = element('p', results.filter(result => result.pass).length + ' / ' + results.length + ' controls passed');
  status.setAttribute('role', 'status');
  get('lab-body').replaceChildren(status, list);
}));

get('reset').addEventListener('click', () => {
  for (const box of boxes) box.checked = false;
  sandbox = createSandbox();
  plan = null;
  batch = null;
  runs = [];
  get('lab-body').replaceChildren(element('p', 'Controls cover empty selection, tampering, mixed outcomes, byte readback, and replay.', 'empty'));
  get('feedback').textContent = 'Demo reset.';
  renderPlan();
  renderReceipts();
  renderControls();
});

const nav = Array.from(document.querySelectorAll('nav a'));
function markLocation() {
  const active = nav.find(link => link.hash === location.hash) ?? nav[0];
  for (const link of nav) link.removeAttribute('aria-current');
  active.setAttribute('aria-current', 'location');
}
window.addEventListener('hashchange', markLocation);
markLocation();
renderControls();
