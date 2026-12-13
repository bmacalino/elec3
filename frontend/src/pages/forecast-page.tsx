import {
  CalendarArrowDown,
  CalendarArrowUp,
  ChartLine,
  Download,
  Scale,
  SlidersHorizontal,
  Table2,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react"

import { ChangePill } from "@/components/change-pill"
import { ChartCard } from "@/components/chart-card"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { IconTile } from "@/components/icon-tile"
import { StatCard } from "@/components/kpi-card"
import { PageBody } from "@/components/page-body"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApi, withQuery } from "@/lib/api"
import { billions, decimal, monthLabel, percent, signedPercent, usd } from "@/lib/format"
import { useQueryParams } from "@/lib/query"
import type { Forecast } from "@/lib/types"

const FILTERS = ["model", "horizon"] as const


function intervalNote(data: Forecast): string {
  if (!data.model.has_intervals) {
    return `US$ billion. ${data.model.name} has no prediction interval.`
  }
  if (data.model.interval_method === "backtest") {
    return `US$ billion. The interval is the size that would have contained 95% of this model's errors in ${data.interval_backtests} earlier forecasts. It reflects the accuracy of recent years; a shock like the one in 2020 would fall outside it.`
  }
  return "US$ billion. The interval is the range the model expects the value to fall in 95 times out of 100, from its own estimate of its error."
}

/** Average half-width of the 95% interval, in US$ million and as a share of the forecast. */
function intervalSize(data: Forecast): { million: number; percent: number } | null {
  const withRange = data.rows.filter((row) => row.lower !== null && row.upper !== null)
  if (withRange.length === 0) return null
  const halfWidth =
    withRange.reduce((sum, row) => sum + ((row.upper as number) - (row.lower as number)) / 2, 0) /
    withRange.length
  const average = withRange.reduce((sum, row) => sum + row.forecast, 0) / withRange.length
  return { million: halfWidth, percent: (halfWidth / average) * 100 }
}

export function ForecastPage() {
  const [query, setQuery] = useQueryParams(FILTERS)
  const state = useApi<Forecast>(withQuery("/api/forecast", query))

  return (
    <PageBody state={state} needs={["monthly", "metrics", "forecasts"]}>
      {(data) => {
        const hasIntervals = data.model.has_intervals
        const change = data.total.change_pct
        const highest = data.rows.reduce((best, row) => (row.forecast > best.forecast ? row : best))
        const lowest = data.rows.reduce((worst, row) => (row.forecast < worst.forecast ? row : worst))
        const interval = intervalSize(data)
        return (
          <>
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <IconTile icon={SlidersHorizontal} tone="--tone-accent" />
                  <div className="flex flex-col gap-0.5">
                    <CardTitle className="text-lg font-bold">Forecast settings</CardTitle>
                    <CardDescription>
                      Data to {data.last_observed}. Every model forecasts from past remittances alone.
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="model">Model</Label>
                    <Select value={data.model.key} onValueChange={(model) => setQuery({ model })}>
                      <SelectTrigger id="model" className="w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {data.options.models.map((option) => (
                          <SelectItem key={option.key} value={option.key}>
                            {option.name}
                            {option.is_main ? " (main model)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="horizon">Months ahead</Label>
                    <Select
                      value={String(data.horizon)}
                      onValueChange={(horizon) => setQuery({ horizon })}
                    >
                      <SelectTrigger id="horizon" className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {data.options.horizons.map((option) => (
                          <SelectItem key={option} value={String(option)}>
                            {option} months
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
            </Card>

            <section aria-label="Summary" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Forecast total"
                icon={change !== null && change < 0 ? TrendingDown : TrendingUp}
                tone={change !== null && change < 0 ? "--tone-rose" : "--tone-green"}
                value={usd(data.total.forecast)}
                caption={
                  change === null
                    ? data.period
                    : `${signedPercent(change)} from ${usd(data.total.last_year)} in the same months a year earlier`
                }
              />
              <StatCard
                title="Highest month expected"
                icon={CalendarArrowUp}
                tone="--tone-accent"
                value={monthLabel(highest.month)}
                caption={`${usd(highest.forecast)} forecast`}
              />
              <StatCard
                title="Lowest month expected"
                icon={CalendarArrowDown}
                tone="--tone-accent"
                value={monthLabel(lowest.month)}
                caption={`${usd(lowest.forecast)} forecast`}
              />
              <StatCard
                title="Likely error"
                icon={Target}
                tone="--tone-accent"
                value={interval ? `±${percent(interval.percent)}` : "Not available"}
                caption={
                  interval
                    ? `About ${usd(interval.million)} a month either way: the shaded band. Sudden events like 2020 are not foreseen.`
                    : `${data.model.name} has no prediction interval.`
                }
              />
            </section>

            <ChartCard chart={data.chart} height={420} icon={ChartLine} tone="--tone-accent" />

            <TableCard
              title="Forecast by month"
              description={intervalNote(data)}
              icon={Table2}
              tone="--tone-accent"
              action={
                <Button
                  asChild
                  variant="outline"
                  className="border-primary/60 font-semibold text-primary hover:bg-primary/5 hover:text-primary"
                >
                  <a href={withQuery("/api/forecast.csv", query)} download>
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
                    <NumHead>Forecast</NumHead>
                    {hasIntervals && <NumHead>95% interval</NumHead>}
                    <NumHead>Same month a year earlier</NumHead>
                    <NumHead className="rounded-r-lg pr-4">Change</NumHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map((row) => (
                    <TableRow key={row.month}>
                      <TableCell className="pl-4">{monthLabel(row.month)}</TableCell>
                      <Num className="font-semibold">{billions(row.forecast)}</Num>
                      {hasIntervals && (
                        <Num className="text-muted-foreground">
                          {row.lower !== null && row.upper !== null
                            ? `${billions(row.lower)} to ${billions(row.upper)}`
                            : ""}
                        </Num>
                      )}
                      <Num>{row.last_year === null ? "" : billions(row.last_year)}</Num>
                      <Num className="pr-4">
                        {row.change_pct === null ? "" : <ChangePill value={row.change_pct} />}
                      </Num>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>

            <TableCard
              title={`How the models compare for ${data.period}`}
              description={`Forecast total of every model for the same months. Models are listed from the lowest to the highest error ${
                data.comparison_error === "rolling"
                  ? "averaged over the test windows"
                  : "on the test months"
              }. Where the totals differ widely, the forecast is less certain.`}
              icon={Scale}
              tone="--tone-accent"
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="rounded-l-lg pl-4">Model</TableHead>
                    <NumHead>Forecast total (US$ billion)</NumHead>
                    <NumHead>Against the same months a year earlier</NumHead>
                    <NumHead className="rounded-r-lg pr-4">
                      {data.comparison_error === "rolling" ? "Average RMSE in testing" : "RMSE on the test months"} (US$ million)
                    </NumHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.comparison.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell className="pl-4">
                        <span className="flex flex-wrap items-center gap-2">
                          {row.name}
                          {row.is_main && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                              Main model
                            </span>
                          )}
                        </span>
                      </TableCell>
                      <Num>{billions(row.total)}</Num>
                      <Num>{row.change_pct === null ? "" : <ChangePill value={row.change_pct} />}</Num>
                      <Num className="pr-4">{decimal(row.error, 1)}</Num>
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
