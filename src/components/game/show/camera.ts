import {
  Mesh,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
  Color,
  MeshBasicMaterial,
  SphereGeometry,
} from 'three'
import type { Name } from './faces'
import { makeModel, wool, shadowMap } from './models'
export function makeStage(
  canvas: HTMLCanvasElement,
  names: readonly Name[],
  images: HTMLImageElement[],
) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new Scene(),
    camera = new OrthographicCamera(0, 1, 1, 0, 0.1, 10000)
  const fabric = wool(),
    shadow = shadowMap()
  const cast = names.map((id, i) => makeModel(id, images[i], fabric, shadow))
  cast.forEach((m) => scene.add(m.base))
  const ball = new Mesh(
    new SphereGeometry(1, 20, 14),
    new MeshBasicMaterial({ color: new Color('#fffdf4') }),
  )
  scene.add(ball)
  let w = 1,
    h = 1
  // `above` and `below` add room around the stage without moving anything: the origin stays on the
  // stage floor, so a character can grow past the layout box and still be drawn whole.
  function resize(width: number, height: number, dpr: number, above = 0, below = 0) {
    w = Math.max(1, width)
    h = Math.max(1, height)
    const full = h + above + below
    renderer.setPixelRatio(Math.min(dpr, 2, 2350 / w, 1700 / full))
    renderer.setSize(w, full, false)
    camera.position.set(0, 0, 5000)
    camera.left = 0
    camera.right = w
    camera.top = h + above
    camera.bottom = -below
    camera.updateProjectionMatrix()
  }
  function dispose() {
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    cast.forEach((m) => m.face.tex.dispose())
    shadow.dispose()
    renderer.dispose()
  }
  return { cast, ball, renderer, scene, camera, resize, dispose }
}
