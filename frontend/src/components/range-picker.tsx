import { CalendarDays, ChevronDown } from "lucide-react"
import { Popover } from "radix-ui"

import { MonthRangeFilter } from "@/components/month-range"
import { monthLabel } from "@/lib/format"

type Selection = { start: string; end: string }

/** The chosen months as one button; the full range filter opens under it. */
export function RangePicker({
  min,
  max,
  value,
  onChange,
}: {
  min: string
  max: string
  value: Selection
  onChange: (selection: Selection) => void
}) {
  return (
    <Popover.Root>
      <Popover.Trigger className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-3.5 text-sm font-medium shadow-sm transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
        <span className="sr-only">Months shown: </span>
        {monthLabel(value.start)} – {monthLabel(value.end)}
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[min(92vw,30rem)] rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <MonthRangeFilter min={min} max={max} value={value} onChange={onChange} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
