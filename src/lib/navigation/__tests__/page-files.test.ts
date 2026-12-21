import { describe, expect, it } from 'vitest'

import { fileUrl, pageFilesFromManifest } from '../page-files'

// The shape next dev (Turbopack) writes, trimmed: the root layout's files,
// the dashboard's layout and page, and a client module streamed in later.
const TURBOPACK = `globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};
globalThis.__RSC_MANIFEST["/(dashboard)/page"] = ${JSON.stringify({
  moduleLoading: { prefix: '' },
  clientModules: {
    '[project]/src/components/ui/empty-state.tsx': {
      id: 'x',
      name: '*',
      chunks: ['/_next/static/chunks/src_1x2r._.js', '/_next/static/chunks/src_components_ui_empty-state_tsx_1t4._.js'],
      async: false,
    },
    '[project]/node_modules/next/dist/esm/client/components/layout-router.js': {
      id: 'y',
      name: '*',
      chunks: ['/_next/static/chunks/_0u1y._.js'],
      async: false,
    },
  },
  entryCSSFiles: {
    '[project]/src/app/layout': [{ path: 'static/chunks/[root-of-the-server]__1n8._.css', inlined: false }],
    '[project]/src/app/(dashboard)/page': [
      { path: 'static/chunks/[root-of-the-server]__1n8._.css', inlined: false },
      { path: 'static/chunks/src_app_(dashboard)_hem._.css', inlined: false },
      { path: 'static/chunks/inlined._.css', inlined: true },
    ],
  },
  entryJSFiles: {
    '[project]/src/app/layout': ['static/chunks/_0u1y._.js'],
    '[project]/src/app/(dashboard)/layout': [
      'static/chunks/_0u1y._.js',
      'static/chunks/src_1x2r._.js',
      'static/chunks/node_modules_@supabase_auth-js_dist_module_1vq._.js',
    ],
    '[project]/src/app/(dashboard)/page': [
      'static/chunks/_0u1y._.js',
      'static/chunks/src_1x2r._.js',
      'static/chunks/src_app_(dashboard)_loading_tsx_0h3._.js',
    ],
  },
})};
`

describe('pageFilesFromManifest', () => {
  it("lists the page's own files, not the root layout's, as the browser asks for them", () => {
    expect(pageFilesFromManifest(TURBOPACK, '/(dashboard)/page')).toEqual([
      '/_next/static/chunks/src_1x2r._.js',
      '/_next/static/chunks/node_modules_%40supabase_auth-js_dist_module_1vq._.js',
      '/_next/static/chunks/src_app_(dashboard)_loading_tsx_0h3._.js',
      '/_next/static/chunks/src_app_(dashboard)_hem._.css',
      '/_next/static/chunks/src_components_ui_empty-state_tsx_1t4._.js',
    ])
  })

  it('reads a minified manifest (a production build) the same way', () => {
    const minified = TURBOPACK.replace(/\s*=\s*/g, '=').replace(/\n/g, '')
    expect(pageFilesFromManifest(minified, '/(dashboard)/page')).toHaveLength(5)
  })

  it('skips the id entries a webpack manifest puts among the file names', () => {
    const webpack = `globalThis.__RSC_MANIFEST=(globalThis.__RSC_MANIFEST||{});globalThis.__RSC_MANIFEST["/(dashboard)/page"]=${JSON.stringify({
      clientModules: { a: { id: 1, chunks: ['8812', 'static/chunks/8812-abc.js'] } },
      entryJSFiles: { '/app/src/app/layout': ['static/chunks/main-app.js'], '/app/src/app/(dashboard)/page': ['static/chunks/app/(dashboard)/page-def.js'] },
    })};`
    expect(pageFilesFromManifest(webpack, '/(dashboard)/page')).toEqual([
      '/_next/static/chunks/app/(dashboard)/page-def.js',
      '/_next/static/chunks/8812-abc.js',
    ])
  })

  it('gives nothing for another page, a broken file or a foreign shape', () => {
    expect(pageFilesFromManifest(TURBOPACK, '/(onboarding)/onboarding/page')).toEqual([])
    expect(pageFilesFromManifest(TURBOPACK.slice(0, 400), '/(dashboard)/page')).toEqual([])
    expect(pageFilesFromManifest('globalThis.__RSC_MANIFEST["/(dashboard)/page"] = {"entryJSFiles": 3};', '/(dashboard)/page')).toEqual([])
    expect(pageFilesFromManifest('', '/(dashboard)/page')).toEqual([])
  })

  it('caps the list', () => {
    const many = Array.from({ length: 200 }, (_, i) => `static/chunks/c${i}._.js`)
    const source = `globalThis.__RSC_MANIFEST["/p/page"] = ${JSON.stringify({ entryJSFiles: { '[project]/src/app/p/page': many } })};`
    expect(pageFilesFromManifest(source, '/p/page')).toHaveLength(60)
  })
})

describe('fileUrl', () => {
  it('keeps only script and style files under static/', () => {
    expect(fileUrl('static/chunks/a.js')).toBe('/_next/static/chunks/a.js')
    expect(fileUrl('/_next/static/chunks/a%40b.js')).toBe('/_next/static/chunks/a%40b.js')
    expect(fileUrl('8812')).toBeNull()
    expect(fileUrl('static/media/font.woff2')).toBeNull()
    expect(fileUrl('https://elsewhere.example/static/x.js')).toBeNull()
    expect(fileUrl('static/chunks/%E0%A4%A.js')).toBeNull()
  })
})
