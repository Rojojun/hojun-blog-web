import { Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three'

// Each patch traces only the nearby object. Casting against the plush volumes
// avoids testing every strand of fur for every sample of the sunlight.
export function shadowPatch(light: Vector3, count: number, width: number, depth: number) {
  const spheres = Array.from({ length: count }, () => new Vector4())
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    defines: { SPHERES: count },
    uniforms: {
      lightDirection: { value: light.clone().normalize() },
      blockers: { value: spheres },
    },
    vertexShader: `
      varying vec3 receiver;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.);
        receiver = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec3 receiver;
      uniform vec3 lightDirection;
      uniform vec4 blockers[SPHERES];

      float shadowRay(vec3 ray) {
        float blocked = 0.;
        for (int i = 0; i < SPHERES; i++) {
          vec3 delta = blockers[i].xyz - receiver;
          float t = dot(delta, ray);
          if (t <= 0.) continue;
          vec3 nearest = delta - t * ray;
          float r = blockers[i].w;
          float blur = .014 + .084 * t;
          blocked = max(blocked, 1. - smoothstep(r - blur, r + blur, length(nearest)));
        }
        return blocked;
      }

      void main() {
        float occlusion = 0.;
        for (int i = 0; i < 8; i++) {
          float angle = float(i) * 2.399963;
          vec2 sampleOffset = vec2(cos(angle), sin(angle)) * sqrt((float(i) + .5) / 8.);
          vec3 ray = normalize(lightDirection + vec3(sampleOffset.x * .29, 0., sampleOffset.y * .22));
          occlusion += shadowRay(ray);
        }
        gl_FragColor = vec4(.018, .069, .034, .33 * occlusion / 8.);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new Mesh(new PlaneGeometry(width, depth), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = .006
  return { mesh, spheres }
}
