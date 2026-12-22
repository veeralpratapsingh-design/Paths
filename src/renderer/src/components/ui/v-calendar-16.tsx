// Adapted from the v-calendar-16 habit reference
import type { ComponentProps } from 'react'
import { CheckIcon } from 'lucide-react'
import type { CalendarDay, Modifiers } from 'react-day-picker'
import { format } from 'date-fns'
import { Calendar } from './v-calendar-16-utils/calendar'

export default function HabitCalendar({ done, color, month, onMonth, onToggle }:
  { done: string[]; color: string; month: Date; onMonth(d: Date): void; onToggle(d: Date): void }) {
  function HabitDayButton({ day, modifiers, children, ...props }: ComponentProps<'button'> & { day: CalendarDay; modifiers: Modifiers }) {
    const checked = done.includes(format(day.date, 'yyyy-MM-dd'))
    return (
      <button {...props} className={`${props.className ?? ''} relative`} style={checked ? { background: `${color}33` } : undefined}>
        {children}
        {checked && <CheckIcon className="absolute right-0.5 bottom-0.5 size-2.5" style={{ color }} />}
      </button>
    )
  }
  return <Calendar components={{ DayButton: HabitDayButton }} disabled={{ after: new Date() }} month={month} onMonthChange={onMonth} onDayClick={(d, m) => !m.disabled && onToggle(d)} />
}
