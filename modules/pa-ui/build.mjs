import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

process.chdir(import.meta.dirname)
const watch = process.argv.includes('--watch')
const pkg = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'))
// 浏览器里由 DSH 共享的模块（dsh-client-web 的 PLATFORM_MODULES）。
const PLATFORM = [
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@deepseek-ai/cordis', 'zod',
  '@deepseek-ai/dsh-client-store', '@deepseek-ai/dsh-client-ui-slots', '@deepseek-ai/dsh-client-ui-primitives',
]

async function run() {
  await mkdir('lib', { recursive: true })
  await build({
    entryPoints: ['src/node/index.ts'], outfile: 'lib/index.js', bundle: true, platform: 'node', format: 'esm',
    target: 'node24', external: ['@deepseek-ai/*', 'ws'],
  })
  const out = await build({
    entryPoints: ['src/client/index.ts'], outfile: 'lib/client.js', bundle: true, platform: 'browser', format: 'cjs',
    target: 'es2022', jsx: 'automatic', external: PLATFORM, minifySyntax: true, charset: 'utf8', write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const js = out.outputFiles.find(f => f.path.endsWith('.js')).text
  const css = out.outputFiles.find(f => f.path.endsWith('.css'))?.text ?? ''
  // DSH 浏览器模块格式：脚本只登记工厂，样式随工厂执行插入。
  const style = `const __css=${JSON.stringify(css)};{let s=document.querySelector("style[data-pa-ui]");if(!s){s=document.createElement("style");s.setAttribute("data-pa-ui","");document.head.append(s)}s.textContent=__css}`
  await writeFile('lib/client.js',
    `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:require=>{var module={exports:{}};var exports=module.exports;${style}\n${js}\nreturn module.exports}});\n`)
  console.log(`client ${(js.length / 1024).toFixed(0)} KB, css ${(css.length / 1024).toFixed(0)} KB`)
}
await run()
if (watch) {
  const { watch: w } = await import('node:fs')
  let t
  w('src', { recursive: true }, () => { clearTimeout(t); t = setTimeout(() => run().catch(e => console.error(e.message)), 100) })
}
