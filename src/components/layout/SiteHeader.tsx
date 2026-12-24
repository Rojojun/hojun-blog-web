import { SiteLogo } from './SiteLogo'
import { logout, signedIn } from '../../api/admin'

async function signOut() {
  try { await logout() }
  catch { window.alert('이 탭에서 로그아웃했습니다. 서버의 세션 종료는 확인하지 못했습니다.') }
  location.replace('/')
}

export function SiteHeader({ path }: { path: string }) {
  const admin = signedIn()
  const about = path === '/about'

  return (
    <header className={admin ? 'site-header logged-in' : 'site-header'}>
      <div className="container header-inner">
        <SiteLogo />
        <nav aria-label="주요 메뉴">
          <a href="/" aria-current={about || path.startsWith('/admin') ? undefined : 'page'}>글</a>
          <a href="/about" aria-current={about ? 'page' : undefined}>소개</a>
          {admin ? <>
            <a href="/admin/write">글쓰기</a>
            <a href="/admin" aria-current={location.pathname.startsWith('/admin') ? 'page' : undefined}>관리</a>
            <button type="button" onClick={() => void signOut()}>로그아웃</button>
          </> : <a href="https://github.com/rojojun" target="_blank" rel="noreferrer">GitHub <span aria-hidden="true">↗</span></a>}
        </nav>
      </div>
    </header>
  )
}
