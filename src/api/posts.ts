import { adminApi, signedIn } from './admin'
import type { PostDetail, PostPage, Profile, Reply, Tag } from '../model/Posts'
import { api, jsonBody } from './client'

export const getPosts = (params: URLSearchParams, signal?: AbortSignal) =>
  api<PostPage>(`/posts?${params}`, { signal })

export const getPost = (slug: string, signal?: AbortSignal) =>
  api<PostDetail>(`/posts/${encodeURIComponent(slug)}`, { signal })

export const getProfile = (signal?: AbortSignal) => api<Profile>('/profile', { signal })
export const getTags = (signal?: AbortSignal) => api<{ tags: Tag[] }>('/tags', { signal })

export const addClaps = (postId: number) =>
  api<{ postId: number; totalClaps: number }>(`/posts/${postId}/claps`, jsonBody('POST', { count: 1 }))

export const getReplies = (postId: number, page: number, signal?: AbortSignal) =>
  api<{ content: Reply[]; totalElements: number }>(`/posts/${postId}/responses?page=${page}&size=20`, { signal })

function replyRequest<T>(path: string, init: RequestInit) {
  return signedIn() ? adminApi<T>(path, init) : api<T>(path, init)
}

export const createReply = (
  postId: number,
  input: { parentId: number | null; authorName: string; password: string; content: string },
) => replyRequest<Reply>(`/posts/${postId}/responses`, jsonBody('POST', input))

export const editReply = (id: number, password: string, content: string) =>
  replyRequest<Reply>(`/responses/${id}`, jsonBody('PATCH', { password, content }))

export const deleteReply = (id: number, password: string) =>
  replyRequest<void>(`/responses/${id}`, jsonBody('DELETE', { password }))
