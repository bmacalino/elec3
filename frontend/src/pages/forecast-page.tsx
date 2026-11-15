import { Download } from "lucide-react"

import { ChartCard } from "@/components/chart-card"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { StatCard } from "@/components/kpi-card"
import { PageBody } from "@/components/page-body"
import { Badge } from "@/components/ui/badge"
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
import { decimal, monthLabel, signedPercent, usd } from "@/lib/format"
import { useQueryParams } from "@/lib/query"
import type { Forecast } from "@/lib/types"

const FILTERS = ["model", "horizon"] as const

function intervalNote(data: Forecast): string {
  if (!data.model.has_intervals) {
    return `US$ million. ${data.model.name} has no prediction interval.`
  }
  if (data.model.interval_method === "backtest") {
    return `US$ million. The interval is the size that would have contained 95% of this model's errors in ${data.interval_backtests} earlier forecasts. It reflects the accuracy of recent years; a shock like the one in 2020 would fall outside it.`
  }
  return "US$ million. The interval is the range the model expects the value to fall in 95 times out of 100, from its own estimate of its error."
}

export function ForecastPage() {
  const [query, setQuery] = useQueryParams(FILTERS)
  const state = useApi<Forecast>(withQuery("/api/forecast", query))

  return (
    <PageBody state={state} needs={["monthly", "metrics", "forecasts"]}>
      {(data) => {
        const hasIntervals = data.model.has_intervals
        return (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Forecast settings</CardTitle>
                <CardDescription>
                  Data to {data.last_observed}. Every model forecasts from past remittances alone.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-end gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="model">Model</Label>
                    <Select value={data.model.key} onValueChange={(model) => setQuery({ model })}>
                      <SelectTrigger id="model" className="w-64">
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
                      <SelectTrigger id="horizon" className="w-28">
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
              </CardContent>
            </Card>

            <section aria-label="Summary" className="grid gap-4 sm:grid-cols-3">
              <StatCard
                title="Forecast total"
                value={usd(data.total.forecast)}
                caption={`${data.period}, ${data.model.name}`}
              />
              <StatCard
                title="Against the same months a year earlier"
                value={data.total.change_pct === null ? "Not available" : signedPercent(data.total.change_pct)}
                caption={`${usd(data.total.last_year)} was received in those months`}
              />
              <StatCard
                title={`First month, ${monthLabel(data.rows[0].month)}`}
                value={usd(data.rows[0].forecast)}
                caption={data.model.name}
              />
            </section>

            <ChartCard chart={data.chart} height={380} />

            <TableCard
              title="Forecast by month"
              description={intervalNote(data)}
              action={
                <Button asChild variant="outline" size="sm">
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
                    <TableHead>Month</TableHead>
                    <NumHead>Forecast</NumHead>
                    {hasIntervals && <NumHead>95% interval</NumHead>}
                    <NumHead>Same month a year earlier</NumHead>
                    <NumHead>Change</NumHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map((row) => (
                    <TableRow key={row.month}>
                      <TableCell>{monthLabel(row.month)}</TableCell>
                      <Num>{decimal(row.forecast, 1)}</Num>
                      {hasIntervals && (
                        <Num>
                          {row.lower !== null && row.upper !== null
                            ? `${decimal(row.lower, 1)} to ${decimal(row.upper, 1)}`
                            : ""}
                        </Num>
                      )}
                      <Num>{row.last_year === null ? "" : decimal(row.last_year, 1)}</Num>
                      <Num>{row.change_pct === null ? "" : signedPercent(row.change_pct)}</Num>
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
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <NumHead>Forecast total (US$ million)</NumHead>
                    <NumHead>Against the same months a year earlier</NumHead>
                    <NumHead>
                      {data.comparison_error === "rolling" ? "Average RMSE in testing" : "RMSE on the test months"}
                    </NumHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.comparison.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>
                        <span className="flex flex-wrap items-center gap-2">
                          {row.name}
                          {row.is_main && <Badge>Main model</Badge>}
                        </span>
                      </TableCell>
                      <Num>{decimal(row.total, 1)}</Num>
                      <Num>{row.change_pct === null ? "" : signedPercent(row.change_pct)}</Num>
                      <Num>{decimal(row.error, 1)}</Num>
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
