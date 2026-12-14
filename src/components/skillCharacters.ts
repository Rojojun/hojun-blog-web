import type { CharacterStyle } from '../model/skills'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, ExtrudeGeometry, Shape, TubeGeometry, Vector3,
} from 'three'

type Point = [number, number, number]
const ink = 0x172039
const cream = 0xfff6dc
const sides = [-1, 1]

// A shared coat with unique roots. Each prefix covers the full surface for lower detail.
export function makeFleece(count: number) {
  const positions = new Float32Array(count * 15)
  const normals = new Int8Array(positions.length)
  const colors = new Uint8Array(positions.length)
  const indices = count * 5 > 65535 ? new Uint32Array(count * 9) : new Uint16Array(count * 9)
  const root = new Vector3()
  const along = new Vector3()
  const across = new Vector3()
  const point = new Vector3()
  const tilt = new Vector3()
  let seed = 4321
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }

  let cursor = 0
  function vertex(length: number, width: number, height: number, value: number) {
    point.copy(root).multiplyScalar(1 + height).addScaledVector(along, length).addScaledVector(across, width)
    point.toArray(positions, cursor)
    tilt.toArray(normals, cursor)
    colors.fill(Math.min(255, value * 255), cursor, cursor + 3)
    cursor += 3
  }

  for (let i = 0; i < count; i++) {
    root.setFromSphericalCoords(1, Math.acos(2 * random() - 1), random() * Math.PI * 2)
    const { x, y, z } = root
    // Nearby roots share a tuft. Sweep back over the crown and down along the cheeks.
    const tuft = Math.sin(13 * x + 7 * z + 2 * Math.sin(9 * y - 5 * x))
    const curl = Math.sin(19 * z - 11 * y + 3 * tuft)
    const grain = Math.sin(36 * x + 23 * y - 14 * z + 2 * curl)
    along.set(.31 * tuft + .13 * grain + .24 * x, -1, -.65 * Math.max(0, y) + .32 * curl)
    along.projectOnPlane(root).normalize().applyAxisAngle(root, (random() - .5) * .74)
    across.crossVectors(along, root)
    tilt.copy(root).addScaledVector(across, .24 * (random() - .5) + .12 * curl).setLength(127)
    const trim = 1 - .82 * Math.max(0, (z - .5) * 2)
    const guard = random() < .13
    const pile = trim * (1 + .19 * tuft + .14 * curl + .08 * grain)
    const height = pile * (.065 + random() * .056 + (guard ? .043 : 0))
    const length = (.105 + random() * .095 + (guard ? .069 : 0)) * (.28 + .72 * pile)
    const bend = length * (.19 * curl + .24 * (random() - .5))
    const width = (count < 10000 ? .026 : i < 5000 ? .014 : .0028) * (.61 + random() * .72)
    const light = .87 + random() * .16 + .045 * grain
    vertex(0, -width, -.003, .65 * light)
    vertex(0, width, -.003, .65 * light)
    vertex(length * .39, bend * .17 - width * .52, height * .88, light)
    vertex(length * .39, bend * .17 + width * .52, height * .88, light)
    vertex(length, bend, height * (.64 + .47 * random()), light * 1.13)
    const v = i * 5
    indices.set([v, v + 1, v + 2, v + 2, v + 1, v + 3, v + 2, v + 3, v + 4], i * 9)
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3, true))
  geometry.setAttribute('color', new BufferAttribute(colors, 3, true))
  return geometry
}

// A softly domed face with the blush baked into its vertex colors.
export function makeFace() {
  const face = new SphereGeometry(1, 64, 40)
  const points = face.getAttribute('position')
  const colors = new Float32Array(points.count * 3)
  const skin = new Color(0xffe4c3)
  const rose = new Color(0xff978f)
  const tint = new Color()
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i)
    const y = points.getY(i)
    const z = points.getZ(i)
    const u = Math.sign(x) * Math.abs(x) ** .79 * (1 - y * .07)
    const v = Math.sign(y) * Math.abs(y) ** .79
    const cheek = Math.exp(-(((Math.abs(u) - .59) / .24) ** 2 + ((v + .22) / .33) ** 2))
    tint.copy(skin).lerp(rose, .52 * cheek).toArray(colors, i * 3)
    points.setXYZ(i, u, v, z)
  }
  face.setAttribute('color', new Float32BufferAttribute(colors, 3))
  face.computeVertexNormals()
  return face
}

