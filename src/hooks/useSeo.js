import { useEffect } from 'react'

// Per-page <title>, description and canonical for a single-page app.
//
// WHY A HOOK AND NOT react-helmet: one route change has to rewrite four tags.
// That is this file, about forty lines, against a dependency plus a provider
// wrapped around the tree. Nothing here needs the extra machinery.
//
// WHAT THIS DOES AND DOES NOT REACH. Google runs the page's JavaScript before
// indexing, so it sees whatever these set. Facebook, Twitter/X, LinkedIn and
// Messenger do not run JavaScript -- they read the raw HTML and stop. For them
// scripts/build-pages.mjs reads these same values at build time and writes them
// into the raw HTML of /about, /privacy and /terms.
//
// The canonical matters more than it looks. Vercel will serve the same app at
// a preview domain and at acra-sandy.vercel.app, and Google treats two URLs
// with identical content as duplicates unless one of them says which is real.

const SITE = 'ACRA'
const ORIGIN = 'https://acra-sandy.vercel.app'

function setMeta(selector, attr, value, content) {
  let el = document.head.querySelector(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, value)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/**
 * @param {object}  seo
 * @param {string}  seo.title        Page topic. "ACRA" is appended unless `bare`.
 * @param {string}  seo.description  Under 155 characters, unique to this page.
 * @param {string}  seo.path         Route path, e.g. '/about'. Canonical is built from it.
 * @param {boolean} [seo.noindex]    Keep this page out of search results.
 * @param {boolean} [seo.bare]       Use `title` exactly, without the " - ACRA" suffix.
 */
export function useSeo({ title, description, path, noindex = false, bare = false }) {
  useEffect(() => {
    const full = bare ? title : `${title} - ${SITE}`
    document.title = full

    if (description) {
      setMeta('meta[name="description"]', 'name', 'description', description)
    }

    // A noindex page still gets `follow`: do not list it, but do keep walking
    // its links, or anything only reachable through it falls out of the index.
    setMeta(
      'meta[name="robots"]',
      'name',
      'robots',
      noindex ? 'noindex, follow' : 'index, follow',
    )

    let link = document.head.querySelector('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', ORIGIN + path)
  }, [title, description, path, noindex, bare])
}

export default useSeo
