export type PostSummary = {
  id: number
  slug: string
  title: string
  subtitle: string | null
  coverImageUrl: string | null
  tags: string[]
  clapCount: number
  responseCount: number
  publishedAt: string
}

export type PostDetail = PostSummary & {
  content: string
  contentFormat: string
  indexable: boolean
  viewCount: number
  updatedAt: string
}

export type PostPage = {
  content: PostSummary[]
  years: number[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  hasNext: boolean
}

export type Profile = {
  siteName: string | null
  logoText: string | null
  logoUrl: string | null
  name: string
  homeTitle: string | null
  homeDescription: string | null
  headline: string | null
  bio: string | null
  avatarUrl: string | null
  socialLinks: Record<string, string>
}

export type Tag = { name: string; postCount: number }

export type Reply = {
  id: number
  postId: number
  parentId: number | null
  authorName: string
  isAuthor: boolean
  content: string
  createdAt: string
}
