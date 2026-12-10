import {
  ArrowRightLeft,
  CalendarDays,
  ChartColumn,
  Coins,
  Minus,
  Sigma,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react"

import { ChangePill } from "@/components/change-pill"
import { ChartCard } from "@/components/chart-card"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { StatCard } from "@/components/kpi-card"
import { PageActions } from "@/components/page-actions"
import { PageBody } from "@/components/page-body"
import { RangePicker } from "@/components/range-picker"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApi, withQuery } from "@/lib/api"
import { decimal, monthLabel, percent, signedPercent, usd } from "@/lib/format"
import { useQueryParams } from "@/lib/query"
import type { Trends } from "@/lib/types"

/** Word, icon and colour for each direction of the 12-month average. */
const DIRECTION: Record<string, { word: string; icon: LucideIcon; tone: string }> = {
  rising: { word: "Rising", icon: TrendingUp, tone: "--tone-green" },
  falling: { word: "Falling", icon: TrendingDown, tone: "--tone-rose" },
  stable: { word: "Stable", icon: Minus, tone: "--tone-blue" },
}
const NO_DIRECTION = { word: "Not available", icon: Minus, tone: "--tone-blue" }

function directionCaption(data: Trends): string {
  const { direction, annual_change_pct, from, to } = data.direction
  if (!direction || annual_change_pct === null || !from || !to) {
    return "The 12-month average needs at least two months in the selected period, and starts in December 2019."
  }
  const size = percent(Math.abs(annual_change_pct))
  const move =
    direction === "stable"
      ? `changed by ${size} a year, within the ${percent(data.stable_band_pct, 0)} band counted as stable`
      : `${direction === "rising" ? "rose" : "fell"} by ${size} a year`
  return `The 12-month average ${move}, ${monthLabel(from)} to ${monthLabel(to)}.`
}

function YearlyTotals({ rows }: { rows: Trends["annual"] }) {
  // Bars compare full-year totals; a part year is drawn lighter, as it is not comparable.
  const largest = Math.max(...rows.map((row) => row.total))
  return (
    <TableCard
      title="Yearly totals"
      description="Each change compares with the same months of the year before."
      icon={CalendarDays}
      tone="--tone-violet"
    >
      <Table>
        <TableHeader className="[&_th]:font-semibold [&_tr]:border-0 [&_tr]:bg-accent">
          <TableRow>
            <TableHead className="rounded-l-lg pl-4">Year</TableHead>
            <NumHead className="w-[45%]">Total (US$ million)</NumHead>
            <NumHead>Per month</NumHead>
            <NumHead className="rounded-r-lg pr-4">Change</NumHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.year}>
              <TableCell className="pl-4">
                <span className="font-medium">{row.year}</span>
                {!row.complete && (
                  <span className="block text-xs text-muted-foreground">
                    {row.label.replace(`${row.year}, `, "")}
                  </span>
                )}
              </TableCell>
              <Num>
                <div className="flex items-center justify-end gap-3">
                  <div className="hidden h-2 flex-1 overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
                    <div
                      className={`h-full rounded-full ${row.complete ? "bg-(--tone-violet)" : "bg-(--tone-violet)/40"}`}
                      style={{ width: `${(row.total / largest) * 100}%` }}
                    />
                  </div>
                  <span className="w-20">{decimal(row.total, 1)}</span>
                </div>
              </Num>
              <Num>{decimal(row.average, 1)}</Num>
              <Num className="pr-4">
                {row.change_pct === null ? (
                  <span className="text-xs text-muted-foreground">No earlier year</span>
                ) : (
                  <ChangePill value={row.change_pct} />
                )}
              </Num>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  )
}

export function TrendsPage() {
  const [query, setQuery] = useQueryParams(["start", "end"] as const)
  const state = useApi<Trends>(withQuery("/api/trends", query))

  return (
    <PageBody state={state} needs={["monthly"]}>
      {(data) => {
        const direction = data.direction.direction ? DIRECTION[data.direction.direction] : NO_DIRECTION
        const rate = data.direction.annual_change_pct
        return (
          <>
            <PageActions>
              <RangePicker
                min={data.range.min}
                max={data.range.max}
                value={{
                  start: query.start ?? data.range.start,
                  end: query.end ?? data.range.end,
                }}
                onChange={setQuery}
              />
            </PageActions>

            <section aria-label="Summary" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Direction"
                icon={direction.icon}
                tone={direction.tone}
                value={
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    {direction.word}
                    {rate !== null && (
                      <span className="text-sm font-semibold text-(--tone)">
                        {signedPercent(rate)} a year
                      </span>
                    )}
                  </span>
                }
                caption={directionCaption(data)}
              />
              <StatCard
                title="Total"
                icon={Sigma}
                tone="--tone-blue"
                value={usd(data.summary.total)}
                caption={`${data.range.label}, ${data.summary.months} months`}
              />
              <StatCard
                title="Average per month"
                icon={Coins}
                tone="--tone-amber"
                value={usd(data.summary.average)}
                caption={`Highest in ${monthLabel(data.summary.highest_month)}, lowest in ${monthLabel(data.summary.lowest_month)}`}
              />
              <StatCard
                title="First month to last month"
                icon={ArrowRightLeft}
                tone="--tone-violet"
                value={signedPercent(data.summary.change_pct)}
                caption={`${usd(data.summary.first)} in ${monthLabel(data.range.start)}, ${usd(data.summary.last)} in ${monthLabel(data.range.end)}`}
              />
            </section>

            <ChartCard
              chart={data.charts.moving_averages}
              height={360}
              icon={TrendingUp}
              tone="--tone-blue"
            />

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <ChartCard chart={data.charts.change} height={340} icon={ChartColumn} tone="--tone-green" />
              <YearlyTotals rows={data.annual} />
            </div>
          </>
        )
      }}
    </PageBody>
  )
}
