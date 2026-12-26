import { Group } from 'three'
import { hold, reachArm } from './arms'
import { makeStage } from './camera'
import { names, type Name } from './faces'
import { cheer, CHEER, finaleSpots } from './finale'
import { caught, SNOW, straggles, WALL } from './gags'
import { cradle, pose, smooth, envelope, type Cue, type Move } from './moves'
import {
  closeUp,
  crowd,
  duration,
  FOOTROOM,
  formation,
  HEADROOM,
  roster,
  type Responses,
  type Story,
} from './program'

const { sin, cos, PI, min, max } = Math
export type Shot = {
  story: Story
  who: Name
  start: number
  responses?: Responses
  /** After packing up, come back (the show goes on) instead of leaving for good. */
  returns?: boolean
  /** The champion screen: it has its own places and never ends (see finale.ts). */
  finale?: boolean
  /** Play it at (nearly) the size of the screen instead of inside the cast's strip. */
  big?: boolean
}
export function pageStage(canvas: HTMLCanvasElement, ids: Name[], images: HTMLImageElement[]) {
  const { cast, renderer, scene, camera, resize, dispose, ball } = makeStage(canvas, ids, images)
  const host = canvas.parentElement!
  const zone = host.closest<HTMLElement>('[data-wilder-zone]') ?? host
  // What is left of a snowball: flying bits, and a face full of it.
  const bits = Array.from({ length: 14 }, () => ball.clone())
  scene.add(...bits)
  const target = cast.find((m) => m.name === 'Jamie')
  const faceful = new Group()
  for (const [x, y, r] of SNOW.splat) {
    const blob = ball.clone()
    blob.position.set(x, y, 0)
    blob.scale.set(r, r * 0.92, 5)
    blob.visible = true
    faceful.add(blob)
  }
  target?.head.add(faceful)
  const group = host.dataset.size === 'company'
  const solo = host.dataset.size === 'solo'
  const buttons = Array.from(host.querySelectorAll<HTMLElement>('[data-player]'))
  const poster = host.querySelector<HTMLElement>('.cast-poster')!
  const glass = host.querySelector<HTMLElement>('.cast-glass')!
  const string = host.querySelector<HTMLElement>('.cast-string')!
  const sleep = host.querySelector<HTMLElement>('.cast-zz')!
  // Big scenes are drawn on a layer over the whole page. It lives in <body> because the pages
  // around the strip use filters and transforms, which would trap a fixed element.
  const layer = document.createElement('div')
  layer.className = 'cast-spotlight'
  layer.setAttribute('aria-hidden', 'true')
  const drawn = [canvas, glass, sleep, string]
  let width = 1,
    height = 1,
    screenW = 0,
    screenH = 0
  function enter() {
    if (!layer.isConnected) {
      document.body.append(layer)
      layer.append(...drawn)
      canvas.style.top = canvas.style.height = ''
      screenW = 0
    }
    if (screenW === layer.clientWidth && screenH === layer.clientHeight) return
    screenW = layer.clientWidth
    screenH = layer.clientHeight
    resize(screenW, screenH, min(1.5, window.devicePixelRatio || 1))
  }
  function leave() {
    if (!layer.isConnected) return
    poster.after(...drawn)
    layer.remove()
    for (const o of [glass, sleep, string]) o.removeAttribute('style')
    fit()
  }
  function fit() {
    width = max(1, host.clientWidth)
    height = max(1, host.clientHeight)
    if (layer.isConnected) return
    const above = Math.round(height * HEADROOM),
      below = Math.max(16, Math.round(height * FOOTROOM))
    resize(width, height, Math.min(2, window.devicePixelRatio || 1), above, below)
    canvas.style.top = -above + 'px'
    canvas.style.height = height + above + below + 'px'
  }
  // Effects stay scoped to the closest piece of the set. Real controls keep their hit areas.
  const variables = ['--wd-tilt', '--wd-sag', '--wd-pull', '--wd-jolt', '--wd-push', '--wd-dim']
  function reset() {
    variables.forEach((key) => zone.style.removeProperty(key))
    for (const o of [glass, string, sleep]) o.style.opacity = '0'
  }
  function draw(clock: number, shot: Shot | undefined) {
    const { story, who, start } = shot ?? { story: 'wave' as const, who: ids[0], start: clock }
    const t = clock - start,
      sec = shot?.finale
        ? Infinity
        : duration(Object.values(shot?.responses ?? {}).includes('pack') ? 'pack' : story),
      inScene = !!shot && t >= 0 && t < sec
    const big = inScene && !!shot.big
    if (big) enter()
    else leave()
    const box = big ? host.getBoundingClientRect() : undefined
    // The space a scene plays in, in px: the strip, or the whole screen.
    const W = big ? screenW : width,
      H = big ? screenH : height
    // When the strip sits to one side (the TV lobby, next to the QR code), play on that side.
    const aside = !!box && box.left + box.width / 2 > W * 0.55
    const from0 = aside && box ? box.left / W : 0
    const span = W * (1 - from0)
    const at = (f: number) => from0 + (1 - from0) * f
    const star = big ? min(H * 0.92, W * 1.25) : height * 0.91
    const power = inScene ? envelope(t, 0, sec, 0.61) : 0
    const players = roster(story, who)
    const row = formation(ids.length, width, height)
    const { base, side } = row
    const narrow = group && row.rows > 1
    const dim = story === 'lights' && inScene ? envelope(t, 2.17, 3.24, 0.23) : 0
    const shaken = !inScene
      ? 0
      : story === 'shake'
        ? envelope(t, 1.2, 3.43, 0.26) * sin(t * 27)
        : story === 'wall'
          ? 2 * envelope(t, WALL.hit, WALL.hit + 0.4, 0.05) * sin(t * 60)
          : 0
    const tilt =
      story === 'straighten' && inScene
        ? envelope(t, 0, 2.45, 0.49) * (5 + 0.8 * sin(7 * t)) - envelope(t, 2.35, 3.28, 0.29) * 2
        : 0
    const drop =
      story === 'drop' && inScene ? envelope(t, 1, 3.27, 0.43) * (1 + 0.12 * sin(11 * t)) : 0
    const push = story === 'push' && inScene ? smooth((t - 1) / 1.1) * smooth((sec - t) / 0.8) : 0
    const sag =
      story === 'hang' && inScene ? envelope(t, 0.46, sec - 0.4, 0.5) * (1 + 0.19 * sin(t * 6)) : 0
    const effects = [
      tilt + 'deg',
      sag * 9 + 'px',
      drop * 14 + 'px',
      shaken * 3 + 'px',
      push * 18 + 'px',
      String(1 - 0.79 * dim),
    ]
    for (let i = 0; i < variables.length; i++) zone.style.setProperty(variables[i], effects[i])
    glass.style.opacity = sleep.style.opacity = string.style.opacity = '0'
    ball.visible = faceful.visible = false
    for (const bit of bits) bit.visible = false
    const main = story
    const spots =
      shot?.finale && inScene
        ? finaleSpots(
            ids.map((_, i) => row.x(i)),
            ids.map((id) => shot.responses?.[id]),
            t,
            side,
            narrow,
            ids.length < 8 ? row.step : undefined,
          )
        : undefined
    const marks = cast.map((m, i) => {
      const id = m.name,
        order = names.indexOf(id)
      const custom = shot?.responses?.[id]
      const story =
        custom === 'pack' ||
        custom === 'victory' ||
        custom === 'bluff' ||
        custom === 'oops' ||
        custom === 'wave'
          ? custom
          : main
      const lead = shot?.responses ? (custom ? 0 : -1) : players.indexOf(id),
        on = inScene && lead >= 0
      const duo = players.length === 2
      const focus = on ? power : 0
      const size = m.baby ? 0.69 : m.dog ? 1.06 : 1
      const yFloor = narrow && row.row(i) < 1 ? 0.493 : 0.964
      const spot = spots?.[i]
      let x = group ? row.x(i) : 0.5
      let feet = group ? yFloor : 0.938
      let h = group ? base * size : min(height * 0.85, width * 1.55) * (m.dog ? 1.38 : 1)
      const home = { x, feet, h }
      // (The dog is drawn low in its figure, and Parker's hair stands above it.)
      const grown = !big ? star : m.dog ? min(star * 1.4, W * 1.6) : star * (m.baby ? 0.93 : 1)
      let walk = 0,
        move: Move | undefined,
        delay = 0,
        until = sec,
        roll = 0,
        offset = 0,
        mirror = 1,
        fall = 1,
        squash = 1,
        cue: Cue | undefined,
        still = false
      if (!group && !solo && ids.length === 2) {
        x = i ? 0.704 : 0.296
        h = min(h, width * 0.81) * size
      }
      if (solo && id !== ids[0]) {
        m.base.visible = on && focus > 0.005
        h = min(H * 0.81, W * 0.86) * size
        x = lead === 0 ? -0.2 : 1.2
      } else m.base.visible = true
      if (box) {
        // Same spot on the page, measured on the screen.
        if (m.base.visible && !(solo && id !== ids[0])) x = (box.left + x * width) / W
        feet = (box.top + feet * height) / H
      }
      if (group && !shot?.responses && inScene && !on && story !== 'freeze') {
        h *= 1 - 0.17 * power
        if (story === 'snow' && t > 1.52 && t < 2.52) {
          move = 'duck'
          delay = 1.53
          until = 2.52
        }
      }
      if (spot) {
        x = spot.x
        h *= spot.scale
        walk = spot.walk
        const cheering = custom === 'victory' ? cheer(t) : null
        if (cheering !== null) {
          move = 'victory'
          delay = t - cheering
          until = delay + CHEER
        } else if (custom === 'wave') {
          move = 'wave'
          delay = 0.4 + 0.09 * i
          until = delay + 2.8
        }
      } else if (on) {
        if (duo) {
          const tall = min(H * 0.864, span * 0.88) * size
          // Room to throw a snowball without an arm leaving the screen.
          const wing = max(0.203, big ? min(0.34, (0.38 * tall) / span) : 0)
          const target =
            story === 'snow'
              ? at(lead ? 1 - wing : wing)
              : at(0.5) + (lead ? 1 : -1) * min(0.228 * (1 - from0), (H / W) * 0.207)
          x += (target - x) * focus
          h += (tall - h) * focus
          feet += (0.964 - feet) * focus
          walk = sin(focus * PI) * 0.76
        }
        if (
          (group || big) &&
          !shot?.responses &&
          !duo &&
          story !== 'freeze' &&
          story !== 'peek' &&
          story !== 'lights' &&
          story !== 'straighten' &&
          story !== 'wall' &&
          story !== 'drop'
        ) {
          // In a small family the middle is taken: step forward on the spot instead of hiding someone.
          if (big || ids.length > 5) x += (at(0.5) - x) * focus
          feet += (0.965 - feet) * focus
          h += (grown - h) * focus
        } else if (big && !duo && story !== 'freeze') {
          feet += (0.965 - feet) * focus
          h += (grown - h) * focus
        }
        switch (story) {
          case 'knock':
          case 'glass': {
            const close = big ? focus : envelope(t, 0.33, 4.47, 0.85)
            h += ((big ? grown : height * closeUp[story]) - h) * close
            walk = sin(close * PI)
            const fog = story === 'knock' ? envelope(t, 1.6, 3.85, 0.61) : envelope(t, 1, 4, 0.35)
            const wipe = smooth((t - 2.42) / 1.19)
            glass.style.opacity = String(fog * 0.82)
            glass.style.left = x * 100 + '%'
            glass.style.top = feet * H - h + 'px'
            glass.style.height = 0.62 * h + 'px'
            glass.style.width = big ? 0.62 * h + 'px' : ''
            glass.style.setProperty('--wipe', story === 'glass' ? '0%' : wipe * 110 + '%')
            glass.dataset.kind = story
            break
          }
          case 'peek': {
            const near = envelope(t, 0.05, 4.56, 0.64),
              noticed = envelope(t, 0.8, 3.95, 0.45)
            // Lean in far enough to be seen whole, however narrow the screen.
            const inside = max(0.043, (0.24 * h) / W)
            const edge = big ? -(0.1 * h) / W : -0.124
            const seen = edge + noticed * (inside - edge)
            x += ((aside ? 1 - seen : seen) - x) * near
            if (big) offset = -0.045 * h * noticed
            else h += (height * 1.06 - h) * focus
            feet += (0.965 - feet) * focus
            roll = (aside ? 0.395 : -0.395) * noticed * (big ? min(1, (0.95 * W) / h) : 1)
            if (t > 1.78) {
              move = 'surprise'
              delay = 1.83
              until = 2.96
            }
            break
          }
          case 'glasses':
            move = 'signature'
            walk = 0.65 * sin(PI * smooth(t / 1.18))
            h *= 1 + (group ? 0.04 : 0.09) * focus
            break
          case 'straighten':
            move = 'signature'
            if (big) x += (at(group ? 0.27 : 0.5) - x) * focus
            else offset = -tilt * (narrow ? 0.28 : 0.86)
            break
          case 'push':
            move = 'stop'
            walk = 0.36 * sin(push * PI)
            x += (push * 2 - 4) / width
            roll = -0.13 * focus
            break
          case 'drop':
            move = t < 1.37 ? 'victory' : 'surprise'
            delay = t < 1.37 ? 0 : 1.37
            if (big) x += (at(0.5) - x) * focus
            offset = drop * 12 * min(2.2, H / height)
            break
          case 'hang':
            offset = -sag * 4
            break
          case 'dance': {
            const grab = smooth((t - 1.38) / 0.72),
              pull = smooth((t - 2.13) / 1.42) * smooth((4.9 - t) / 0.91)
            if (lead === 0) {
              move = 'stop'
              delay = 0.91
              roll = 0.13 * grab * focus
            } else {
              move = t < 2.18 ? 'signature' : 'surprise'
              delay = t < 2.18 ? 0 : 2.18
              roll = 0.22 * grab * focus
            }
            const separation = (h * 0.205) / W
            x += (at(0.5) + (lead ? 1 : -1) * separation - x) * grab * focus
            x -= pull * 0.98
            walk += 0.81 * sin(pull * PI)
            break
          }
          case 'snow':
            if (!lead) {
              // Throws, gloats, and gets it right in the face.
              const hit = t >= SNOW.hit
              move = t < 2.6 ? 'signature' : hit ? 'surprise' : 'bluff'
              delay = t < 2.6 ? 0.21 : hit ? SNOW.hit : 2.65
              until = t < 2.6 ? 2.56 : hit ? 6.1 : 9
              const knocked = envelope(t, SNOW.hit, 6, 0.16)
              roll = 0.27 * knocked
              x -= ((0.04 * h) / W) * knocked
              if (hit) {
                // It slides off the face again.
                const gone = smooth((t - 5.15) / 0.7)
                faceful.visible = gone < 1
                faceful.position.set(0, 28 - 34 * gone, 42)
                faceful.scale.set(1 - 0.3 * gone, 1 - 0.7 * gone, 1)
              }
            } else {
              // Ducks under the first one, returns fire, and enjoys it.
              const won = t >= SNOW.hit + 0.15
              move = t < 2.6 ? 'duck' : won ? 'victory' : 'signature'
              delay = t < 2.6 ? 1.5 : won ? SNOW.hit + 0.15 : 2.73
              until = t < 2.6 ? 2.55 : won ? 7.4 : 5.32
              mirror = -1
            }
            break
          case 'snooze':
            if (!lead) {
              move = 'nudge'
              delay = 1.2
              until = 3.19
              x += ((0.11 * h) / W) * envelope(t, 1.48, 2.83, 0.45)
            } else {
              move = t < 2.26 ? 'sleep' : 'surprise'
              delay = t < 2.26 ? 0 : 2.26
              until = t < 2.26 ? 2.55 : 3.92
              sleep.style.opacity = String(envelope(t, 0.55, 2.24, 0.25))
              sleep.style.left = x * 100 + '%'
              sleep.style.top = feet * H - 0.92 * h + 'px'
              sleep.style.fontSize = big ? 0.11 * h + 'px' : ''
            }
            break
          case 'crawl':
          case 'gift': {
            const trail = lead ? 0.0 : 0.53
            const progress = smooth((t - 0.49 - trail) / 2.9)
            // Turn around before the edge when the pair is large for the screen (phones).
            // (A crawling baby reaches further ahead than someone on their feet.)
            const from = max(0.13, min(0.4, (0.36 * h) / span))
            const to = min(
              0.875,
              1 - min(0.4, ((story === 'crawl' ? 0.66 : big ? 0.5 : 0.42) * h) / span),
            )
            if (big && m.baby) offset = -0.06 * h * focus
            x += (at(from + (to - from) * progress) - x) * focus
            if (!lead) {
              move = 'sprint'
              walk = 0
              roll = -0.16 * focus
            } else if (m.dog) {
              move = 'signature'
              h *= 1 + 0.1 * focus
            } else walk = 1
            break
          }
          case 'freeze':
            ;({ cue, still } = caught(id, t))
            if (big) {
              // Everyone, caught mid-party, filling the screen.
              // Beside the QR code when there is one, so it can still be scanned.
              const spot = crowd(i, cast.length, span > H)
              const tall = min((H * 0.9) / spot.rows, (span * 1.5) / spot.cols) * size
              x += (at(spot.x) - x) * focus
              feet += (0.5 + ((spot.row + 1) / spot.rows - 0.5) * 0.94 - feet) * focus
              h += (tall - h) * focus
            }
            break
          case 'lights': {
            // Start and finish out of sight, however large the dog is.
            const reach = big ? max(0, (0.4 * h) / W - 0.13) : 0
            x += (1.13 + reach - (1.4 + 2 * reach) * smooth((t - 0.31) / 3.88) - x) * focus
            mirror = -1
            walk = 1
            string.style.opacity = String(focus)
            string.style.left = x * 100 + '%'
            break
          }
          case 'wall': {
            // Flat out into a glass wall, stuck to it, then over backwards.
            const { arrive, stuck, down, wobble } = WALL.at(t)
            // Big: nose to the glass at 76%, whatever the shape of the screen.
            const stop = big ? max(0.4, 0.76 - (0.2 * h) / span) : 0.68
            x += (at(0.14 + (stop - 0.14) * arrive) + ((0.07 * h) / W) * stuck - x) * focus
            if (t < WALL.hit) cue = { move: 'sprint', t, duration: 9 }
            squash = 1 - 0.34 * stuck
            // Slides down the glass before letting go.
            if (t >= WALL.hit) offset = -0.025 * h * smooth((WALL.lets - t) / 0.75)
            // Lying down, his middle is at floor level: lift him by half his width.
            roll = 1.42 * down
            offset -= 0.17 * h * down
            // His feet slide out from under him, far enough to keep his face on a narrow screen.
            x += (max(x + (0.1 * h) / W, from0 + (0.97 * h) / W) - x) * down
            glass.style.opacity = String(envelope(t, WALL.hit - 0.03, 3, 0.06))
            glass.style.left = (at(0.76) + 0.006 * wobble) * 100 + '%'
            glass.style.top = glass.style.height = glass.style.width = ''
            glass.dataset.kind = 'wall'
            break
          }
          case 'shake':
            move = 'signature'
            break
          case 'pack':
            walk = envelope(t, 2.04, sec, 0.32)
            x +=
              (1.35 - x) *
              (shot?.returns ? envelope(t, 2.11, sec - 0.05, 1.4) : smooth((t - 2.11) / 3.01))
            break
          case 'welcome':
            move = m.dog ? 'signature' : 'wave'
            break
          case 'cell':
            move = 'signature'
            break
          case 'oops':
            move = 'oops'
            // Fall towards the middle, so nobody at the end of the row lands off the stage.
            fall = group && x > 0.5 ? -1 : 1
            x -= fall * min(group ? 0.039 : 0.24, (h * 0.26) / width) * focus
            if (group) x = min(1 - (0.27 * h) / width, max((0.27 * h) / width, x))
            break
          default:
            move = story
        }
      }
      if (spot ? spot.gone : story === 'pack' && t >= sec) m.base.visible = false
      if (!m.base.visible) return { x, feet, h }
      const event =
        cue ??
        (move && t >= delay && t <= until
          ? { move, t: t - delay, duration: until - delay }
          : undefined)
      pose(m, still ? start + 0.6 : clock, order, event, walk)
      if (inScene && story === 'freeze') {
        // Someone always blinks in the photo. The last to notice looks around to check.
        if (still) m.face.blink.value = id === 'Richard' || id === 'Steve' ? 1 : 0
        if (straggles(id))
          m.head.rotation.y += 0.55 * envelope(t, 2.5, 3.9, 0.2) * sin((t - 2.5) * 6.5)
      }
      if (spot?.packing !== undefined)
        special(m, 'pack', spot.packing, smooth(spot.packing / 0.61), spot.exit)
      else if (on && !spot) special(m, story, t, focus, fall, shot?.returns)
      m.base.scale.set((squash * mirror * h) / 307, ((2 - squash) ** 0.12 * h) / 307, h / 307)
      m.base.rotation.z = roll
      m.base.position.set(
        x * W,
        (1 - feet) * H - offset,
        (feet - 0.5) * 400 + (spot ? spot.front : focus) * 500 + (m.baby || m.dog ? 60 : 0),
      )
      const b = buttons[i]
      if (b) {
        // In a big scene the buttons stay with the row, clear of the page's own controls.
        const at = big ? home : { x, feet, h }
        b.style.left = at.x * 100 + '%'
        b.style.top = at.feet * 100 + '%'
        b.style.width = min(group ? width * row.step : width, max(40, at.h * 0.5)) + 'px'
        // Never taller than the box: a close-up must not block the page's own buttons above it.
        b.style.height = min((m.dog ? 0.57 : 0.99) * at.h, at.feet * height) + 'px'
        b.style.zIndex = String(3 + Math.round(focus * 5))
      }
      return { x, feet, h }
    })
    if (story === 'snow' && inScene) {
      const second = t > 2.82,
        from = marks[ids.indexOf(second ? 'Jimmy' : 'Jamie')],
        to = marks[ids.indexOf(second ? 'Jamie' : 'Jimmy')]
      const flight = second ? SNOW.back(t) : SNOW.over(t)
      if (flight && from && to) {
        ball.visible = true
        ball.position.set(
          (from.x + (to.x - from.x) * flight.u) * W,
          (1 - from.feet) * H + from.h * flight.up,
          1300,
        )
        ball.scale.setScalar(0.055 * from.h)
      }
      const burst = t - SNOW.hit
      if (burst >= 0 && burst < 0.9 && to) {
        bits.forEach((bit, i) => {
          const a = i * 2.4,
            speed = 0.45 + 0.3 * ((i * 0.37) % 1)
          bit.visible = true
          bit.position.set(
            to.x * W + to.h * (cos(a) * speed * burst - 0.12 * burst),
            (1 - to.feet) * H + to.h * (0.69 + sin(a) * speed * burst + 0.2 * burst - burst ** 2),
            1300,
          )
          bit.scale.setScalar(to.h * (0.016 + 0.014 * ((i * 0.61) % 1)) * (1 - burst / 0.9))
        })
      }
    }
    if (big) {
      const lit = marks.filter((_, i) => players.includes(ids[i]))
      const middle = lit.reduce((sum, m) => sum + m.x, 0) / max(1, lit.length)
      layer.style.setProperty('--x', middle * 100 + '%')
      layer.style.setProperty('--on', String(power))
    }
    renderer.render(scene, camera)
  }
  return {
    draw,
    fit,
    dispose() {
      leave()
      reset()
      dispose()
    },
  }
}

