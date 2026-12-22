import { useSyncExternalStore } from 'react'

export type Consent = 'granted' | 'denied'

const key = 'analytics-consent'
const listeners = new Set<() => void>()
// 저장소를 쓸 수 없는 브라우저에서는 현재 페이지에서만 선택을 유지한다.
let fallback: Consent | null = null
// 추가한 CSP는 제거해도 풀리지 않으므로 이 페이지에서는 다시 수집하지 않는다.
let blocked = false

function parse(value: string | null): Consent | null {
  return value === 'granted' || value === 'denied' ? value : null
}

function readConsent(): Consent | null {
  try {
    return parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

// 측정 ID는 서버가 공개 페이지에만 넣는다.
function measurementId() {
  return document.querySelector<HTMLMetaElement>('meta[name="ga-measurement-id"]')?.content ?? null
}

function clearAnalyticsCookies() {
  const names = document.cookie.split('; ').map((cookie) => cookie.split('=')[0]).filter((name) => /^_ga(_|$)/.test(name))
  const labels = location.hostname.split('.')
  const domains = ['', ...labels.map((_, index) => `; domain=${labels.slice(index).join('.')}`)]
  for (const name of names) {
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain}`
  }
}

// 철회 전에 쌓인 이벤트를 gtag.js가 페이지를 떠날 때 보내지 못하게 외부 전송을 막는다.
// ga-disable과 동의 모드 갱신은 이미 대기 중인 이벤트를 취소하지 않는다.
function blockPendingEvents() {
  const policy = document.createElement('meta')
  policy.httpEquiv = 'Content-Security-Policy'
  policy.content = "connect-src 'self'"
  document.head.append(policy)
  blocked = true
}

function applyConsent() {
  const id = measurementId()
  const granted = readConsent() === 'granted' && !blocked
  if (id) (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = !granted
  const loaded = document.getElementById('ga-script') !== null
  if (!granted) {
    if (loaded && !blocked) blockPendingEvents()
    return clearAnalyticsCookies()
  }
  if (!id || loaded) return

  const target = window as unknown as { dataLayer?: unknown[] }
  const dataLayer = target.dataLayer ??= []
  // gtag.js는 배열이 아닌 arguments 객체만 명령으로 처리한다.
  function gtag(...args: unknown[]): void
  function gtag() {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments)
  }
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted',
  })
  gtag('js', new Date())
  gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false })
  const script = document.createElement('script')
  script.id = 'ga-script'
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`
  document.head.append(script)
}

function refresh() {
  applyConsent()
  listeners.forEach((listener) => listener())
}

export function startAnalytics() {
  applyConsent()
  // 다른 탭에서 바꾼 선택도 바로 반영한다.
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) refresh()
  })
}

export function saveConsent(consent: Consent) {
  fallback = consent
  try {
    localStorage.setItem(key, consent)
  } catch {
    // fallback에 남긴 선택을 사용한다.
  }
  refresh()
  // 같은 페이지에서 철회한 뒤 다시 동의하면 차단을 풀기 위해 새로 불러온다.
  if (consent === 'granted' && blocked) location.reload()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useConsent() {
  const consent = useSyncExternalStore(subscribe, readConsent, () => null)
  const enabled = useSyncExternalStore(subscribe, () => measurementId() !== null, () => false)
  return { consent, enabled }
}
