// Writes dist/about/, dist/privacy/ and dist/terms/ after the Vite build, so
// each public page has its own title, description, canonical and share tags in
// the raw HTML, plus its text inside <noscript>.
//
// WHY: vercel.json sends every path to one index.html. Until JavaScript ran,
// /privacy said it was the home page and had no text at all. Link previews and
// most AI crawlers never run JavaScript, so that is all they ever saw. Vercel
// serves a real file before it applies a rewrite, so these win.
//
// The tags come from each page's own useSeo() call and the text from the page
// itself. There is no second copy to keep in step. The text sits in <noscript>
// so nobody with JavaScript on sees any change.
//
//   node scripts/build-pages.mjs

import { mkdir, readFile, writeFile } from 'node:fs/promises'

// Set before React loads, or its development build prints a warning per link.
process.env.NODE_ENV = 'production'
const { createElement } = await import('react')
const { renderToStaticMarkup } = await import('react-dom/server')
const { MemoryRouter } = await import('react-router-dom')
const { createServer } = await import('vite')

const ORIGIN = 'https://acra-sandy.vercel.app'
const PAGES = [
  ['/src/pages/AboutPage.jsx', 'default'],
  ['/src/pages/LegalPages.jsx', 'PrivacyPage'],
  ['/src/pages/LegalPages.jsx', 'TermsPage'],
]

const dist = new URL('../dist/', import.meta.url)
const home = await readFile(new URL('index.html', dist), 'utf8')
const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// Swaps one piece of the head and stops the build if it is not there once.
function swap(html, pattern, value) {
  if (html.match(new RegExp(pattern, 'g'))?.length !== 1) throw new Error(`pages: expected one ${pattern}`)
  return html.replace(new RegExp(pattern), (_, before, after) => before + value + after)
}

let seo
globalThis.__captureSeo = (value) => { seo = value }
const vite = await createServer({
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    // useSeo() writes its tags in an effect, and effects do not run here.
    name: 'capture-seo',
    enforce: 'pre',
    load(id) {
      if (id.endsWith('/hooks/useSeo.js')) return 'export const useSeo = (seo) => globalThis.__captureSeo(seo)'
    },
  }],
})

try {
  for (const [file, name] of PAGES) {
    const Page = (await vite.ssrLoadModule(file))[name]
    const text = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Page)))
      // Email links stay out: four people's addresses in raw HTML feed spam bots.
      .replace(/<a [^>]*href="mailto:[^>]*>.*?<\/a>/gs, '(email address shown when JavaScript is on)')
      .replace(/<(svg|button)\b.*?<\/\1>/gs, '')
      .replace(/<img\b[^>]*>/g, '')
      .replace(/<\/?(div|span)\b[^>]*>/g, ' ')
      .replace(/ (class|style|target|rel|aria-hidden)="[^"]*"/g, '')
    if (!text.includes('<h1>') || text.length < 1000 || text.includes('@')) throw new Error(`pages: bad text for ${seo.path}`)

    const title = escape(`${seo.title} - ACRA`)
    const description = escape(seo.description)
    const url = ORIGIN + seo.path
    let html = swap(home, '(<title>)[^<]*(</title>)', title)
    html = swap(html, '(<link rel="canonical" href=")[^"]*(")', url)
    html = swap(html, '(property="og:url"\\s+content=")[^"]*(")', url)
    for (const tag of ['property="og:title"', 'name="twitter:title"']) html = swap(html, `(${tag}\\s+content=")[^"]*(")`, title)
    for (const tag of ['name="description"', 'property="og:description"', 'name="twitter:description"']) html = swap(html, `(${tag}\\s+content=")[^"]*(")`, description)
    html = swap(html, '(<noscript>)[^]*?(</noscript>)', text)

    await mkdir(new URL(`.${seo.path}/`, dist), { recursive: true })
    await writeFile(new URL(`.${seo.path}/index.html`, dist), html)
    console.log(`pages: ${seo.path} has its own title and ${text.replace(/<[^>]+>/g, ' ').split(/\s+/).length} words`)
  }
} finally {
  await vite.close()
}
