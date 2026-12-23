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
  function resize(width: number, height: number, dpr: number) {
    w = Math.max(1, width)
    h = Math.max(1, height)
    renderer.setPixelRatio(Math.min(dpr, 2, 2350 / w, 1700 / h))
    renderer.setSize(w, h, false)
    camera.position.set(0, 0, 5000)
    camera.left = 0
    camera.right = w
    camera.top = h
    camera.bottom = 0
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
