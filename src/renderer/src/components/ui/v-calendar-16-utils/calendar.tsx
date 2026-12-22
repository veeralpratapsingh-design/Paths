import type { ComponentProps } from 'react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'

export function Calendar(props: ComponentProps<typeof DayPicker>) {
  return <DayPicker showOutsideDays weekStartsOn={1} {...props} />
}
