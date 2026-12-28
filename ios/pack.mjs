// Puts the game into the folder the app carries: the same files as the web page, with three.js beside them
// and without the web page's AR engine, which the app does not need.
// usage: node ios/pack.mjs <folder of the npm package three> [target, ios/web if left out]
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), three = process.argv[2], out = resolve(process.argv[3] || join(root, 'ios/web'))
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
for (const d of ['src', 'assets', 'manifest.webmanifest']) cpSync(join(root, d), join(out, d), { recursive: true })

let page = readFileSync(join(root, 'index.html'), 'utf8').replace(/\r\n/g, '\n')
const cut = (what, by) => { const next = page.replace(what, by); if (next === page) throw new Error(`not found in index.html: ${what}`); page = next }
cut(/<!-- This product includes the XR Engine[\s\S]*?-->\n/, '')
cut(/<script async crossorigin[\s\S]*?<\/script>\n/, '')
cut(/<script type="importmap">[\s\S]*?<\/script>/, '<script type="importmap">\n{"imports":{"three":"./lib/build/three.module.min.js","three/addons/":"./lib/examples/jsm/"}}\n</script>')
cut(/<link rel="manifest"[^>]*>\n/, '')
if (/https?:\/\//.test(page)) throw new Error('the page still points to the net: ' + page.match(/https?:\/\/\S+/)[0])
writeFileSync(join(out, 'index.html'), page)
rmSync(join(out, 'manifest.webmanifest'))

// Only the parts of three.js that are really used, found by following the imports.
if (three) {
  const done = new Set()
  const take = (file) => {
    if (done.has(file)) return
    done.add(file)
    const from = join(three, file)
    if (!existsSync(from)) throw new Error(`three.js has no ${file}`)
    mkdirSync(dirname(join(out, 'lib', file)), { recursive: true })
    cpSync(from, join(out, 'lib', file))
    for (const [, to] of readFileSync(from, 'utf8').matchAll(/(?:from|import)\s*["'](\.{1,2}\/[^"']+)["']/g)) take(join(dirname(file), to).replace(/\\/g, '/'))
  }
  take('build/three.module.min.js')
  const walk = readFileSync // the game's own files name the add-ons they want
  for (const f of ['view/stage.js', 'view/beast.js', 'view/effects.js', 'view/portrait.js', 'view/rig.js', 'view/runes.js', 'view/heaven.js', 'view/storm.js', 'view/swim.js', 'view/motion.js', 'ar-camera.js', 'main.js', 'modes/fight.js', 'modes/care.js', 'modes/bond.js'])
    for (const [, to] of walk(join(root, 'src', f), 'utf8').matchAll(/["']three\/addons\/([^"']+)["']/g)) take('examples/jsm/' + to)
  cpSync(join(three, 'LICENSE'), join(out, 'lib/LICENSE'))
  console.log(`three.js: ${done.size} files`)
}
console.log('packed into', out)
