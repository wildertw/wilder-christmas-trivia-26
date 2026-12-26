import { makeStage } from './camera'
import { names as everyone, type Name } from './faces'
import { pose, type Cue, envelope, smooth, type Move } from './moves'

const { sin, PI } = Math
/** This preview is the Wilders' own: ten places, in this order. */
export const names = everyone.slice(0, 10)
export type Action = Move | 'intro' | 'duet' | 'snow' | 'photo' | 'dog' | 'peek'
export type Take = {
  responses?: import('./reactions').Reactions
  action: Action
  who: Name
  start: number
  duration: number
}
export function location(i: number, aspect: number, strip = false) {
  if (strip || aspect >= 1.23) {
    const x = [0.082, 0.186, 0.29, 0.394, 0.606, 0.71, 0.814, 0.918, 0.458, 0.541][i]
    const y =
      i < 8 ? (strip ? 0.91 : 0.774) + 0.024 * Math.cos((i - 3.5) * 0.79) : strip ? 0.958 : 0.845
    const h = Math.min(strip ? 0.82 : 0.39, aspect * 0.235)
    return { x, y, h }
  }
  const rows = aspect < 0.79
  if (i < 8)
    return {
      x: [0.149, 0.381, 0.619, 0.851][i % 4],
      y: i < 4 ? (rows ? 0.512 : 0.531) : 0.798,
      h: Math.min(0.285, aspect * 0.5),
    }
  return { x: i === 8 ? 0.437 : 0.589, y: 0.872, h: Math.min(0.315, aspect * 0.51) }
}
export const sizes = [0.95, 1.02, 0.96, 1.03, 0.96, 1.025, 1.04, 0.966, 0.61, 0.96]
export const introLength = 7.6
export const durationOf = (action: Action) =>
  action === 'intro'
    ? introLength
    : action === 'photo'
      ? 5.1
      : action === 'snow'
        ? 5.6
        : action === 'duet' || action === 'dog'
          ? 4.8
          : 3.85
