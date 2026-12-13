import type * as React from "react"
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  CalendarCheck,
  CalendarRange,
  CalendarDays,
  Coins,
  Minus,
  Percent,
  Sigma,
  Target,
  type LucideIcon,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  decimal,
  percent,
  peso,
  signedPercent,
  signedPoints,
  signedUsd,
  usd,
} from "@/lib/format"
import type { Delta, Kpi } from "@/lib/types"

function formatValue(kpi: Kpi): string {
  switch (kpi.unit) {
    case "usd_million":
      return usd(kpi.value)
    case "percent_change":
      return signedPercent(kpi.value)
    case "percent":
      return percent(kpi.value)
    case "peso":
      return peso(kpi.value)
  }
}

function formatDelta(delta: Delta): string {
  switch (delta.unit) {
    case "percent":
      return signedPercent(delta.value)
    case "usd_million":
      return signedUsd(delta.value)
    case "points":
      return signedPoints(delta.value)
  }
}

const ICONS = { up: ArrowUp, down: ArrowDown, flat: Minus }
const DIRECTION_WORD = { up: "Up", down: "Down", flat: "No change" }
const TONES = {
  good: "text-(--delta-good) bg-(--delta-good)/10",
  bad: "text-(--delta-bad) bg-(--delta-bad)/10",
  neutral: "text-muted-foreground bg-muted",
}

/** The change as a coloured pill, then what it is measured against (or `text`, when given). */
export function DeltaLine({ delta, text }: { delta: Delta; text?: string }) {
  const Icon = ICONS[delta.direction]
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-px font-semibold ${TONES[delta.tone]}`}
      >
        <Icon className="size-3.5" strokeWidth={2.75} aria-hidden />
        <span className="sr-only">{DIRECTION_WORD[delta.direction]}:</span>
        {formatDelta(delta)}
      </span>
      <span className="leading-snug text-muted-foreground">{text ?? delta.text}</span>
    </p>
  )
}

/** The colour and icon of each overview figure, by its key. */
const LOOKS: Record<string, { tone: string; icon: LucideIcon }> = {
  latest: { tone: "--tone-accent", icon: Coins },
  yoy: { tone: "--tone-accent", icon: CalendarDays },
  ytd: { tone: "--tone-accent", icon: CalendarCheck },
  next: { tone: "--tone-accent", icon: Target },
  peak: { tone: "--tone-accent", icon: CalendarRange },
  year: { tone: "--tone-accent", icon: Sigma },
  exchange_rate: { tone: "--tone-accent", icon: Banknote },
  inflation: { tone: "--tone-accent", icon: Percent },
}

/** US$ million as "US$3.22 B", short enough for the forecast's range line. */
function shortUsd(million: number): string {
  return million >= 1000 ? `US$${decimal(million / 1000, 2)} B` : usd(million)
}

export function KpiCard({
  kpi,
  tone,
  icon,
}: {
  kpi: Kpi
  /** A colour variable such as "--tone-green", in place of the figure's usual one. */
  tone?: string
  icon?: LucideIcon
}) {
  const look = { ...(LOOKS[kpi.key] ?? LOOKS.latest), ...(tone && { tone }), ...(icon && { icon }) }
  const Icon = look.icon
  // A forecast shows its likely range where other figures say what they are compared with.
  const range = kpi.range
    ? `Likely between ${shortUsd(kpi.range.lower)} and ${shortUsd(kpi.range.upper)}`
    : undefined
  return (
    <Card
      title={kpi.caption}
      style={{ "--tone": `var(${look.tone})` } as React.CSSProperties}
      className="flex-row items-center gap-4 px-4 py-3.5"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[11px] bg-(--tone)/10 text-(--tone)">
        <Icon className="size-5.5" strokeWidth={2.25} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm text-muted-foreground">{kpi.title}</p>
        <p className="text-[1.4rem] leading-tight font-bold tracking-tight">
          {formatValue(kpi)}
        </p>
        <DeltaLine delta={kpi.delta} text={range} />
        {/* The month the figure is for; sighted readers get it by hovering the card. */}
        <p className="sr-only">{kpi.caption}</p>
      </div>
    </Card>
  )
}

/** A plain figure with a label, for summaries that have no comparison. */
export function StatCard({
  title,
  value,
  caption,
  icon: Icon,
  tone = "--tone-accent",
}: {
  title: string
  value: React.ReactNode
  caption?: string
  /** With an icon, the card takes the overview's layout: the icon on a tile in `tone`, then the text. */
  icon?: LucideIcon
  tone?: string
}) {
  if (Icon) {
    return (
      <Card
        style={{ "--tone": `var(${tone})` } as React.CSSProperties}
        className="flex-row items-start gap-4 px-4 py-4"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[11px] bg-(--tone)/10 text-(--tone)">
          <Icon className="size-5.5" strokeWidth={2.25} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm text-muted-foreground">{title}</p>
          <div className="text-[1.4rem] leading-tight font-bold tracking-tight">{value}</div>
          {caption && <p className="mt-1 text-xs leading-snug text-muted-foreground">{caption}</p>}
        </div>
      </Card>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl font-semibold">{value}</CardTitle>
      </CardHeader>
      {caption && (
        <CardContent>
          <p className="text-xs text-muted-foreground">{caption}</p>
        </CardContent>
      )}
    </Card>
  )
}
