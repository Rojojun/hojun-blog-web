export type Skill = {
  name: string
  group: string
  level: '주력' | '활용' | '관심'
  focus: string
  stats: Record<string, number>
}

// 프로필용 자기평가 초안. 각 항목은 5점 만점.
export const skills: Skill[] = [
  {
    name: 'Kotlin', group: '백엔드', level: '주력',
    focus: '초안과 발행 글의 차이를 타입으로 표현하고 값 객체에서 입력을 검증합니다.',
    stats: { '도메인 모델링': 5, '널 안전성': 5, '함수형 설계': 4 },
  },
  {
    name: 'Java', group: '백엔드', level: '주력',
    focus: '서버의 객체 관계를 설계하고 예외가 발생한 경로를 추적합니다.',
    stats: { '객체 설계': 5, '예외 처리': 5, 'JVM 진단': 4 },
  },
  {
    name: 'Spring', group: '백엔드', level: '주력',
    focus: '저장소를 중심으로 서비스 의존성을 정리하고 컨트롤러별로 예외를 처리합니다.',
    stats: { 'Spring MVC': 5, 'Spring Data JPA': 5, 'Spring Security': 4 },
  },
  {
    name: 'AWS', group: '인프라', level: '주력',
    focus: '서비스를 배포하고 로그와 지표를 통해 상태를 살핍니다.',
    stats: { '서비스 배포': 5, '스토리지': 4, '모니터링': 4 },
  },
  {
    name: 'MongoDB', group: '데이터', level: '주력',
    focus: '함께 읽는 데이터를 중심으로 문서 구조와 인덱스를 설계합니다.',
    stats: { '문서 모델링': 5, '집계 파이프라인': 4, '인덱스': 4 },
  },
  {
    name: 'MySQL', group: '데이터', level: '주력',
    focus: '테이블 간 관계를 설계하고 실행 계획을 보며 쿼리를 다듬습니다.',
    stats: { '스키마 설계': 5, 'SQL': 5, '실행 계획 분석': 4 },
  },
  {
    name: 'Codex', group: 'AI 도구', level: '주력',
    focus: '기존 코드에서 변경 범위를 찾고 구현과 회귀 검증을 연결합니다.',
    stats: { '코드 탐색': 5, '구현 자동화': 4, '변경 검토': 4 },
  },
  {
    name: 'Claude', group: 'AI 도구', level: '활용',
    focus: '복잡한 요구사항을 정리하고 여러 설계안의 장단점을 검토합니다.',
    stats: { '요구사항 분석': 4, '설계 검토': 4, '문서화': 4 },
  },
  {
    name: 'Gemini', group: 'AI 도구', level: '활용',
    focus: 'Gemini로 구현 아이디어를 구체화하고 코드와 결과를 검토합니다.',
    stats: { '작업 분해': 3, '코드 생성': 3, '결과 검증': 3 },
  },
  {
    name: 'TypeScript', group: '프론트엔드', level: '활용',
    focus: '서버 응답 타입을 정의하고 React 화면의 상태와 연결합니다.',
    stats: { 'API 연동': 4, 'React': 3, '타입 설계': 3 },
  },
  {
    name: 'PostgreSQL', group: '데이터', level: '활용',
    focus: '글과 태그의 관계를 설계하고 발행 연도와 검색 조건을 조합합니다.',
    stats: { '관계 설계': 4, '쿼리 작성': 3, '성능 분석': 2 },
  },
  {
    name: 'Redis', group: '데이터', level: '관심',
    focus: '데이터가 바뀌었을 때 캐시를 언제 비울지에 관심이 있습니다.',
    stats: { '캐싱': 3, '키 설계': 3, '메모리 관리': 2 },
  },
  {
    name: 'Kafka', group: '데이터', level: '관심',
    focus: '이벤트가 중복되거나 처리가 실패했을 때의 복구 방식에 관심이 있습니다.',
    stats: { '메시지 처리': 3, '컨슈머 그룹': 3, '파티션 설계': 2 },
  },
  {
    name: 'Linux', group: '인프라', level: '활용',
    focus: '서버의 로그와 프로세스를 확인해 실행 환경의 문제를 좁힙니다.',
    stats: { '로그 분석': 4, '프로세스 관리': 3, '셸 자동화': 3 },
  },
  {
    name: 'Go', group: '백엔드', level: '관심',
    focus: 'HTTP 서버에서 고루틴으로 요청을 처리하는 방식이 궁금합니다.',
    stats: { '기본 문법': 2, 'HTTP': 2, '고루틴': 1 },
  },
]
