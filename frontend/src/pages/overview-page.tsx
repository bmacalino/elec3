import type * as React from "react"
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Coins,
  Lightbulb,
  Settings2,
  TrendingUp,
  Waypoints,
  type LucideIcon,
} from "lucide-react"
import { Link } from "react-router"

import { ChartCard } from "@/components/chart-card"
import { KpiCard } from "@/components/kpi-card"
import { PageBody } from "@/components/page-body"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useApi } from "@/lib/api"
import { usd } from "@/lib/format"
import type { Kpi, Overview } from "@/lib/types"

/** The icon and tint of each finding, by the page it links to. */
const INSIGHT_LOOKS: Record<string, { icon: LucideIcon; tone: string }> = {
  "/trends": { icon: TrendingUp, tone: "--tone-green" },
  "/seasonality": { icon: CalendarDays, tone: "--tone-blue" },
  "/relationships": { icon: Waypoints, tone: "--tone-amber" },
  "/models": { icon: Settings2, tone: "--tone-violet" },
}

function KeyInsights({ items }: { items: Overview["highlights"] }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <Lightbulb className="size-6 text-primary" strokeWidth={2.25} aria-hidden />
          Key insights
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const look = INSIGHT_LOOKS[item.href] ?? INSIGHT_LOOKS["/trends"]
            const Icon = look.icon
            return (
              <li key={item.title}>
                <Link
                  to={item.href}
                  style={{ "--tone": `var(${look.tone})` } as React.CSSProperties}
                  className="group/insight flex items-start gap-3 rounded-xl bg-muted/60 p-3 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--tone)/12 text-(--tone)">
                    <Icon className="size-5" strokeWidth={2.25} aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{item.title}</span>
                    <span className="text-sm leading-snug text-muted-foreground">{item.text}</span>
                  </span>
                  <ChevronRight
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover/insight:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

/** Rising bars and an arrow, behind the outlook text. */
function OutlookArt() {
  return (
    <svg
      viewBox="0 0 320 140"
      className="pointer-events-none absolute right-0 bottom-0 hidden h-full max-w-[44%] text-primary md:block"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden
    >
      <g fill="currentColor" opacity="0.08">
        <rect x="20" y="96" width="14" height="44" />
        <rect x="38" y="84" width="10" height="56" />
        <rect x="52" y="104" width="18" height="36" />
        <rect x="74" y="90" width="12" height="50" />
      </g>
      <g fill="currentColor">
        <rect x="110" y="112" width="20" height="28" rx="3" opacity="0.35" />
        <rect x="140" y="104" width="20" height="36" rx="3" opacity="0.45" />
        <rect x="170" y="92" width="20" height="48" rx="3" opacity="0.55" />
        <rect x="200" y="78" width="20" height="62" rx="3" opacity="0.65" />
        <rect x="230" y="60" width="20" height="80" rx="3" opacity="0.8" />
        <rect x="260" y="38" width="20" height="102" rx="3" opacity="0.95" />
      </g>
      <path
        d="M100 82 C 160 70, 210 56, 262 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeDasharray="7 6"
        strokeLinecap="round"
      />
      <path d="M248 16 L266 14 L262 32" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Outlook({ next, month }: { next: Kpi; month: string }) {
  return (
    <section
      aria-label="Remittance outlook"
      className="relative min-w-0 overflow-hidden rounded-2xl bg-[linear-gradient(110deg,color-mix(in_oklab,var(--primary)_14%,var(--card)),color-mix(in_oklab,var(--primary)_6%,var(--card)))] p-6 ring-1 ring-primary/15"
    >
      <OutlookArt />
      <div className="relative flex max-w-xl gap-4 md:max-w-[56%]">
        <Coins className="size-9 shrink-0 text-primary" strokeWidth={2.25} aria-hidden />
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">Remittance outlook</h2>
          <p className="text-base leading-relaxed">
            The forecast shows remittances may reach{" "}
            <strong className="font-semibold">{usd(next.value)}</strong> in {month}
            {next.range && (
              <>
                , with a likely range of {usd(next.range.lower)} to {usd(next.range.upper)}
              </>
            )}
            .
          </p>
          <Link
            to="/forecast"
            className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            See the 12-month forecast
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}

/** "2026-06" -> "July 2026": the month after the latest one. */
function nextMonthName(latest: string): string {
  const [year, number] = latest.split("-").map(Number)
  // Date months count from 0, so `number` is already the following month.
  return new Date(year, number, 1).toLocaleString("en-US", { month: "long", year: "numeric" })
}

export function OverviewPage() {
  const state = useApi<Overview>("/api/overview")

  return (
    <PageBody state={state} needs={["monthly", "analysis", "metrics", "forecasts"]}>
      {(data) => {
        const exchangeRate = data.kpis.find((kpi) => kpi.key === "exchange_rate")
        const next = data.kpis.find((kpi) => kpi.key === "next")
        const headline = data.kpis.filter((kpi) => kpi.key !== "exchange_rate")

        return (
          <>
            <section
              aria-label="Key figures"
              className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
            >
              {headline.map((kpi) => (
                <KpiCard key={kpi.key} kpi={kpi} />
              ))}
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
              <ChartCard chart={data.chart} height={380} icon={TrendingUp} />
              <KeyInsights items={data.highlights} />
            </div>

            {(exchangeRate || next) && (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                {exchangeRate && <KpiCard kpi={exchangeRate} />}
                {next && <Outlook next={next} month={nextMonthName(data.latest_month)} />}
              </div>
            )}
          </>
        )
      }}
    </PageBody>
  )
}
