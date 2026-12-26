// UV landmarks are measured on a 380-unit square of the original family portraits.
// A shared mesh carries the cheeks, eye sockets, brow, muzzle and the hairline.
import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector2 } from 'three'

export const names = [
  'Ashley',
  'Trey',
  'Harriett',
  'Richard',
  'Jamie',
  'Jimmy',
  'Ben',
  'Autumn',
  'Parker',
  'AutumnDog',
  'Heather',
  'Christian',
  'Steve',
] as const
export type Name = (typeof names)[number]
type Face = {
  eyes: [number, number, number, number]
  nose: [number, number]
  chin: number
  /** Outline to cut the head out with. Leave it out when the picture is already cut out. */
  path?: string
}
const mapping: Record<Name, Face> = {
  Ashley: {
    eyes: [148, 183, 230, 185],
    nose: [189, 221],
    chin: 291,
    path: 'M77 338 Q46 311 72 271 Q61 251 77 222 Q51 227 53 202 Q71 225 92 184 Q67 187 76 145 L80 135 Q68 114 98 93 Q89 76 119 61 Q118 42 153 39 Q168 5 218 27 Q247 29 259 54 Q287 67 282 92 Q310 116 293 149 Q304 174 287 193 Q302 225 321 216 Q320 246 287 239 Q304 259 292 281 Q311 315 291 340 L236 325 L221 303 L220 283 Q191 300 157 282 L156 309 L130 327 Z',
  },
  Trey: {
    eyes: [151, 162, 236, 162],
    nose: [192, 193],
    chin: 287,
    path: 'M86 148 Q80 138 82 118 Q65 90 100 64 Q90 47 124 42 Q119 27 153 25 Q191 -11 239 21 Q268 31 273 54 Q302 78 291 122 L286 151 C317 126 309 211 282 215 Q272 272 194 287 Q118 283 99 214 C76 219 58 126 86 148Z',
  },
  Harriett: {
    eyes: [151, 172, 231, 171],
    nose: [193, 205],
    chin: 292,
    path: 'M145 287 Q116 290 109 281 Q61 280 59 214 Q34 176 53 139 Q57 118 75 107 Q76 54 141 22 Q209 -13 240 28 Q286 26 311 120 Q334 165 316 194 Q330 216 311 226 Q308 269 262 278 Q246 292 234 288 L233 280 Q193 304 145 280Z',
  },
  Richard: {
    eyes: [150, 155, 235, 155],
    nose: [193, 187],
    chin: 284,
    path: 'M83 144 Q68 102 90 82 Q83 60 126 42 Q126 15 163 13 Q197 -8 218 15 Q245 12 253 34 Q291 41 290 81 Q305 107 293 143 C323 117 310 193 297 203 Q305 222 288 227 Q268 286 194 284 Q116 285 93 229 Q74 225 83 204 Q62 166 71 148 Q76 138 83 144Z',
  },
  Jamie: {
    eyes: [148, 171, 230, 171],
    nose: [190, 204],
    chin: 275,
    path: 'M109 283 Q121 257 89 238 Q66 219 74 173 Q59 147 77 126 Q62 115 85 90 Q84 63 123 44 Q128 15 163 19 Q210 -8 236 32 Q267 27 272 54 Q293 59 286 86 Q315 119 296 128 Q318 145 294 171 Q303 219 276 245 Q257 267 267 283 Q249 274 266 230 L255 231 Q238 273 192 275 Q145 272 125 231 L111 230 Q125 263 109 283Z',
  },
  Jimmy: {
    eyes: [151, 143, 227, 143],
    nose: [190, 172],
    chin: 304,
    path: 'M106 142 C87 6 208 1 248 45 Q277 75 271 143 C296 115 319 166 284 203 C292 232 259 289 231 285 Q214 310 183 304 Q164 301 150 284 Q90 260 93 198 C64 176 75 115 106 142Z',
  },
  Ben: {
    eyes: [148, 167, 234, 167],
    nose: [191, 199],
    chin: 309,
    path: 'M77 180 Q57 172 66 150 Q52 139 65 106 Q52 93 90 73 Q91 48 123 40 Q135 2 166 12 Q185 -7 222 12 Q254 6 268 45 Q298 59 299 87 Q334 107 303 121 Q336 144 304 153 Q311 170 300 184 Q309 213 279 231 Q283 252 255 275 Q244 302 196 309 Q159 308 136 286 Q100 266 102 230 Q70 226 77 180Z',
  },
  Autumn: {
    eyes: [147, 169, 232, 164],
    nose: [193, 201],
    chin: 274,
    path: 'M72 316 Q71 292 75 271 Q66 235 73 198 Q56 40 157 24 Q183 15 201 26 Q271 6 295 128 Q313 192 301 242 L302 319 Q271 280 280 351 L230 338 L219 288 L218 266 Q192 283 165 266 L162 304 L153 362 L112 357 Q103 292 72 316Z',
  },
  Parker: {
    eyes: [142, 183, 234, 183],
    nose: [190, 214],
    chin: 300,
    path: 'M77 186 Q50 129 93 73 Q109 48 153 34 Q139 26 190 16 Q235 19 265 60 Q315 112 292 187 C320 157 312 253 275 247 Q255 294 188 300 Q126 293 101 247 C74 257 47 158 77 186Z',
  },
  AutumnDog: {
    eyes: [170, 132, 257, 126],
    nose: [245, 161],
    chin: 262,
    path: 'M105 126 Q85 118 69 66 Q13 108 24 65 Q58 2 119 24 Q151 34 159 68 Q183 52 221 59 Q259 -8 317 30 Q353 61 311 52 L278 92 Q298 150 295 167 Q322 219 239 249 Q192 276 135 233 Q91 206 105 126Z',
  },
  Heather: { eyes: [149, 143, 224, 142], nose: [191, 178], chin: 264 },
  Christian: { eyes: [150, 160, 230, 160], nose: [189, 198], chin: 283 },
  Steve: { eyes: [151, 142, 225, 141], nose: [190, 170], chin: 301 },
}

