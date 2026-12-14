import { mediaUrl } from '../../api/client'
import type { PostSummary } from '../../model/Posts'

const formatter = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' })

export function PostDate({ date }: { date: string }) {
  return <time dateTime={date}>{formatter.format(new Date(date))}</time>
}

const yearFormat = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Seoul' })
const dayFormat = new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul' })

export function RecentPosts({ posts, timeline }: { posts: PostSummary[]; timeline: boolean }) {
  if (timeline) {
    const groups = new Map<string, PostSummary[]>()
    for (const post of posts) {
      const year = yearFormat.format(new Date(post.publishedAt))
      const entries = groups.get(year) ?? []
      entries.push(post)
      groups.set(year, entries)
    }
    return Array.from(groups, ([year, entries]) => (
      <section className="year-group" key={year}>
        <h3>{year}</h3>
        <ul className="post-list">
          {entries.map((post) => (
            <li key={post.id}>
              <a href={`/posts/${encodeURIComponent(post.slug)}`}>
                <time dateTime={post.publishedAt}>{dayFormat.format(new Date(post.publishedAt))}</time>
                <strong>{post.title}</strong>
              </a>
            </li>
          ))}
        </ul>
      </section>
    ))
  }

  return (
    <ul className="post-list">
      {posts.map((post) => (
        <li key={post.id}>
          <a className={post.coverImageUrl ? 'post-item with-cover' : 'post-item'} href={`/posts/${encodeURIComponent(post.slug)}`}>
            <div className="post-copy">
              <div className="post-meta">
                <PostDate date={post.publishedAt} />
                {post.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}
              </div>
              <h3>{post.title}</h3>
              {post.subtitle && <p>{post.subtitle}</p>}
            </div>
            {post.coverImageUrl && <img src={mediaUrl(post.coverImageUrl)} alt="" loading="lazy" width="128" height="84" />}
            <span className="post-arrow" aria-hidden="true">↗</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
