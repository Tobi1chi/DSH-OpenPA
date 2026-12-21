import { homedir, tmpdir } from 'node:os'
import { mkdirSync, mkdtempDisposableSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'

const modules = [
  'agenda', 'agentmsg', 'browser', 'mail', 'mem', 'policy', 'remote', 'sense', 'ui', 'voice',
  ...['gateway', 'app', 'feishu', 'telegram', 'wecom', 'weixin'].map(name => 'imgateway/' + name),
].map(name => 'modules/pa-' + name)
const sidecar = 'modules/pa-remote/sidecar'
const mode = process.argv[2]
const failed = []
using home = mkdtempDisposableSync(join(tmpdir(), 'openpa-check-'))
const env = { HOME: home.path, CGO_ENABLED: '0', TZ: 'Asia/Shanghai', npm_config_offline: 'true' }
if (mode !== 'integration') {
  Object.assign(env, JSON.parse(execFileSync('go', ['env', '-json', 'GOCACHE', 'GOMODCACHE', 'GOPATH'], { encoding: 'utf8' })))
}
for (const key of ['PATH', 'TMPDIR', 'LANG', 'LC_ALL', 'GOROOT', 'UV_CACHE_DIR']) {
  if (process.env[key]) env[key] = process.env[key]
}
function run(cwd, command, ...args) {
  console.log('\n▶', cwd, command, ...args)
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', env })
  if (result.error) throw result.error
  if (result.status !== 0) failed.push(cwd)
}

if (mode === 'typecheck') {
  for (const cwd of ['packages/shell', 'packages/fork', ...modules, 'modules/pa-remote/worker']) {
    run(cwd, 'tsc', '--noEmit', '-p', '.')
  }
  run(sidecar, 'go', 'vet', './...')
} else if (mode === 'test') {
  // Keep the two runtime binaries together without exposing the user's HOME to tests.
  const cargoEnv = {
    ...env,
    CARGO_HOME: process.env.CARGO_HOME || join(homedir(), '.cargo'),
    RUSTUP_HOME: process.env.RUSTUP_HOME || join(homedir(), '.rustup'),
    CARGO_NET_OFFLINE: 'true',
  }
  execFileSync(process.execPath, ['modules/pa-remote/bin/build-iroh.mjs', resolve('.tmp')], {env: cargoEnv, stdio: 'inherit'})
  env.PA_REMOTE_SIDECAR_BIN = resolve('.tmp/pa-remote-sidecar')
  run(sidecar, 'go', 'build', '-o', env.PA_REMOTE_SIDECAR_BIN, './cmd/pa-remote-sidecar')
  run('.', 'npm', 'run', 'test:root')
  for (const cwd of modules) {
    run(cwd, 'npm', 'test')
  }
  run(sidecar, 'go', 'test', '-count=1', '-v', './...')
} else if (mode === 'integration') {
  const modulesDir = resolve('node_modules')
  const dsh = resolve(modulesDir, '@deepseek-ai/dsh/lib/bin.js')
  env.DSH_BIN = env.WECOM_DSH_BIN = dsh
  env.PA_TEST_DSH_NODE_MODULES = modulesDir
  env.PA_MEM_SMOKE_DIR = resolve('.tmp/smoke')
  mkdirSync(env.PA_MEM_SMOKE_DIR, { recursive: true })
  for (const dir of ['agenda', 'agentmsg']) run('modules/pa-' + dir, process.execPath, '--test', 'test/integration/smoke.test.mjs')
  env.PA_MAIL_DIR = resolve('modules/pa-mail')
  env.PA_POLICY_PLUGIN = resolve('modules/pa-policy/packages/dsh/src/plugin.ts')
  env.DSH_HOST = resolve('.')
  run('.', process.execPath, '--test', '--test-concurrency=2', 'modules/pa-mail/acceptance/*.test.mjs')
  run('modules/pa-mem', process.execPath, '--test', 'packages/dsh/test/integration/multi-agent.test.mjs')
  for (const dir of ['gateway', 'feishu', 'wecom']) run('modules/pa-imgateway/' + dir, 'npm', 'run', 'test:integration')
  run('modules/pa-imgateway/weixin', process.execPath, '--test', 'test/integration/dsh.test.mjs')
} else {
  throw new Error('Expected test, integration or typecheck')
}
if (failed.length) {
  console.error('Failed:', failed.join(', '))
  process.exitCode = 1
}