export const partner = [1, 0, 3, 2, 5, 4, 9, 8, 7, 6]
type Decoration = {
  angle: number
  impact: number
  flash: number
  splash: number
  focus: number
  placement: Array<{ x: number; y: number; scale: number; front: number }>
}
function cueAt(action: Action, i: number, who: number, t: number, dur: number): Cue | undefined {
  function play(move: Move, delay = 0, end = dur): Cue | undefined {
    return t >= delay && t < end ? { move, t: t - delay, duration: end - delay } : undefined
  }
  if (action === 'intro') {
    if (i === 9) return play('signature', 3.33, 6.47)
    if (t > 5.13) return play('victory', 5.12 + i * 0.035, 7.53)
    if (i === 0) return play('wave', 0.25, 2.75) ?? play('stop', 3.0, 4.7)
    if (i === 1) return play('signature', 0.67, 4.79)
    if (i === 2) return play('signature', 1.3, 4.6)
    if (i === 3) return play('sleep', 0.88, 3.7) ?? play('surprise', 3.7, 4.9)
    if (i === 4) return play('signature', 1.83, 4.4)
    if (i === 5) return play('wave', 1.5, 3.29) ?? play('duck', 3.3, 4.55)
    if (i === 6) return play('signature', 2.1, 4.95)
    if (i === 7) return play('signature', 2.62, 5.08)
    return play('signature', 3.45, 5.13)
  }
  if (action === 'snow') {
    if (i === 4 && t < 2.75) return play('signature', 0.25, 2.7)
    if (i === 5) return play('duck', 1.7, 2.46) ?? play('signature', 2.63, 5.39)
    return play('duck', 1.65 + i * 0.055, 2.74) ?? play('surprise', 4.2 + i * 0.04, 5.52)
  }
  if (action === 'photo')
    return i === 7
      ? play('signature', 0.27, 4.71)
      : play(i === 3 ? 'sleep' : i === 8 ? 'signature' : 'wave', i * 0.09, 4.7)
  if (action === 'dog')
    return i === 9
      ? play('signature', 0.16, dur - 0.05)
      : i === 6
        ? play('sprint', 0.4, dur - 0.16)
        : play('surprise', 0.86 + i * 0.29, 1.92 + i * 0.29)
  if (action === 'duet') {
    if (i !== who && i !== partner[who]) return
    switch (i) {
      case 0:
        return play('stop', 1.3, dur)
      case 1:
        return play('signature', 0.22, 2.74) ?? play('oops', 2.74, dur)
      case 2:
        return play('nudge', 0.6, 3.85)
      case 3:
        return (
          play('sleep', 0, 1.77) ?? play('surprise', 1.77, 3.17) ?? play('signature', 3.17, dur)
        )
      case 7:
        return play('signature', 0.3, dur)
      case 8:
        return play('signature', 1.3, dur)
    }
  }
  if (i === who) return play(action === 'peek' ? 'wave' : (action as Move))
}
export function buildStage(canvas: HTMLCanvasElement, images: HTMLImageElement[]) {
  const {
    cast,
    ball,
    renderer,
    scene,
    camera,
    resize: fit,
    dispose,
  } = makeStage(canvas, names, images)
  let w = 1,
    h = 1
  function resize(width: number, height: number, dpr: number) {
    w = width
    h = height
    fit(width, height, dpr)
  }
  function frame(time: number, take?: Take, strip = false, solo = -1): Decoration {
    const t = take ? time - take.start : 0,
      action = take?.action,
      dur = take?.duration ?? 0,
      who = take ? names.indexOf(take.who) : -1
    const d = { angle: 0, impact: 0, flash: 0, splash: 0 }
    const foreground = envelope(t, 0, dur, 0.74)
    const intro = action === 'intro'
    const aspect = w / h
    const narrow = aspect < 1.23 && !strip
    if (intro || (action === 'signature' && who === 2)) {
      const a = t - (intro ? 1.32 : 0)
      d.angle = (-5.4 + Math.sin(a * 4) * 2.1) * envelope(a, -0.47, 1.96, 0.45)
    }
    if (
      action === 'photo' ||
      ((action === 'signature' || action === 'duet') && [0, 7, 8].includes(who)) ||
      intro
    ) {
      const instant = intro ? 6.78 : action === 'photo' ? 3.2 : 2.32
      d.flash = 0.63 * envelope(t, instant, instant + 0.25, 0.07)
    }
    if (
      intro ||
      (action === 'signature' && who === 8) ||
      (action === 'duet' && [7, 8].includes(who))
    ) {
      const a = t - (intro ? 3.57 : 1.26)
      d.impact = sin(a * 32) * envelope(a, 0, 1.5, 0.23)
    }
    ball.visible = false
    const placement = cast.map((m, i) => {
      const home = location(i, aspect, strip)
      let x = home.x,
        y = home.y,
        scale = home.h * sizes[i],
        walk = 0,
        front = 0
      let cue = action ? cueAt(action, i, who, t, dur) : undefined
      if (take?.responses) {
        const move = take.responses[m.name]
        cue = move ? { move, t, duration: dur } : undefined
      }
      if (intro) {
        const begin = i === 9 ? 3.33 : i === 8 ? 2.67 : 0.05 + i * 0.234
        const enter = smooth((t - begin) / 0.91)
        const side = i < 4 || i === 8 ? -1 : 1
        if (i === 0 || i === 7 || i === 8) {
          x += side * (0.11 + Math.abs((side < 0 ? 0 : 1) - home.x)) * (1 - enter)
        } else if (i !== 9) {
          scale *= enter
          y -= 0.1 * (1 - enter)
          x += side * 0.049 * (1 - enter)
        }
        walk = sin(enter * Math.PI)
        y += 0.026 * walk
        if (i === 9) {
          x = 0.541 + 0.56 * (1 - smooth((t - 3.33) / 2.1))
          if (narrow) x += 0.048
        }
        if (i === 8 && !strip) {
          front = envelope(t, 3.36, 5.21, 0.6)
          scale += front * (narrow ? 0.12 : 0.21)
          y += 0.025 * front
        }
      } else if (action === 'dog') {
        if (i === 9 || i === 6) {
          const a = t - (i === 6 ? 0.55 : 0),
            f = envelope(a, 0, 3.96, 0.68)
          const k = smooth((a - 0.48) / 3.1)
          x += (0.5 - (narrow ? 0.345 : 0.42) * Math.sin(k * Math.PI * 2) - home.x) * f
          y += ((i === 6 ? 0.82 : 0.865) - home.y) * f
          front = f * (i === 6 ? 0.65 : 1)
          if (i === 6) scale *= 1 + 0.08 * f
          walk = f
        }
      } else if (action === 'snow' || action === 'photo') {
        if (action === 'snow' && [4, 5].includes(i)) {
          front = foreground
          x += ((i === 4 ? 0.24 : 0.76) - x) * foreground
          y += (0.852 - y) * foreground
          scale += (Math.min(0.56, aspect * 0.77) - scale) * foreground
        } else if (action === 'photo') {
          x += (0.5 - x) * 0.14 * foreground
          y += foreground * (i < 8 ? 0.008 : -0.012)
        }
      } else if (action === 'peek' && i === who) {
        const side = i % 2 ? 1 : -1
        x += ((side < 0 ? 0.04 : 0.96) - x) * foreground
        y += (0.82 - y) * foreground
        scale += (Math.min(0.68, 0.95 * aspect) - scale) * foreground
        front = foreground
      } else if (take) {
        const pair = action === 'duet'
        if ((i === who || (pair && i === partner[who])) && !strip) {
          const side = pair ? (i < partner[i] ? -1 : 1) : 0
          const gap = Math.min(0.239, 0.19 / aspect)
          front = foreground
          x += (0.5 + gap * side - home.x) * front
          y += (0.858 - home.y) * front
          scale +=
            (Math.min(0.637, aspect * (pair ? 0.93 : 1.57)) * (m.dog ? 1.32 : m.baby ? 0.88 : 1) -
              scale) *
            front
          walk = Math.sin(front * PI) * 0.68
        } else if (!strip) {
          scale *= 1 - 0.21 * foreground
          x +=
            (home.x < 0.5 ? -1 : 1) *
            foreground *
            Math.min(0.086, home.x * 0.46, (1 - home.x) * 0.46)
          y -= 0.051 * foreground
        } else if (i === who && !take.responses) {
          scale += 0.065 * foreground
        }
      }
      if (solo !== -1) {
        scale = m.dog ? 1.32 : 0.937
        x = m.dog ? 0.49 : 0.5
        y = 0.947
        cue = undefined
      }
      m.base.visible = (solo === -1 || solo === i) && scale > 0.001
      if (m.base.visible) {
        const factor = (scale * h) / 307
        m.base.scale.setScalar(factor)
        m.base.position.set(x * w, (1 - y) * h, (y - 0.5) * 900 + front * 670)
        pose(m, time, i, cue, walk)
        if (action === 'peek' && i === who)
          m.spin.rotation.z += foreground * (i % 2 ? 1 : -1) * 0.34
      }
      return { x, y, scale, front }
    })
    if (intro || action === 'snow' || (action === 'signature' && [4, 5].includes(who))) {
      const first = intro || (action === 'snow' && t < 2.75)
      const start = first ? 4 : 5,
        end = first ? 5 : 4
      const u =
        (t - (intro ? 3.21 : action === 'snow' ? (first ? 1.63 : 4.01) : 1.38)) /
        (first ? 0.62 : 0.53)
      if (u >= 0 && u < 1) {
        const a = placement[action === 'signature' ? who : start],
          b = placement[end]
        const fx = a.x + (a.scale * 0.23) / aspect,
          fy = a.y - a.scale * 0.75
        const toScreen = !first
        const x = fx + ((toScreen ? 0.5 : b.x) - fx) * u,
          y = fy + ((toScreen ? 0.48 : b.y - b.scale * 0.8) - fy) * u - 0.39 * u * (1 - u)
        ball.position.set(w * x, h * (1 - y), 1650)
        ball.scale.setScalar(h * (0.022 + (toScreen ? 0.29 * u ** 4 : 0.006 * u)))
        ball.visible = true
      }
      if (!first) d.splash = envelope(u, 0.93, 2.62, 0.27)
    }
    renderer.render(scene, camera)
    return { ...d, focus: foreground, placement }
  }
  return { frame, resize, dispose }
}
