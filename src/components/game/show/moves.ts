import { hold, reachArm } from './arms'
import type { Model } from './models'
import type { Name } from './faces'

const { sin, cos, max, min, abs } = Math
export const clamp = (n: number) => min(1, max(0, n))
export function smooth(n: number) {
  const t = clamp(n)
  return t * t * (3 - 2 * t)
}
export function envelope(t: number, a: number, b: number, ramp = 0.35) {
  return smooth((t - a) / ramp) * smooth((b - t) / ramp)
}
function peak(t: number, at: number, halfWidth: number) {
  const x = (t - at) / halfWidth
  return max(0, 1 - x * x)
}

export const specialties: Record<Name, string> = {
  Ashley: 'Caught on camera',
  Trey: 'Mic check',
  Harriett: 'Straighten that sign',
  Richard: 'Is this thing on?',
  Jamie: 'Snowball windup',
  Jimmy: 'Return fire',
  Ben: 'The running man',
  Autumn: 'Family selfie',
  Parker: 'Shake the screen',
  AutumnDog: 'Present thief',
  Heather: 'Jingle all the way',
  Christian: 'Guess the present',
  Steve: 'Ornament juggler',
}
/** Hold a present in front of the chest with both hands, `dx`/`dy` away from its resting place. */
export function cradle(m: Model, dx: number, dy: number, power: number) {
  m.accessory.visible = power > 0.25
  m.accessory.position.set(dx, 42 + dy, 47)
  m.accessory.rotation.set(0, 0, -dx * 0.02)
  m.arms.forEach((arm, i) => {
    const side = i ? 1 : -1
    reachArm(arm, 22 + side * dx - Math.abs(arm.upper.position.x), dy - 13, 42, power)
  })
}
export const featureNames = ['signature', 'victory', 'bluff', 'oops', 'waiting'] as const
export type Move =
  | (typeof featureNames)[number]
  | 'wave'
  | 'duck'
  | 'sleep'
  | 'nudge'
  | 'stop'
  | 'sprint'
  | 'surprise'
