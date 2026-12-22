import type { PostDetail, PostPage, Profile } from './model/Posts'

export type InitialData = {
  profile?: Profile | null
  page?: PostPage
  post?: PostDetail
}
