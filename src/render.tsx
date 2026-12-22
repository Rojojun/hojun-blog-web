import { renderToStaticMarkup } from 'react-dom/server'
import AppLayout from './components/layout/AppLayout'
import { defaultSiteName } from './components/layout/profile'
import { AboutPage } from './pages/AboutPage'
import { ArticlePage } from './pages/ArticlePage'
import { CookiesPage } from './pages/CookiesPage'
import { HomePage } from './pages/HomePage'
import type { InitialData } from './initial'

function json(value: unknown) {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

export function render(template: string, url: URL, data: InitialData) {
  const { profile, page, post } = data
  const about = url.pathname === '/about'
  const cookies = url.pathname === '/cookies'
  const site = profile?.siteName || defaultSiteName
  const heading = post?.title || (about ? '소개' : cookies ? '쿠키 안내' : profile?.homeTitle || profile?.name || site)
  const title = heading === site ? site : heading + ' · ' + site
  const summary = post
    ? post.subtitle || post.content.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_`~>]/g, '')
    : cookies ? '이 블로그가 사용하는 쿠키와 방문 통계 수집을 거부하는 방법을 안내합니다.'
    : (about ? profile?.bio : profile?.homeDescription) || profile?.headline
  const description = Array.from((summary || title).replace(/\s+/g, ' ').trim()).slice(0, 160).join('')
  const canonical = url.origin + (post ? '/posts/' + encodeURIComponent(post.slug)
    : about ? '/about' : cookies ? '/cookies' : page?.page ? '/?page=' + page.page : '/')
  const cover = post?.coverImageUrl || profile?.avatarUrl || profile?.logoUrl
  const image = cover && URL.canParse(cover, url) ? new URL(cover, url).href : undefined
  const schema = post?.indexable && {
    '@context': 'https://schema.org', '@type': 'BlogPosting',
    mainEntityOfPage: canonical, headline: post.title, description, image,
    datePublished: post.publishedAt, dateModified: post.updatedAt,
    author: { '@type': 'Person', name: profile?.name || site, url: url.origin + '/about' },
  }
  const head = renderToStaticMarkup(<>
    <title>{title}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={canonical} />
    <meta property="og:type" content={post ? 'article' : 'website'} />
    <meta property="og:site_name" content={site} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={canonical} />
    {image && <meta property="og:image" content={image} />}
    <meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} />
    {schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(schema) }} />}
  </>)
  const body = renderToStaticMarkup(
    <AppLayout path={url.pathname} initialProfile={profile}>
      {post ? <ArticlePage slug={post.slug} initialPost={post} /> : about ? <AboutPage /> : cookies ? <CookiesPage /> :
        <HomePage searchParams={url.search} initialPage={page} />}
    </AppLayout>,
  )
  return template.replace(/<meta name="description"[^>]*>\s*<title>.*?<\/title>/, () => head)
    .replace('<div id="root"></div>', () =>
      '<div id="root">' + body + '</div><script id="initial-data" type="application/json">' + json(data) + '</script>')
}
