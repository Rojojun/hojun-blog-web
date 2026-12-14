export const models = {
  rabbit: '토끼', bear: '곰', dino: '공룡', penguin: '펭귄', cat: '고양이', chick: '병아리',
  sprout: '새싹', monster: '몬스터', dolphin: '돌고래', elephant: '코끼리',
}
export const expressions = {
  smug: '의기양양', curious: '호기심', joy: '활짝 웃음', wink: '윙크',
  calm: '차분함', dry: '시니컬', fierce: '씩씩함', skeptical: '갸우뚱',
}
export const accessories = {
  none: '없음', initial: 'K 자수', coffee: '커피', leaves: '새싹', cloud: '구름', leaf: '잎사귀',
  wave: '파도', headset: '헤드폰', sun: '햇살', star: '별', bracket: '대괄호', trunk: '코끼리 자수',
  stack: '블록', antenna: '안테나', terminal: '터미널', wings: '날개',
}
export type CharacterStyle = {
  model: keyof typeof models
  expression: keyof typeof expressions
  accessory: keyof typeof accessories
  color: string
}

export type Skill = {
  id: string
  name: string
  group: string
  level: '주력' | '활용' | '관심'
  focus: string
  visible: boolean
  character: CharacterStyle
  stats: { label: string; value: number }[]
}
export type SkillBookData = { skills: Skill[] }
