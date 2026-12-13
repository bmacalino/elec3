import {
  Activity,
  ArrowDownToLine,
  ArrowUpToLine,
  ChartColumn,
  ChartLine,
  Grid3x3,
  Table2,
  Waves,
  type LucideIcon,
} from "lucide-react"

import { ChartCard } from "@/components/chart-card"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { StatCard } from "@/components/kpi-card"
import { PageBody } from "@/components/page-body"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApi } from "@/lib/api"
import { billions, decimal } from "@/lib/format"
import type { Seasonality } from "@/lib/types"

/** Icon of each decomposition chart, by its key. */
const PART_ICONS: Record<string, LucideIcon> = { trend: ChartLine, seasonal: Waves, residual: Activity }

function strengthWord(strength: number): string {
  if (strength >= 0.64) return "Strong"
  if (strength >= 0.4) return "Moderate"
  return "Weak"
}

export function SeasonalityPage() {
  const state = useApi<Seasonality>("/api/seasonality")

  return (
    <PageBody state={state} needs={["monthly", "analysis"]}>
      {(data) => (
        <>
          <section aria-label="Summary" className="grid gap-4 sm:grid-cols-3">
            <StatCard
              title="Usually highest in"
              icon={ArrowUpToLine}
              tone="--tone-green"
              value={data.highest_months.join(", ")}
              caption="The three calendar months with the highest seasonal index"
            />
            <StatCard
              title="Usually lowest in"
              icon={ArrowDownToLine}
              tone="--tone-rose"
              value={data.lowest_months.join(", ")}
              caption="The three calendar months with the lowest seasonal index"
            />
            <StatCard
              title="Seasonal pattern"
              icon={Activity}
              tone="--tone-accent"
              value={strengthWord(data.strength)}
              caption={`Strength ${decimal(data.strength, 2)} on a scale from 0 (none) to 1, from the STL decomposition of ${data.study_period}`}
            />
          </section>

          <ChartCard chart={data.charts.index} height={300} icon={ChartColumn} tone="--tone-accent" />

          <ChartCard chart={data.charts.heatmap_relative} height={340} icon={Grid3x3} tone="--tone-accent" />

          <section aria-labelledby="decomposition-heading" className="flex flex-col gap-4">
            <div>
              <h2 id="decomposition-heading" className="text-base font-medium">
                Decomposition
              </h2>
              <p className="max-w-3xl text-sm text-muted-foreground">
                STL splits each month's remittances into three parts that add up to the observed
                value.
              </p>
            </div>
            <div className="grid gap-4 xl:grid-cols-3">
              {data.decomposition.map((chart) => (
                <ChartCard
                  key={chart.key}
                  chart={chart}
                  height={240}
                  icon={(chart.key && PART_ICONS[chart.key]) || ChartLine}
                  tone="--tone-accent"
                />
              ))}
            </div>
          </section>

          <TableCard
            title="Calendar months"
            icon={Table2}
            description={`Averages cover the complete years ${data.average_years[0]} to ${data.average_years[1]}. An index of 100 is an ordinary month.`}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <NumHead>Average (US$ billion)</NumHead>
                  <NumHead>Seasonal index</NumHead>
                  <NumHead>Rank</NumHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.profile.map((row) => (
                  <TableRow key={row.month}>
                    <TableCell>{row.label}</TableCell>
                    <Num>{billions(row.average)}</Num>
                    <Num>{decimal(row.seasonal_index, 1)}</Num>
                    <Num>{row.rank}</Num>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
        </>
      )}
    </PageBody>
  )
}
