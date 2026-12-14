import { signedIn } from '../../api/admin'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { createReply, deleteReply, editReply, getReplies } from '../../api/posts'
import type { Reply } from '../../model/Posts'
import { PostDate } from './RecentPosts'

type Action = { kind: 'reply' | 'edit' | 'delete'; target: Reply }

export function PostReplies({ postId, onCountChange }: { postId: number; onCountChange: (count: number) => void }) {
  const admin = signedIn()
  const [items, setItems] = useState<Reply[]>([])
  const [total, setTotal] = useState<number>()
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [action, setAction] = useState<Action>()
  const [formVersion, setFormVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getReplies(postId, page, controller.signal)
      .then(({ content, totalElements }) => {
        if (content.length === 0 && page > 0) {
          setPage(page - 1)
          return
        }
        setItems(content)
        setTotal(totalElements)
        onCountChange(totalElements)
        setFailed(false)
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [postId, page, revision, onCountChange])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const password = String(data.get('password') ?? '')
    const content = String(data.get('content') ?? '')
    setBusy(true)
    setFeedback('')
    try {
      if (action?.kind === 'edit') await editReply(action.target.id, password, content)
      else if (action?.kind === 'delete') await deleteReply(action.target.id, password)
      else {
        await createReply(postId, { parentId: action?.target.id ?? null, authorName: admin ? '작성자' : String(data.get('name')), password, content })
        setPage(Math.floor((total ?? 0) / 20))
      }
      setAction(undefined)
      setFormVersion((value) => value + 1)
      setRevision((value) => value + 1)
    } catch (failure) {
      setFeedback(failure instanceof ApiError ? failure.message : '댓글 요청에 실패했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="reply-section">
      <h2>댓글</h2>
      {failed && <p role="alert">댓글을 불러오지 못했습니다. <button type="button" onClick={() => setRevision((value) => value + 1)}>다시 시도</button></p>}
      {!failed && total === undefined && <p role="status">댓글을 불러오는 중입니다.</p>}
      {total === 0 && <p>첫 댓글을 남겨 보세요.</p>}
      <ul className="reply-list">
        {items.map((reply) => (
          <li key={reply.id} className={reply.parentId === null ? undefined : 'nested-reply'}>
            <div className="post-meta"><strong>{reply.authorName}</strong>{reply.isAuthor && <span>글쓴이</span>}<PostDate date={reply.createdAt} /></div>
            <p>{reply.content}</p>
            <div className="reply-actions">
              {reply.parentId === null && (
                <button type="button" disabled={busy} onClick={() => { setAction({ kind: 'reply', target: reply }); setFeedback('') }}>답글</button>
              )}
              {(admin || !reply.isAuthor) && (
                <>
                  <button type="button" disabled={busy} onClick={() => { setAction({ kind: 'edit', target: reply }); setFeedback('') }}>수정</button>
                  <button type="button" disabled={busy} onClick={() => { setAction({ kind: 'delete', target: reply }); setFeedback('') }}>삭제</button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {total !== undefined && total > 20 && (
        <nav className="pagination" aria-label="댓글 페이지">
          <button type="button" disabled={page === 0 || busy} onClick={() => setPage(page - 1)}>← 이전</button>
          <span>{page + 1} / {Math.ceil(total / 20)}</span>
          <button type="button" disabled={(page + 1) * 20 >= total || busy} onClick={() => setPage(page + 1)}>다음 →</button>
        </nav>
      )}
      <form className="reply-form" key={`${formVersion}:${action?.kind}:${action?.target.id}`} onSubmit={(event) => void submit(event)}>
        {action && <p><strong>{action.target.authorName}</strong> {action.kind === 'reply' ? '님에게 답글' : action.kind === 'edit' ? '님의 댓글 수정' : '님의 댓글 삭제'}</p>}
        {admin ? <p>블로그 관리자로 참여 중</p> : <div className="reply-fields">
          {(!action || action.kind === 'reply') && <label>이름<input name="name" required maxLength={80} /></label>}
          <label>댓글 비밀번호<input name="password" type="password" required autoComplete="off" /></label>
        </div>}
        {action?.kind !== 'delete' && <label>내용<textarea name="content" rows={4} required maxLength={2000} defaultValue={action?.kind === 'edit' ? action.target.content : ''} /></label>}
        <div className="reply-actions">
          <button className="primary-button" type="submit" disabled={busy}>
            {action?.kind === 'delete' ? '삭제 확인' : action?.kind === 'edit' ? '수정 저장' : '댓글 남기기'}
          </button>
          {action && <button type="button" disabled={busy} onClick={() => { setAction(undefined); setFeedback('') }}>취소</button>}
        </div>
        {feedback && <p className="feedback" role="alert">{feedback}</p>}
      </form>
    </div>
  )
}
