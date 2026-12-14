import {
  DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera,
  Scene, SphereGeometry, WebGLRenderer,
} from 'three'
import type { CharacterStyle } from '../model/skills'
import { character, makeBoot, makeFace, makeFleece } from './skillCharacters'

export function createPreview(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(240, 240, false)
  const camera = new OrthographicCamera(-1.08, 1.08, 1.08, -1.08, .1, 10)
  camera.position.set(0, 1.4, 5)
  camera.lookAt(0, .91, 0)
  const scene = new Scene()
  const key = new DirectionalLight(0xfff3d9, 2.2)
  key.position.set(-4, 6, 4)
  scene.add(key, new HemisphereLight(0xfff9f0, 0xc0dcb5, 2))
  const sphere = new SphereGeometry(1, 24, 16)
  const coat = makeFleece(42000)
  const fur = makeFleece(2400)
  const face = makeFace()
  const boot = makeBoot(sphere)
  const bootFur = makeBoot(fur)
  const shared = new Set([sphere, coat, fur, face, boot, bootFur])
  const materials = new Map<number, MeshStandardMaterial>()
  function paint(color: number, fiber = false) {
    const id = fiber ? 0x1000000 + color : color
    let material = materials.get(id)
    if (!material) {
      material = new MeshStandardMaterial({ color, vertexColors: fiber, roughness: .96 })
      materials.set(id, material)
    }
    return material
  }
  let actor: ReturnType<typeof character> | undefined
  function clear() {
    if (!actor) return
    scene.remove(actor.model)
    actor.model.traverse(child => {
      if (child instanceof Mesh && !shared.has(child.geometry)) child.geometry.dispose()
    })
    materials.forEach(material => material.dispose())
    materials.clear()
  }
  return {
    show(style: CharacterStyle, rotation: number) {
      clear()
      actor = character(style, sphere, paint, coat, fur, face, boot, bootFur)
      actor.animate(0, 0, 0, .27, false, false)
      actor.model.rotation.y = rotation
      scene.add(actor.model)
      renderer.render(scene, camera)
    },
    dispose() {
      clear()
      shared.forEach(shape => shape.dispose())
      renderer.dispose()
    },
  }
}