// Flatten the sole and round the toe box, including the fibers on its surface.
export function makeBoot(base: BufferGeometry) {
  const boot = base.clone()
  const points = boot.getAttribute('position')
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i)
    const z = points.getZ(i)
    const flare = 1 + .43 * Math.max(0, -y)
    points.setXYZ(i, points.getX(i) * flare, Math.max(-.68, y), z * flare)
  }
  if (base instanceof SphereGeometry) boot.computeVertexNormals()
  return boot
}

export function character(style: CharacterStyle, sphere: SphereGeometry, paint: (color: number, fur?: boolean) => MeshStandardMaterial,
  fleece: BufferGeometry, fineFleece: BufferGeometry, face: BufferGeometry,
  boot: BufferGeometry, bootFur: BufferGeometry) {
  const model = new Group()
  const eyes: Group[] = []
  const feet: Group[] = []
  const arms: Group[] = []
  const palms: Mesh[] = []
  const color = Number.parseInt(style.color.slice(1), 16)
  const { model: species, accessory, expression: mood } = style
  let ornament: ((time: number) => void) | undefined

  function oval(tint: number, x: number, y: number, z: number, w: number, h: number, d: number, fluffy = true) {
    const material = paint(tint)
    const mesh = new Mesh(sphere, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    if (fluffy) mesh.add(new Mesh(fineFleece, paint(tint, true)))
    model.add(mesh)
    return mesh
  }

  function stitch(tint: number, thickness: number, ...path: Point[]) {
    const curve = new CatmullRomCurve3(path.map((point) => new Vector3(...point)))
    const thread = new Mesh(new TubeGeometry(curve, 16, thickness, 8), paint(tint))
    model.add(thread)
    return thread
  }

  function emblem(...path: [number, number][]) {
    const points: Point[] = path.map(([x, y]) => [x, .55 + y, .034 + .318 * Math.sqrt(1 - (x / .37) ** 2 - (y / .41) ** 2)])
    stitch(cream, .022, ...points)
  }

  const wide = species === 'dino' || accessory === 'cloud'
  const headWidth = wide ? .508 : .466
  const headHeight = species === 'sprout' ? .46 : .414
  const body = oval(color, 0, .55, 0, .37, .41, .318, false)
  const head = oval(color, 0, 1.087, .016, headWidth, headHeight, .404, false)
  body.add(new Mesh(fleece, paint(color, true)))
  head.add(new Mesh(fleece, paint(color, true)))
  const mask = new Mesh(face, paint(0xffffff, true))
  mask.position.set(0, 1.103, .333)
  mask.scale.set(headWidth * .727, .242, .126)
  model.add(mask)
  const smug = mood === 'smug'
  const dry = mood === 'dry' || mood === 'skeptical'
  const fierce = mood === 'fierce'
  const plate = species === 'dino' ? (accessory === 'wings' ? 0x7888e5 : 0xffc364) : null
  const features = new Group()
  features.position.y = mask.position.y
  model.add(features)
  features.attach(mask)
  for (const side of sides) {
    const arm = new Group()
    arm.position.set(side * .324, .765, .012)
    const palm = oval(color, 0, -.371, .031, .102, .138, .109)
    const thumb = oval(color, -side * .068, -.388, .101, .048, .073, .049)
    thumb.rotation.z = side * .39
    arm.add(oval(color, 0, -.203, 0, .108, .251, .111), palm, thumb)
    const foot = new Group()
    foot.position.set(side * .19, .138, .04)
    foot.rotation.y = side * .12
    const sole = new Mesh(boot, paint(color))
    sole.scale.set(.146, .2, .188)
    sole.position.z = .026
    sole.add(new Mesh(bootFur, paint(color, true)))
    foot.add(oval(color, 0, .134, -.028, .154, .188, .155), sole)

    const eye = new Group()
    eye.position.set(side * .151, 1.119, .449)
    eye.rotation.y = side * .15
    const closed = mood === 'joy' || (mood === 'wink' && side > 0)
    if (closed) {
      eye.add(stitch(ink, .011, [-.047, -.009, .006], [0, .018, .006], [.047, -.009, .006]))
    } else {
      const height = dry ? .018 : smug ? .024 : mood === 'curious' ? .044 : .036
      const glance = dry ? -.022 : smug ? .015 : 0
      eye.add(
        oval(0x201b26, glance, 0, 0, .036, height, .024, false),
        oval(0xfffcf5, glance - .01, height * .3, .022, .007, .006, .004, false),
      )
      if (smug || dry || fierce) {
        const slope = fierce ? .027 : smug ? .016 : 0
        eye.add(stitch(ink, .01, [-side * .052, height - slope, .021],
          [side * .052, height + slope, .021]))
        if (side > 0 && !fierce) {
          const rise = .08
          eye.add(stitch(ink, .009, [-side * .049, rise, 0],
            [.002, rise + .025, -.004], [side * .042, rise + .025, -.012]))
        }
      }
    }
    model.add(arm, foot, eye)
    features.attach(eye)
    palms.push(palm)
    arms.push(arm)
    feet.push(foot)
    eyes.push(eye)
  }
  if (mood === 'joy' || fierce) {
    const width = fierce ? .053 : .073
    features.attach(oval(ink, 0, 1.034, .455, width, .041, .012, false))
    features.attach(oval(0xf48885, 0, 1.014, .465, width * .62, .016, .006, false))
  } else if (mood === 'curious' && species !== 'dino') {
    features.attach(oval(ink, 0, 1.039, .458, .025, .03, .009, false))
  } else if (dry) {
    features.attach(stitch(ink, .009, [-.055, 1.036, .456], [0, 1.04, .459], [.055, 1.033, .456]))
  } else if (smug) {
    features.attach(stitch(ink, .01, [-.058, 1.042, .458], [.025, 1.038, .46], [.089, 1.073, .459]))
  } else {
    features.attach(stitch(ink, .009, [-.064, 1.057, .46], [0, 1.027, .459], [.064, 1.057, .46]))
  }

  let tail: Group | undefined
  if (plate) {
    for (const side of sides) {
      oval(plate, side * .274, 1.452, -.072, .088, .158, .094).rotation.z = -side * .48
    }
    // The crest continues down the back onto a curling, articulated tail.
    for (let i = 0; i < 4; i++) {
      const angle = .59 + i * .47
      oval(plate, 0, 1.087 + .44 * Math.cos(angle), -.45 * Math.sin(angle),
        .079, .162, .107).rotation.x = -angle
    }
    tail = new Group()
    tail.position.set(0, .426, -.19)
    tail.add(
      oval(color, .096, -.027, -.164, .189, .177, .298),
      oval(color, .323, -.01, -.367, .293, .145, .148),
      oval(color, .567, .086, -.377, .193, .094, .102),
      oval(plate, .225, .137, -.335, .085, .116, .074),
      oval(plate, .42, .135, -.376, .065, .087, .06),
    )
    tail.children[0].rotation.y = -.49
    tail.children[2].rotation.z = .56
    model.add(tail)
  }

  for (const side of sides) {
    if (species === 'rabbit') {
      oval(side < 0 ? 0xfe9a8f : color, side * .259, 1.454, -.02, .115, .229, .115).rotation.z = -side * .395
    } else if (species === 'bear') {
      oval(color, side * .385, 1.33, -.02, .147, .15, .126)
      oval(cream, side * .399, 1.354, .079, .078, .081, .026, false)
    } else if (species === 'cat') {
      oval(color, side * .342, 1.384, 0, .115, .166, .127).rotation.z = -side * .67
      for (const y of [1.032, 1.075]) stitch(ink, .005, [side * .253, y, .421], [side * .371, y - .01, .369])
    } else if (species === 'elephant') {
      oval(color, side * .431, 1.117, -.059, .201, .25, .123)
    } else if (species === 'dolphin') {
      oval(color, side * .13, .398, -.4, .218, .082, .12).rotation.z = side * .68
    } else if (species === 'penguin') {
      oval(cream, side * .26, .503, .205, .064, .162, .056).rotation.z = side * .2
    } else if (species === 'chick') {
      oval(0xffbb53, side * .48, .586, .102, .093, .143, .096).rotation.z = side * .52
    } else if (species === 'sprout') {
      oval(0x71be58, side * .183, 1.468, -.05, .195, .075, .077).rotation.z = side * .52
    }
  }
  if (species === 'dolphin') oval(color, 0, 1.483, -.1, .075, .209, .167).rotation.x = -.64
  if (species === 'chick' || species === 'penguin') {
    features.attach(oval(0xffb03a, 0, 1.082, .463, .05, .023, .048, false))
    if (species === 'chick') oval(color, -.055, 1.506, -.02, .072, .144, .088).rotation.z = .54
  }

  switch (accessory) {
    case 'initial':
      emblem([-.094, -.106], [-.094, .104])
      emblem([.094, .105], [-.027, 0], [.096, -.102])
      break
    case 'coffee': {
      oval(0xffd5ac, 0, 1.483, 0, .126, .093, .114)
      const curl = stitch(cream, .024, [0, 1.511, 0], [-.065, 1.612, 0], [.017, 1.702, 0], [0, 1.773, 0])
      ornament = (time) => { curl.position.x = .024 * Math.sin(time * 2.3) }
      emblem([-.117, .069], [-.069, -.067], [.063, -.067], [.103, .069], [-.117, .069])
      emblem([.098, .042], [.155, .029], [.078, -.034])
      break
    }
    case 'leaves': {
      const leaf = oval(0x4aae58, .137, 1.59, 0, .212, .082, .085)
      oval(0xaae666, -.126, 1.56, 0, .168, .083, .095).rotation.z = -.53
      ornament = (time) => { leaf.rotation.z = .58 + .14 * Math.sin(time * 2) }
      emblem([-.094, -.102], [-.08, .052], [.107, .127], [.065, -.043], [-.094, -.102])
      break
    }
    case 'cloud':
      for (const s of sides) oval(cream, s * .217, 1.436, -.066, .161, .143, .161)
      oval(cream, 0, 1.5, -.077, .185, .168, .182)
      emblem([-.146, .014], [0, -.056], [.146, .014])
      emblem([.084, .048], [.15, .027], [.144, -.039])
      break
    case 'leaf':
      oval(0x189465, 0, 1.553, -.047, .114, .235, .089).rotation.z = -.3
      emblem([0, -.137], [-.09, 0], [0, .137], [.09, 0], [0, -.137])
      emblem([0, -.127], [0, .043])
      break
    case 'wave':
      emblem([-.149, -.028], [-.05, .043], [.053, -.043], [.146, .027])
      break
    case 'headset':
      for (const s of sides) {
        oval(0x88d9ff, s * .445, 1.083, 0, .104, .176, .155)
        emblem([s * .084, .088], [s * .158, 0], [s * .084, -.088])
      }
      emblem([-.037, -.11], [.037, .11])
      break
    case 'sun':
      for (let i = -3; i <= 3; i++) {
        const a = i * .47
        oval(0xf97852, Math.sin(a) * .457, 1.087 + Math.cos(a) * .42, -.134, .093, .172, .11).rotation.z = -a
      }
      for (let i = 0; i < 3; i++) {
        const x = .114 * Math.cos(i * Math.PI / 3)
        const y = .114 * Math.sin(i * Math.PI / 3)
        emblem([-x, -y], [x, y])
      }
      break
    case 'star': {
      const star = new Shape()
      star.moveTo(0, .177)
      star.quadraticCurveTo(.022, .022, .177, 0)
      star.quadraticCurveTo(.022, -.022, 0, -.177)
      star.quadraticCurveTo(-.022, -.022, -.177, 0)
      star.quadraticCurveTo(-.022, .022, 0, .177)
      const sparkle = new Mesh(new ExtrudeGeometry(star, {
        depth: .035, bevelSize: .01, bevelThickness: .01, bevelSegments: 3,
      }), paint(0x5287fc))
      sparkle.position.set(.09, 1.71, 0)
      model.add(sparkle)
      ornament = (time) => { sparkle.rotation.z = .15 * Math.sin(time * 2) }
      emblem([0, .127], [.046, .045], [.13, 0], [.045, -.045], [0, -.127],
        [-.045, -.045], [-.13, 0], [-.046, .045], [0, .127])
      break
    }
    case 'bracket':
      for (const s of sides) {
        emblem([s * .07, .107], [s * .131, .097], [s * .131, -.097], [s * .07, -.107])
      }
      break
    case 'trunk':
      emblem([-.134, -.033], [-.122, .085], [0, .109], [.12, .081], [.134, -.03], [.037, -.022], [.025, -.127], [-.05, -.099])
      break
    case 'stack':
      for (let i = 0; i < 3; i++) {
        oval(i === 1 ? 0xff9a8e : color, 0, 1.457 + .075 * i, -.066, .246 - i * .042, .072, .186 - i * .029)
        emblem([-.125, .117 - i * .078], [0, .048 - i * .078], [.125, .117 - i * .078])
      }
      break
    case 'antenna':
      for (const s of sides) {
        stitch(color, .029, [s * .147, 1.405, 0], [s * .28, 1.583, 0])
        oval(0xadb8f0, s * .295, 1.605, 0, .086, .086, .086)
        emblem([s * .109, .098], [0, 0], [s * .109, -.098])
      }
      break
    case 'terminal':
      oval(0xffcc60, .091, 1.486, -.049, .074, .137, .075).rotation.z = -.64
      emblem([-.136, .077], [-.042, 0], [-.136, -.077])
      emblem([.008, -.076], [.126, -.076])
      break
    case 'wings':
      for (const s of sides) {
        oval(0xa6f3ff, s * .511, 1.187, -.04, .172, .076, .099).rotation.z = s * .56
        oval(0x8de6fa, s * .499, 1.077, -.04, .142, .065, .083)
      }
      emblem([-.144, .054], [.139, .054])
      emblem([-.094, -.043], [.097, -.043])
      break
  }

  function animate(time: number, phase: number, gait: number, stepLength: number, held: boolean, focused: boolean) {
    ornament?.(time)
    features.rotation.z = (smug ? -.118 : mood === 'skeptical' ? .136 : mood === 'wink' ? .085 : 0)
      * (focused ? 1.35 : 1)
    if (tail) tail.rotation.y = -.18 + .19 * Math.sin(time * 2.1 + color) + gait * .15 * Math.sin(phase * Math.PI)
    const blink = time > 0 && (time + color % 43 * .1) % 4.7 < .13
    for (const eye of eyes) eye.scale.y = blink ? .12 : focused && !dry ? 1.07 : 1
    arms.forEach((arm, i) => {
      const side = sides[i]
      const wave = focused && !dry && i === 1
      const target = held ? 1.42 : wave ? 2.14 + .28 * Math.sin(time * 5) : .34 + .045 * Math.sin(time * 2)
      arm.rotation.z = side * target
      // The planted foot moves back by exactly the distance the body travels.
      const cycle = (phase + i) % 2
      const swing = cycle >= 1
      const progress = cycle % 1
      const lift = swing ? Math.sin(progress * Math.PI) : 0
      const reach = swing ? -Math.cos(progress * Math.PI) : 1 - 2 * progress
      const step = reach * gait
      arm.rotation.x = step * .48 - .12
      arm.rotation.y = side * (wave || held ? .06 : .39)
      feet[i].position.z = .04 + step * stepLength / 2
      feet[i].position.y = .138 + lift * gait * .1
      feet[i].rotation.x = held ? -.55 : -.32 * step * lift
    })
  }

  return { model, animate, blockers: [head, body, ...palms, ...feet] }
}
