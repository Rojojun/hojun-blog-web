import { pathToFileURL } from 'node:url'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { render } from './dist-ssr/render.js'

const verificationTags = Object.entries({
  'google-site-verification': process.env.BLOG_GOOGLE_VERIFICATION,
  'naver-site-verification': process.env.BLOG_NAVER_VERIFICATION,
  'msvalidate.01': process.env.BLOG_BING_VERIFICATION,
}).filter(([, token]) => token)
  .map(([name, token]) => '<meta name="' + name + '" content="' + escapeXml(token) + '" />')
const template = readFileSync(new URL('./dist/index.html', import.meta.url), 'utf8')
  .replace('</head>', () => [
    ...verificationTags,
    '<link rel="alternate" type="application/rss+xml" title="RSS" href="/rss.xml" />',
    '</head>',
  ].join('\n    '))
const origin = new URL(process.env.BLOG_SITE_URL || 'https://blog.me-rojojun.dev').origin
const gaId = process.env.BLOG_GA_ID || ''
if (gaId && !/^G-[A-Z0-9]+$/.test(gaId)) throw new Error('BLOG_GA_ID must look like G-XXXXXXXXXX')
// 관리자 화면에는 분석 태그를 넣지 않는다.
const publicTemplate = !gaId ? template : template.replace('</head>', () =>
  '<script async src="https://www.googletagmanager.com/gtag/js?id=' + gaId + '"></script>\n'
  + '    <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}'
  + "gtag('js',new Date());gtag('config','" + gaId + "')</script>\n    </head>")
const api = process.env.BLOG_API_ORIGIN || 'http://blog-server:8080'

function escapeXml(value) {
  // XML 1.0에서 허용하지 않는 제어 문자는 이스케이프할 수 없으므로 제거한다.
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

async function read(path) {
  const response = await fetch(api + '/api/v1' + path, { signal: AbortSignal.timeout(8000) })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Public API HTTP ' + response.status)
  return response.json()
}

async function sitemap() {
  const paths = new Set(['/', '/about'])
  for (let page = 0; ; page++) {
    const result = await read('/posts?size=100&page=' + page)
    for (const post of result.content) paths.add('/posts/' + encodeURIComponent(post.slug))
    if (!result.hasNext) break
  }
  const entries = Array.from(paths, path => '<url><loc>' + origin + path + '</loc></url>')
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + entries.join('\n') + '\n</urlset>'
}

async function rss() {
  const [profile, posts] = await Promise.all([read('/profile'), read('/posts?size=20&page=0')])
  const title = profile?.siteName || new URL(origin).host
  const description = profile?.homeDescription || profile?.headline || title
  const items = posts.content.map(post => {
    const link = origin + '/posts/' + encodeURIComponent(post.slug)
    return '<item><title>' + escapeXml(post.title) + '</title><link>' + link + '</link><guid>' + link + '</guid>'
      + '<description>' + escapeXml(post.subtitle || post.title) + '</description>'
      + '<pubDate>' + new Date(post.publishedAt).toUTCString() + '</pubDate></item>'
  })
  return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n<title>' + escapeXml(title)
    + '</title><link>' + origin + '/</link><description>' + escapeXml(description) + '</description><language>ko</language>\n'
    + items.join('\n') + '\n</channel></rss>'
}

export const server = createServer(async (req, res) => {
  function send(status, body, type = 'text/html', indexable = false) {
    res.setHeader('Content-Type', type + '; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    if (!indexable) res.setHeader('X-Robots-Tag', 'noindex')
    res.writeHead(status).end(body)
  }
  try {
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, '')
    const url = new URL(origin + req.url)
    const path = url.pathname.replace(/\/$/, '') || '/'
    url.pathname = path
    if (path === '/robots.txt') {
      return send(200, 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n', 'text/plain', true)
    }
    if (path === '/sitemap.xml') return send(200, await sitemap(), 'application/xml', true)
    if (path === '/rss.xml') return send(200, await rss(), 'application/rss+xml', true)
    if (/^\/admin(\/|$)/.test(path)) return send(200, template)
    const match = /^\/posts\/([^/]+)$/.exec(path)
    if (!match && path !== '/' && path !== '/about') return send(404, template)
    const data = {}
    let indexable = true
    if (match) {
      const slug = decodeURIComponent(match[1])
      if (!/^[\p{L}\p{N}-]+$/u.test(slug)) return send(404, template)
      data.post = await read('/posts/' + encodeURIComponent(slug))
      if (!data.post) return send(404, template)
      indexable = data.post.indexable === true
    } else if (path === '/') {
      const params = url.searchParams
      if (['q', 'tag', 'year', 'sort', 'view'].some(key => params.has(key))) return send(200, publicTemplate)
      const page = Number(params.get('page'))
      if (!Number.isInteger(page) || page < 0 || page > 2147483647) return send(404, template)
      data.page = await read('/posts?size=10&page=' + page)
      if (page && !data.page.content.length) return send(404, template)
    }
    data.profile = await read('/profile')
    send(200, render(publicTemplate, url, data), 'text/html', indexable)
  } catch (error) {
    if (error instanceof URIError) return send(404, template)
    console.error(error)
    send(503, template)
  }
})

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) server.listen(3000, '127.0.0.1')
