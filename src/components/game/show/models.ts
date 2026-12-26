import {
  Color,
  Group,
  BufferGeometry,
  LatheGeometry,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  BoxGeometry,
  Vector2,
  Float32BufferAttribute,
  Object3D,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { portrait, type Name } from './faces'

const cream = '#fff1d4',
  gold = '#ffb526',
  red = '#d81730',
  navy = '#192c48'
const palette: Record<Name, string[]> = {
  Ashley: ['#c51430', cream, '#870f2f', '#611c28'],
  Trey: ['#036044', red, '#243651', '#392027'],
  Harriett: ['#178071', '#f7d679', '#104f49', '#51252b'],
  Richard: ['#283e78', '#ce1522', '#28364c', '#331e1b'],
  Jamie: ['#f4e9cb', '#9b1839', '#682638', '#773042'],
  Jimmy: ['#b21818', '#135841', '#24414c', '#55261f'],
  Ben: ['#234e68', '#f6aa27', '#20314c', '#592719'],
  Autumn: ['#8c173f', '#ffe2c8', '#382446', '#461c32'],
  Parker: ['#269884', '#fed451', '#02715b', '#864129'],
  AutumnDog: ['#ba6032', red, cream, red],
  Heather: ['#14604f', '#f3d873', '#26365a', '#4a2a2c'],
  Christian: ['#0c5a40', red, '#24345a', '#4b2b1e'],
  Steve: ['#124f3c', '#cf2038', '#26324f', '#46281c'],
}
const { PI, sin, cos } = Math
export function wool() {
  return new ShaderMaterial({
    vertexColors: true,
    vertexShader: `varying vec3 rgb; varying vec3 n;
 void main(){rgb=color;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 rgb; varying vec3 n;
 void main(){
 vec3 N=normalize(n);
 float light=max(0.,dot(N,normalize(vec3(-.5,.64,.66))));
 float back=max(0.,dot(N,normalize(vec3(.7,.51,-.48))));
 float edge=pow(1.-max(0.,N.z),3.);
 float gloss=pow(max(dot(N,normalize(vec3(-.32,.42,.85))),0.),20.);
 vec3 color=rgb*(vec3(.36,.40,.53)+vec3(.94,.81,.65)*light)+vec3(1.,.61,.23)*back*.82+vec3(.46,.54,.83)*.32*edge+vec3(.08,.066,.049)*gloss;
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`,
  })
}
export function joint(parent: Object3D, x = 0, y = 0, z = 0) {
  const o = new Group()
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
// One draw per moving joint, including the contrasting piping, buttons and knit motifs.
export class Pieces {
  geos: BufferGeometry[] = []
  add(shape: BufferGeometry, color: string, x: number, y: number, z: number, roll = 0) {
    const g = shape
    if (!shape.index) throw Error('Expected indexed geometry')
    g.rotateZ(roll)
    g.translate(x, y, z)
    const c = new Color(color),
      rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i)
    g.setAttribute('color', new Float32BufferAttribute(rgb, 3))
    this.geos.push(g)
  }
  ball(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    a = 0,
    segments = 12,
  ) {
    this.add(
      new SphereGeometry(1, segments, Math.max(5, Math.round(segments * 0.65))).scale(w, h, d),
      color,
      x,
      y,
      z,
      a,
    )
  }
  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    this.add(new BoxGeometry(w, h, d), color, x, y, z, a)
  }
  turn(color: string, x: number, y: number, z: number, path: number[][], depth = 1, a = 0) {
    this.add(
      new LatheGeometry(
        path.map(([h, r]) => new Vector2(r, h)),
        22,
      ).scale(1, 1, depth),
      color,
      x,
      y,
      z,
      a,
    )
  }
  bake(parent: Object3D, mat: ShaderMaterial) {
    const out = mergeGeometries(this.geos, false)
    this.geos.forEach((g) => g.dispose())
    this.geos = []
    parent.add(new Mesh(out, mat))
  }
}
export function shadowMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#152144ea')
  g.addColorStop(0.38, '#182650a8')
  g.addColorStop(0.73, '#2f40773c')
  g.addColorStop(1, '#23346800')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}