export function portrait(name: Name, photo: HTMLImageElement) {
  const f = mapping[name],
    dog = name === 'AutumnDog',
    baby = name === 'Parker'
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = photo.naturalWidth
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / 380, canvas.height / 380)
  if (f.path) c.clip(new Path2D(f.path))
  c.drawImage(photo, 0, 0, 380, 380)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  const geo = new PlaneGeometry(380, 380, 46, 46)
  const p = geo.attributes.position
  const width = dog ? 141 : baby ? 126 : 119
  const [lx, ly, rx, ry] = f.eyes
  const gaussian = (x: number, y: number, w: number, h: number) =>
    Math.exp(-((x * x) / (w * w) + (y * y) / (h * h)))
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 190,
      y = 190 - p.getY(i)
    const r = ((x - 190) / width) ** 2 + ((y - f.chin * 0.52) / (f.chin * 0.53)) ** 2
    const z =
      91 * Math.sqrt(Math.max(0.015, 1 - r * 0.84)) +
      (dog ? 40 : 22) * gaussian(x - f.nose[0], y - f.nose[1], 29, 26) +
      9 * gaussian(x - 193, y - f.nose[1] - 35, 58, 21) -
      7 * (gaussian(x - lx, y - ly, 30, 18) + gaussian(x - rx, y - ry, 30, 18))
    p.setXYZ(i, x - 190, f.chin - y, z - 47)
  }
  geo.computeVertexNormals()
  const mat = new ShaderMaterial({
    uniforms: {
      photo: { value: tex },
      blink: { value: 0 },
      grin: { value: 0 },
      mouth: { value: new Vector2(f.nose[0], f.nose[1] + 30) },
      leftEye: { value: new Vector2(lx, ly) },
      rightEye: { value: new Vector2(rx, ry) },
      radius: { value: dog ? 16 : 27 },
    },
    vertexShader: `varying vec2 coords;
 void main(){coords=vec2(uv.x,1.-uv.y)*380.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D photo;uniform float blink,grin;uniform vec2 mouth;uniform vec2 leftEye,rightEye;uniform float radius; varying vec2 coords;
 void main(){
 vec2 uvPt=coords;
 vec2 local=(coords-mouth)/vec2(38.,21.);
 float smile=grin*exp(-dot(local,local)*.68);
 uvPt.y+=smile*local.x*local.x*10.;
 uvPt.x-=smile*local.x*5.;
 vec4 col = texture2D(photo,vec2(uvPt.x,380.-uvPt.y)/380.);
 if(col.a<.4)discard;
 vec2 center=coords.x<190.?leftEye:rightEye;
 vec2 e=(coords-center)/radius;
 float mask=1.-smoothstep(.88,1.10,length(e*vec2(.95,1.18)));
 if(mask>0.&&blink>.01) {
 vec3 tone=texture2D(photo,vec2(coords.x,380.-center.y-radius*1.06)/380.).rgb;
 float edge=-.96+blink*1.27-.19*e.x*e.x;
 float crease=1.-smoothstep(.02,.094,abs(e.y-edge));
 vec3 lid=mix(tone*1.04,vec3(.042,.011,.006),crease);
 col.rgb=mix(col.rgb,lid,mask*max(smoothstep(0.,.07,edge-e.y+.05),smoothstep(.87,1.,blink)));
 }
 gl_FragColor=vec4(col.rgb,1.);
 #include <colorspace_fragment>
 }`,
  })
  const mesh = new Mesh(geo, mat)
  mesh.scale.setScalar(dog ? 0.36 : baby ? 0.584 : 0.462)
  mesh.position.set(dog ? -4 : 0, dog ? 0 : -7, 6)
  return { mesh, tex, blink: mat.uniforms.blink, grin: mat.uniforms.grin }
}