function special(
  m: ReturnType<typeof makeStage>['cast'][number],
  story: Story,
  t: number,
  p: number,
  fall: number,
  returns = false,
) {
  const { body, spin, head, arms, legs } = m
  const both = (out: number, up: number, front: number) =>
    arms.forEach((arm) => reachArm(arm, out, up, front, p))
  if (story === 'knock') {
    const beat = sin(17 * t) * envelope(t, 0.47, 1.69, 0.17),
      wipe = envelope(t, 2.14, 3.88, 0.34)
    const hand = arms[1]
    const sweep = smooth((t - 2.32) / 1.27)
    reachArm(hand, 4 + wipe * (59 * sweep - 40), 17 + wipe * 7 * sin(PI * sweep), 42 + 10 * beat, p)
    hand.hand.scale.setScalar(1 + 0.51 * p + 0.29 * beat)
    head.rotation.z = -0.13 * p + 0.08 * beat
  } else arms[1].hand.scale.setScalar(1)
  if (story === 'glass' || story === 'shake') {
    both(9, 16, 51)
    head.rotation.x = -0.09 * p
    arms.forEach(({ hand }) => hand.scale.setScalar(1 + 0.66 * p))
  } else arms[0].hand.scale.setScalar(1)
  // He runs off with the present, and Steve runs after him.
  if (story === 'gift' && m.name === 'Christian') cradle(m, 0, 3 * sin(t * 21), p)
  if (story === 'hang') {
    both(22, 51, 14)
    body.rotation.z = 0.15 * sin(5 * t) * p
    legs.forEach(({ hip }, i) => (hip.rotation.x += 0.73 * p * sin(t * 5 + i * PI)))
  } else body.rotation.z = 0
  if (story === 'oops') {
    const flop = envelope(t, 0.49, 4.24, 0.48)
    body.rotation.z = -1.43 * flop * fall
    body.position.y += 6 * flop
  }
  if (story === 'crawl' && m.baby) {
    body.position.y -= 45 * p
    spin.rotation.z = -1.02 * p
    head.rotation.z += 0.83 * p
    arms.forEach((arm, i) =>
      reachArm(arm, 8, -52 + 4 * sin(t * 11 + i * PI), 15 + 14 * cos(t * 11 + i * PI), p),
    )
    legs.forEach(({ hip, knee }, i) => {
      hip.rotation.set(0, 0, (-1.06 + 0.35 * cos(11 * t + i * PI)) * p)
      knee.rotation.x = 1.08
    })
  }
  if (story === 'wall' && t >= WALL.hit) {
    // Splayed against the glass, cheek first; still splayed on the floor.
    const { stuck, down } = WALL.at(t)
    const flat = Math.max(stuck, down)
    arms.forEach((arm, i) => reachArm(arm, 44, i ? 34 : 22, 16, flat))
    legs.forEach(({ hip }, i) => (hip.rotation.z += (i ? -0.32 : 0.32) * flat))
    body.rotation.y = 0.55 * stuck
    head.rotation.y = 0.5 * stuck
    m.face.blink.value = Math.max(m.face.blink.value, flat)
  }
  if (story === 'pack') {
    const stoop = envelope(t, 0.05, 1.77, 0.4)
    m.suitcase.visible = t > 0.45 && !(returns && t > 3.9)
    spin.rotation.z = -0.27 * stoop
    head.rotation.x += 0.18 * p
    head.rotation.z -= 0.12 * p
    reachArm(arms[1], 26, -50, 11, p)
    hold(arms[1], m.suitcase, 5, -57 + 20 * smooth((t - 1.25) / 0.5), 5, 0.07 * sin(10 * t))
    body.rotation.y = 0.22 * p * fall
  }
}
