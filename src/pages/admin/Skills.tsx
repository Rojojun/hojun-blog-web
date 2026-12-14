import { useEffect, useRef, useState } from 'react'
import { adminApi, message } from '../../api/admin'
import { jsonBody } from '../../api/client'
import { accessories, expressions, models, type CharacterStyle, type Skill, type SkillBookData } from '../../model/skills'
import type { createPreview } from '../../components/skillPreview'
import './skills.css'

function Preview({ style }: { style: CharacterStyle }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [view, setView] = useState<ReturnType<typeof createPreview>>()
  const [failed, setFailed] = useState(false)
  const [rotation, setRotation] = useState(-.22)
  useEffect(() => {
    let disposed = false
    let instance: ReturnType<typeof createPreview> | undefined
    import('../../components/skillPreview').then(({ createPreview }) => {
      if (disposed || !canvas.current) return
      instance = createPreview(canvas.current)
      setView(instance)
    }).catch(() => { if (!disposed) setFailed(true) })
    return () => { disposed = true; instance?.dispose() }
  }, [])
  useEffect(() => {
    const frame = requestAnimationFrame(() => view?.show(style, rotation))
    return () => cancelAnimationFrame(frame)
  }, [view, style, rotation])
  return <div className="skill-preview">
    {failed ? <p>3D 미리보기를 사용할 수 없습니다.</p> : <>
      <button type="button" aria-label="왼쪽 회전" onClick={() => setRotation(rotation - .65)}>↶</button>
      <canvas ref={canvas} aria-label="캐릭터 미리보기" />
      <button type="button" aria-label="오른쪽 회전" onClick={() => setRotation(rotation + .65)}>↷</button>
    </>}
  </div>
}

function newSkill(): Skill {
  return {
    id: crypto.randomUUID(), name: '', group: '', level: '관심', focus: '', visible: true, stats: [],
    character: { model: 'rabbit', color: '#9576f9', expression: 'calm', accessory: 'none' },
  }
}

function validationError(skill: Skill, skills: Skill[]) {
  if (!skill.name) return '기술명을 입력해 주세요.'
  if (skills.some(item => item.id !== skill.id && item.name.toLowerCase() === skill.name.toLowerCase())) return '같은 이름의 기술이 있어요.'
  if (!skill.group || skill.group === '전체') return '분야를 입력하세요. 전체는 필터 이름으로 사용합니다.'
  const labels = skill.stats.map(stat => stat.label.toLowerCase())
  if (labels.includes('') || labels.length !== new Set(labels).size) return '능력치의 빈 이름이나 중복된 이름을 확인해 주세요.'
}

