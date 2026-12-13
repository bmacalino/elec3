import { Info, TrendingUp } from "lucide-react"
import { Link } from "react-router"

import { ChartCard } from "@/components/chart-card"
import { DeltaLine, KpiCard } from "@/components/kpi-card"
import { PageBody } from "@/components/page-body"
import { Card } from "@/components/ui/card"
import { useApi } from "@/lib/api"
import { monthLabel, percent, peso } from "@/lib/format"
import type { Kpi, Overview } from "@/lib/types"

/** The figures of each row, by key: what has happened, then what is expected. */
const LATEST_KEYS = ["latest", "yoy", "ytd"]
const FORECAST_KEYS = ["next", "peak", "year"]
/** Background figures: the forecast does not use them. */
const CONTEXT_KEYS = ["exchange_rate", "inflation"]

function pick(kpis: Kpi[], keys: string[]): Kpi[] {
  return keys.flatMap((key) => kpis.filter((kpi) => kpi.key === key))
}

function FigureRow({ id, title, kpis }: { id: string; title: string; kpis: Kpi[] }) {
  if (kpis.length === 0) return null
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.key} kpi={kpi} />
        ))}
      </div>
    </section>
  )
}

/** The exchange rate and inflation, marked as background figures the forecast does not use. */
function Context({ items }: { items: Kpi[] }) {
  return (
    <Card className="grid min-w-0 gap-5 px-6 py-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] md:items-center">
      <div className="flex gap-3">
        <Info className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={2.25} aria-hidden />
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">For context</h2>
          <p className="text-sm leading-snug text-muted-foreground">
            The forecast does not use these. The tests found they do not help predict remittances.{" "}
            <Link
              to="/relationships"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              See why
            </Link>
          </p>
        </div>
      </div>
      {items.map((kpi) => (
        <div key={kpi.key} title={kpi.caption} className="flex flex-col gap-0.5">
          <p className="text-sm text-muted-foreground">{kpi.title}</p>
          <p className="text-[1.4rem] leading-tight font-bold tracking-tight">
            {kpi.unit === "peso" ? peso(kpi.value) : percent(kpi.value)}
          </p>
          <DeltaLine delta={kpi.delta} />
          <p className="sr-only">{kpi.caption}</p>
        </div>
      ))}
    </Card>
  )
}

export function OverviewPage() {
  const state = useApi<Overview>("/api/overview")

  return (
    <PageBody state={state} needs={["monthly", "metrics", "forecasts"]}>
      {(data) => {
        const context = pick(data.kpis, CONTEXT_KEYS)
        return (
          <>
            <FigureRow
              id="latest-heading"
              title={`Latest data, ${monthLabel(data.latest_month)}`}
              kpis={pick(data.kpis, LATEST_KEYS)}
            />
            <FigureRow
              id="forecast-heading"
              title={`Forecast by ${data.main_model.name}, the main model`}
              kpis={pick(data.kpis, FORECAST_KEYS)}
            />
            <ChartCard chart={data.chart} height={380} icon={TrendingUp} tone="--tone-accent" />
            {context.length > 0 && <Context items={context} />}
          </>
        )
      }}
    </PageBody>
  )
}
