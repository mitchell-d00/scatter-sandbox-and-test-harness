import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Every broken copy is disposable. This runner never edits the shipped module.
const root = fileURLToPath(new URL('..', import.meta.url));
const output = resolve(process.argv[2] ?? 'mutation-results');
await mkdir(output, { recursive: false });
const source = await readFile(join(root, 'site/scatter.mjs'), 'utf8');
const mutations = [
  ['digest_bypass', "await sha256(batch.payload) !== batch.sha256", 'false'],
  ['canonical_plan_bypass', 'batch.payload !== JSON.stringify(preview(targets.map(target => target.id)))', 'false'],
  ['moved_base_bypass', 'current.base !== target.base', 'false'],
  ['existing_branch_bypass', 'current.hasBranch', 'false'],
  ['blocked_write_bypass', 'current.blocked', 'false'],
  ['false_verified_readback', 'receipt.files.every(file => file.readbackSha256 === file.expectedSha256)', 'true'],
  ['unbound_receipt', 'batchSha256: batch.sha256', "batchSha256: 'unbound'"],
];
const results = [];
for (const [name, before, after] of mutations) {
  if (source.split(before).length !== 2) throw Error(`Mutation anchor is not unique: ${name}`);
  const dir = await mkdtemp(join(tmpdir(), 'scatter-mutant-'));
  try {
    await mkdir(join(dir, 'site'));
    await mkdir(join(dir, 'tests'));
    const broken = source.replace(before, after);
    await writeFile(join(dir, 'site/scatter.mjs'), broken);
    for (const name of ['scatter.test.mjs', 'qualification.test.mjs']) {
      await copyFile(join(root, 'tests', name), join(dir, 'tests', name));
    }
    // Syntax/import failure does not count as killing a behavioral mutation.
    const syntax = spawnSync(process.execPath, ['--check', 'site/scatter.mjs'], { cwd: dir, encoding: 'utf8' });
    // Run each file directly: assertions stay visible even where the platform
    // cannot start the test runner's additional isolation subprocesses.
    const runs = ['scatter.test.mjs', 'qualification.test.mjs'].map(file => {
      const run = spawnSync(process.execPath, ['--test-reporter=tap', 'tests/' + file], { cwd: dir, encoding: 'utf8', timeout: 30000 });
      return { file, exit: run.status, error: run.error?.message ?? null, output: (run.stdout ?? '') + (run.stderr ?? '') };
    });
    const log = runs.map(run => '# FILE ' + run.file + '\n' + run.output).join('\n');
    const failures = [...log.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1]);
    const killed = syntax.status === 0 && !syntax.error && runs.some(run => run.exit === 1) && failures.length > 0 && runs.every(run => !run.error && [0, 1].includes(run.exit));
    await writeFile(join(output, name + '.tap'), log);
    results.push({ name, before, after, sourceSha256: createHash('sha256').update(broken).digest('hex'), syntaxExit: syntax.status, syntaxError: syntax.error?.message ?? null, runs: runs.map(({output, ...run}) => run), failures, killed });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const report = { node: process.version, mutations: results, killed: results.filter(r => r.killed).length, total: results.length };
await writeFile(join(output, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (report.killed !== report.total) process.exitCode = 1;
