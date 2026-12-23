import { hold, reachArm } from './arms'
import { makeStage } from './camera'
import { names, type Name } from './faces'
import { pose, smooth, envelope, type Move } from './moves'
import {
  closeUp,
  duration,
  FOOTROOM,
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
}
export function pageStage(canvas: HTMLCanvasElement, ids: Name[], images: HTMLImageElement[]) {
  const { cast, renderer, scene, camera, resize, dispose, ball } = makeStage(canvas, ids, images)
  const host = canvas.parentElement!
  const zone = host.closest<HTMLElement>('[data-wilder-zone]') ?? host
  const group = host.dataset.size === 'company'
  const solo = host.dataset.size === 'solo'
  const buttons = Array.from(host.querySelectorAll<HTMLElement>('[data-player]'))
  const glass = host.querySelector<HTMLElement>('.cast-glass')!
  const string = host.querySelector<HTMLElement>('.cast-string')!
  const sleep = host.querySelector<HTMLElement>('.cast-zz')!
  let width = 1,
    height = 1
  function fit() {
    width = max(1, host.clientWidth)
    height = max(1, host.clientHeight)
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
      sec = duration(Object.values(shot?.responses ?? {}).includes('pack') ? 'pack' : story),
      inScene = !!shot && t >= 0 && t < sec
    const power = inScene ? envelope(t, 0, sec, 0.61) : 0
    const players = roster(story, who)
    const narrow = group && width / height < 3.15 && height > 139
    const base = min(height * (narrow ? 0.459 : 0.84), width * (narrow ? 0.363 : 0.194))
    // Where the first and last in a single row stand: far enough in to raise their arms.
    const side = max(0.05, (0.36 * base) / width)
    const dim = story === 'lights' && inScene ? envelope(t, 2.17, 3.24, 0.23) : 0
    const shaken = story === 'shake' && inScene ? envelope(t, 1.2, 3.43, 0.26) * sin(t * 27) : 0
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
    const frozen = inScene && story === 'freeze' && t > 0.6 && t < 2.68
    const actionTime = frozen ? start + 0.6 : clock
    glass.style.opacity = sleep.style.opacity = string.style.opacity = '0'
    ball.visible = false
    const main = story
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
      const yFloor = narrow && i < 5 ? 0.493 : 0.964
      let x = group ? (narrow ? ((i % 5) + 0.5) / 5 : side + ((1 - 2 * side) * i) / 9) : 0.5
      let feet = group ? yFloor : 0.938
      let h = group ? base * size : min(height * 0.85, width * 1.55) * (m.dog ? 1.38 : 1)
      let walk = 0,
        move: Move | undefined,
        delay = 0,
        until = sec,
        roll = 0,
        offset = 0,
        mirror = 1,
        fall = 1
      if (!group && !solo && ids.length === 2) {
        x = i ? 0.704 : 0.296
        h = min(h, width * 0.81) * size
      }
      if (solo && id !== ids[0]) {
        m.base.visible = on && focus > 0.005
        h = min(height * 0.81, width * 0.86) * size
        x = lead === 0 ? -0.2 : 1.2
      } else m.base.visible = true
      if (group && !shot?.responses && inScene && !on && story !== 'freeze') {
        h *= 1 - 0.17 * power
        if (story === 'snow' && t > 1.52 && t < 2.52) {
          move = 'duck'
          delay = 1.53
          until = 2.52
        }
      }
      if (on) {
        if (duo) {
          const target =
            story === 'snow'
              ? lead
                ? 0.797
                : 0.203
              : 0.5 + (lead ? 1 : -1) * min(0.228, (height / width) * 0.207)
          x += (target - x) * focus
          h += (min(height * 0.864, width * 0.88) * size - h) * focus
          feet += (0.964 - feet) * focus
          walk = sin(focus * PI) * 0.76
        }
        if (
          group &&
          !shot?.responses &&
          !duo &&
          story !== 'freeze' &&
          story !== 'peek' &&
          story !== 'lights' &&
          story !== 'straighten' &&
          story !== 'wall' &&
          story !== 'drop'
        ) {
          x += (0.5 - x) * focus
          feet += (0.965 - feet) * focus
          h += (height * 0.91 - h) * focus
        }
        switch (story) {
          case 'knock':
          case 'glass': {
            const close = envelope(t, 0.33, 4.47, 0.85)
            h += (height * closeUp[story] - h) * close
            walk = sin(close * PI)
            const fog = story === 'knock' ? envelope(t, 1.6, 3.85, 0.61) : envelope(t, 1, 4, 0.35)
            const wipe = smooth((t - 2.42) / 1.19)
            glass.style.opacity = String(fog * 0.82)
            glass.style.left = x * 100 + '%'
            glass.style.top = feet * height - h + 'px'
            glass.style.height = 0.62 * h + 'px'
            glass.style.setProperty('--wipe', story === 'glass' ? '0%' : wipe * 110 + '%')
            glass.dataset.kind = story
            break
          }
          case 'peek': {
            const near = envelope(t, 0.05, 4.56, 0.64),
              noticed = envelope(t, 0.8, 3.95, 0.45)
            // Lean in far enough to be seen whole, however narrow the screen.
            const inside = max(0.043, (0.24 * h) / width)
            x += (-0.124 + noticed * (0.124 + inside) - x) * near
            h += (height * 1.06 - h) * focus
            feet += (0.965 - feet) * focus
            roll = -0.395 * noticed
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
            offset = -tilt * (narrow ? 0.28 : 0.86)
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
            offset = drop * 12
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
            const separation = (h * 0.205) / width
            x += (0.5 + (lead ? 1 : -1) * separation - x) * grab * focus
            x -= pull * 0.98
            walk += 0.81 * sin(pull * PI)
            break
          }
          case 'snow':
            if (!lead) {
              move = t < 2.6 ? 'signature' : 'duck'
              delay = t < 2.6 ? 0.21 : 3.98
              until = t < 2.6 ? 2.56 : 5.3
            } else {
              move = t < 2.6 ? 'duck' : 'signature'
              delay = t < 2.6 ? 1.63 : 2.73
              until = t < 2.6 ? 2.52 : 5.32
              mirror = -1
            }
            break
          case 'snooze':
            if (!lead) {
              move = 'nudge'
              delay = 1.2
              until = 3.19
              x += ((0.11 * h) / width) * envelope(t, 1.48, 2.83, 0.45)
            } else {
              move = t < 2.26 ? 'sleep' : 'surprise'
              delay = t < 2.26 ? 0 : 2.26
              until = t < 2.26 ? 2.55 : 3.92
              sleep.style.opacity = String(envelope(t, 0.55, 2.24, 0.25))
              sleep.style.left = x * 100 + '%'
              sleep.style.top = feet * height - 0.92 * h + 'px'
            }
            break
          case 'crawl':
          case 'gift': {
            const trail = lead ? 0.0 : 0.53
            const progress = smooth((t - 0.49 - trail) / 2.9)
            // Turn around before the edge when the pair is large for the screen (phones).
            // (A crawling baby reaches further ahead than someone on their feet.)
            const from = max(0.13, min(0.4, (0.36 * h) / width))
            const to = min(0.875, 1 - min(0.4, ((story === 'crawl' ? 0.66 : 0.42) * h) / width))
            x += (from + (to - from) * progress - x) * focus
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
            if (t < 0.6) {
              move = 'surprise'
              until = 0.7
            }
            break
          case 'lights':
            x += (1.13 - 1.4 * smooth((t - 0.31) / 3.88) - x) * focus
            mirror = -1
            walk = 1
            string.style.opacity = String(focus)
            string.style.left = x * 100 + '%'
            break
          case 'wall': {
            const arrive = smooth((t - 0.15) / 1.28)
            x += (0.14 + 0.54 * arrive - 0.108 * envelope(t, 1.42, 2.48, 0.23) - x) * focus
            walk = t < 1.4 ? 0.9 : 0
            if (t >= 1.4) {
              move = 'surprise'
              delay = 1.4
              until = 2.73
              roll = 0.33 * envelope(t, 1.41, 2.48, 0.24)
            }
            glass.style.opacity = String(envelope(t, 1.36, 2.67, 0.12))
            glass.style.left = '76%'
            glass.style.top = glass.style.height = ''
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
      if (story === 'pack' && t >= sec) m.base.visible = false
      if (!m.base.visible) return { x, feet, h }
      const event =
        move && t >= delay && t <= until
          ? { move, t: t - delay, duration: until - delay }
          : undefined
      pose(m, actionTime, order, event, walk)
      if (frozen) {
        m.head.rotation.set(0, 0, 0)
        m.body.rotation.y = 0
        m.face.blink.value = 0
      }
      if (on) special(m, story, t, focus, fall, shot?.returns)
      m.base.scale.set((mirror * h) / 307, h / 307, h / 307)
      m.base.rotation.z = roll
      m.base.position.set(
        x * width,
        (1 - feet) * height - offset,
        (feet - 0.5) * 400 + focus * 500 + (m.baby || m.dog ? 60 : 0),
      )
      const b = buttons[i]
      if (b) {
        b.style.left = x * 100 + '%'
        b.style.top = feet * 100 + '%'
        b.style.width = min(group ? width / (narrow ? 5 : 10) : width, max(40, h * 0.5)) + 'px'
        // Never taller than the box: a close-up must not block the page's own buttons above it.
        b.style.height = min((m.dog ? 0.57 : 0.99) * h, feet * height) + 'px'
        b.style.zIndex = String(3 + Math.round(focus * 5))
      }
      return { x, feet, h }
    })
    if (story === 'snow' && inScene) {
      const second = t > 2.82,
        from = marks[ids.indexOf(second ? 'Jimmy' : 'Jamie')],
        to = marks[ids.indexOf(second ? 'Jamie' : 'Jimmy')]
      const u = (t - (second ? 4.11 : 1.59)) / 0.67
      if (u >= 0 && u <= 1 && from && to) {
        ball.visible = true
        ball.position.set(
          (from.x + (to.x - from.x) * u) * width,
          (1 - from.feet) * height + from.h * (0.746 + 0.241 * sin(PI * u)),
          1300,
        )
        ball.scale.setScalar(0.051 * from.h)
      }
    }
    renderer.render(scene, camera)
  }
  return {
    draw,
    fit,
    dispose() {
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
  if (story === 'pack') {
    const stoop = envelope(t, 0.05, 1.77, 0.4)
    m.suitcase.visible = t > 0.45 && !(returns && t > 3.9)
    spin.rotation.z = -0.27 * stoop
    head.rotation.x += 0.18 * p
    head.rotation.z -= 0.12 * p
    reachArm(arms[1], 26, -50, 11, p)
    hold(arms[1], m.suitcase, 5, -57 + 20 * smooth((t - 1.25) / 0.5), 5, 0.07 * sin(10 * t))
    body.rotation.y = 0.22 * p
  }
}
