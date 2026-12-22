import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, differenceInCalendarMonths, format, parseISO } from 'date-fns'

export type CalEvent = {
  id: string; title: string; date: string; start: string; end: string; color: string; location: string; notes: string
  repeat: '' | 'day' | 'week' | 'month' | 'year'; every: number; remind: number; taskId: string
}

export function occursOn(e: CalEvent, day: string) {
  if (day < e.date) return false
  if (!e.repeat) return day === e.date
  const a = parseISO(e.date), b = parseISO(day)
  if (e.repeat === 'day') return differenceInCalendarDays(b, a) % e.every === 0
  if (e.repeat === 'week') return differenceInCalendarDays(b, a) % (7 * e.every) === 0
  const months = differenceInCalendarMonths(b, a), step = e.repeat === 'year' ? 12 * e.every : e.every
  // addMonths clamps short months, so an event on the 31st falls on the last day
  return months % step === 0 && format(addMonths(a, months), 'yyyy-MM-dd') === day
}

export function dueReminder(e: CalEvent, now: Date) {
  if (e.remind < 0) return false
  const target = new Date(now.getTime() + e.remind * 60_000)
  return (e.start || '09:00') === format(target, 'HH:mm') && occursOn(e, format(target, 'yyyy-MM-dd'))
}
