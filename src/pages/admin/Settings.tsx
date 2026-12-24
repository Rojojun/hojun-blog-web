import { useState, type FormEvent } from 'react'
import { adminApi, message } from '../../api/admin'
import { jsonBody } from '../../api/client'
import { defaultLogo, defaultSiteName, useProfile } from '../../components/layout/profile'
import type { Profile } from '../../model/Posts'
import { ImageField } from './Images'

export function Settings() {
  const { profile, failed } = useProfile()
  if (failed) return <p role="alert">설정을 읽지 못했습니다. <a href={location.href}>다시 시도</a></p>
  if (profile === undefined) return <p>설정을 불러오는 중입니다.</p>
  return <SettingsForm profile={profile} />
}

function SettingsForm({ profile }: { profile: Profile | null }) {
  const { setProfile } = useProfile()
  const [avatar, setAvatar] = useState(profile?.avatarUrl || '')
  const [logo, setLogo] = useState(profile?.logoUrl || '')
  const [links, setLinks] = useState<string[][]>(() => Object.entries(profile?.socialLinks ?? {}))
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const entries = links.map(([name, url]) => [name.trim(), url.trim()])
    if (entries.some(([name, url]) => !name || !url) || new Set(entries.map(([name]) => name)).size !== entries.length) {
      setError('링크 이름과 주소를 채우고 중복된 이름을 확인해 주세요.')
      return
    }
    setBusy(true)
    setSaved(false)
    setError('')
    try {
      const updated = await adminApi<Profile>('/profile', jsonBody('PATCH', {
        ...Object.fromEntries(data), avatarUrl: avatar, logoUrl: logo, socialLinks: Object.fromEntries(entries),
      }))
      setProfile(updated)
      setSaved(true)
    } catch (e) { setError(message(e)) }
    finally { setBusy(false) }
  }

  return <form onSubmit={save} onChange={() => setSaved(false)}>
    <div className="admin-row"><h1>블로그 설정</h1>
      <button className="primary-button" disabled={busy}>변경사항 저장</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {saved && <p role="status">저장했습니다. <a href="/" className="text-link">홈 보기 ↗</a> · <a href="/about" className="text-link">소개 보기 ↗</a></p>}
    <fieldset className="settings-grid" disabled={busy}>
      <section className="panel">
        <h2>사이트 이름과 로고</h2>
        <label>사이트 이름<input name="siteName" maxLength={40} defaultValue={profile?.siteName ?? defaultSiteName} required /></label>
        <label>로고 문자<input name="logoText" maxLength={3} defaultValue={profile?.logoText ?? defaultLogo} /></label>
        <ImageField label="로고 이미지" value={logo} change={url => { setLogo(url); setSaved(false) }} onBusy={setBusy} />
        <p>이미지를 올리면 상단과 브라우저 탭에 표시됩니다. 이미지를 지우면 문자 로고로 돌아갑니다.</p>
        <h2>홈 화면</h2>
        <label>홈 제목<textarea name="homeTitle" defaultValue={profile?.homeTitle ?? profile?.name ?? ''} maxLength={80} rows={2} required /></label>
        <label>홈 설명<textarea name="homeDescription" defaultValue={profile?.homeDescription ?? profile?.headline ?? ''} rows={5} maxLength={300} /></label>
        <h2>소셜 링크</h2>
        <p>이메일은 이름에 email, 주소에 mailto:를 붙여 주세요.</p>
        {links.map(([name, url], i) => <div className="link-row" key={i}>
          <input aria-label={`링크 ${i + 1} 이름`} value={name} placeholder="GitHub" required onChange={e => setLinks(links.map((link, n) => n === i ? [e.target.value, url] : link))} />
          <input aria-label={`링크 ${i + 1} 주소`} type="url" value={url} placeholder="https://" required onChange={e => setLinks(links.map((link, n) => n === i ? [name, e.target.value] : link))} />
          <button type="button" onClick={() => { setLinks(links.filter((_, n) => n !== i)); setSaved(false) }}>삭제</button>
        </div>)}
        <button type="button" className="add-link" onClick={() => { setLinks([...links, ['', '']]); setSaved(false) }}>＋ 링크 추가</button>
      </section>
      <section className="panel">
        <h2>프로필</h2>
        <ImageField label="프로필 사진" value={avatar} change={url => { setAvatar(url); setSaved(false) }} onBusy={setBusy} />
        <label>이름<input name="name" defaultValue={profile?.name} required /></label>
        <label>한 줄 소개<input name="headline" defaultValue={profile?.headline ?? ''} /></label>
        <label>자기소개<textarea name="bio" rows={5} defaultValue={profile?.bio ?? ''} /></label>
      </section>
    </fieldset>
  </form>
}
