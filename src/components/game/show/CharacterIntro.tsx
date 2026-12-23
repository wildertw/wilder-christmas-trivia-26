import { useEffect, useRef } from 'react'
import './CharacterIntro.css'

// Play the pre-rendered opening once so a TV does not need WebGL to start the show.
export function CharacterIntro({ onDone }: { onDone: () => void }) {
  const movie = useRef<HTMLVideoElement>(null)
  const callback = useRef(onDone)
  const completed = useRef(false)
  useEffect(() => {
    callback.current = onDone
  }, [onDone])
  useEffect(() => {
    const video = movie.current!
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let active = true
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
    function skip(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return
      e.preventDefault()
      finish()
    }
    const target = video.parentElement!
    target.addEventListener('click', finish)
    window.addEventListener('keydown', skip)
    motion.addEventListener('change', finish)
    video.addEventListener('ended', finish)
    video.addEventListener('error', finish)
    const timeout = window.setTimeout(finish, 12000)
    video.src = window.matchMedia('(orientation: portrait)').matches
      ? '/show/phone.mp4'
      : '/show/intro.mp4'
    video.play().catch(finish)
    return () => {
      active = false
      window.clearTimeout(timeout)
      target.removeEventListener('click', finish)
      window.removeEventListener('keydown', skip)
      motion.removeEventListener('change', finish)
      video.removeEventListener('ended', finish)
      video.removeEventListener('error', finish)
      video.pause()
    }
  }, [])
  return (
    <div className="wilder-opening">
      <video ref={movie} muted playsInline aria-label="The Wilder family takes the stage" />
      <button type="button" aria-label="Skip intro">
        Skip
      </button>
    </div>
  )
}
export default CharacterIntro
