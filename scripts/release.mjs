// Packs a built checkout, submodules included, into .tmp/release. Run after `npm run build` and a release build of
// pa-remote-sidecar. Usage: node scripts/release.mjs [tag]
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

process.chdir(resolve(import.meta.dirname, '..'))
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 }).trim()
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const tag = process.argv[2]
if (tag && tag !== `v${version}` && !tag.startsWith(`v${version}-`)) {
  throw new Error(`Tag ${tag} does not match package.json ${version}. Use v${version} or v${version}-beta.1.`)
}
// Generated files that are committed must be up to date, and nothing uncommitted may slip in.
const dirty = git('status', '--porcelain')
if (dirty) throw new Error(`The checkout has changes:\n${dirty}`)

// Everything else that Git ignores stays out: only these build outputs are added.
const gateway = 'modules/pa-imgateway'
const sidecar = 'modules/pa-remote/bin/pa-remote-sidecar'
const built = [
  ...['core', 'conformance', 'dsh'].map(name => `${gateway}/gateway/packages/${name}/lib`),
  `${gateway}/feishu/lib`, `${gateway}/wecom/lib`,
]
const outputs = built.flatMap(dir => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)))
if (statSync(sidecar).size > 60e6) throw new Error(`${sidecar} is a debug build. Set PA_IROH_RELEASE=1.`)
const files = [...new Set([...git('ls-files', '-z', '--recurse-submodules').split('\0').filter(Boolean), ...outputs, sidecar])]
const missing = files.filter(file => !existsSync(file))
if (missing.length) throw new Error(`Missing files:\n${missing.join('\n')}`)

const out = '.tmp/release'
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const name = `openpa-${tag ? tag.slice(1) : `${version}-${git('rev-parse', '--short=7', 'HEAD')}`}-linux-x64`
const archive = `${name}.tar.gz`
execFileSync('tar', ['--create', '--gzip', '--file', join(out, archive), '--no-recursion',
  '--sort=name', '--owner=0', '--group=0', '--numeric-owner', `--mtime=@${git('log', '-1', '--format=%ct')}`,
  `--transform=flags=r;s,^,${name}/,`, '--null', '--files-from=-'], { input: files.join('\0') })
const hash = createHash('sha256').update(readFileSync(join(out, archive))).digest('hex')
writeFileSync(join(out, `${archive}.sha256`), `${hash}  ${archive}\n`)

writeFileSync(join(out, 'notes.md'), `## 安装

需要 Linux x64、glibc 2.39 或更新版本（例如 Ubuntu 24.04）和 Node.js 24.9 或更新版本。附件 \`${archive}\` 已包含子模块、构建结果和远程连接程序，不需要 Rust。

\`\`\`sh
sha256sum -c ${archive}.sha256
tar -xzf ${archive}
cd ${name}
npm ci --ignore-scripts
test -e .env || cp env.example .env
chmod 600 .env
\`\`\`

在 \`.env\` 填好模型密钥后运行 \`bin/pa doctor\` 和 \`bin/pa start\`。其他平台请按[安装指南](https://github.com/Tobi1chi/DSH-OpenPA/blob/${tag ?? 'main'}/docs/install.md)递归克隆。GitHub 自动附带的 Source code 压缩包不含子模块，不能直接使用。

## 版本

- DSH-OpenPA \`${git('rev-parse', 'HEAD')}\`
${git('submodule', 'status').split('\n').map(line => line.trim().split(' ')).map(([sha, path]) => `- ${path.replace('modules/', '')} \`${sha}\``).join('\n')}
`)
console.log(`${archive}: ${files.length} files, ${(statSync(join(out, archive)).size / 1e6).toFixed(1)} MB, sha256 ${hash}`)
