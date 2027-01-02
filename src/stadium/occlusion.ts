import * as T from 'three'
import { type Vec, obstructed } from '../game/sector'
import { dockWorld } from '../game/arena'
import { side, forward } from './camera'

// La cámara es ortográfica. Todos los rayos de la pantalla son paralelos.
// Examinar el pecho evita activar la ayuda cuando solo se tapan las botas.
export function coversChest(p: Vec, slope: number, harbor = false) {
  const a = { x: p.x, y: p.y + 1.28, z: p.z }
  const reach = 18 * Math.sqrt(1 - slope * slope)
  const b = { x: a.x + side * reach, y: a.y + 18 * slope, z: a.z + forward * reach }
  return (harbor ? dockWorld.ray(a, b, p.y + 2.18).t : obstructed(a, b, p.y + 2.4)) <= 1
}

// Solo los sólidos del escenario reciben esta variante del material.
// El recorte se mide en metros y termina antes de atravesar el suelo.
const lensVertex = `
  vec3 delta = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz - lens.xyz;
  lensPoint = vec4( mat3(viewMatrix) * delta, delta.y );
`
const lensFragment = `
  if (lens.w > 0.0 && lensPoint.z > 0.39 && lensPoint.w > -0.98) {
    float radius = length(lensPoint.xy * vec2(1.0,0.88));
    float mask = 1.0 - smoothstep(lens.w*0.70, lens.w, radius);
    float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711,0.00584))));
    if (grain < mask) discard;
  }
`
const lensShade = `
 if(lens.w > 0.0){
  float r=length(lensPoint.xy*vec2(1.0,0.88))/lens.w;
  float inside=1.0-smoothstep(0.94,1.08,r);
  gl_FragColor.rgb*=mix(vec3(1.),vec3(0.51,0.56,0.64),inside);
 }
`
const header = 'uniform vec4 lens; varying vec4 lensPoint;\n'
const layer = 1
export class Occlusion {
  private lens = new T.Vector4()
  private world: T.Material[] = []
  private usingLens = false
  private radius = 0
  private previous = -1
  private ghost = false
  // Color plano tramado. Dos piezas superpuestas del equipo dejan el mismo color
  // en el mismo píxel, sin acumular transparencias ni reservar un búfer de esténcil.
  private material = new T.ShaderMaterial({
    vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `void main(){
    float stripe=mod(floor(gl_FragCoord.y)+floor(gl_FragCoord.x),6.);
    if(stripe<2.)discard;
    gl_FragColor=stripe<3.?vec4(.93,.38,.065,1.):vec4(1.,.72,.22,1.);
  }`,
    depthFunc: T.GreaterDepth,
    depthWrite: false,
  })
  constructor(root: T.Group, operator: T.Group) {
    operator.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) o.layers.enable(layer)
    })
    const materials = new Set<T.Material>()
    root.traverse((o) => {
      if (o instanceof T.Mesh && !(o.material instanceof T.MeshBasicMaterial)) materials.add(o.material)
    })
    this.world = Array.from(materials)
  }
  private aperture(on: boolean) {
    if (on === this.usingLens) return
    this.usingLens = on
    for (const m of this.world) {
      m.onBeforeCompile = on
        ? (shader) => {
            shader.uniforms.lens = { value: this.lens }
            shader.vertexShader =
              header +
              shader.vertexShader.replace(
                '#include <project_vertex>',
                lensVertex + '\n#include <project_vertex>',
              )
            shader.fragmentShader =
              header +
              shader.fragmentShader
                .replace(
                  '#include <clipping_planes_fragment>',
                  lensFragment + '\n#include <clipping_planes_fragment>',
                )
                .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + lensShade)
          }
        : T.Material.prototype.onBeforeCompile
      m.needsUpdate = true
    }
  }
  moving = false
  update(mode: number, p: Vec, clock: number, slope: number, interior: boolean, harbor = false) {
    this.aperture(mode === 2)
    const blocked = mode !== 0 && !interior && coversChest(p, slope, harbor)
    this.ghost = mode === 1 && blocked
    const target = mode === 2 && blocked ? 2.04 : 0
    const dt = clock - this.previous
    const step = dt < 0 || this.previous < 0 ? 3 : dt * 15
    this.previous = clock
    this.radius = mode === 2 ? this.radius + T.MathUtils.clamp(target - this.radius, -step, step) : 0
    this.moving = this.radius !== target
    this.lens.set(p.x, p.y + 1.03, p.z, this.radius)
  }
  render(renderer: T.WebGLRenderer, objects: T.Scene, camera: T.OrthographicCamera) {
    if (this.ghost) {
      const mask = camera.layers.mask
      camera.layers.set(layer)
      objects.overrideMaterial = this.material
      renderer.render(objects, camera)
      objects.overrideMaterial = null
      camera.layers.mask = mask
    }
    // Conservamos la profundidad del escenario para el jugador, las sombras y las trazadoras.
    renderer.render(objects, camera)
  }
}
