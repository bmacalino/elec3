import type * as React from "react"
import {
  CalendarDays,
  CalendarRange,
  ChartLine,
  Coins,
  Download,
  Lightbulb,
  Scale,
  Settings2,
  SlidersHorizontal,
  Table2,
  Target,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react"

import { ChangePill } from "@/components/change-pill"
import { ChartCard } from "@/components/chart-card"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { IconTile } from "@/components/icon-tile"
import { StatCard } from "@/components/kpi-card"
import { PageBody } from "@/components/page-body"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
import { decimal, monthLabel, percent, signedPercent, usd } from "@/lib/format"
import { useQueryParams } from "@/lib/query"
import type { Forecast } from "@/lib/types"

const FILTERS = ["model", "horizon"] as const

/** Tinted header row, matching the other pages' tables. */
const HEADER_CLASS = "[&_th]:font-semibold [&_tr]:border-0 [&_tr]:bg-accent"

function intervalNote(data: Forecast): string {
  if (!data.model.has_intervals) {
    return `US$ million. ${data.model.name} has no prediction interval.`
  }
  if (data.model.interval_method === "backtest") {
    return `US$ million. The interval is the size that would have contained 95% of this model's errors in ${data.interval_backtests} earlier forecasts. It reflects the accuracy of recent years; a shock like the one in 2020 would fall outside it.`
  }
  return "US$ million. The interval is the range the model expects the value to fall in 95 times out of 100, from its own estimate of its error."
}

type Insight = { icon: LucideIcon; tone: string; title: string; text: React.ReactNode }

/** Short findings about the forecast on the chart, worked out from the forecast itself. */
function forecastInsights(data: Forecast): Insight[] {
  const rows = data.rows
  const byForecast = [...rows].sort((a, b) => a.forecast - b.forecast)
  const highest = byForecast[byForecast.length - 1]
  const lowest = byForecast[0]
  const change = data.total.change_pct
  const insights: Insight[] = [
    {
      icon: change !== null && change < 0 ? TrendingDown : TrendingUp,
      tone: change !== null && change < 0 ? "--tone-rose" : "--tone-green",
      title: "Outlook",
      text: (
        <>
          Remittances should total <b>{usd(data.total.forecast)}</b> over {data.period}
          {change !== null && (
            <>
              , {percent(Math.abs(change))} {change >= 0 ? "more" : "less"} than a year earlier
            </>
          )}
          .
        </>
      ),
    },
    {
      icon: CalendarDays,
      tone: "--tone-blue",
      title: "High and low months",
      text: (
        <>
          Highest in <b>{monthLabel(highest.month)}</b> ({usd(highest.forecast)}), lowest in{" "}
          <b>{monthLabel(lowest.month)}</b> ({usd(lowest.forecast)}).
        </>
      ),
    },
  ]

  const withRange = rows.filter((row) => row.lower !== null && row.upper !== null)
  if (withRange.length > 0) {
    const halfWidth =
      withRange.reduce((sum, row) => sum + ((row.upper as number) - (row.lower as number)) / 2, 0) /
      withRange.length
    const average = rows.reduce((sum, row) => sum + row.forecast, 0) / rows.length
    insights.push({
      icon: Target,
      tone: "--tone-amber",
      title: "How certain",
      text: (
        <>
          The real amount should usually land within about <b>{usd(halfWidth)}</b> (
          {percent((halfWidth / average) * 100)}) of the forecast: the shaded band.
        </>
      ),
    })
  }

  const rank = data.comparison.findIndex((row) => row.key === data.model.key)
  const own = data.comparison[rank]
  if (own) {
    insights.push({
      icon: Settings2,
      tone: "--tone-violet",
      title: "Model accuracy",
      text: (
        <>
          {data.model.name} ranks {rank + 1} of {data.comparison.length} in testing, with{" "}
          {data.comparison_error === "rolling" ? "an average" : "an"} error (RMSE) of{" "}
          <b>US${decimal(own.error, 1)} million</b> a month.
        </>
      ),
    })
  }
  return insights
}

function ForecastInsights({ data }: { data: Forecast }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <Lightbulb className="size-6 text-primary" strokeWidth={2.25} aria-hidden />
          Key insights
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <ul className="flex flex-col gap-3">
          {forecastInsights(data).map((item) => (
            <li
              key={item.title}
              style={{ "--tone": `var(${item.tone})` } as React.CSSProperties}
              className="flex items-start gap-3 rounded-xl bg-muted/60 p-3"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--tone)/12 text-(--tone)">
                <item.icon className="size-5" strokeWidth={2.25} aria-hidden />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">{item.title}</span>
                <span className="text-sm leading-snug text-muted-foreground">{item.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-auto text-xs text-muted-foreground">
          Based on past remittances only, so sudden events like 2020 are not foreseen.
        </p>
      </CardContent>
    </Card>
  )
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
        return (
          <>
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <IconTile icon={SlidersHorizontal} tone="--tone-blue" />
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
                icon={Coins}
                tone="--tone-blue"
                value={usd(data.total.forecast)}
                caption={`${data.period}, ${data.model.name}`}
              />
              <StatCard
                title="Against a year earlier"
                icon={change !== null && change < 0 ? TrendingDown : TrendingUp}
                tone={change !== null && change < 0 ? "--tone-rose" : "--tone-green"}
                value={change === null ? "Not available" : signedPercent(change)}
                caption={`${usd(data.total.last_year)} was received in those months`}
              />
              <StatCard
                title={`First month, ${monthLabel(data.rows[0].month)}`}
                icon={Target}
                tone="--tone-orange"
                value={usd(data.rows[0].forecast)}
                caption={data.model.name}
              />
              <StatCard
                title="Highest month expected"
                icon={CalendarRange}
                tone="--tone-violet"
                value={monthLabel(highest.month)}
                caption={`${usd(highest.forecast)} forecast`}
              />
            </section>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
              <ChartCard chart={data.chart} height={420} icon={ChartLine} tone="--tone-blue" />
              <ForecastInsights data={data} />
            </div>

            <TableCard
              title="Forecast by month"
              description={intervalNote(data)}
              icon={Table2}
              tone="--tone-orange"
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
                <TableHeader className={HEADER_CLASS}>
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
                      <Num className="font-semibold">{decimal(row.forecast, 1)}</Num>
                      {hasIntervals && (
                        <Num className="text-muted-foreground">
                          {row.lower !== null && row.upper !== null
                            ? `${decimal(row.lower, 1)} to ${decimal(row.upper, 1)}`
                            : ""}
                        </Num>
                      )}
                      <Num>{row.last_year === null ? "" : decimal(row.last_year, 1)}</Num>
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
              tone="--tone-violet"
            >
              <Table>
                <TableHeader className={HEADER_CLASS}>
                  <TableRow>
                    <TableHead className="rounded-l-lg pl-4">Model</TableHead>
                    <NumHead>Forecast total (US$ million)</NumHead>
                    <NumHead>Against the same months a year earlier</NumHead>
                    <NumHead className="rounded-r-lg pr-4">
                      {data.comparison_error === "rolling" ? "Average RMSE in testing" : "RMSE on the test months"}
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
                      <Num>{decimal(row.total, 1)}</Num>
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
