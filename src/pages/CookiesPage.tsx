import { saveConsent, useConsent } from '../analytics'
import { usePageTitle } from '../components/layout/profile'

export function CookiesPage() {
  const { consent, enabled } = useConsent()
  usePageTitle('쿠키 안내')

  return (
    <main className="reading page-state" id="main">
      <h1>쿠키 안내</h1>
      <div className="prose">
        <p>이 블로그가 브라우저에 저장하는 정보와 방문 통계 수집을 거부하는 방법을 안내합니다.</p>

        <h2>방문 통계 (동의한 경우에만)</h2>
        <p>
          어떤 경로로 방문했고 어떤 글을 읽었는지 파악하려고 Google Analytics 4를 사용합니다.
          동의하기 전에는 Google Analytics를 불러오지 않습니다. 광고 개인 최적화에는 사용하지 않습니다.
        </p>
        <p>
          동의하면 방문한 페이지, 유입 경로, 브라우저와 기기 종류, 대략적인 지역 등이 Google로 전송되며
          국외 서버에서 처리될 수 있습니다. 자세한 내용은{' '}
          <a href="https://policies.google.com/technologies/partner-sites?hl=ko" target="_blank" rel="noreferrer">Google의 데이터 사용 안내</a>에서
          확인할 수 있습니다.
        </p>

        {enabled && (
          <section className="cookie-settings" aria-labelledby="cookie-settings-title">
            <h2 id="cookie-settings-title">내 선택</h2>
            <p role="status">
              {consent === 'granted' ? '방문 통계 수집에 동의했습니다.'
                : consent === 'denied' ? '방문 통계 수집을 거부했습니다.' : '아직 선택하지 않았습니다. 방문 통계를 수집하지 않습니다.'}
            </p>
            <div className="cookie-choices">
              <button type="button" aria-pressed={consent === 'denied'} onClick={() => saveConsent('denied')}>거부</button>
              <button type="button" aria-pressed={consent === 'granted'} onClick={() => saveConsent('granted')}>동의</button>
            </div>
            <p>선택은 언제든 바꿀 수 있습니다. 거부로 바꾸면 이 브라우저의 Google Analytics 쿠키를 삭제하고 수집을 멈춥니다.</p>
          </section>
        )}

        <h2>저장하는 정보</h2>
        <table>
          <thead><tr><th>이름</th><th>용도</th><th>보관 기간</th></tr></thead>
          <tbody>
            <tr><td><code>_ga</code>, <code>_ga_*</code></td><td>방문자와 방문을 구분하는 통계 쿠키. 동의한 경우에만 저장</td><td>최대 2년</td></tr>
            <tr><td><code>blog_visitor</code></td><td>박수를 누를 때 저장하는 임의의 번호. 글마다 박수 횟수를 제한하는 데 사용</td><td>1년</td></tr>
            <tr><td><code>analytics-consent</code></td><td>방문 통계 동의 여부. 쿠키가 아닌 브라우저 저장소에 보관</td><td>직접 삭제할 때까지</td></tr>
          </tbody>
        </table>
        <p>브라우저 설정에서도 쿠키와 사이트 데이터를 삭제하거나 차단할 수 있습니다.</p>
      </div>
    </main>
  )
}
