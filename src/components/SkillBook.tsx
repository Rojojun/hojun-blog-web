import { useEffect, useRef, useState } from 'react'
import type { Skill, SkillBookData } from '../model/skills'
import { api } from '../api/client'
import type { createWorld } from './skillWorld'
import './SkillBook.css'

const pageSize = 15
type World = ReturnType<typeof createWorld>

function useWorld(skills: Skill[]) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [world, setWorld] = useState<World>()
  const [selected, select] = useState(-1)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let disposed = false
    let instance: World | undefined
    import('./skillWorld').then(({ createWorld }) => {
      if (disposed || !canvas.current) return
      instance = createWorld(canvas.current, skills, select)
      setWorld(instance)
    }).catch(() => { if (!disposed) setFailed(true) })
    return () => {
      disposed = true
      instance?.dispose()
    }
  }, [skills])
  return { canvas, world, selected, select, failed }
}

export function SkillBook() {
  const [items, setItems] = useState<Skill[]>()
  const [failed, setFailed] = useState(false)
  const [group, setGroup] = useState('')
  const [page, setPage] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    api<SkillBookData>('/skills', { signal: controller.signal })
      .then(data => setItems(data.skills))
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [])

  if (failed) return <p id="skills" role="alert">스킬 도감을 불러오지 못했습니다. <a href="/about#skills">다시 시도</a></p>
  if (!items) return <p id="skills" role="status">스킬 도감을 불러오는 중입니다.</p>
  if (!items.length) return null
  const groups = ['', ...new Set(items.map(item => item.group))]
  const filtered = group ? items.filter(item => item.group === group) : items
  const pages = Math.ceil(filtered.length / pageSize)
  return <section className="skill-book" id="skills" aria-labelledby="skill-title">
    <div className="skill-heading">
      <h2 id="skill-title">스킬 도감</h2>
      <div className="skill-filters" role="group" aria-label="기술 분야">
        {groups.map(label => (
          <button type="button" key={label} aria-pressed={group === label} onClick={() => {
            setGroup(label)
            setPage(0)
          }}>{label || '전체'}</button>
        ))}
      </div>
    </div>
    <Meadow key={group + ':' + page} skills={filtered.slice(page * pageSize, (page + 1) * pageSize)} />
    {pages > 1 && <nav className="pagination" aria-label="스킬 도감 페이지">
      <button disabled={!page} onClick={() => setPage(page - 1)}>← 이전</button>
      <span>{page + 1} / {pages}</span>
      <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>다음 →</button>
    </nav>}
  </section>
}

function Meadow({ skills }: { skills: Skill[] }) {
  const { canvas, world, selected, select, failed } = useWorld(skills)
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const skill = skills[selected]
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    world?.update(selected, paused)
  }, [world, selected, paused])

  useEffect(() => {
    if (selected >= 0) close.current?.focus({ preventScroll: true })
  }, [selected])

  function back() {
    select(-1)
    world?.reset()
    canvas.current?.focus({ preventScroll: true })
  }

  return (
    <div onKeyDown={(event) => { if (event.key === 'Escape' && skill) back() }}>
      <div className="skill-picker">
        <select aria-label="기술 선택" value={selected} onChange={(event) => select(Number(event.target.value))}>
          <option value={-1}>전체 보기</option>
          {skills.map((item, index) => <option key={item.id} value={index}>{item.name}</option>)}
        </select>
      </div>
      <div className={`habitat${skill ? ' focused' : ''}`}>
        <div className="stage" hidden={failed}>
          <canvas ref={canvas} tabIndex={0} aria-label="스킬 캐릭터 공간. 좌우 키로 회전하고 기술 선택 메뉴에서 상세 보기를 열 수 있습니다."
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault()
                world?.rotate(event.key === 'ArrowLeft' ? -.25 : .25)
              }
            }} />
          {skills.map((item, index) => (
            <button hidden key={item.id} data-bot={index} className="bot-name" onClick={() => select(index)}>{item.name}</button>
          ))}
          {!world && <p role="status">캐릭터를 불러오는 중입니다.</p>}
          <div className="camera-controls">
            {!skill && <button onClick={() => setPaused(!paused)}>{paused ? '움직이기' : '멈추기'}</button>}
            <button onClick={() => world?.rotate(-.42)} aria-label="왼쪽 회전">↶</button>
            <button onClick={() => world?.rotate(.42)} aria-label="오른쪽 회전">↷</button>
            {!skill && <button onClick={() => world?.reset()}>시점 초기화</button>}
          </div>
        </div>
        {failed && <div className="fallback">
          {skills.map((item, index) =>
            <button key={item.id} onClick={() => select(index)}>{item.name}</button>)}
        </div>}
        {skill && <article className="skill-detail" aria-live="polite">
          <button ref={close} className="close-detail" type="button" aria-label="상세 닫기" onClick={back}>×</button>
          <small>{skill.level} · {skill.group}</small>
          <h3>{skill.name}</h3>
          <p>{skill.focus}</p>
          <dl>
            {skill.stats.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd><meter min="0" max="100" value={value} aria-label={label} /><b>{value}%</b></dd>
              </div>
            ))}
          </dl>
        </article>}
      </div>
      {!failed && <p className="world-hint">{skill ? '드래그해서 다른 각도로 살펴보세요.' : '캐릭터를 누르면 상세 보기 · 캐릭터를 끌면 이동 · 빈 공간을 끌면 회전'}</p>}
    </div>
  )
}
