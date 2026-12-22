import './App.css'
import type { InitialData } from './initial'
import { AdminPage, SessionDialog } from './pages/admin/AdminPage'
import AppLayout from './components/layout/AppLayout'
import { AboutPage } from './pages/AboutPage'
import { ArticlePage } from './pages/ArticlePage'
import { CookiesPage } from './pages/CookiesPage'
import { HomePage } from './pages/HomePage'

export default function App({ initial }: { initial: InitialData }) {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  const match = /^\/posts\/([^/]+)$/.exec(path)
  let slug: string | undefined
  if (match) {
    try {
      slug = decodeURIComponent(match[1])
    } catch {
      slug = undefined
    }
  }

  return (
    <AppLayout path={path} initialProfile={initial.profile}>
      {/^\/admin(?:\/(?:login|posts|write|settings|skills|posts\/\d+\/edit))?$/.test(path) ? <AdminPage path={path} /> :
      path === '/' ? <HomePage searchParams={window.location.search} initialPage={initial.page} /> : path === '/about' ? <AboutPage /> : path === '/cookies' ? <CookiesPage /> : slug ? <ArticlePage slug={slug} initialPost={initial.post} /> : (
        <main className="reading page-state" id="main">
          <h1>페이지를 찾을 수 없습니다.</h1>
          <a className="text-link" href="/">글 목록으로</a>
        </main>
      )}
      <SessionDialog />
    </AppLayout>
  )
}
