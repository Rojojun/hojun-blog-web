import { createContext, useContext, useEffect } from 'react'
import type { Profile } from '../../model/Posts'

export const defaultSiteName = 'rojojun.dev'
export const defaultLogo = 'R/'

export const ProfileContext = createContext<{
  profile: Profile | null | undefined
  failed: boolean
  setProfile: (next: Profile) => void
} | null>(null)

export function useProfile() {
  const context = useContext(ProfileContext)
  if (!context) throw new Error('ProfileContext is missing')
  return context
}

export function usePageTitle(title?: string) {
  const siteName = useProfile().profile?.siteName || defaultSiteName
  useEffect(() => {
    document.title = title && title !== siteName ? `${title} · ${siteName}` : siteName
  }, [title, siteName])
}
