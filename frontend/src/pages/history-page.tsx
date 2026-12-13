import {
  ChartColumn,
  Coins,
  Download,
  Percent,
  PhilippinePeso,
  Table2,
  type LucideIcon,
} from "lucide-react"

import { ChartCard } from "@/components/chart-card"
import type { Figure } from "@/components/chart"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { PageActions } from "@/components/page-actions"
import { PageBody } from "@/components/page-body"
import { RangePicker } from "@/components/range-picker"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApi, withQuery } from "@/lib/api"
import { billions, decimal, monthLabel, signedPercent } from "@/lib/format"
import { useQueryParams } from "@/lib/query"
import type { ChartBlock, History } from "@/lib/types"

/** Colour and icon of each chart, by the API's chart key. */
const CHART_LOOKS: Record<string, { tone: string; icon: LucideIcon }> = {
  cash: { tone: "tone-accent", icon: Coins },
  fx: { tone: "tone-accent", icon: PhilippinePeso },
  fx_yoy: { tone: "tone-accent", icon: Percent },
  inflation: { tone: "tone-accent", icon: ChartColumn },
}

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

  return (
    <PageBody state={state} needs={["monthly"]}>
      {(data) => {
        const range = {
          start: query.start ?? data.range.start,
          end: query.end ?? data.range.end,
        }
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
                <TableHeader>
                  <TableRow>
                    <TableHead className="rounded-l-lg pl-4">Month</TableHead>
                    <NumHead>Cash remittances (US$ billion)</NumHead>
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
                      <Num>{billions(row.cash, 3)}</Num>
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