export function Skills() {
  const [items, setItems] = useState<Skill[]>()
  const [index, setIndex] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const skill = items?.[index]
  useEffect(() => {
    const controller = new AbortController()
    adminApi<SkillBookData>('/admin/skills', { signal: controller.signal })
      .then(data => setItems(data.skills))
      .catch(e => { if (!controller.signal.aborted) setError(message(e)) })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    if (!dirty) return
    function warn(e: BeforeUnloadEvent) { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (!items) return error ? <p role="alert">{error} <a href={location.href}>다시 시도</a></p> : <p>스킬 도감을 불러오는 중입니다.</p>

  function change(next: Skill[], selected = index) {
    setItems(next)
    setIndex(selected)
    setSaved(false)
    setDirty(true)
    setError('')
  }

  function update(fields: Partial<Skill>) {
    if (items) change(items.map((item, i) => i === index ? { ...item, ...fields } : item))
  }

  function updateStat(position: number, fields: Partial<Skill['stats'][number]>) {
    if (skill) update({ stats: skill.stats.map((stat, i) => i === position ? { ...stat, ...fields } : stat) })
  }

  function move(to: number) {
    if (!items || !skill) return
    const next = items.slice()
    next.splice(index, 1)
    next.splice(to, 0, skill)
    change(next, to)
  }

  async function save() {
    if (!items || busy) return
    const skills = items.map(item => ({
      ...item, name: item.name.trim(), group: item.group.trim(), focus: item.focus.trim(),
      stats: item.stats.map(stat => ({ ...stat, label: stat.label.trim() })),
    }))
    for (const [i, item] of skills.entries()) {
      const issue = validationError(item, skills)
      if (issue) {
        setIndex(i)
        setError(issue)
        return
      }
    }
    setBusy(true)
    try {
      const data = await adminApi<SkillBookData>('/admin/skills', jsonBody('PUT', { skills }))
      setItems(data.skills)
      setDirty(false)
      setSaved(true)
      setError('')
    } catch (e) { setError(message(e)) }
    finally { setBusy(false) }
  }

  return <div className="skill-admin">
    <div className="admin-row">
      <h1>스킬 도감 <small>{items.filter(item => item.visible).length}개 공개</small></h1>
      <div className="tools">
        <a href="/about#skills" target="_blank" rel="noreferrer">공개 화면 ↗</a>
        <button className="primary-button" disabled={!dirty || busy} onClick={save}>{busy ? '저장 중…' : '전체 저장'}</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    {saved && <p role="status">스킬 도감을 저장했습니다.</p>}
    <fieldset disabled={busy} className="skill-grid">
      <aside className="panel">
        <button className="add-skill" onClick={() => change([...items, newSkill()], items.length)}>＋ 기술 추가</button>
        <div className="skill-roster">
          {items.map((item, i) => <button key={item.id} aria-pressed={index === i} onClick={() => setIndex(i)}>
            <i style={{ backgroundColor: item.character.color }} />{item.name || '새 기술'}
            {!item.visible && <small>숨김</small>}
          </button>)}
        </div>
      </aside>
      {!skill ? <p className="panel">기술을 추가하고 캐릭터를 선택해 보세요.</p> :
        <section className="panel skill-form">
          <div className="skill-actions tools">
            <label><input type="checkbox" checked={skill.visible} onChange={e => update({ visible: e.target.checked })} />공개</label>
            <button disabled={index === 0} onClick={() => move(index - 1)}>↑ 위로</button>
            <button disabled={index === items.length - 1} onClick={() => move(index + 1)}>↓ 아래로</button>
            <button className="danger" onClick={() => {
              if (confirm(`‘${skill.name || '새 기술'}’ 항목을 삭제할까요? 전체 저장 시 반영됩니다.`)) {
                change(items.filter(item => item.id !== skill.id), Math.max(0, index - 1))
              }
            }}>삭제</button>
          </div>
          <div className="skill-style">
            <Preview style={skill.character} />
            <div className="skill-options">
              {([['model', '모델', models], ['expression', '표정', expressions], ['accessory', '장식', accessories]] as const)
                .map(([key, label, options]) => <label key={key}>{label}
                  <select value={skill.character[key]} onChange={e => update({ character: { ...skill.character, [key]: e.target.value } })}>
                    {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                  </select>
                </label>)}
              <label>털 색상<input type="color" value={skill.character.color} onChange={e => update({ character: { ...skill.character, color: e.target.value } })} /></label>
            </div>
          </div>
          <div className="skill-identity">
            <label>기술명<input value={skill.name} placeholder="예: Kotlin" onChange={e => update({ name: e.target.value })} /></label>
            <label>분야<input list="skill-groups" value={skill.group} placeholder="선택 또는 입력" onChange={e => update({ group: e.target.value })} /></label>
            <datalist id="skill-groups">{[...new Set(items.map(item => item.group).filter(Boolean))].map(group => <option key={group} value={group} />)}</datalist>
            <label>숙련도<select value={skill.level} onChange={e => update({ level: e.target.value as Skill['level'] })}>
              {['주력', '활용', '관심'].map(level => <option key={level}>{level}</option>)}
            </select></label>
          </div>
          <label>기술 소개<textarea rows={3} value={skill.focus} onChange={e => update({ focus: e.target.value })} /></label>
          <div className="tools skill-actions">
            <h2>능력치</h2>
            <button onClick={() => update({ stats: [...skill.stats, { label: '', value: 50 }] })}>＋ 능력치 추가</button>
          </div>
          {skill.stats.map(({ label, value }, i) => <div className="stat-editor" key={i}>
            <input aria-label={`능력치 ${i + 1} 이름`} value={label} placeholder="능력치 이름" onChange={e => updateStat(i, { label: e.target.value })} />
            <input type="range" min={0} max={100} aria-label={`능력치 ${i + 1} 점수`} value={value} onChange={e => updateStat(i, { value: e.target.valueAsNumber })} />
            <output>{value}%</output>
            <button aria-label={`능력치 ${i + 1} 삭제`} onClick={() => update({ stats: skill.stats.filter((_, n) => i !== n) })}>×</button>
          </div>)}
        </section>}
    </fieldset>
  </div>
}
