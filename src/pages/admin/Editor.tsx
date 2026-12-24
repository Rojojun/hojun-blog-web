import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { adminApi, message, statuses, type AdminPost } from '../../api/admin'
import { ApiError, jsonBody } from '../../api/client'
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
  // 화면이 바뀐 횟수와 저장된 시점의 횟수를 비교해, 저장하는 동안 쓴 내용도 놓치지 않는다.
  const [changes, setChanges] = useState(0)
  const [stored, setStored] = useState(0)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<Date>()
  const [autosave, setAutosave] = useState<'on' | 'retry' | 'off'>('on')
  const draftRef = useRef<{ id: number; updatedAt: string }>(undefined)
  const inflight = useRef<Promise<void>>(undefined)
  const leaving = useRef(false)
  const dirty = changes !== stored
  const editing = Boolean(original && original.status !== 'DRAFT')

  useEffect(() => {
    if (!id || draftRef.current) return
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
      if (post.status === 'DRAFT') draftRef.current = post
      setOriginal(post)
    }
    load().catch(e => { if (!signal.aborted) setError(message(e)) })
    return () => controller.abort()
  }, [id])

  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      if (!leaving.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const canAutosave = dirty && !editing && !saving && !busy && autosave !== 'off' && Boolean(title.trim() || content.trim())
  const runAutosave = useEffectEvent(() => { void storeDraft(tags).catch(() => undefined) })
  useEffect(() => {
    if (!canAutosave) return
    const timer = setTimeout(runAutosave, autosave === 'retry' ? 30_000 : 5_000)
    // 다른 탭이나 앱으로 옮길 때는 기다리지 않고 저장한다.
    function hide() { if (document.visibilityState === 'hidden') runAutosave() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [canAutosave, autosave])

  function touch() {
    setChanges(count => count + 1)
  }

  function insert(prefix: string, suffix = '', fallback = '') {
    const field = body.current
    if (!field) return
    const { selectionStart: start, selectionEnd: end } = field
    const selected = content.slice(start, end) || fallback
    const next = prefix + selected + suffix
    setContent(content.slice(0, start) + next + content.slice(end))
    touch()
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(start + prefix.length, start + prefix.length + selected.length)
    })
  }

  function pendingTags() {
    return Array.from(new Set([...tags, tag.trim()].filter(Boolean)))
  }

  function fields(names: string[]) {
    return { title, subtitle: subtitle || null, content, coverImageUrl: cover || null, ...(tagError ? {} : { tags: names }) }
  }

  function commitTags() {
    const names = pendingTags()
    setTags(names)
    setTag('')
    return names
  }

  async function sendDraft(names: string[], overwrite: boolean) {
    const target = draftRef.current
    const body = { ...fields(names), ...(target && !overwrite ? { expectedUpdatedAt: target.updatedAt } : {}) }
    setSaving(true)
    try {
      const post = await adminApi<AdminPost>(target ? `/admin/posts/${target.id}/draft` : '/admin/posts/drafts',
        jsonBody(target ? 'PUT' : 'POST', body))
      draftRef.current = post
      // 새로고침해도 같은 초안을 이어 쓰도록 주소를 바꾼다.
      if (!target) history.replaceState(null, '', `/admin/posts/${post.id}/edit`)
      setStored(changes)
      setSavedAt(new Date())
      setAutosave('on')
    } catch (e) {
      // 충돌·삭제·발행된 글은 다시 보내도 실패하므로 자동 저장을 멈춘다.
      const stop = e instanceof ApiError && [400, 403, 404, 409].includes(e.status)
      setAutosave(stop ? 'off' : 'retry')
      if (stop) setError(message(e) + ' 자동 저장을 멈췄습니다.')
      throw e
    } finally { setSaving(false) }
  }

  // 새 글에서 요청이 겹쳐 초안이 두 개 생기지 않도록 앞선 저장이 끝난 뒤 보낸다.
  function storeDraft(names: string[], overwrite = false) {
    const request = (inflight.current ?? Promise.resolve()).catch(() => undefined).then(() => sendDraft(names, overwrite))
    inflight.current = request
    return request
  }

  async function storeOrConfirm() {
    const names = commitTags()
    try { await storeDraft(names) }
    catch (e) {
      if (!(e instanceof ApiError && e.status === 409) ||
          !window.confirm('다른 탭이나 기기에서 이 초안을 먼저 수정했습니다. 지금 화면의 내용으로 덮어쓸까요?')) throw e
      setError('')
      await storeDraft(names, true)
    }
  }

  async function saveDraft() {
    if (!title.trim() && !content.trim()) {
      setError('제목이나 본문을 입력한 뒤 임시저장해 주세요.')
      return
    }
    setError('')
    try { await storeOrConfirm() }
    catch (e) { setError(message(e)) }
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
    setBusy(true)
    setError('')
    try {
      let post: AdminPost
      if (editing) {
        post = await adminApi('/admin/posts/' + id, jsonBody('PUT', fields(commitTags())))
      } else {
        await storeOrConfirm()
        post = await adminApi(`/admin/posts/${draftRef.current?.id}/publish`, jsonBody('POST', { slug: slug.trim() || null, visibility }))
      }
      leaving.current = true
      location.replace(post.slug ? '/posts/' + encodeURIComponent(post.slug) : '/admin/posts')
    } catch (e) { setError(message(e)); setBusy(false) }
  }

  const time = savedAt?.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
  const saveState = editing ? '' : saving ? '저장 중…' : autosave === 'off' ? '자동 저장 멈춤' :
    autosave === 'retry' ? '저장 실패 · 곧 다시 시도' : dirty ? '저장 안 된 변경 있음' : time ? `${time} 저장됨` : '자동 저장 켜짐'

  if (id && !original) return error ? <p role="alert">{error} <a href={location.href}>다시 시도</a></p> : <p>글을 불러오는 중입니다.</p>
  return <form onSubmit={save} onChange={touch}
    onKeyDown={event => {
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type === 'text') {
        event.preventDefault()
      }
    }}>
    <div className="admin-row">
      <h1>{editing ? '글 수정' : '글쓰기'}</h1>
      <div className="tools">
        {saveState && <small className="save-state" aria-live={autosave === 'on' ? 'off' : 'polite'}>{saveState}</small>}
        <a href="/admin/posts">목록</a>
        {!editing && <button type="button" disabled={busy || uploading || saving} onClick={() => void saveDraft()}>임시저장</button>}
        <button className="primary-button" disabled={busy || uploading}>{busy ? (editing ? '저장 중…' : '발행 중…') : editing ? '수정 저장' : visibility === 'UNLISTED' ? '링크 공개로 발행' : '공개 발행'}</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={busy || uploading} className="editor-grid">
      <section className="panel writing">
        <input className="write-title" aria-label="제목" value={title} maxLength={100} onChange={e => setTitle(e.target.value)} placeholder="제목을 입력하세요" />
        <input aria-label="부제목" value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="부제목 (선택)" />
        <div className="toolbar tools">
          {!preview && <>
            <button type="button" title="소제목" aria-label="소제목" onClick={() => insert('## ', '', '소제목')}>H2</button>
            <button type="button" title="굵게" aria-label="굵게" onClick={() => insert('**', '**', '강조')}><b>B</b></button>
            <button type="button" title="코드 블록" aria-label="코드 블록" onClick={() => insert('\n```\n', '\n```\n', 'code')}>{'</>'}</button>
            <button type="button" onClick={() => insert('[', '](https://)', '링크')}>링크</button>
            <Upload multiple onBusy={setUploading} onUpload={urls => insert('\n' + urls.map(url => `![](${url})`).join('\n\n') + '\n')} />
          </>}
          <button type="button" className="preview-toggle" aria-pressed={preview} onClick={() => setPreview(!preview)}>미리보기</button>
        </div>
        {preview ? <div className="prose"><PostContent content={content} /></div> :
          <textarea ref={body} aria-label="본문" value={content} rows={18} onChange={e => setContent(e.target.value)} placeholder="마크다운으로 이야기를 시작하세요." />}
        <small aria-live="polite">{content.length.toLocaleString()} / 10,000자{content.length > 10000 && ' · 본문 길이를 줄여 주세요.'}</small>
      </section>
      <aside className="panel publish">
        <h2>발행 설정</h2>
        {original && editing ? <p>{statuses[original.status]}</p> : <>
          <p>쓰는 동안 초안으로 자동 저장됩니다. 글 주소와 공개 범위는 저장되지 않으니 발행할 때 정해 주세요.</p>
          <label>공개 범위<select value={visibility} onChange={e => setVisibility(e.target.value)}>
            <option value="PUBLISHED">전체 공개</option><option value="UNLISTED">링크가 있는 사람만</option>
          </select></label>
        </>}
        <label>글 주소<input readOnly={editing} value={slug} onChange={e => setSlug(e.target.value)} maxLength={255} placeholder="제목에서 자동 생성" /></label>
        {tagError ? <p>태그를 읽지 못해 기존 태그를 유지합니다.</p> : <div>
          <label>태그<input value={tag} placeholder="입력 후 Enter" onChange={e => setTag(e.target.value)}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || !['Enter', ','].includes(e.key)) return
              e.preventDefault()
              commitTags()
              touch()
            }} /></label>
          <div className="tools tags">{tags.map(t => <button key={t} type="button" onClick={() => {
            setTags(tags.filter(name => name !== t)); touch()
          }}>{t} ×</button>)}</div>
        </div>}
        <ImageField label="커버 이미지" value={cover} onBusy={setUploading} change={url => { setCover(url); touch() }} />
        <small>JPEG · PNG · GIF · 파일당 최대 10MB</small>
      </aside>
    </fieldset>
  </form>
}
