import { useEffect, useRef, useState, type FormEvent } from 'react'
import { adminApi, message, statuses, type AdminPost } from '../../api/admin'
import { jsonBody } from '../../api/client'
import { PostContent } from '../../components/posts/PostContent'
import { ImageField, Upload } from './Images'

export function Editor({ id }: { id?: string }) {
  const [original, setOriginal] = useState<AdminPost>()
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [content, setContent] = useState('')
  const [cover, setCover] = useState('')
  const [slug, setSlug] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tag, setTag] = useState('')
  const [visibility, setVisibility] = useState('PUBLISHED')
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [tagError, setTagError] = useState(false)
  const body = useRef<HTMLTextAreaElement>(null)
  const dirty = useRef(false)
  const saved = useRef(false)
  const [savedAt, setSavedAt] = useState<Date>()
  const draft = original?.status === 'DRAFT'
  const editing = Boolean(original && !draft)

  useEffect(() => {
    if (!id || saved.current) return
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      const post = await adminApi<AdminPost>('/admin/posts/' + id, { signal })
      if (signal.aborted) return
      if (post.tags) setTags(post.tags)
      else setTagError(true)
      setTitle(post.title)
      setSubtitle(post.subtitle || '')
      setContent(post.content)
      setCover(post.coverImageUrl || '')
      setSlug(post.slug || '')
      setOriginal(post)
    }
    load().catch(e => { if (!signal.aborted) setError(message(e)) })
    return () => controller.abort()
  }, [id])

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (dirty.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  function insert(prefix: string, suffix = '', fallback = '') {
    const field = body.current
    if (!field) return
    const { selectionStart: start, selectionEnd: end } = field
    const selected = content.slice(start, end) || fallback
    const next = prefix + selected + suffix
    setContent(content.slice(0, start) + next + content.slice(end))
    dirty.current = true
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(start + prefix.length, start + prefix.length + selected.length)
    })
  }

  function pendingTags() {
    return Array.from(new Set([...tags, tag.trim()].filter(Boolean)))
  }

  function fields() {
    return { title, subtitle: subtitle || null, content, coverImageUrl: cover || null, ...(tagError ? {} : { tags: pendingTags() }) }
  }

  async function storeDraft() {
    const post = await adminApi<AdminPost>(original ? `/admin/posts/${original.id}/draft` : '/admin/posts/drafts',
      jsonBody(original ? 'PUT' : 'POST', fields()))
    saved.current = true
    dirty.current = false
    // 새로고침하거나 다시 저장해도 같은 초안을 이어 쓰도록 주소를 바꾼다.
    if (!original) history.replaceState(null, '', `/admin/posts/${post.id}/edit`)
    if (post.tags) setTags(post.tags)
    setTag('')
    setOriginal(post)
    setSavedAt(new Date())
    return post
  }

  async function saveDraft() {
    if (!title.trim() && !content.trim()) {
      setError('제목이나 본문을 입력한 뒤 임시저장해 주세요.')
      return
    }
    setBusy(true)
    setError('')
    try { await storeDraft() }
    catch (e) { setError(message(e)) }
    finally { setBusy(false) }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() || !content.trim()) {
      setError('제목과 본문이 모두 필요합니다.')
      return
    }
    if (content.length > 10000) {
      setError('본문은 이미지 주소와 마크다운을 포함해 10,000자까지 발행할 수 있습니다.')
      return
    }
    const publication = { slug: slug.trim() || null }
    setBusy(true)
    setError('')
    try {
      let post: AdminPost
      if (draft) {
        const { id: draftId } = await storeDraft()
        post = await adminApi(`/admin/posts/${draftId}/publish`, jsonBody('POST', { ...publication, visibility }))
      } else if (editing) {
        post = await adminApi('/admin/posts/' + id, jsonBody('PUT', fields()))
      } else {
        post = await adminApi('/admin/posts', jsonBody('POST', { ...fields(), ...publication }))
      }
      dirty.current = false
      location.replace(post.slug ? '/posts/' + encodeURIComponent(post.slug) : '/admin/posts')
    } catch (e) { setError(message(e)); setBusy(false) }
  }

  if (id && !original) return error ? <p role="alert">{error} <a href={location.href}>다시 시도</a></p> : <p>글을 불러오는 중입니다.</p>
  return <form onSubmit={save} onChange={() => { dirty.current = true }}
    onKeyDown={event => {
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type === 'text') {
        event.preventDefault()
      }
    }}>
    <div className="admin-row">
      <h1>{draft ? '초안 쓰기' : editing ? '글 수정' : '새 글 쓰기'}</h1>
      <div className="tools">
        {savedAt && <small role="status">{savedAt.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}에 임시저장됨</small>}
        <a href="/admin/posts">목록</a>
        {!editing && <button type="button" disabled={busy || uploading} onClick={() => void saveDraft()}>임시저장</button>}
        <button className="primary-button" disabled={busy || uploading}>{busy ? '저장 중…' : editing ? '수정 저장' : visibility === 'UNLISTED' ? '링크 공개로 발행' : '공개 발행'}</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={busy || uploading} className="editor-grid">
      <section className="panel writing">
        <input className="write-title" aria-label="제목" value={title} maxLength={100} onChange={e => setTitle(e.target.value)} placeholder="제목을 입력하세요" />
        <input aria-label="부제목" value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="부제목 (선택)" />
        <div className="toolbar tools">
          {!preview && <>
            <button type="button" aria-label="소제목" onClick={() => insert('## ', '', '소제목')}>H2</button>
            <button type="button" aria-label="굵게" onClick={() => insert('**', '**', '강조')}><b>B</b></button>
            <button type="button" aria-label="코드 블록" onClick={() => insert('\n```\n', '\n```\n', 'code')}>{'</>'}</button>
            <button type="button" onClick={() => insert('[', '](https://)', '링크')}>링크</button>
            <Upload multiple onBusy={setUploading} onUpload={urls => insert('\n' + urls.map(url => `![](${url})`).join('\n\n') + '\n')} />
          </>}
          <button type="button" className="preview-toggle" onClick={() => setPreview(!preview)}>{preview ? '마크다운' : '미리보기'}</button>
        </div>
        {preview ? <div className="prose"><PostContent content={content} /></div> :
          <textarea ref={body} aria-label="본문" value={content} rows={18} onChange={e => setContent(e.target.value)} placeholder="마크다운으로 이야기를 시작하세요." />}
        <small aria-live="polite">{content.length.toLocaleString()} / 10,000자{content.length > 10000 && ' · 본문 길이를 줄여 주세요.'}</small>
      </section>
      <aside className="panel publish">
        <h2>발행 설정</h2>
        {draft ? <>
          <p>발행하면 지금 화면의 내용이 저장되고 공개됩니다. 글 주소와 공개 범위는 임시저장되지 않으니 발행할 때 정해 주세요.</p>
          <label>공개 범위<select value={visibility} onChange={e => setVisibility(e.target.value)}>
            <option value="PUBLISHED">전체 공개</option><option value="UNLISTED">링크가 있는 사람만</option>
          </select></label>
        </> : <p>{original ? statuses[original.status] : '발행하면 즉시 전체 공개됩니다.'}</p>}
        <label>글 주소<input readOnly={editing} value={slug} onChange={e => setSlug(e.target.value)} maxLength={255} placeholder="제목에서 자동 생성" /></label>
        {tagError ? <p>태그를 읽지 못해 기존 태그를 유지합니다.</p> : <div>
          <label>태그<input value={tag} placeholder="입력 후 Enter" onChange={e => setTag(e.target.value)}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || !['Enter', ','].includes(e.key)) return
              e.preventDefault()
              setTags(pendingTags())
              setTag('')
            }} /></label>
          <div className="tools tags">{tags.map(t => <button key={t} type="button" onClick={() => {
            setTags(tags.filter(name => name !== t)); dirty.current = true
          }}>{t} ×</button>)}</div>
        </div>}
        <ImageField label="커버 이미지" value={cover} onBusy={setUploading} change={url => { setCover(url); dirty.current = true }} />
        <small>JPEG · PNG · GIF · 파일당 최대 10MB</small>
      </aside>
    </fieldset>
  </form>
}
