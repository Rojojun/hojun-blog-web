import { useEffect, useRef, useState } from 'react'
import { skills } from '../model/skills'
import type { createWorld } from './skillWorld'
import './SkillBook.css'

const groups = ['전체', ...new Set(skills.map((skill) => skill.group))]
type World = ReturnType<typeof createWorld>

function useWorld() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [world, setWorld] = useState<World>()
  const [selected, select] = useState(-1)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let disposed = false
    let instance: World | undefined
    import('./skillWorld').then(({ createWorld }) => {
      if (disposed || !canvas.current) return
      instance = createWorld(canvas.current, select)
      setWorld(instance)
    }).catch(() => { if (!disposed) setFailed(true) })
    return () => {
      disposed = true
      instance?.dispose()
    }
  }, [])
  return { canvas, world, selected, select, failed }
}

export function SkillBook() {
  const { canvas, world, selected, select, failed } = useWorld()
  const [group, setGroup] = useState('전체')
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const skill = skills[selected]
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    world?.update(group, selected, paused)
  }, [world, group, selected, paused])

  useEffect(() => {
    if (selected >= 0) close.current?.focus({ preventScroll: true })
  }, [selected])

  function back() {
    select(-1)
    world?.reset()
    canvas.current?.focus({ preventScroll: true })
  }

  return (
    <section className="skill-book" id="skills" aria-labelledby="skill-title"
      onKeyDown={(event) => { if (event.key === 'Escape' && skill) back() }}>
      <div className="skill-heading">
        <h2 id="skill-title">스킬 도감</h2>
        <select aria-label="기술 선택" value={selected} onChange={(event) => select(Number(event.target.value))}>
          <option value={-1}>전체 보기</option>
          {skills.map((item, index) => (group === '전체' || item.group === group) &&
            <option key={item.name} value={index}>{item.name}</option>)}
        </select>
      </div>
      <div className="skill-filters" role="group" aria-label="기술 분야">
        {groups.map((label) => (
          <button type="button" key={label} aria-pressed={group === label} onClick={() => {
            select(-1)
            setGroup(label)
          }}>{label}</button>
        ))}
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
            <button hidden key={item.name} data-bot={index} className="bot-name" onClick={() => select(index)}>{item.name}</button>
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
          {skills.map((item, index) => (group === '전체' || group === item.group) &&
            <button key={item.name} onClick={() => select(index)}>{item.name}</button>)}
        </div>}
        {skill && <article className="skill-detail" aria-live="polite">
          <button ref={close} className="close-detail" type="button" aria-label="상세 닫기" onClick={back}>×</button>
          <small>{skill.level} · {skill.group}</small>
          <h3>{skill.name}</h3>
          <p>{skill.focus}</p>
          <dl>
            {Object.entries(skill.stats).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd><meter min="0" max="5" value={value} aria-label={label} /><b>{value} / 5</b></dd>
              </div>
            ))}
          </dl>
        </article>}
      </div>
      {!failed && <p className="world-hint">{skill ? '드래그해서 다른 각도로 살펴보세요.' : '캐릭터를 누르면 상세 보기 · 캐릭터를 끌면 이동 · 빈 공간을 끌면 회전'}</p>}
    </section>
  )
}
