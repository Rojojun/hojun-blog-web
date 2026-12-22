import { saveConsent, useConsent } from '../../analytics'

export function CookieBanner() {
  const { consent, enabled } = useConsent()
  if (!enabled || consent) return null

  return (
    <section className="cookie-banner" aria-label="쿠키 사용 동의">
      <div className="container cookie-banner-inner">
        <p>
          방문 통계를 위해 Google Analytics 쿠키를 사용해도 될까요? 거부해도 블로그를 그대로 이용할 수 있습니다.{' '}
          <a className="text-link" href="/cookies">쿠키 안내</a>
        </p>
        <div className="cookie-choices">
          <button type="button" onClick={() => saveConsent('denied')}>거부</button>
          <button type="button" onClick={() => saveConsent('granted')}>동의</button>
        </div>
      </div>
    </section>
  )
}
