import { SkillBook } from '../components/SkillBook'
import { useState } from 'react'
import { mediaUrl } from '../api/client'
import { usePageTitle, useProfile } from '../components/layout/profile'

export function AboutPage() {
  const { profile, failed } = useProfile()
  const [imageFailed, setImageFailed] = useState(false)
  usePageTitle('소개')
  const photo = !imageFailed && profile?.avatarUrl

  return (
    <main className="container page-state about" id="main">
      <a className="back-link" href="/">← 글 목록</a>
      <div className={photo ? 'about-panel with-photo' : 'about-panel'}>
        {photo && (
          <div className="about-photo">
            <img src={mediaUrl(photo)} alt="" onError={() => setImageFailed(true)} />
          </div>
        )}
        <div className="about-copy">
          <h1>{profile?.name ?? '소개'}</h1>
          {failed && <p role="alert">소개를 불러오지 못했습니다. <a className="text-link" href="/about">다시 시도</a></p>}
          {!failed && profile === undefined && <p role="status">소개를 불러오는 중입니다.</p>}
          {profile === null && <p>아직 등록된 소개가 없습니다.</p>}
          {profile?.headline && <p className="article-subtitle">{profile.headline}</p>}
          {profile?.bio && <p className="profile-bio">{profile.bio}</p>}
          {profile && Object.keys(profile.socialLinks).length > 0 && (
            <ul className="profile-links">
              {Object.entries(profile.socialLinks).filter(([, url]) => /^(https?:\/\/|mailto:)/i.test(url)).map(([label, url]) => (
                <li key={label}><a className="text-link" href={url} target="_blank" rel="noreferrer">{label} ↗</a></li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <SkillBook />
    </main>
  )
}
