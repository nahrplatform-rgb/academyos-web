// Direct commands for local reviews only. Never change global node or provider config.
import {spawnSync} from 'node:child_process';
import {delimiter, join, resolve} from 'node:path';
import {realpathSync, readdirSync} from 'node:fs';
import {fixtureEnvironment} from './workflow.mjs';

const root = resolve(import.meta.dirname, '../..');
const [cmd, ...args] = process.argv.slice(2);
if (!['node', 'npm'].includes(cmd)) throw Error('Use pinned.mjs node … or pinned.mjs npm …');
const tc = join(root, 'test-results/local-workflow/toolchain');
const prepare = spawnSync(process.execPath, ['scripts/local/workflow.mjs', 'status'], {cwd:root});
if (prepare.status !== 0) throw Error('Check local:status and approved Node 24 / npm 11.19.1');
for (const id of readdirSync(tc).sort()) {
  const bin = join(tc, id, 'bin');
  const env = fixtureEnvironment({...process.env, PATH:bin + delimiter + process.env.PATH});
  const tool = name => join(bin, name);
  let node, npm;
  try {
    node = realpathSync(tool('node'));
    npm = realpathSync(tool('npm'));
  } catch { continue; }
  const version = path => spawnSync(path, ['-v'], {env, encoding:'utf8'}).stdout?.trim();
  if (!version(node)?.startsWith('v24.') || version(npm) !== '11.19.1') continue;
  const result = spawnSync(tool(cmd), args, {cwd:root, env, stdio:'inherit'});
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}
throw Error('Local Node 24 and npm 11.19.1 pair unavailable');
