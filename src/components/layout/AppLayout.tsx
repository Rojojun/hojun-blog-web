import { useEffect, useState, type ReactNode } from 'react'
import { ApiError, mediaUrl } from '../../api/client'
import { getProfile } from '../../api/posts'
import type { Profile } from '../../model/Posts'
import { defaultSiteName, ProfileContext } from './profile'
import { CookieBanner } from './CookieBanner'
import { SiteHeader } from './SiteHeader'

export default function AppLayout({ children, path, initialProfile }: { children: ReactNode; path: string; initialProfile?: Profile | null }) {
  const [profile, setProfile] = useState<Profile | null | undefined>(initialProfile)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (initialProfile !== undefined) return
    const controller = new AbortController()
    getProfile(controller.signal).then(setProfile).catch((error: unknown) => {
      if (controller.signal.aborted) return
      if (error instanceof ApiError && error.status === 404) setProfile(null)
      else setFailed(true)
    })
    return () => controller.abort()
  }, [initialProfile])

  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (icon) {
      icon.removeAttribute('type')
      icon.href = profile?.logoUrl ? mediaUrl(profile.logoUrl) : '/favicon.svg'
    }
  }, [profile?.logoUrl])

  return (
    <ProfileContext.Provider value={{ profile, failed, setProfile }}>
      <a className="skip-link" href="#main">본문으로</a>
      <SiteHeader path={path} />
      {children}
      <footer className="site-footer">
        <div className="container footer-inner">
          <a className="footer-name" href="/">{profile?.siteName || defaultSiteName}</a>
          <div className="footer-links">
            <a href="/cookies">쿠키 안내</a>
            <a href="#main">맨 위로 <span aria-hidden="true">↑</span></a>
          </div>
        </div>
      </footer>
      <CookieBanner />
    </ProfileContext.Provider>
  )
}
