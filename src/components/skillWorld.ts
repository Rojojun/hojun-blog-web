import {
  CircleGeometry, Color, Fog, DataTexture, LinearFilter, DirectionalLight, Group, HemisphereLight,
  Material, MathUtils, Mesh, Object3D, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera,
  Plane, Raycaster, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { shadowPatch } from './characterShadows'
import { character, makeBoot, makeFace, makeFleece } from './skillCharacters'
import type { Skill } from '../model/skills'
import { createMeadow, roamingRadius } from './skillMeadow'

const clamp = MathUtils.clamp
const cameraDistance = 48
const stepLength = .27
const walkSpeed = .58

function turnToward(current: number, target: number, limit: number) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + clamp(delta, -limit, limit)
}

export function createWorld(canvas: HTMLCanvasElement, skills: Skill[], choose: (index: number) => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 100)
  const light = new DirectionalLight(0xfff3d9, 2.22)
  light.position.set(-5, 8, -3)
  const rim = new DirectionalLight(0xfff6eb, 1.25)
  rim.position.set(3, 4, 6)
  scene.add(light, rim, new HemisphereLight(0xfff9f0, 0xc0dcb5, 1.95))

  const sphere = new SphereGeometry(1, 24, 16)
  const disc = new CircleGeometry(1, 64)
  const fleece = makeFleece(890_000 / 2)
  const fineFleece = makeFleece(8000)
  const face = makeFace()
  const boot = makeBoot(sphere)
  const bootFur = makeBoot(fineFleece)
  function setDetail(closeUp: boolean) {
    fleece.setDrawRange(0, closeUp ? Infinity : 5000 * 9)
    fineFleece.setDrawRange(0, closeUp ? Infinity : 900 * 9)
    bootFur.setDrawRange(0, fineFleece.drawRange.count)
  }
  setDetail(false)
  const pixels = new Uint8Array(64 * 64 * 4).fill(255)
  for (let i = 0; i < 64 * 64; i++) {
    const distance = Math.hypot(i % 64 - 31.5, Math.floor(i / 64) - 31.5) / 32
    pixels[i * 4 + 3] = 255 * Math.max(0, 1 - distance * distance) ** 4
  }
  const shadowMap = new DataTexture(pixels, 64, 64)
  shadowMap.magFilter = LinearFilter
  shadowMap.needsUpdate = true
  const shade = new MeshBasicMaterial({ map: shadowMap, color: 0x20452c, transparent: true, opacity: .42, depthWrite: false })
  const materials = new Map<number, MeshStandardMaterial>()
  function paint(color: number, fur = false) {
    const key = fur ? color + 0x1000000 : color
    let material = materials.get(key)
    if (!material) {
      material = new MeshStandardMaterial({ color, roughness: .96, vertexColors: fur })
      materials.set(key, material)
    }
    return material
  }

  scene.background = new Color(0xe3f6fc)
  scene.fog = new Fog(0xe3f6fc, cameraDistance + 6, cameraDistance + 18)
  scene.add(createMeadow())

  const cast = skills.map((skill, index) => {
    const root = new Group()
    const { model, animate, blockers } = character(skill.character, sphere, paint, fleece, fineFleece, face, boot, bootFur)
    scene.add(root)
    root.add(model)
    const shadow = new Mesh(disc, shade)
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(1.03, .76, 1)
    shadow.position.set(.075, .012, -.055)
    root.add(shadow)
    const trace = shadowPatch(light.position, blockers.length, 4.6, 3.9)
    trace.mesh.position.set(.68, .006, .35)
    root.add(trace.mesh)
    const innerCount = skills.length <= 6 ? skills.length : Math.max(2, Math.ceil(skills.length / 3))
    const inner = index < innerCount
    const angle = inner ? index * Math.PI * 2 / innerCount
      : (index - innerCount) * Math.PI * 2 / (skills.length - innerCount) + .29
    const radius = skills.length === 1 ? 0 : inner ? 2.04 : 4.78 + .23 * Math.sin(index * 3.7)
    root.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius)
    const label = canvas.parentElement?.querySelector<HTMLElement>(`[data-bot="${index}"]`)
    const hits: Object3D[] = []
    model.traverse((part) => {
      if (part instanceof Mesh && part.geometry !== fleece && part.geometry !== fineFleece && part.geometry !== bootFur) hits.push(part)
    })
    model.rotation.order = 'YXZ'
    model.rotation.y = -.1 + .23 * Math.sin(index)
    return {
      root, model, animate, blockers, trace, shadow, hits, label,
      facing: model.rotation.y, destination: root.position.clone(), next: index * .33,
      phase: 0, gait: 0,
    }
  })

  const blockerCenter = new Vector3()
  const blockerRadii = [.48, .37, .148, .148, .158, .158]
  let selected = -1
  let yaw = -.1
  let pitch = .69
  let zoom = 1
  let width = 1
  let height = 1
  const center = new Vector3()
  const target = new Vector3()
  const normal = new Vector3(0, 1, 0)
  const plane = new Plane(normal, 0)
  const ray = new Raycaster()
  const pointer = new Vector2()
  const offset = new Vector3()
  const projected = new Vector3()
  let drag: { id: number; x: number; y: number; yaw: number; pitch: number; index: number; moved: boolean } | null = null
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = reduced.matches
  let clock = 0
  let previous = 0
  let frame = 0

  function resize() {
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(width, height, false)
  }

  function updateCamera(dt: number) {
    const focused = selected >= 0
    const compact = matchMedia('(max-width: 779px)').matches
    const aspect = width / height
    // A circular walking boundary keeps the framing stable at every azimuth.
    const diameter = 2 * roamingRadius
    const fullWidth = Math.max(diameter + 2.4, (diameter * Math.sin(pitch) + 3.2) * aspect)
    const focusWidth = Math.max(compact ? 3.3 : 5.6, 2.95 * aspect)
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 8)
    zoom += ((focused ? fullWidth / focusWidth : 1) - zoom) * ease
    const span = fullWidth / zoom
    camera.right = span / 2
    camera.left = -camera.right
    camera.top = span / (2 * aspect)
    camera.bottom = -camera.top
    target.set(0, .59, 0)
    if (focused) {
      target.copy(cast[selected].root.position)
      target.y = .86
      if (!compact) target.addScaledVector(new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), span * .18)
    }
    center.lerp(target, ease)
    camera.position.setFromSphericalCoords(cameraDistance, Math.PI / 2 - pitch, yaw).add(center)
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function animate(now: number) {
    const dt = Math.min(.05, (now - previous) / 1000)
    previous = now
    if (!paused) clock += dt
    updateCamera(dt)
    const occupied: { x: number; y: number }[] = []
    const heads = cast.map(({ root }) => {
      projected.copy(root.position)
      projected.y = 1.12
      projected.project(camera)
      return { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2 }
    })
    const headRadius = .52 * width / (2 * camera.right)
    cast.forEach((actor, index) => {
      const { root, model, destination, label } = actor
      root.visible = true
      if (selected >= 0 && selected !== index) {
        root.visible = false
        return
      }
      const held = drag?.index === index && drag.moved
      const roaming = !paused && selected < 0 && drag?.index !== index
      if (roaming && clock >= actor.next && destination.equals(root.position)) {
        destination.copy(root.position)
        destination.x += Math.random() * 4 - 2
        destination.z += Math.random() * 4 - 2
        destination.clampLength(0, roamingRadius)
        actor.next = clock + 3 + Math.random() * 5
      }

      const distance = root.position.distanceTo(destination)
      let advance = 0
      if (roaming && distance > 0) {
        const heading = Math.atan2(destination.x - root.position.x, destination.z - root.position.z)
        const turn = turnToward(model.rotation.y, heading, dt * 5.4)
        model.rotation.y = turn
        // Pivot first. Only advance once local +Z points along the route.
        if (Math.cos(heading - turn) > .99999) {
          const travel = Math.min(distance, dt * walkSpeed)
          const next = root.position.clone().lerp(destination, travel / distance)
          const blocked = cast.some((other) => other !== actor &&
            other.root.position.distanceTo(next) < 1.68 &&
            other.root.position.distanceTo(next) < other.root.position.distanceTo(root.position))
          if (blocked) {
            destination.copy(root.position)
          } else {
            if (travel === distance) root.position.copy(destination)
            else root.position.copy(next)
            advance = travel
          }
        }
      } else if (!paused || selected === index || held) {
        const look = selected === index ? actor.facing : yaw + .23 * Math.sin(clock + index)
        model.rotation.y = reduced.matches ? look : turnToward(model.rotation.y, look, dt * 3.8)
      }

      if (!paused || held || selected === index) {
        actor.phase = (actor.phase + advance / stepLength) % 2
        actor.gait = MathUtils.damp(actor.gait, advance > 0 ? 1 : 0, 17, dt)
      }
      const sway = Math.sin(actor.phase * Math.PI) * actor.gait
      model.position.y = held ? .45 : .009 + Math.abs(sway) * .013
      model.scale.y = 1 + .012 * Math.sin(clock * 2 + index)
      actor.shadow.scale.set(held ? .51 : .99, held ? .36 : .67, 1)
      model.rotation.z = sway * .05
      model.rotation.x = selected === index ? -.035 : MathUtils.lerp(-pitch * .21, .055, actor.gait)
      actor.animate(paused ? 0 : clock, actor.phase, actor.gait, stepLength, held, selected === index)
      for (const [i, volume] of actor.trace.spheres.entries()) {
        actor.blockers[i].getWorldPosition(blockerCenter)
        volume.set(blockerCenter.x, blockerCenter.y, blockerCenter.z, blockerRadii[i])
      }
      if (label) {
        projected.copy(root.position).project(camera)
        const x = (projected.x + 1) * width / 2
        const y = (1 - projected.y) * height / 2 + 9
        const overlap = occupied.some((pos) => Math.abs(x - pos.x) < 82 && Math.abs(y - pos.y) < 25)
        const coversFace = heads.some((head) => Math.abs(x - head.x) < headRadius + 26 &&
          Math.abs(y + 8 - head.y) < headRadius + 8)
        label.hidden = selected >= 0 || overlap || coversFace
        if (!label.hidden) {
          occupied.push({ x, y })
          label.style.left = x + 'px'
          label.style.top = y + 'px'
        }
      }
    })
    renderer.render(scene, camera)
    frame = requestAnimationFrame(animate)
  }

  function ground(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    pointer.set((event.clientX - rect.left) / width * 2 - 1, 1 - (event.clientY - rect.top) / height * 2)
    ray.setFromCamera(pointer, camera)
    return ray.ray.intersectPlane(plane, new Vector3())!
  }

  function down(event: PointerEvent) {
    if (drag || event.button !== 0 || !event.isPrimary) return
    const point = ground(event)
    const targets = cast.filter((actor) => actor.root.visible).flatMap((actor) => actor.hits)
    const hit = ray.intersectObjects(targets, false)[0]
    let index = selected >= 0 || !hit ? -1 : cast.findIndex((actor) => actor.hits.includes(hit.object))
    if (selected < 0 && index < 0) {
      let nearest = 21
      for (const [i, actor] of cast.entries()) {
        if (!actor.root.visible) continue
        projected.copy(actor.root.position)
        projected.y = .7
        projected.project(camera)
        const distance = Math.hypot((projected.x - pointer.x) * width / 2, (projected.y - pointer.y) * height / 2)
        if (distance < nearest) {
          index = i
          nearest = distance
        }
      }
    }
    if (index >= 0) offset.copy(cast[index].root.position).sub(point)
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch, index, moved: false }
    canvas.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    drag.moved = true
    if (drag.index < 0) {
      yaw = drag.yaw - dx * .009
      pitch = clamp(drag.pitch + dy * .006, .25, 1.19)
      return
    }
    const actor = cast[drag.index]
    const next = ground(event).add(offset).clampLength(0, roamingRadius)
    if (cast.some((other) => other !== actor && other.root.position.distanceTo(next) < 1.25)) return
    actor.root.position.copy(next)
    actor.destination.copy(next)
    actor.next = clock + 7
  }

  function up(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    if (event.type === 'pointerup' && !drag.moved && drag.index >= 0) choose(drag.index)
    drag = null
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const visibility = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame)
    if (entry.isIntersecting) frame = requestAnimationFrame(animate)
  })
  visibility.observe(canvas)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('lostpointercapture', up)
  resize()
  center.set(0, .59, 0)
  animate(performance.now())

  let overviewPitch = pitch
  return {
    update(index: number, stopped: boolean) {
      paused = stopped
      setDetail(index >= 0)
      if (index !== selected) {
        if (selected < 0) overviewPitch = pitch
        selected = index
        if (selected >= 0) {
          cast[selected].facing = yaw
          pitch = .18
        } else pitch = overviewPitch
      }
      for (const actor of cast) {
        if (actor.label) actor.label.hidden = true
      }
    },
    rotate(delta: number) { yaw += delta },
    reset() { yaw = -.1; pitch = .69 },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      visibility.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('lostpointercapture', up)
      const geometries = new Set<Mesh['geometry']>()
      const paints = new Set<Material>()
      scene.traverse((object) => {
        if (object instanceof Mesh) {
          geometries.add(object.geometry)
          paints.add(object.material)
        }
      })
      geometries.forEach((geometry) => geometry.dispose())
      paints.forEach((material) => material.dispose())
      shadowMap.dispose()
      renderer.dispose()
    },
  }
}
