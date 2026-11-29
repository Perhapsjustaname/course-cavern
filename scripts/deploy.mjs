// `npm run deploy`. Sends the code to the server, builds the image there and
// restarts the app. DEPLOY_TARGET (like root@203.0.113.7) and DEPLOY_URL come
// from .env.local. The server keeps its own secrets in DEPLOY_DIR/.env.
//
// Only files git would track get sent, so .env files, uploads, the local
// database and anything excluded on this machine stay here.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { readEnvLocal, ROOT } from './lib/env.mjs';

const env = readEnvLocal();
const setting = (key) => process.env[key] || env[key];
const target = setting('DEPLOY_TARGET');
const url = setting('DEPLOY_URL');
const dir = setting('DEPLOY_DIR') || '/opt/course-cavern';

if (!target || !url) {
  console.error('\n✗ Set DEPLOY_TARGET and DEPLOY_URL in .env.local first.\n');
  process.exit(1);
}

function fail(why) {
  console.error(`\n✗ ${why}\n`);
  process.exit(1);
}

/** Run a script on the server, in the deploy folder. */
function onServer(script, opts = {}) {
  const { status } = spawnSync('ssh', [target, `set -e; cd ${dir}; ${script}`], { stdio: 'inherit', ...opts });
  return status === 0;
}

const listed = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' });
if (listed.status !== 0) fail('Could not list the files to send.');
const files = listed.stdout.split('\0').filter((f) => f && existsSync(resolve(ROOT, f)));

console.log(`› Sending ${files.length} files to ${target} ...`);
// Unpacked beside the old copy and swapped in once complete, so a dropped
// connection cannot leave half a release behind.
const unpack = 'rm -rf src.new; mkdir src.new; tar -xzf - -C src.new; rm -rf src; mv src.new src';
const sent = spawnSync('sh', ['-c', `tar --no-xattrs --null -T - -czf - | ssh ${target} 'set -e; cd ${dir}; ${unpack}'`], {
  cwd: ROOT,
  input: files.join('\0'),
  stdio: ['pipe', 'inherit', 'inherit'],
  env: { ...process.env, COPYFILE_DISABLE: '1' },
});
if (sent.status !== 0) fail('Sending the code failed. The app on the server was not touched.');

console.log('› Building on the server (a few minutes) ...');
const compose = 'cd src; docker compose --env-file ../.env';
if (!onServer(`${compose} build app`)) fail('The build failed. The app on the server is still the old version.');

console.log('› Restarting the app ...');
const restarted = onServer(`${compose} up -d db backup; docker compose --env-file ../.env up -d --no-deps --force-recreate app`);
if (!restarted) fail('The app did not restart. Check `docker compose logs app` on the server.');

// Compose can report success and leave a container on the old image, so compare the ids.
const running = "docker inspect -f '{{.Image}}' course-cavern-app-1";
const built = "docker image inspect -f '{{.Id}}' course-cavern-app";
if (!onServer(`[ "$(${running})" = "$(${built})" ]`)) fail('The running container is not on the image that was just built.');

// Only this app's old images. Anything else on the server is not ours to clear.
onServer('docker image prune -f --filter label=app=course-cavern > /dev/null');

console.log(`› Waiting for ${url} ...`);
const until = Date.now() + 60_000;
for (;;) {
  const status = await fetch(`${url}/login`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.status, () => null);
  if (status === 200) break;
  if (Date.now() > until) fail(`${url}/login did not answer within a minute. Last status: ${status}.`);
  await new Promise((r) => setTimeout(r, 2000));
}

console.log(`\n✓ Live at ${url}\n`);
