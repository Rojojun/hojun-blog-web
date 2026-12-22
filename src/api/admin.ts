import { api, ApiError, jsonBody } from './client'

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number }
const key = 'blog.admin'
const expired = 'blog:expired'
let refreshing: Promise<Tokens> | undefined

function session(): Tokens | null {
  const data = sessionStorage.getItem(key)
  return data ? JSON.parse(data) : null
}

export function signedIn() {
  return typeof window !== 'undefined' && Boolean(session()?.accessToken)
}

export function onExpired(callback: () => void) {
  window.addEventListener(expired, callback)
  return () => window.removeEventListener(expired, callback)
}

function store(tokens: Tokens) {
  sessionStorage.setItem(key, JSON.stringify(tokens))
  return tokens
}

export async function login(email: string, password: string) {
  store(await api<Tokens>('/auth/login', jsonBody('POST', { email, password })))
}

function expire() {
  sessionStorage.removeItem(key)
  window.dispatchEvent(new Event(expired))
}

function refresh(previous: Tokens) {
  if (!refreshing) {
    refreshing = api<Tokens>('/auth/refresh', jsonBody('POST', { refreshToken: previous.refreshToken }))
      .then(tokens => {
        if (session()?.refreshToken !== previous.refreshToken) throw new Error('로그인 상태가 변경되었습니다.')
        return store(tokens)
      })
      .catch(error => {
        if (error instanceof ApiError && [400, 401, 403].includes(error.status) &&
            session()?.refreshToken === previous.refreshToken) expire()
        throw error
      })
      .finally(() => { refreshing = undefined })
  }
  return refreshing
}

export async function adminApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const current = session()
  if (!current) throw new ApiError(401, '로그인이 필요합니다.')
  function send(tokens: Tokens) {
    const headers = new Headers(init.headers)
    headers.set('Authorization', 'Bearer ' + tokens.accessToken)
    return api<T>(path, { ...init, headers })
  }
  try {
    return await send(current)
  } catch (error) {
    const latest = session()
    if (!(error instanceof ApiError) || error.status !== 401 || !latest) throw error
    const next = latest.accessToken === current.accessToken ? await refresh(latest) : latest
    return send(next)
  }
}

export async function logout() {
  try {
    await adminApi('/auth/logout', { method: 'POST' })
  } finally {
    sessionStorage.removeItem(key)
  }
}

export function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return '로그인이 만료됐습니다. 다시 로그인한 뒤 시도해 주세요.'
    if (error.status === 403) return '관리자 권한이 필요합니다.'
    if (error.status === 404) return '요청한 항목을 찾을 수 없습니다.'
    return error.message
  }
  return '서버와 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'
}

export const statuses = { PUBLISHED: '공개', UNLISTED: '링크 공개', DRAFT: '초안' }
export type Status = keyof typeof statuses
export type AdminPost = {
  id: number
  title: string
  subtitle: string | null
  content: string
  status: Status
  slug: string | null
  coverImageUrl: string | null
  tags?: string[] | null
  readCount: number
  updatedAt: string
}
export type AdminPage = { content: AdminPost[]; totalElements: number; totalPages: number }

export async function uploadImage(file: File) {
  const data = new FormData()
  data.append('file', file)
  const image = await adminApi<{ url: string }>('/admin/uploads/images', { method: 'POST', body: data })
  return image.url
}

export async function deletePost(post: { id: number; title: string }) {
  if (!window.confirm(`‘${post.title || '제목 없는 글'}’ 글을 삭제할까요? 삭제 후 목록에서 사라집니다.`)) return false
  await adminApi<void>(`/admin/posts/${post.id}`, { method: 'DELETE' })
  return true
}
