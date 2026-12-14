import { useState } from 'react'
import { mediaUrl } from '../../api/client'
import { defaultLogo, defaultSiteName, useProfile } from './profile'

export function SiteLogo() {
  const { profile } = useProfile()
  const [broken, setBroken] = useState<string>()
  const logo = profile?.logoUrl
  return <a className="site-logo" href="/">
    {logo && logo !== broken
      ? <img src={mediaUrl(logo)} alt="" width="32" height="32" onError={() => setBroken(logo)} />
      : <span aria-hidden="true">{profile?.logoText || defaultLogo}</span>}
    <strong>{profile?.siteName || defaultSiteName}</strong>
  </a>
}
