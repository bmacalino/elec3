import {
  CalendarDays,
  ChartColumn,
  Coins,
  DollarSign,
  Download,
  Percent,
  PhilippinePeso,
  ShoppingBasket,
  Table2,
  type LucideIcon,
} from "lucide-react"

import { ChartCard } from "@/components/chart-card"
import type { Figure } from "@/components/chart"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { KpiCard } from "@/components/kpi-card"
import { PageActions } from "@/components/page-actions"
import { PageBody } from "@/components/page-body"
import { RangePicker } from "@/components/range-picker"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApi, withQuery } from "@/lib/api"
import { decimal, monthLabel, signedPercent } from "@/lib/format"
import { useQueryParams } from "@/lib/query"
import type { ChartBlock, History, Overview } from "@/lib/types"

/** Colour and icon of each chart, by the API's chart key. */
const CHART_LOOKS: Record<string, { tone: string; icon: LucideIcon }> = {
  cash: { tone: "tone-blue", icon: Coins },
  fx: { tone: "tone-violet", icon: PhilippinePeso },
  fx_yoy: { tone: "tone-green", icon: Percent },
  inflation: { tone: "tone-orange", icon: ChartColumn },
}

/** The latest figures shown above the charts, with the colours of this page. */
const KPI_LOOKS: { key: string; tone: string; icon: LucideIcon }[] = [
  { key: "latest", tone: "--tone-blue", icon: Coins },
  { key: "exchange_rate", tone: "--tone-green", icon: DollarSign },
  { key: "inflation", tone: "--tone-violet", icon: ShoppingBasket },
  { key: "ytd", tone: "--tone-amber", icon: CalendarDays },
]

/** The API's line chart, drawn as a plain line in `tone` (a theme token, resolved when drawn). */
function lineFigure(figure: Figure, tone: string): Figure {
  const [line, ...rest] = figure.data
  if (!line) return figure
  return {
    data: [{ ...line, line: { ...(line.line as object), color: `token:${tone}`, width: 2 } }, ...rest],
    layout: figure.layout,
  }
}

function styledChart(chart: ChartBlock): { chart: ChartBlock; tone?: string; icon?: LucideIcon } {
  const look = chart.key ? CHART_LOOKS[chart.key] : undefined
  if (!look) return { chart }
  return {
    chart: { ...chart, figure: lineFigure(chart.figure, look.tone) },
    tone: `--${look.tone}`,
    icon: look.icon,
  }
}

export function HistoryPage() {
  const [query, setQuery] = useQueryParams(["start", "end"] as const)
  const state = useApi<History>(withQuery("/api/history", query))
  // The latest figures come from the overview, whatever months are chosen below.
  const overview = useApi<Overview>("/api/overview")

  return (
    <PageBody state={state} needs={["monthly"]}>
      {(data) => {
        const range = {
          start: query.start ?? data.range.start,
          end: query.end ?? data.range.end,
        }
        const kpis = KPI_LOOKS.flatMap((look) => {
          const kpi = overview.data?.kpis.find((item) => item.key === look.key)
          return kpi ? [{ kpi, ...look }] : []
        })
        return (
          <>
            <PageActions>
              <RangePicker
                min={data.range.min}
                max={data.range.max}
                value={range}
                onChange={setQuery}
              />
            </PageActions>

            {kpis.length > 0 && (
              <section aria-label="Latest figures" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {kpis.map(({ kpi, tone, icon }) => (
                  <KpiCard key={kpi.key} kpi={kpi} tone={tone} icon={icon} />
                ))}
              </section>
            )}

            <div className="grid gap-4 xl:grid-cols-2">
              {data.charts.map((block) => {
                const { chart, tone, icon } = styledChart(block)
                return <ChartCard key={chart.key} chart={chart} height={230} tone={tone} icon={icon} />
              })}
            </div>

            <TableCard
              title="Monthly values"
              description={`${data.range.label}, monthly data (${data.rows.length} months)`}
              icon={Table2}
              footer="Sources: Bangko Sentral ng Pilipinas (remittances, exchange rate) and Philippine Statistics Authority (inflation)."
              scroll
              action={
                <Button
                  asChild
                  variant="outline"
                  className="border-primary/60 font-semibold text-primary hover:bg-primary/5 hover:text-primary"
                >
                  <a href={withQuery("/api/history.csv", range)} download>
                    <Download aria-hidden />
                    Download CSV
                  </a>
                </Button>
              }
            >
              <Table>
                <TableHeader className="[&_th]:font-semibold [&_tr]:border-0 [&_tr]:bg-accent">
                  <TableRow>
                    <TableHead className="rounded-l-lg pl-4">Month</TableHead>
                    <NumHead>Cash remittances (US$ million)</NumHead>
                    <NumHead>Change from a year earlier</NumHead>
                    <NumHead>Pesos per US$1</NumHead>
                    <NumHead>Change from a year earlier</NumHead>
                    <NumHead className="rounded-r-lg pr-4">Inflation rate</NumHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map((row) => (
                    <TableRow key={row.month}>
                      <TableCell className="pl-4">
                        {monthLabel(row.month)}
                        {row.preliminary && (
                          <span className="text-muted-foreground"> (preliminary)</span>
                        )}
                      </TableCell>
                      <Num>{decimal(row.cash, 1)}</Num>
                      <Num>{signedPercent(row.cash_yoy)}</Num>
                      <Num>{decimal(row.fx, 2)}</Num>
                      <Num>{signedPercent(row.fx_yoy)}</Num>
                      <Num className="pr-4">{decimal(row.inflation, 1)}%</Num>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>
          </>
        )
      }}
    </PageBody>
  )
}
