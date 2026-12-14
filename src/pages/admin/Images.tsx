import { useState } from 'react'
import { message, uploadImage } from '../../api/admin'
import { mediaUrl } from '../../api/client'

export function Upload({ multiple, onUpload, onBusy }: {
  multiple?: boolean
  onUpload: (urls: string[]) => void
  onBusy: (busy: boolean) => void
}) {
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  async function upload(files: File[]) {
    if (!files.length) return
    const urls: string[] = []
    setError('')
    onBusy(true)
    try {
      for (const file of files) {
        setProgress(`업로드 중 ${urls.length + 1}/${files.length}`)
        urls.push(await uploadImage(file))
      }
    } catch (e) {
      setError(`${files[urls.length].name} 업로드 실패 · ${message(e)}`)
    } finally {
      if (urls.length) onUpload(urls)
      setProgress('')
      onBusy(false)
    }
  }
  return <div>
    <label className="upload">{progress || (multiple ? '＋ 본문 이미지' : '이미지 업로드')}
      <input type="file" className="visually-hidden" multiple={multiple} accept="image/png,image/jpeg,image/gif"
        onChange={e => {
          const files = Array.from(e.target.files || [])
          e.target.value = ''
          void upload(files)
        }} />
    </label>
    {error && <p role="alert">{error}</p>}
  </div>
}

export function ImageField({ label, value, change, onBusy }: {
  label: string; value: string; change: (url: string) => void; onBusy: (busy: boolean) => void
}) {
  return <div className="image-field">
    <label>{label}<input value={value} placeholder="이미지 주소 또는 파일 업로드" onChange={e => change(e.target.value)} /></label>
    {value && <img src={mediaUrl(value)} alt={label + ' 미리보기'} />}
    <div className="tools">
      <Upload onUpload={urls => change(urls[0])} onBusy={onBusy} />
      {value && <button type="button" onClick={() => change('')}>제거</button>}
    </div>
  </div>
}
