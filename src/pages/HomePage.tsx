import { useProfile, usePageTitle, defaultSiteName } from '../components/layout/profile'
import { useEffect, useState } from 'react'
import { getPosts, getTags } from '../api/posts'
import { RecentPosts } from '../components/posts/RecentPosts'
import type { PostPage, Tag } from '../model/Posts'

function HeroStack() {
  return (
    <a className="hero-art" href="/about#skills" aria-label="스킬 도감 열기">
      <svg viewBox="0 0 360 272" aria-hidden="true">
        <defs>
          <linearGradient id="stack-top" x2="1" y2="1">
            <stop stopColor="#809fff" />
            <stop offset="1" stopColor="#234fdd" />
          </linearGradient>
          <linearGradient id="stack-edge">
            <stop stopColor="#4572ee" />
            <stop offset=".5" stopColor="#3159d1" />
            <stop offset="1" stopColor="#1535a2" />
          </linearGradient>
          <radialGradient id="stack-shadow">
            <stop stopColor="#3154ba" stopOpacity=".3" />
            <stop offset="1" stopColor="#3154ba" stopOpacity="0" />
          </radialGradient>
          <path id="stack-face" d="M65 83 164 32Q180 24 196 32L295 83Q311 91 295 99L196 150Q180 158 164 150L65 99Q49 91 65 83Z" />
          <path id="stack-side" d="M57 91V106Q57 110 65 114L164 165Q180 173 196 165L295 114Q303 110 303 106V91Z" />
        </defs>
        <ellipse cx="180" cy="214" rx="158" ry="55" fill="url(#stack-shadow)" />
        {[76, 38, 0].map((offset) => (
          <g key={offset} transform={`translate(0 ${offset})`}>
            <g className={`stack-layer ${offset === 0 ? 'stack-cap' : offset === 38 ? 'stack-middle' : ''}`}>
              <use href="#stack-side" fill={offset === 38 ? '#a9c1fa' : 'url(#stack-edge)'} />
              <use href="#stack-face" fill={offset === 38 ? '#f5f9ff' : 'url(#stack-top)'} stroke="#ffffff70" />
              <g fill="white" transform="translate(265 121) skewY(-27)">
                <circle r="2.1" /><circle cx="9" r="2.1" /><circle cx="18" r="2.1" />
              </g>
              {offset === 0 && (
                <path d="M157 77 130 91 157 105M203 77 230 91 203 105M190 72 170 110"
                  fill="none" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </g>
          </g>
        ))}
      </svg>
    </a>
  )
}

export function HomePage({ searchParams, initialPage }: { searchParams: string; initialPage?: PostPage }) {
  const query = new URLSearchParams(searchParams)
  const search = query.get('q') ?? ''
  const tag = query.get('tag') ?? ''
  const year = query.get('year') ?? ''
  const timeline = query.get('view') === 'year'
  const requestedSort = query.get('sort')
  const sort = requestedSort === 'oldest' || (!timeline && requestedSort === 'popular') ? requestedSort : 'latest'
  const requestedPage = Number(query.get('page'))
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 0

  function postListUrl(overrides: Record<string, string>) {
    const params = new URLSearchParams({ q: search, tag, year, view: timeline ? 'year' : 'list', sort, ...overrides })
    if (params.get('view') === 'list') params.delete('view')
    for (const key of ['q', 'tag', 'year']) {
      if (!params.get(key)) params.delete(key)
    }
    if (params.get('sort') === 'latest') params.delete('sort')
    if (params.get('page') === '0') params.delete('page')
    return `/${params.size ? `?${params}` : ''}#posts`
  }

  const { profile } = useProfile()
  const title = profile?.homeTitle ?? profile?.siteName ?? profile?.name ?? defaultSiteName
  usePageTitle(title)
  useEffect(() => {
    if (profile) document.querySelector('meta[name="description"]')?.setAttribute('content', profile.homeDescription ?? profile.headline ?? profile.name)
  }, [profile])
  const [result, setResult] = useState<PostPage | undefined>(initialPage)
  const [tags, setTags] = useState<Tag[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ page: String(page), size: '10', sort })
    if (year) params.set('year', year)
    if (search) params.set('q', search)
    if (tag) params.set('tag', tag)
    if (!initialPage) getPosts(params, controller.signal)
      .then(setResult)
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    getTags(controller.signal).then(({ tags }) => setTags(tags)).catch(() => {})
    return () => controller.abort()
  }, [initialPage, page, sort, year, search, tag])

  const description = profile?.homeDescription ?? profile?.headline
  const years = result?.years ?? []
  return (
    <main className="container home" id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">{title}</h1>
          {description && <p>{description}</p>}
          <a className="hero-link" href="#posts">글 둘러보기 <span aria-hidden="true">↓</span></a>
        </div>
        <HeroStack />
      </section>

      <section className="archive" id="posts" aria-labelledby="posts-title">
        <div className="archive-heading">
          <h2 id="posts-title">글 모아보기</h2>
          <form className="search-form" action="/#posts">
            {tag && <input type="hidden" name="tag" value={tag} />}
            {year && <input type="hidden" name="year" value={year} />}
            {timeline && <input type="hidden" name="view" value="year" />}
            {sort !== 'latest' && <input type="hidden" name="sort" value={sort} />}
            <input name="q" type="search" defaultValue={search} placeholder="글 검색" aria-label="검색어" />
            <button type="submit">검색</button>
          </form>
        </div>

        <div className="archive-filters">
          <nav className="tag-list" aria-label="태그">
            <a href={postListUrl({ tag: '' })} aria-current={!tag ? 'true' : undefined}>전체</a>
            {tags.map(({ name }) => (
              <a key={name} href={postListUrl({ tag: name })} aria-current={name === tag ? 'true' : undefined}>{name}</a>
            ))}
            {tag && !tags.some(({ name }) => name === tag) && <span className="active-tag">{tag}</span>}
          </nav>
        </div>
        <div className="view-controls">
          <nav className="view-switch" aria-label="보기 방식">
            <a href={postListUrl({ view: 'list' })} aria-current={!timeline ? 'true' : undefined}>목록</a>
            <a href={postListUrl({ view: 'year', sort: sort === 'popular' ? 'latest' : sort })} aria-current={timeline ? 'true' : undefined}>연도별</a>
          </nav>
          <label className="sort-label">
            <span className="visually-hidden">발행 연도</span>
            <select value={year} onChange={(event) => window.location.assign(postListUrl({ year: event.target.value }))}>
              <option value="">전체 연도</option>
              {year && !years.includes(Number(year)) && <option value={year}>{year}년</option>}
              {years.map((value) => <option key={value} value={value}>{value}년</option>)}
            </select>
          </label>
          <label className="sort-label">
            <span className="visually-hidden">정렬</span>
            <select value={sort} onChange={(event) => window.location.assign(postListUrl({ sort: event.target.value }))}>
              <option value="latest">최신순</option>
              <option value="oldest">오래된순</option>
              {!timeline && <option value="popular">인기순</option>}
            </select>
          </label>
        </div>

        {failed && <p className="state" role="alert">글을 불러오지 못했습니다. <a href={window.location.href}>다시 시도</a></p>}
        {!failed && !result && <p className="state" role="status">글을 불러오는 중입니다.</p>}
        {result && (
          <>
            {result.content.length > 0 ? <RecentPosts posts={result.content} timeline={timeline} /> : (
              <p className="state">{search || tag || year ? '조건에 맞는 글이 없습니다.' : '아직 발행된 글이 없습니다.'}</p>
            )}
            {(page > 0 || result.hasNext) && (
              <nav className="pagination" aria-label="글 목록 페이지">
                {page > 0 && <a href={postListUrl({ page: String(page - 1) })}>← 이전</a>}
                <span>{page + 1} / {Math.max(result.totalPages, 1)}</span>
                {result.hasNext && <a href={postListUrl({ page: String(page + 1) })}>다음 →</a>}
              </nav>
            )}
          </>
        )}
      </section>
    </main>
  )
}
