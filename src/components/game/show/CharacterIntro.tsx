import { useEffect, useRef, useState } from 'react'
import './CharacterIntro.css'

/** Both videos: the first clear frame after the camera flash, while everyone is still cheering. */
const PHOTO_AT = 7.03
/** The snapshot lands, holds, then drops away (see CharacterIntro.css). */
const PHOTO_MS = 2700

// Play the pre-rendered opening once so a TV does not need WebGL to start the show. It ends on the
// flash: the picture freezes into a snapshot that lands on the lobby behind it.
export function CharacterIntro({ onDone }: { onDone: () => void }) {
  const movie = useRef<HTMLVideoElement>(null)
  const callback = useRef(onDone)
  const completed = useRef(false)
  const [photo, setPhoto] = useState(false)
  useEffect(() => {
    callback.current = onDone
  }, [onDone])
  useEffect(() => {
    const video = movie.current!
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let active = true
    let watching = 0
    let ending: number | undefined
    const finish = () => {
      if (!active || completed.current) return
      completed.current = true
      video.pause()
      callback.current()
    }
    if (motion.matches) {
      finish()
      return
    }
    const snap = () => {
      if (!active || ending !== undefined) return
      cancelAnimationFrame(watching)
      video.pause()
      setPhoto(true)
      ending = window.setTimeout(finish, PHOTO_MS)
    }
    const watch = () => {
      if (video.currentTime >= PHOTO_AT) snap()
      else watching = requestAnimationFrame(watch)
    }
    function skip(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return
      e.preventDefault()
      finish()
    }
    const target = video.closest<HTMLElement>('.wilder-opening')!
    target.addEventListener('click', finish)
    window.addEventListener('keydown', skip)
    motion.addEventListener('change', finish)
    video.addEventListener('ended', snap)
    video.addEventListener('error', finish)
    const timeout = window.setTimeout(finish, 13000)
    const portrait = window.matchMedia('(orientation: portrait)').matches
    target.dataset.shape = portrait ? 'portrait' : 'landscape'
    video.src = portrait ? '/show/phone.mp4' : '/show/intro.mp4'
    video.play().catch(finish)
    watching = requestAnimationFrame(watch)
    return () => {
      active = false
      cancelAnimationFrame(watching)
      window.clearTimeout(timeout)
      window.clearTimeout(ending)
      target.removeEventListener('click', finish)
      window.removeEventListener('keydown', skip)
      motion.removeEventListener('change', finish)
      video.removeEventListener('ended', snap)
      video.removeEventListener('error', finish)
      video.pause()
    }
  }, [])
  return (
    <div className="wilder-opening" data-photo={photo || undefined}>
      <div className="opening-picture">
        <video ref={movie} muted playsInline aria-label="The Wilder family takes the stage" />
      </div>
      <button type="button" aria-label="Skip intro">
        Skip
      </button>
    </div>
  )
}
export default CharacterIntro
