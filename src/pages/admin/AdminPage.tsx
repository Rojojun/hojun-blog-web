import { Skills } from './Skills'
import { defaultSiteName, usePageTitle, useProfile } from '../../components/layout/profile'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { adminApi, deletePost, login, message, onExpired, signedIn, statuses, type AdminPage as Page, type AdminPost } from '../../api/admin'
import { ApiError } from '../../api/client'
import { PostDate } from '../../components/posts/RecentPosts'
import { Editor } from './Editor'
import { Settings } from './Settings'
import './admin.css'

function Login({ resume }: { resume?: () => void }) {
  const { profile } = useProfile()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await login(String(data.get('email')).trim(), String(data.get('password')))
      if (resume) resume()
      else location.replace(location.pathname === '/admin/login' ? '/admin' : location.href)
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 401 ? '이메일과 비밀번호를 확인해 주세요.' : message(failure))
      setBusy(false)
    }
  }
  return <form className="panel login" onSubmit={submit}>
    <span className="eyebrow">{profile?.siteName || defaultSiteName}</span>
    <h1>관리자 로그인</h1>
    {resume && <p>세션이 만료됐어요. 로그인 후 작업을 다시 시도해 주세요.</p>}
    <label>이메일<input type="email" name="email" autoComplete="username" required /></label>
    <label>비밀번호<input type="password" name="password" autoComplete="current-password" required /></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary-button" disabled={busy}>{busy ? '확인 중…' : '로그인'}</button>
    <a href="/">← 블로그로 돌아가기</a>
  </form>
}

function PostManager() {
  const params = new URLSearchParams(location.search)
  const status = params.get('status') || ''
  const page = Math.max(0, Math.floor(Number(params.get('page')) || 0))
  const [result, setResult] = useState<Page>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const url = (filter: string, n = 0) => `/admin/posts?page=${n}${filter ? '&status=' + filter : ''}`
  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams({ page: String(page), size: '10', sort: 'updatedAt,desc' })
    if (status) query.set('status', status)
    adminApi<Page>('/admin/posts?' + query, { signal: controller.signal }).then(setResult)
      .catch(e => { if (!controller.signal.aborted) setError(message(e)) })
    return () => controller.abort()
  }, [page, status])

  async function remove(post: AdminPost) {
    setBusy(true)
    try {
      if (await deletePost(post)) location.replace(url(status, result?.content.length === 1 && page ? page - 1 : page))
    } catch (e) { setError(message(e)) }
    finally { setBusy(false) }
  }

  return <>
    <div className="admin-row">
      <h1>글 관리 {result && <small>{result.totalElements}</small>}</h1>
      <a className="primary-button" href="/admin/write">＋ 새 글 쓰기</a>
    </div>
    <nav className="filters" aria-label="발행 상태">
      {Object.entries({ '': '전체', ...statuses }).map(([value, label]) =>
        <a key={value} aria-current={status === value ? 'page' : undefined} href={url(value)}>{label}</a>)}
    </nav>
    {error && <p role="alert">{error} <a className="text-link" href={location.href}>다시 시도</a></p>}
    {!result && !error && <p role="status">글을 불러오는 중입니다.</p>}
    {result && !result.content.length && <div className="panel empty">이 목록에 글이 없습니다. <a className="text-link" href="/admin/write">글 쓰기 →</a></div>}
    {result?.content.map(post => {
      const edit = `/admin/posts/${post.id}/edit`
      return <article key={post.id} className="admin-row post-row">
        <div>
          <div className="post-meta"><span className={'badge ' + post.status}>{statuses[post.status]}</span>
            <PostDate date={post.updatedAt} /> · 조회 {post.readCount}</div>
          <h2><a href={edit}>{post.title || '제목 없는 글'}</a></h2>
        </div>
        <div className="tools">
          {post.slug && <a href={'/posts/' + encodeURIComponent(post.slug)}>보기 ↗</a>}
          <a href={edit}>{post.status === 'DRAFT' ? '발행 설정' : '수정'}</a>
          <button className="danger" disabled={busy} onClick={() => void remove(post)}>삭제</button>
        </div>
      </article>
    })}
    {result && (page > 0 || result.totalPages > 1) && <nav className="pagination">
      {page > 0 && <a href={url(status, page - 1)}>← 이전</a>}
      <span>{page + 1} / {result.totalPages}</span>
      {page + 1 < result.totalPages && <a href={url(status, page + 1)}>다음 →</a>}
    </nav>}
  </>
}

export function SessionDialog() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => onExpired(() => setOpen(true)), [])
  useEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])
  if (!open) return null
  return <dialog ref={dialog} className="admin relogin" aria-label="다시 로그인"
    onCancel={event => event.preventDefault()}>
    <Login resume={() => setOpen(false)} />
  </dialog>
}

export function AdminPage({ path }: { path: string }) {
  const [authenticated] = useState(signedIn)
  const id = /^\/admin\/posts\/(\d+)\/edit$/.exec(path)?.[1]
  const skills = path === '/admin/skills'
  const settings = path === '/admin/settings'
  usePageTitle('블로그 관리')
  return <main className="container admin" id="main">
    {!authenticated ? <Login /> : <>
      <nav className="admin-nav" aria-label="관리 메뉴">
        <a href="/admin/posts" aria-current={!settings && !skills ? 'page' : undefined}>글 관리</a>
        <a href="/admin/settings" aria-current={settings ? 'page' : undefined}>블로그 설정</a>
        <a href="/admin/skills" aria-current={skills ? 'page' : undefined}>스킬 도감</a>
      </nav>
      {skills ? <Skills /> : settings ? <Settings /> : path === '/admin/write' || id ? <Editor id={id} /> : <PostManager />}
    </>}
  </main>
}
