import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'

async function listen(server, t) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}

test('공개 페이지의 첫 HTTP 응답과 검색 범위', async t => {
  const slug = encodeURIComponent('작은-블로그')
  const post = {
    title: '작은 블로그 만들기', subtitle: '웹 & <서버>', slug: '작은-블로그', tags: ['개발'], id: 1,
    content: '## 시작하기\n\n**첫 글**입니다. </script>', contentFormat: 'MARKDOWN',
    publishedAt: '2026-12-12T01:00:00Z', updatedAt: '2026-12-13T01:00:00Z',
    coverImageUrl: '/api/v1/media/cover.png', indexable: true,
  }
  let reads = 0
  const api = createServer((req, res) => {
    const path = req.url.slice('/api/v1'.length)
    if (path === '/profile') return res.end(JSON.stringify({ name: '호준', socialLinks: {} }))
    if (path.startsWith('/posts?')) {
      const next = path.endsWith('page=1')
      return res.end(JSON.stringify({ content: next ? [{ slug: 'older' }] : [post], years: [], page: 0, hasNext: !next }))
    }
    if (path === '/posts/' + slug) {
      reads++
      return res.end(JSON.stringify(post))
    }
    if (path === '/posts/link') return res.end(JSON.stringify({ ...post, slug: 'link', indexable: false }))
    res.writeHead(404).end()
  })
  process.env.BLOG_API_ORIGIN = await listen(api, t)
  process.env.BLOG_SITE_URL = 'https://blog.example'
  process.env.BLOG_GOOGLE_VERIFICATION = 'google-token'
  process.env.BLOG_NAVER_VERIFICATION = 'naver-token'
  process.env.BLOG_BING_VERIFICATION = ''
  process.env.BLOG_GA_ID = 'G-TEST123'
  const { server } = await import('./server.mjs')
  const base = await listen(server, t)
  const get = path => fetch(base + path)
  const home = await (await get('/')).text()
  assert.ok(home.includes('href="/posts/' + slug + '"'))
  assert.ok(home.includes('<meta name="google-site-verification" content="google-token" />'))
  assert.ok(home.includes('<meta name="naver-site-verification" content="naver-token" />'))
  assert.ok(!home.includes('msvalidate.01'))
  assert.ok(home.includes('type="application/rss+xml"'))
  assert.match(await (await get('/about')).text(), /<h1>호준<\/h1>/)
  const response = await get('/posts/' + slug)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-robots-tag'), null)
  const html = await response.text()
  assert.match(html, /<title>작은 블로그 만들기 · rojojun.dev<\/title>/)
  assert.match(html, /<h2>시작하기<\/h2>/)
  assert.match(html, /<strong>첫 글<\/strong>/)
  assert.ok(html.includes('rel="canonical" href="https://blog.example/posts/' + slug + '"'))
  assert.ok(html.includes('property="og:image" content="https://blog.example/api/v1/media/cover.png"'))
  const schema = JSON.parse(html.match(/application\/ld\+json">([^<]+)/)[1])
  assert.equal(schema['@type'], 'BlogPosting')
  assert.equal(schema.author.name, '호준')
  assert.equal(JSON.parse(html.match(/id="initial-data" type="application\/json">([^<]+)/)[1]).post.content, post.content)
  for (const path of ['/admin/write', '/?q=hello', '/posts/link']) {
    assert.equal((await get(path)).headers.get('x-robots-tag'), 'noindex')
  }
  assert.equal((await get('/posts/missing')).status, 404)
  assert.match(await (await get('/robots.txt')).text(), /Sitemap: https:\/\/blog.example\/sitemap.xml/)
  const xml = await (await get('/sitemap.xml')).text()
  assert.ok(xml.includes('/posts/' + slug))
  assert.ok(xml.includes('/posts/older'))
  assert.ok(!xml.includes('/posts/link'))
  for (const path of ['/', '/about', '/cookies', '/?q=hello']) {
    const page = await (await get(path)).text()
    assert.ok(page.includes('<meta name="ga-measurement-id" content="G-TEST123" />'))
    assert.ok(!page.includes('googletagmanager'))
  }
  assert.ok(!(await (await get('/admin/write')).text()).includes('G-TEST123'))
  const cookies = await get('/cookies')
  assert.equal(cookies.status, 200)
  assert.equal(cookies.headers.get('x-robots-tag'), 'noindex')
  assert.match(await cookies.text(), /<h1>쿠키 안내<\/h1>/)
  assert.ok(!xml.includes('/cookies'))
  const feed = await get('/rss.xml')
  assert.match(feed.headers.get('content-type'), /application\/rss\+xml/)
  const rss = await feed.text()
  assert.ok(rss.includes('<link>https://blog.example/posts/' + slug + '</link>'))
  assert.ok(rss.includes('<description>웹 &amp; &lt;서버&gt;</description>'))
  assert.ok(rss.includes('<pubDate>Sat, 12 Dec 2026 01:00:00 GMT</pubDate>'))
  assert.equal(reads, 1)
})
