// File icons in the folder's language: coloured back, a sheet of paper, a frosted front with the same curved tab
import { Archive, Code2, File, FileSpreadsheet, FileText, Image, Music, Presentation, Video } from 'lucide-react'

const TYPES = [
  { label: 'PDF', icon: FileText, colors: ['#ef4a2b', '#5b1512'], ext: ['.pdf'] },
  { label: 'IMG', icon: Image, colors: ['#e9c2b8', '#22395e'], ext: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.svg'] },
  { label: 'ZIP', icon: Archive, colors: ['#eab08a', '#3e2850'], ext: ['.zip', '.rar', '.7z', '.tar', '.gz'] },
  { label: 'DOC', icon: FileText, colors: ['#9fb4c7', '#22395e'], ext: ['.doc', '.docx', '.txt', '.md', '.rtf'] },
  { label: 'XLS', icon: FileSpreadsheet, colors: ['#8fbf8f', '#173024'], ext: ['.xls', '.xlsx', '.csv'] },
  { label: 'PPT', icon: Presentation, colors: ['#e9cf87', '#b3502f'], ext: ['.ppt', '.pptx'] },
  { label: 'VID', icon: Video, colors: ['#8f6c9c', '#120c18'], ext: ['.mp4', '.mkv', '.mov', '.avi', '.webm'] },
  { label: 'AUD', icon: Music, colors: ['#6f97c2', '#2a1e2a'], ext: ['.mp3', '.wav', '.m4a', '.ogg', '.flac'] },
  { label: 'CODE', icon: Code2, colors: ['#4f7a5a', '#07090c'], ext: ['.js', '.ts', '.tsx', '.py', '.java', '.c', '.cpp', '.html', '.css', '.json'] }
]
export const isImage = (ext: string) => TYPES[1].ext.includes(ext)

export default function FileIcon({ ext, src, width = 120 }: { ext: string; src?: string; width?: number }) {
  const type = TYPES.find((t) => t.ext.includes(ext)) ?? { label: ext.slice(1, 5).toUpperCase() || 'FILE', icon: File, colors: ['#d9d9de', '#55555c'] }
  const Icon = type.icon
  return (
    <span aria-hidden className="relative block shrink-0 overflow-hidden rounded-[14%] shadow-lg" style={{ width, height: width * 1.08, containerType: 'inline-size', background: `linear-gradient(150deg, ${type.colors[0]}, ${type.colors[1]})` }}>
      <span className="absolute inset-x-[10%] top-[9%] bottom-[18%] grid justify-items-center overflow-hidden rounded-[8cqw] bg-white pt-[10cqw]" style={{ color: type.colors[1] }}>
        {src ? <img src={src} alt="" className="absolute inset-0 size-full object-cover" /> : <Icon style={{ width: '30cqw', height: '30cqw' }} strokeWidth={1.4} />}
        {type.label === 'ZIP' && <i className="absolute top-0 left-[18%] h-full w-[7cqw]" style={{ background: 'repeating-linear-gradient(#3e2850 0 3cqw, transparent 3cqw 6cqw)' }} />}
      </span>
      <svg viewBox="0 0 340 198" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[48%] w-full backdrop-blur-md"
        style={{ clipPath: 'polygon(0 6%, 4% 0, 34% 0, 40% 4%, 46% 14%, 52% 17%, 96% 17%, 100% 23%, 100% 100%, 0 100%)' }}>
        <rect width="340" height="198" fill="rgb(255 255 255 / .62)" />
        <path d="M0 22A22 22 0 0 1 22 0L118 0C144 0 146 32 172 32L340 32" fill="none" stroke="#fff" strokeWidth="5" />
      </svg>
      <b className="absolute bottom-[9%] left-[10%] font-mono text-[12cqw] tracking-wide text-zinc-900">{type.label}</b>
    </span>
  )
}
