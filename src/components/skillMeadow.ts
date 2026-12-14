import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
} from 'three'

export const roamingRadius = 5.15

// Keep the walking area level so the feet, drag plane and traced shadows agree.
function elevation(x: number, z: number) {
  const hills = MathUtils.smoothstep(Math.hypot(x, z), roamingRadius + 2.5, 15)
  return hills * (1.25 + .6 * Math.sin(.53 * x + .2 * z) + .48 * Math.cos(.61 * z - .17 * x))
}

function patch(x: number, z: number) {
  return .5 + .23 * Math.sin(x * .8 + Math.sin(z)) + .17 * Math.cos(z * 1.28 - x * .54)
    + .09 * Math.sin(z * 3.4 + x * 2.6)
}

export function createMeadow() {
  const meadow = new Group()
  const ground = new PlaneGeometry(88, 88, 280, 280)
  ground.rotateX(-Math.PI / 2)
  const points = ground.getAttribute('position')
  const colors = new Float32Array(points.count * 3)
  const shade = new Color(0x67af74)
  const sun = new Color(0xc4df87)
  const tint = new Color()
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i)
    const z = points.getZ(i)
    points.setY(i, elevation(x, z))
    tint.lerpColors(shade, sun, patch(x, z)).toArray(colors, i * 3)
  }
  ground.setAttribute('color', new Float32BufferAttribute(colors, 3))
  ground.computeVertexNormals()
  meadow.add(new Mesh(ground, new MeshStandardMaterial({ vertexColors: true, roughness: 1 })))

  // Batch grass and wildflowers into a single mesh, with denser detail near the characters.
  const vertices: number[] = []
  const tones: number[] = []
  let seed = 73
  function random() {
    seed = seed * 16807 % 2147483647
    return seed / 2147483647
  }
  const leaf = new Color(0x499665)
  const tip = new Color(0xdaf398)
  const daisy = new Color(0xfffdf2)
  const buttercup = new Color(0xffe366)
  const center = new Color(0xffb439)
  const petals = [daisy, daisy, buttercup, new Color(0xdcd2ff)]

  for (let i = 0; i < 12500; i++) {
    const angle = random() * Math.PI * 2
    const radius = Math.sqrt(random()) * (i < 8500 ? 9 : 18)
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const y = elevation(x, z) - .015
    const height = (.072 + random() * .115) * (radius < roamingRadius ? .65 : 1.3)
    const tone = patch(x, z)
    for (let blade = 0; blade < 3; blade++) {
      const direction = angle + blade * 2.1
      const dx = Math.cos(direction) * height
      const dz = Math.sin(direction) * height
      vertices.push(
        x - dz * .12, y, z + dx * .12,
        x + dz * .12, y, z - dx * .12,
        x + dx * .62 + height * .36, y + height, z + dz * .62,
      )
      tint.lerpColors(leaf, tip, tone * .46)
      tones.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b)
      tint.lerpColors(leaf, tip, .32 + tone * .37 + random() * .29)
      tones.push(tint.r, tint.g, tint.b)
    }
    if (random() > (radius < roamingRadius ? .009 : .047)) continue
    const petal = petals[Math.floor(random() * petals.length)]
    const size = .047 + random() * .05
    const top = y + height
    for (let j = 0; j < 5; j++) {
      const a = angle + j * Math.PI * .4
      const dx = Math.cos(a) * size
      const dz = Math.sin(a) * size
      vertices.push(
        x, top, z,
        x + dx - dz * .48, top + .029, z + dz + dx * .48,
        x + dx + dz * .48, top + .029, z + dz - dx * .48,
      )
      tones.push(center.r, center.g, center.b, petal.r, petal.g, petal.b, petal.r, petal.g, petal.b)
    }
  }
  const foliage = new BufferGeometry()
  foliage.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  foliage.setAttribute('color', new Float32BufferAttribute(tones, 3))
  meadow.add(new Mesh(foliage, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })))
  return meadow
}
