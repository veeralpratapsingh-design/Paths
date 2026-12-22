import { useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from 'react'

// A textarea with an ink caret that glides between letters
export default function InkArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const area = useRef<HTMLTextAreaElement>(null)
  const [caret, setCaret] = useState<{ x: number; y: number; h: number; n: number } | null>(null)

  function place() {
    const el = area.current
    if (!el || document.activeElement !== el || el.selectionStart !== el.selectionEnd) return setCaret(null)
    const mirror = document.createElement('div')
    mirror.className = 'hand'
    mirror.style.cssText = `position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;width:${el.clientWidth}px`
    const mark = document.createElement('span')
    mark.textContent = '\u200b'
    mirror.append(el.value.slice(0, el.selectionStart), mark)
    el.parentElement!.append(mirror)
    const next = { x: mark.offsetLeft, y: mark.offsetTop - el.scrollTop, h: mark.offsetHeight, n: el.selectionStart }
    mirror.remove()
    setCaret(next.y >= 0 && next.y < el.clientHeight ? next : null)
  }
  useLayoutEffect(place, [props.value])

  return (
    <div className="relative min-h-0 flex-1">
      <textarea {...props} ref={area} className="hand ruled size-full resize-none bg-transparent p-0 caret-transparent outline-none"
        onSelect={place} onKeyUp={place} onClick={place} onScroll={place} onFocus={place} onBlur={() => setCaret(null)} />
      {caret && <span className="ink" style={{ transform: `translate(${caret.x}px, ${caret.y}px)`, height: caret.h }}><i key={caret.n} /></span>}
    </div>
  )
}