export type Cue = { move: Move; t: number; duration: number }
export function pose(m: Model, clock: number, phase: number, cue?: Cue, walk = 0) {
  const { name, baby, dog, accessory, arms, legs, head, body, spin, tail } = m
  const speed = 2.25 + phase * 0.063,
    pulse = sin(clock * speed + phase * 2.54)
  const t = cue?.t ?? 0,
    dur = cue?.duration ?? 0,
    move = cue?.move
  const power = cue ? envelope(t, 0, dur, min(0.4, dur * 0.26)) : 0
  const beat = t * 6.1,
    kick = sin(beat)
  let hop = 0,
    down = 0,
    tilt = 0.018 * pulse,
    roll = 0.04 * sin(clock * 1.4 + phase * 7),
    look = 0.095 * sin(clock * 1.12 + phase * 3),
    nod = 0.036 * pulse,
    turn = dog ? -0.31 : 0.08 * sin(clock + phase)
  let wave = 0,
    reach = 0,
    stomp = 0,
    pump = 0,
    prop = false,
    lean = 0
  let left = 0.22 + 0.045 * pulse,
    right = 0.22 - 0.035 * pulse,
    lf = 0.2,
    rf = 0.2
  const flicker = clock + phase * 0.87
  let blink = max(0, 1 - abs((flicker % (3.2 + phase * 0.125)) - 0.19) / 0.09)
  if (move === 'wave') {
    wave = power
    roll += power * 0.14
    hop = 8 * peak(t, 0.51, 0.26)
  } else if (move === 'victory') {
    const jump = peak(t, 0.74, 0.29) + 0.83 * peak(t, 1.44, 0.28) + 0.69 * peak(t, 2.13, 0.25)
    hop = (28 + phase) * jump
    down =
      11 * (peak(t, 0.34, 0.18) + peak(t, 1.13, 0.13) + peak(t, 1.82, 0.13) + peak(t, 2.51, 0.16))
    left += power * (2.13 + cos(beat + phase) * 0.33)
    right += power * (2.13 + sin(beat + phase) * 0.33)
    tilt += power * kick * 0.14
    roll -= power * kick * 0.18
    nod -= 0.14 * jump
  } else if (move === 'bluff') {
    turn += 0.26 * power
    roll += power * 0.19
    nod += power * 0.095
    down = power * (7 + sin(t * 17) * 2)
    blink = max(blink, envelope(t, 1.45, 1.71, 0.09))
  } else if (move === 'oops' || move === 'duck') {
    const c = smooth((t - 0.12) / 0.32) * power
    down = c * (move === 'duck' ? 33 : 25)
    nod += c * 0.33
    roll += c * 0.24
    lean = c * 0.32
    blink = max(blink, c)
    lf += c * 1.85
    rf += c * 1.97
    turn += sin(beat) * 0.19 * c
  } else if (move === 'waiting') {
    lf += power * 1.45
    rf += power * 0.67
    nod += power * (0.17 + 0.14 * cos(t * 5))
    look -= power * 0.17
    tilt += power * 0.073
    stomp = power * max(0, cos(t * 11)) * 7
  } else if (move === 'sleep') {
    blink = max(blink, power)
    nod += 0.3 * power
    roll += 0.34 * power
    down += 10 * power
    tilt += 0.12 * power
  } else if (move === 'nudge') {
    right += power * (0.74 + 0.57 * peak(t, 1.1, 0.21))
    look += 0.28 * power
    turn += 0.21 * power
    tilt -= 0.22 * power
  } else if (move === 'surprise') {
    left += 1.24 * power
    right += 1.24 * power
    hop = 32 * peak(t, 0.38, 0.29)
    nod -= power * 0.15
    blink = max(blink, peak(t, 0.13, 0.09))
  } else if (move === 'stop') {
    right += power * 1.43
    look += power * 0.21
    tilt -= power * 0.12
  } else if (move === 'sprint') {
    walk = power
    turn += 0.5 * power
    lean += power * 0.24
  } else if (move === 'signature') {
    switch (name) {
      case 'Ashley':
        wave = power * smooth((t - 1.55) / 0.5)
        lf += 1.95 * power
        turn += power * 0.23
        roll += power * 0.22
        prop = power > 0.33
        nod -= power * 0.125
        break
      case 'Trey':
        right += power * 0.49
        rf += power * 1.35
        left += power * (1.24 + sin(beat) * 0.65)
        lf += 0.34 * power
        tilt += kick * 0.17 * power
        turn += 0.32 * cos(beat) * power
        roll += 0.17 * power * sin(2 * beat)
        down = power * 9 * (1 - cos(beat * 2)) * 0.5
        prop = power > 0.15
        break
      case 'Harriett':
        left += 2.36 * power
        right += 2.46 * power
        tilt += 0.21 * power * cos(beat * 0.63)
        look += 0.16 * power * sin(beat * 0.63)
        nod -= power * 0.23
        roll -= tilt * 0.33
        hop = peak(t, 1.68, 0.29) * 21
        break
      case 'Richard': {
        nod += power * 0.11
        look += 0.23 * power * sin(beat * 0.45)
        roll += 0.16 * power * cos(beat * 0.6)
        lean += power * 0.24
        rf += 1.82 * envelope(t, 0.2, 1.4)
        const putOn = smooth((t - 0.87) / 0.55)
        prop = t > 0.87 && t < dur - 0.26
        blink = max(blink, 0.56 * envelope(t, 0.26, 1.25, 0.17))
        accessory.position.set(25 * (1 - putOn), 55 - 48 * (1 - putOn), 39)
        accessory.rotation.z = -0.4 * (1 - putOn)
        break
      }
      case 'Jamie':
      case 'Jimmy': {
        const wind = envelope(t, 0, 1.35, 0.36),
          throwing = envelope(t, 1.09, 2.15, 0.28)
        right += wind * 2.02 + throwing * 0.83
        rf += throwing * 1.65
        left += 1.1 * wind
        turn += wind * 0.48 - throwing * 0.52
        tilt -= 0.21 * wind - 0.32 * throwing
        roll -= tilt
        down = 14 * wind
        hop = peak(t, 1.43, 0.24) * 18
        prop = t < 1.38 && t > 0.11
        wave = envelope(t, 2, dur)
        break
      }
      case 'Ben':
        pump = power
        lean += power * 0.16
        turn += power * 0.26
        roll += 0.08 * power * kick
        break
      case 'Autumn':
        prop = power > 0.22
        left += 1.65 * power
        lf += power * 0.96
        roll += power * 0.26
        turn -= 0.33 * power
        right += power * (2.13 + 0.21 * kick)
        look -= power * 0.11
        break
      case 'Parker':
        reach = power * (1.22 + 0.34 * cos(beat * 2))
        hop = 7 * power * (1 + sin(beat * 2))
        tilt += power * 0.13 * sin(beat * 2)
        roll += 0.15 * power * sin(beat)
        break
      case 'AutumnDog':
        prop = power > 0.2
        walk = power
        hop = abs(kick) * 12 * power
        break
      case 'Heather':
        prop = power > 0.2
        tilt += 0.13 * power * kick
        roll -= 0.12 * power * kick
        turn += 0.2 * power * cos(beat * 0.5)
        hop = 6 * power * abs(kick)
        break
      case 'Christian':
        // Shake it, listen, and get very excited about the answer.
        prop = power > 0.25
        roll += 0.24 * envelope(t, 0.3, 2.5)
        nod += 0.12 * envelope(t, 0.3, 2.5)
        hop = 26 * (peak(t, 2.95, 0.27) + 0.7 * peak(t, 3.55, 0.25))
        down = 9 * peak(t, 2.62, 0.16)
        break
      case 'Steve':
        prop = power > 0.25
        nod -= 0.05 * power
        look += 0.13 * power * sin(beat * 1.6)
        tilt += 0.05 * power * sin(beat * 0.8)
        down = 5 * power * abs(kick)
        break
    }
  }
  m.watch.visible = move === 'waiting' && power > 0.1
  m.suitcase.visible = false
  accessory.visible = prop
  const cycle = clock * 10.7
  const run = walk + pump
  const step = walk * sin(cycle) + pump * sin(t * 10.7)
  const liftL = max(0, step) * (dog ? 9 : 23),
    liftR = max(0, -step) * (dog ? 9 : 23) + stomp
  hop += abs(step) * 7
  const legLength = dog ? 47 : 89
  body.position.set(
    (dog ? 0 : 2.5) * pulse,
    legLength + (dog ? 1 : 1.65) * pulse - down * (dog ? 0.35 : 1) + hop,
    0,
  )
  body.rotation.set(0, turn, 0)
  arms.forEach(({ hand }) => hand.scale.setScalar(1))
  spin.rotation.set(lean, 0, tilt)
  head.rotation.set(nod - 0.57 * lean, look, roll - 0.42 * tilt)
  m.face.blink.value = dog ? 0 : blink
  m.face.grin.value = move === 'bluff' ? power : 0
  m.shadow.material.opacity = 0.77 - hop * 0.006
  m.shadow.scale.x = 1 + hop * 0.007
  if (dog) {
    tail.rotation.set(0, 0.45 * sin(12 * clock), 0.4 * sin(11 * clock))
    head.rotation.y += 0.17
    head.rotation.z += 0.13 * sin(clock * 2)
  } else {
    tail.rotation.z = 0.16 + 0.075 * cos(4 * clock + phase) - tilt * 0.6 + 0.05 * step
    arms.forEach((arm, i) => {
      const { hand, upper } = arm,
        side = i ? 1 : -1
      const angle = i ? right : left
      const stride = -side * step
      const swing = angle + 0.12 * run
      const bend = (i ? rf : lf) - 0.2
      const radius = 56.7 - 8 * run
      const forward = 10 + run * 11 + stride * 26
      reachArm(
        arm,
        radius * sin(swing),
        -radius * cos(swing) + 14 * Math.abs(stride),
        forward + Math.max(0, swing - 0.35) * 3,
      )
      hand.rotation.set(-0.035, side * 0.06, 0)
      if (bend > 0) {
        const thrower = name === 'Jamie' || name === 'Jimmy'
        const out =
          move === 'duck' || move === 'oops' ? 6 : thrower ? 44 : name === 'Trey' ? -11 : 4
        reachArm(
          arm,
          out,
          thrower && move === 'signature' ? 10 : 21,
          thrower ? 25 : 40,
          clamp(bend / 1.38),
        )
      }
      if (i && wave > 0) {
        reachArm(arm, 39 + 9 * sin(11 * t), 32 + 4 * cos(11 * t), 17, wave)
        hand.rotation.z = 0.28 * wave * sin(11 * t)
      }
      if (reach > 0) reachArm(arm, 13, 6 + 10 * cos(beat * 2), 47 + 6 * sin(beat * 2), power)
      if (move === 'bluff') {
        reachArm(
          arm,
          15 - Math.abs(upper.position.x),
          -5 + side * 3 * sin(16 * t),
          39 + side * 2.8 * cos(16 * t),
          power,
        )
      }
      if (move === 'waiting') {
        reachArm(arm, (i ? 21 : 11) - Math.abs(upper.position.x), i ? -10 : -3, 39, power)
        if (!i) hold(arm, m.watch, -4, 0, 12)
      }
      if (prop && i && name === 'Trey') hold(arm, accessory, 0, 2, 8, -2.46)
      if (prop && !i && (name === 'Ashley' || name === 'Autumn'))
        hold(arm, accessory, 2, 10, 12, 0.13)
      if (move === 'nudge' && i) reachArm(arm, -8, -8, 34, power)
      if (move !== 'signature') return
      if (name === 'Heather') {
        const ring = sin(t * 19)
        if (i) reachArm(arm, 27 + 5 * ring, 15 + 4 * cos(beat), 34, power)
        else reachArm(arm, 27, 6 + 11 * kick, 32, power)
        if (i) hold(arm, accessory, 0, 0, 9, -0.22 - 0.24 * ring)
      } else if (name === 'Steve') {
        // Each hand dips to catch and lifts to throw, half a turn apart.
        reachArm(arm, -13, -14 + 7 * sin(t * 7.5 + (i ? Math.PI : 0)), 44, power)
      }
    })
    if (move === 'signature' && name === 'Christian') {
      const shaking = envelope(t, 0.35, 2.45, 0.25)
      const won = envelope(t, 2.6, 4.3, 0.25)
      cradle(m, shaking * 7 * sin(t * 27), shaking * 7 + won * 10, power)
    } else if (move === 'signature' && name === 'Steve') {
      accessory.position.set(0, 71, 54)
      accessory.rotation.set(0, 0, -t * 5)
    }
  }
  legs.forEach(({ hip, knee, foot }, i) => {
    const sign = i % 2 ? 1 : -1
    const stride = (i >= 2 ? -sign : sign) * step
    const lift = (i % 2 === 1) !== i >= 2 ? liftR : liftL
    const z = (dog ? 16 : 26) * stride
    const h = body.position.y - hop - lift - (dog ? 9 : 20)
    const a = dog ? 21 : 37,
      b = dog ? 18 : 35
    const length = min(a + b - 0.1, Math.hypot(h, z))
    const k = Math.acos(min(1, max(-1, (length * length - a * a - b * b) / (2 * a * b))))
    const direction = dog && sign === 1 ? -1 : 1
    const angle = Math.atan2(-z, h) - direction * Math.atan2(b * sin(k), a + b * cos(k))
    hip.rotation.set(angle, 0, sign * (dog ? 0.05 : 0.096))
    knee.rotation.x = direction * k
    foot.rotation.set(-angle - direction * k + run * 0.11, sign * 0.155, 0)
  })
  if (baby) head.rotation.z += 0.075 * pulse
}
