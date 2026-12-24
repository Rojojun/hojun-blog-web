import { usePageTitle } from '../components/layout/profile'
import { useCallback, useEffect, useState } from 'react'
import { PostContent } from '../components/posts/PostContent'
import { deletePost, message, signedIn } from '../api/admin'
import { ApiError, mediaUrl } from '../api/client'
import { addClaps, getPost } from '../api/posts'
import { PostDate } from '../components/posts/RecentPosts'
import { PostReplies } from '../components/posts/PostReplies'
import type { PostDetail } from '../model/Posts'

export function ArticlePage({ slug, initialPost }: { slug: string; initialPost?: PostDetail }) {
  const [post, setPost] = useState<PostDetail | undefined>(initialPost)
  usePageTitle(post?.title)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [clapping, setClapping] = useState(false)
  const [showReplies, setShowReplies] = useState(false)

  useEffect(() => {
    if (initialPost) return
    const controller = new AbortController()
    getPost(slug, controller.signal).then(setPost).catch((failure: unknown) => {
      if (controller.signal.aborted) return
      setError(failure instanceof ApiError && failure.status === 404
        ? '글을 찾을 수 없습니다.' : '글을 불러오지 못했습니다.')
    })
    return () => controller.abort()
  }, [slug, initialPost])

  const updateReplyCount = useCallback((responseCount: number) => {
    setPost((previous) => previous && { ...previous, responseCount })
  }, [])

  async function clap(postId: number) {
    setClapping(true)
    setActionError('')
    try {
      const { totalClaps } = await addClaps(postId)
      setPost((previous) => previous && { ...previous, clapCount: totalClaps })
    } catch (failure) {
      setActionError(failure instanceof ApiError ? failure.message : '박수를 보내지 못했습니다.')
    } finally {
      setClapping(false)
    }
  }

  return (
    <main className="reading article" id="main">
      <a className="back-link" href="/">← 글 목록</a>
      {error && <h1 role="alert">{error}</h1>}
      {!post && !error && <p className="state" role="status">글을 불러오는 중입니다.</p>}
      {post && (
        <article>
          {signedIn() && <div className="tools author-tools">
            <a href={`/admin/posts/${post.id}/edit`}>글 수정</a>
            <button type="button" className="danger" onClick={() => void deletePost(post).then(deleted => {
              if (deleted) location.replace('/admin/posts')
            }).catch(e => window.alert(message(e)))}>삭제</button>
          </div>}
          <header className="article-header">
            <div className="post-meta"><PostDate date={post.publishedAt} /></div>
            <h1>{post.title}</h1>
            {post.subtitle && <p className="article-subtitle">{post.subtitle}</p>}
            {post.tags.length > 0 && (
              <nav className="tag-list" aria-label="이 글의 태그">
                {post.tags.map((tag) => <a key={tag} href={`/?tag=${encodeURIComponent(tag)}#posts`}>{tag}</a>)}
              </nav>
            )}
          </header>
          {post.coverImageUrl && <img className="article-cover" src={mediaUrl(post.coverImageUrl)} alt="" />}
          <div className="prose">
            {post.contentFormat === 'MARKDOWN' ? (
              <PostContent content={post.content} />
            ) : <p className="profile-bio">{post.content}</p>}
          </div>
          <div className="article-actions">
            <button type="button" disabled={clapping} onClick={() => void clap(post.id)}>박수 <strong aria-live="polite">{post.clapCount}</strong></button>
            <button type="button" aria-expanded={showReplies} aria-controls="replies" onClick={() => setShowReplies(!showReplies)}>
              댓글 <strong>{post.responseCount}</strong>
            </button>
          </div>
          {actionError && <p className="feedback" role="alert">{actionError}</p>}
          <section id="replies" hidden={!showReplies} aria-label="댓글">
            {showReplies && <PostReplies postId={post.id} onCountChange={updateReplyCount} />}
          </section>
        </article>
      )}
    </main>
  )
}