export function ground(parent: Group, map: CanvasTexture, w: number, h: number) {
  const oval = new Mesh(
    new PlaneGeometry(w, h),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  parent.add(oval)
  oval.position.set(0, 0, -65)
  return oval
}
function embroidery(p: Pieces, r: number, h: number, thread: string) {
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.428,
      x = r * sin(a),
      z = r * 0.773 * cos(a)
    if (i % 2 === 0) {
      p.box(thread, x, h, z + 0.45, 2.2, 12, 1.6)
      for (const s of [-1, 1]) p.box(thread, x, h, z, 1.9, 11, 2.4, s * 1.03)
    } else p.box(thread, x, h, z, 4.6, 4.6, 2.2, 0.785)
  }
}
/** Radius of Steve's ring of ornaments. */
const JUGGLE = 25
export function makeModel(
  name: Name,
  photo: HTMLImageElement,
  mat: ShaderMaterial,
  shade: CanvasTexture,
) {
  const [coat, scarf, trouser, shoe] = palette[name]
  const female = ['Ashley', 'Harriett', 'Jamie', 'Autumn', 'Heather'].includes(name),
    baby = name === 'Parker',
    dog = name === 'AutumnDog'
  const base = new Group(),
    body = joint(base),
    spin = joint(body),
    head = joint(spin, 0, 82, 2)
  const face = portrait(name, photo)
  head.add(face.mesh)
  const p = new Pieces()
  const shadow = ground(base, shade, dog ? 166 : 161, dog ? 25 : 27)
  const w = female ? 31 : baby ? 37 : name === 'Richard' || name === 'Steve' ? 39 : 35
  const tail = joint(spin),
    accessory = joint(spin)
  if (!dog) {
    p.ball(trouser, 0, 0, 0, w * 0.91, 15, 20)
    p.turn(
      coat,
      0,
      0,
      0,
      [
        [-7, 0],
        [-7, w - 5],
        [-5, w],
        [1, w + 1],
        [19, w - 1],
        [33, w - (female ? 5 : 2)],
        [58, w - 2],
        [64, w - 5],
        [72, 17],
        [75, 0],
      ],
      0.78,
    )
    const knit = name === 'Jamie' ? scarf : cream
    p.turn(
      knit,
      0,
      0,
      0,
      [
        [-4, w + 0.5],
        [-2, w + 1.3],
        [0.5, w + 1.5],
      ],
      0.785,
    )
    p.turn(
      knit,
      0,
      0,
      0,
      [
        [17, w + 0.2],
        [19, w + 0.1],
      ],
      0.79,
    )
    embroidery(p, w + 0.23, 8, knit)
    for (const y of [29, 42, 55]) {
      p.ball('#682722', 0, y - 1, (w - 1.3) * 0.78, 3.2, 3.35, 1.6)
      p.ball(gold, 0, y, (w - 1.1) * 0.78, 2.95, 2.95, 2.1)
    }
    p.ball('#da8252', 0, 81, 4, 17, 21, 17)
    p.turn(
      scarf,
      0,
      0,
      0,
      [
        [62, 15],
        [63, 23],
        [67, 28],
        [72, 29],
        [78, 25],
        [80, 19],
        [80, 0],
      ],
      0.93,
      -0.1,
    )
    p.turn(
      scarf,
      0,
      0,
      0,
      [
        [68, 19],
        [71, 26],
        [77, 29],
        [81, 27],
        [84, 21],
        [84, 0],
      ],
      0.95,
      0.13,
    )
    p.bake(spin, mat)
    tail.position.set(15, 69, 20)
    p.turn(
      scarf,
      0,
      0,
      0,
      [
        [-39, 0],
        [-39, 7],
        [-35, 8],
        [-14, 8.3],
        [2, 8],
        [5, 0],
      ],
      0.59,
    )
    for (const h of [-33, -27])
      p.turn(
        coat === cream ? cream : scarf === cream ? coat : cream,
        0,
        h,
        0,
        [
          [0, 8.3],
          [3, 8.4],
        ],
        0.61,
      )
    for (let k = -2; k < 3; k++) p.ball(scarf, k * 3, -39, 0, 1.8, 5, 2)
    p.bake(tail, mat)
  } else {
    head.position.set(32, 30, 8)
    p.ball(coat, -4, 2, 0, 49, 27, 25)
    p.ball(cream, 26, 7, 4, 25, 27, 23)
    p.ball(red, 30, 26, 1, 31, 12, 30, -0.1)
    p.ball(gold, 42, 20, 30, 8, 8, 3)
    p.bake(spin, mat)
    tail.position.set(-44, 7, 0)
    p.ball(coat, -13, 14, 0, 6, 24, 6, 0.78)
    p.ball(cream, -29, 30, 0, 4.6, 9, 4.6, 0.62)
    p.bake(tail, mat)
  }
  const arms = [-1, 1].map((s) => {
    const upper = joint(spin, s * (w - 3), 55, 0)
    const elbow = joint(upper, 0, -31)
    const hand = joint(elbow, 0, -28)
    if (!dog) {
      p.ball(coat, 0, -2, 0, 12.7, 13.9, 12.7)
      p.turn(
        coat,
        0,
        0,
        0,
        [
          [-38, 0],
          [-35, 8],
          [-31, 11.6],
          [-18, 12.3],
          [-1, 12.7],
          [6, 11],
        ],
        1,
      )
      p.bake(upper, mat)
      p.ball(coat, 0, -2, 0, 11.5, 10, 11.5)
      p.turn(coat, 0, 0, 0, [
        [-25, 8.5],
        [-19, 11.6],
        [-10, 12.1],
        [-1, 11.35],
      ])
      p.turn(cream, 0, 0, 0, [
        [-29, 0],
        [-28, 9],
        [-26, 11.7],
        [-21, 12.3],
        [-18, 11.2],
        [-18, 0],
      ])
      p.bake(elbow, mat)
      const mitt = scarf === cream ? red : scarf
      p.ball(mitt, 0, -8, 0, 10.4, 13.4, 10)
      p.ball(mitt, -s * 7, -5, 6, 5.2, 8, 5.3, -s * 0.66)
      p.box(cream, 1, -9, 9.7, 5.5, 5.5, 1, 0.785)
      p.bake(hand, mat)
    }
    return { upper, elbow, hand }
  })
  const legs = Array.from({ length: dog ? 4 : 2 }, (_, i) => {
    const s = i % 2 ? 1 : -1
    const hip = joint(body, dog ? 31 * s : s * 14, 0, dog ? (i < 2 ? -13 : 14) : 0)
    const knee = joint(hip, 0, dog ? -21 : -37)
    const foot = joint(knee, 0, dog ? -18 : -35)
    const leg = dog ? (s > 0 ? cream : coat) : trouser
    p.turn(
      leg,
      0,
      0,
      0,
      dog
        ? [
            [-27, 0],
            [-23, 6],
            [-12, 11],
            [4, 11],
            [11, 0],
          ]
        : [
            [-45, 0],
            [-42, 9],
            [-37, 12.5],
            [-5, 14],
            [5, 12],
            [8, 0],
          ],
    )
    p.bake(hip, mat)
    if (!dog) {
      p.ball(leg, 0, -1, 0, 12.4, 11, 12.4)
      p.turn(leg, 0, 0, 0, [
        [-29, 8],
        [-21, 9.8],
        [-10, 12],
        [-3, 12.6],
      ])
      p.bake(knee, mat)
      p.turn(shoe, 0, 0, 0, [
        [-14, 11],
        [-8, 15],
        [13, 14],
        [16, 10],
      ])
      p.turn(cream, 0, 0, 0, [
        [7, 0],
        [8, 15],
        [10, 17.4],
        [15, 18.2],
        [20, 16.8],
        [22, 14],
        [22.5, 0],
      ])
      p.ball(shoe, 0, -9, 7, 16.5, 10.4, 23, 0, 16)
      p.turn(
        '#231820',
        0,
        0,
        7,
        [
          [-20, 0],
          [-20, 14],
          [-19, 16],
          [-16, 16.8],
          [-15, 16],
          [-15, 0],
        ],
        1.43,
      )
      p.box(gold, 0, 3, 14, 9, 3.2, 1.5)
    } else {
      p.ball(leg, 0, -6, 0, 6.7, 15, 6.7)
      p.bake(knee, mat)
      p.ball(cream, 2, -2, 0, 10, 7, 8)
    }
    p.bake(foot, mat)
    return { hip, knee, foot }
  })
  // Individual props are attached to a wrist or to the head, and only shown on cue.
  if (name === 'Richard') {
    head.add(accessory)
    accessory.position.set(0, 55, 30)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 28; i++)
        p.box(
          navy,
          s * 20 + sin((i * PI) / 14) * 16,
          cos((i * PI) / 14) * 13,
          0,
          2.2,
          4.2,
          2.4,
          PI / 2 - (i * PI) / 14,
        )
    }
    p.box(navy, 0, 1, 1, 9, 2.5, 2)
  } else if (name === 'Trey') {
    arms[1].hand.add(accessory)
    accessory.position.set(2, -7, 1)
    accessory.rotation.x = -1.29
    accessory.rotation.z = -0.52
    p.box('#172135', 0, 0, 0, 6, 45, 6)
    p.ball('#4a556b', 0, -24, 0, 11, 13, 11)
    p.ball('#b2ccce', 0, -28, 0, 10.6, 9, 10)
    p.ball(gold, 0, -14, 0, 7, 2, 7)
  } else if (name === 'Autumn' || name === 'Ashley') {
    arms[0].hand.add(accessory)
    accessory.position.set(0, -11, 9)
    p.box(navy, 0, 0, 0, 20, 36, 5)
    p.box('#f29b63', 0, 0, 3, 18, 34, 3)
    p.ball(navy, 5, -12, 5, 3.6, 3.6, 1)
  } else if (dog) {
    head.add(accessory)
    accessory.position.set(21, -8, 32)
    p.box(red, 0, -9, 0, 43, 34, 35)
    p.box(gold, 0, -9, 0, 7, 35, 36)
    p.box(gold, 0, -7, 0, 44, 6, 36)
    for (const s of [-1, 1]) p.ball(gold, 7 * s, 10, 0, 11, 6, 5, 0.58 * s)
  } else if (name === 'Heather') {
    // Sleigh bells on a stick.
    arms[1].hand.add(accessory)
    p.box('#5b2417', 0, 12, 0, 5, 50, 5)
    p.ball(red, 0, 38, 0, 5, 5, 5)
    for (const [y, r] of [
      [8, 8],
      [21, 7],
      [32, 6],
    ])
      for (const s of [-1, 1]) {
        p.ball(gold, s * (r + 1), y, 2, r, r, r)
        p.box('#5b2417', s * (r + 1), y - r * 0.4, 2 + r * 0.9, r * 1.1, 1.6, 1.6)
      }
  } else if (name === 'Christian') {
    // A present to shake, carried in both hands.
    spin.add(accessory)
    p.box('#fff1d4', 0, 0, 0, 36, 30, 28)
    p.box(red, 0, 0, 0, 7, 31, 29)
    p.box(red, 0, 0, 0, 37, 6, 29)
    for (const s of [-1, 1]) p.ball(red, 7 * s, 18, 0, 10, 5, 5, 0.5 * s)
  } else if (name === 'Steve') {
    // Three ornaments on a ring: turning it juggles them.
    spin.add(accessory)
    ;[red, gold, '#2fa36b'].forEach((color, i) => {
      const a = (i * 2 * PI) / 3
      p.ball(color, JUGGLE * cos(a), JUGGLE * sin(a), 0, 9.5, 9.5, 9.5, 0, 16)
      p.ball(cream, JUGGLE * cos(a) - 3, JUGGLE * sin(a) + 3, 7.5, 2, 2, 1.5)
    })
  } else {
    arms[1].hand.add(accessory)
    accessory.position.set(0, -18, 0)
    p.ball('#f7feff', 0, 0, 0, 15)
  }
  p.bake(accessory, mat)
  const watch = joint(arms[0].hand, 0, 4, 7)
  const suitcase = joint(arms[1].hand, 3, -38, 5)
  if (!dog) {
    p.ball(navy, 0, 0, 1, 11, 11, 4)
    p.ball(gold, 0, 0, 4, 10, 10, 3)
    p.ball(cream, 0, 0, 7, 8, 8, 1)
    p.box(navy, 0, 3, 8, 1.8, 7, 1)
    p.box(navy, 2, -1, 8, 6, 1.6, 1, -0.45)
    p.bake(watch, mat)
    p.box('#6b2919', 0, 0, 0, 57, 40, 19)
    p.box('#c55a29', 0, 0, 3, 55, 37, 17)
    p.box('#3d1c1a', 0, 25, 0, 18, 5, 5)
    for (const side of [-1, 1]) {
      p.box('#3d1c1a', side * 9, 22, 0, 4, 8, 5)
      p.box('#562116', side * 16, 0, 0, 5, 41, 25)
      p.box(gold, side * 16, 7, 13, 7, 6, 2)
      for (const corner of [-1, 1]) p.box(gold, side * 26, corner * 17, 1, 5, 5, 20)
    }
    p.box(cream, 1, -2, 13, 13, 10, 2, -0.33)
    p.box(red, 1, -2, 14, 8, 3, 2, -0.33)
    p.bake(suitcase, mat)
  }
  watch.visible = false
  suitcase.visible = false
  accessory.visible = false
  return {
    base,
    body,
    spin,
    head,
    face,
    tail,
    arms,
    legs,
    shadow,
    accessory,
    watch,
    suitcase,
    name,
    dog,
    baby,
  }
}
export type Model = ReturnType<typeof makeModel>
