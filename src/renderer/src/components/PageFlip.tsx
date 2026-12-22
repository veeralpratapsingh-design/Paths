import { useEffect, useRef, type ReactNode } from 'react'

const STRIPS = 8

// Resolves once every image is decoded and two frames have been painted
const painted = (box: ParentNode) => Promise.all([...box.querySelectorAll('img')].map((i) => i.decode().catch(() => {})))
  .then(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// A page cut into hinged strips, so it bends as it turns around the spine
export default function PageFlip({ width, front, back, reverse, onLand, onDone }:
  { width: number; front: ReactNode; back: ReactNode; reverse: boolean; onLand(): void; onDone(): void }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let frame = 0, start = 0, gone = false
    const draw = (p: number) => {
      const t = ease(reverse ? 1 - p : p)
      const bend = Math.sin(Math.PI * t)
      const s = root.current!.style
      s.setProperty('--turn', `${-180 * t - 16 * bend}deg`)
      s.setProperty('--bend', `${(32 * bend) / (STRIPS - 1)}deg`)
      s.setProperty('--shade', String(bend))
    }
    const tick = (now: number) => {
      start ||= now
      const p = Math.min(1, (now - start) / 750)
      draw(p)
      if (p < 1) { frame = requestAnimationFrame(tick); return }
      // Swap the pages underneath while the sheet still covers them, then lift the sheet away
      onLand()
      requestAnimationFrame(() => painted(root.current?.closest('.book') ?? document).then(() => { if (!gone) onDone() }))
    }
    draw(0)
    painted(root.current!).then(() => { if (!gone) frame = requestAnimationFrame(tick) })
    return () => { gone = true; cancelAnimationFrame(frame) }
  }, [])

  const w = width / STRIPS
  const strip = (i: number): ReactNode => (
    <div className="strip" style={{ width: w, left: i ? w : 0, transform: `rotateY(var(${i ? '--bend' : '--turn'}))` }}>
      <div className="face"><div style={{ width, marginLeft: -i * w }}>{front}</div><i /></div>
      <div className="face face-back"><div style={{ width, marginLeft: -(width - (i + 1) * w) }}>{back}</div><i /></div>
      {i < STRIPS - 1 && strip(i + 1)}
    </div>
  )
  return <div ref={root} className="flip" aria-hidden>{strip(0)}</div>
}
