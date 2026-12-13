import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

import { Chart } from "@/components/chart"
import { IconTile } from "@/components/icon-tile"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { ChartBlock } from "@/lib/types"

/** A chart inside a card, with its title and what the numbers are. */
export function ChartCard({
  chart,
  height,
  icon: Icon,
  tone,
  children,
}: {
  chart: ChartBlock
  /** Drawn before the title. */
  icon?: LucideIcon
  /** With an icon: a colour variable such as "--tone-accent", to set the icon on a tile of that colour. */
  tone?: string
  height?: number
  /** Shown under the chart: a legend or a note. */
  children?: ReactNode
}) {
  const heading = (
    <>
      <CardTitle className="flex items-center gap-2 text-lg font-bold">
        {Icon && !tone && <Icon className="size-6 shrink-0 text-primary" strokeWidth={2.25} aria-hidden />}
        {chart.title}
      </CardTitle>
      <CardDescription className={Icon && !tone ? "sm:pl-8" : undefined}>{chart.subtitle}</CardDescription>
    </>
  )
  return (
    <Card className="min-w-0">
      <CardHeader>
        {Icon && tone ? (
          <div className="flex items-center gap-3">
            <IconTile icon={Icon} tone={tone} />
            <div className="flex min-w-0 flex-col gap-0.5">{heading}</div>
          </div>
        ) : (
          heading
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Chart figure={chart.figure} label={`${chart.title}. ${chart.subtitle}`} height={height} />
        {children}
      </CardContent>
    </Card>
  )
}
