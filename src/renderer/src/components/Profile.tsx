import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { Moon, Sun, Camera, Settings } from 'lucide-react'
import { useSettings } from '@/store'

export default function Profile() {
  const { name, photo, theme, palette, set } = useSettings()
  const [open, setOpen] = useState(false)
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'P'

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const img = await createImageBitmap(file)
    const side = Math.min(img.width, img.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256)
    set('photo', canvas.toDataURL('image/jpeg', 0.85))
  }

  return (
    <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button aria-label="Profile" aria-expanded={open} onClick={() => setOpen(!open)}
        className="grid size-10 place-items-center overflow-hidden rounded-full bg-(--cb-pill) font-bold text-(--cb-on-pill)">
        {photo ? <img src={photo} alt="" className="size-full object-cover" /> : initials}
      </button>
      {open && <>
        <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
        <div className="float absolute right-0 z-20 mt-2 w-64 space-y-1 rounded-2xl p-3">
          <input className="field" aria-label="Your name" placeholder="Your name" maxLength={60}
            value={name} onChange={(e) => set('name', e.target.value)} />
          <label className="item cursor-pointer"><Camera size={16} />Change photo
            <input type="file" accept="image/*" className="sr-only" onChange={pick} /></label>
          <button className="item" onClick={() => set('theme', theme === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}{theme === 'light' ? 'Dark mode' : 'Light mode'}
          </button>
          <div className="flex gap-1">
            {['mono', 'pastel', 'ocean', 'sage'].map((p) => (
              <button key={p} aria-pressed={palette === p} onClick={() => set('palette', p)}
                className={`flex-1 rounded-full py-1 text-xs capitalize ${palette === p ? 'bg-(--cb-pill) text-(--cb-on-pill)' : 'bg-(--cb-well)'}`}>{p}</button>
            ))}
          </div>
          <Link className="item" to="/settings" onClick={() => setOpen(false)}><Settings size={16} />Settings</Link>
        </div>
      </>}
    </div>
  )
}
