import './App.css'
import { AdminPage, SessionDialog } from './pages/admin/AdminPage'
import AppLayout from './components/layout/AppLayout'
import { AboutPage } from './pages/AboutPage'
import { ArticlePage } from './pages/ArticlePage'
import { HomePage } from './pages/HomePage'

export default function App() {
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
    <AppLayout>
      {/^\/admin(?:\/(?:login|posts|write|settings|skills|posts\/\d+\/edit))?$/.test(path) ? <AdminPage path={path} /> :
      path === '/' ? <HomePage /> : path === '/about' ? <AboutPage /> : slug ? <ArticlePage slug={slug} /> : (
        <main className="reading page-state" id="main">
          <h1>페이지를 찾을 수 없습니다.</h1>
          <a className="text-link" href="/">글 목록으로</a>
        </main>
      )}
      <SessionDialog />
    </AppLayout>
  )
}
