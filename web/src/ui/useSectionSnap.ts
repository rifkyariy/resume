import { useEffect } from 'react'
import { FOCUS_POINTS } from '../data/focusPoints'

const NODE_LINE = 0.3 // same reference line Scene.tsx uses to lock a résumé node
const SETTLE_MS = 140 // how long scrolling must pause before snapping
const NUDGE = 0.06 // fraction of the viewport you must scroll to move one section
const GLIDE_MS = 750 // duration of the snap glide

// After the user stops scrolling in the hero/résumé area, glide to the next or previous camera stop.
// The works gallery below (pinned horizontal scroll) is left free.
//
// Direction is measured from where the page last came to REST (not from the stop we were heading to),
// and the glide is our own rAF animation that swallows same-direction trackpad momentum. Together this
// stops the old ping-pong where momentum interrupted a glide and the snap bounced back and forth.
export function useSectionSnap() {
  useEffect(() => {
    let timer = 0
    let rest = window.scrollY
    let anim: { from: number; to: number; start: number; dir: number } | null = null

    const targets = () => {
      const ih = window.innerHeight
      const t = [0]
      for (const id of FOCUS_POINTS) {
        const el = document.querySelector(`[data-point="${id}"]`)
        if (el) t.push(el.getBoundingClientRect().top + window.scrollY - ih * NODE_LINE)
      }
      return t
    }
    const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)
    const tick = (now: number) => {
      if (!anim) return
      const p = Math.min(1, (now - anim.start) / GLIDE_MS)
      window.scrollTo(0, anim.from + (anim.to - anim.from) * ease(p))
      if (p < 1) requestAnimationFrame(tick)
      else { rest = anim.to; anim = null }
    }
    const glideTo = (to: number) => {
      const from = window.scrollY
      if (Math.abs(to - from) < 2) { rest = from; return }
      anim = { from, to, start: performance.now(), dir: Math.sign(to - from) }
      requestAnimationFrame(tick)
    }

    const settle = () => {
      if (anim) return
      const t = targets()
      const y = window.scrollY
      const gallery = document.querySelector('.wk-gallery')
      // past the last résumé stop (heading into works): don't fight the user
      if (y > t[t.length - 1] + window.innerHeight * 0.25 || (gallery && gallery.getBoundingClientRect().top < window.innerHeight * 0.9)) {
        rest = y
        return
      }
      const moved = y - rest
      const step = window.innerHeight * NUDGE
      let next: number
      if (moved > step) {
        // nearest stop at or ahead of where we are (a long fling can cross several sections)
        const i = t.findIndex((v) => v >= y - 2)
        next = i === -1 ? t.length - 1 : i
      } else if (moved < -step) {
        next = 0
        t.forEach((v, i) => { if (v <= y + 2) next = i })
      } else {
        // a tiny nudge: settle back onto the closest stop
        next = 0
        t.forEach((v, i) => { if (Math.abs(v - y) < Math.abs(t[next] - y)) next = i })
      }
      glideTo(t[next])
    }

    const onScroll = () => {
      if (anim) return // our own glide
      window.clearTimeout(timer)
      timer = window.setTimeout(settle, SETTLE_MS)
    }
    // During a glide, same-direction wheel input is trackpad momentum: swallow it so the glide finishes.
    // Opposite-direction input means the user changed their mind: hand control back immediately.
    const onWheel = (e: WheelEvent) => {
      if (!anim) return
      if (e.deltaY === 0 || Math.sign(e.deltaY) === anim.dir) e.preventDefault()
      else { anim = null; rest = window.scrollY }
    }
    const takeOver = () => { if (anim) { anim = null; rest = window.scrollY } }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', takeOver, { passive: true })
    window.addEventListener('keydown', takeOver)
    return () => {
      anim = null
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', takeOver)
      window.removeEventListener('keydown', takeOver)
    }
  }, [])
}
