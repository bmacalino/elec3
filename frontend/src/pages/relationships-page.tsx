import type * as React from "react"
import {
  ChartLine,
  DollarSign,
  FlaskConical,
  Info,
  Lightbulb,
  Percent,
  ShieldCheck,
  ShoppingBasket,
  Timer,
  Waves,
  type LucideIcon,
} from "lucide-react"

import { Chart } from "@/components/chart"
import { ChartCard } from "@/components/chart-card"
import { Num, NumHead, TableCard } from "@/components/data-table"
import { IconTile } from "@/components/icon-tile"
import { PageBody } from "@/components/page-body"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useApi } from "@/lib/api"
import { decimal, percent } from "@/lib/format"
import type { Relationships } from "@/lib/types"

type Indicator = Relationships["indicators"][number]

function pValue(value: number): string {
  return value < 0.001 ? "< 0.001" : decimal(value, 3)
}

/** The KPSS p-value is only tabulated between 0.01 and 0.10. */
function kpssPValue(value: number): string {
  if (value <= 0.01) return "0.01 or less"
  if (value >= 0.1) return "0.10 or more"
  return decimal(value, 3)
}

const VERDICTS = {
  stationary: "Stationary",
  "not stationary": "Not stationary",
  "tests disagree": "The tests disagree",
}

function Verdict({ yes, yesText, noText }: { yes: boolean; yesText: string; noText: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        yes ? "bg-(--delta-good)/10 text-(--delta-good)" : "bg-muted text-muted-foreground"
      }`}
    >
      {yes ? yesText : noText}
    </span>
  )
}

/** Icon and colour of each indicator's card, by its key. */
const INDICATOR_LOOKS: Record<string, { icon: LucideIcon; tone: string }> = {
  php_per_usd_avg: { icon: DollarSign, tone: "--tone-green" },
  php_per_usd_yoy_pct: { icon: Percent, tone: "--tone-blue" },
  inflation_yoy_pct: { icon: ShoppingBasket, tone: "--tone-violet" },
}

/** Tinted header row, matching the other pages' tables. */
const HEADER_CLASS = "[&_th]:font-semibold [&_tr]:border-0 [&_tr]:bg-accent"

function SectionHeading({ id, icon, tone, title, children }: {
  id: string
  icon: LucideIcon
  tone: string
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <IconTile icon={icon} tone={tone} />
      <div>
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {children && <p className="max-w-3xl text-sm text-muted-foreground">{children}</p>}
      </div>
    </div>
  )
}

function correlationSentence(item: Indicator): string {
  const strongest = `The strongest correlation is ${decimal(item.strongest_correlation, 2)}, with the indicator ${item.strongest_lag} months earlier`
  if (item.significant_lags.length === 0) {
    return `${strongest}. No lag from 0 to 12 months is statistically significant.`
  }
  const lags = item.significant_lags.join(", ")
  return `${strongest}. Significant at ${item.significant_lags.length === 1 ? "lag" : "lags"} ${lags}; with 13 lags tested, one significant result can occur by chance.`
}

function grangerSentence(item: Indicator): string {
  if (item.granger_significant_lags.length === 0) {
    return "Granger test: past values of this indicator do not help predict remittances, at any of 1 to 6 lags."
  }
  return `Granger test: past values of this indicator help predict remittances when ${item.granger_significant_lags.join(", ")} lags are included.`
}

/** The finding of the page in one sentence, from the Granger tests in every check. */
function conclusionSentence(data: Relationships): string {
  const { same_conclusion, helps_predict } = data.sensitivity
  if (same_conclusion && !helps_predict) {
    return "None of the indicators reliably helps predict remittance growth, in any of the checks, so the forecasts use past remittances only."
  }
  if (same_conclusion) {
    return "The indicators help predict remittance growth in every check."
  }
  return "Whether the indicators help predict remittances depends on the sample and differencing choices; see the checks below."
}

export function RelationshipsPage() {
  const state = useApi<Relationships>("/api/relationships")

  return (
    <PageBody state={state} needs={["monthly", "analysis"]}>
      {(data) => (
        <>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Card
              style={{ "--tone": "var(--tone-amber)" } as React.CSSProperties}
              className="flex-row items-start gap-4 px-5 py-5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[11px] bg-(--tone)/10 text-(--tone)">
                <Lightbulb className="size-5.5" strokeWidth={2.25} aria-hidden />
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">Conclusion</p>
                <p className="text-lg leading-snug font-bold">{conclusionSentence(data)}</p>
              </div>
            </Card>

            <div
              role="note"
              className="flex items-start gap-3 rounded-xl bg-primary/8 p-5 ring-1 ring-primary/15"
            >
              <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div className="flex flex-col gap-1">
                <p className="font-semibold">These results show association, not cause</p>
                <p className="text-sm text-muted-foreground">
                  The tests show whether remittances move together with the exchange rate and
                  inflation, and whether those indicators help predict remittances. They do not show
                  that one causes the other. Period: {data.study_period}.
                </p>
              </div>
            </div>
          </div>

          <ChartCard chart={data.series} height={320} icon={ChartLine} tone="--tone-blue" />

          <section aria-labelledby="lags-heading" className="flex flex-col gap-4">
            <SectionHeading
              id="lags-heading"
              icon={Timer}
              tone="--tone-amber"
              title="Does the indicator lead remittances, and by how many months?"
            >
              Each bar is the correlation between the year-on-year change in remittances and the
              indicator that many months earlier. Bars beyond the dotted lines are statistically
              significant at the {percent(data.significance * 100, 0)} level and are shown in
              colour.
            </SectionHeading>
            <div className="grid gap-4 xl:grid-cols-3">
              {data.indicators.map((item) => {
                const look = INDICATOR_LOOKS[item.key] ?? { icon: Waves, tone: "--tone-blue" }
                return (
                  <Card key={item.key} className="min-w-0">
                    <CardHeader>
                      <div className="flex items-center gap-3">
                        <IconTile icon={look.icon} tone={look.tone} />
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <CardTitle className="font-bold">{item.label}</CardTitle>
                          <CardDescription>
                            {item.differenced
                              ? "Month-to-month change of the series, because the series itself is not stationary"
                              : "The series as it is"}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col gap-3">
                      <Chart
                        figure={item.figure}
                        label={`Correlation of remittances with ${item.label} at lags 0 to 12 months`}
                        height={240}
                      />
                      <div className="flex flex-col gap-2 text-sm">
                        <p className="rounded-lg bg-muted/60 p-3">{correlationSentence(item)}</p>
                        <p className="rounded-lg bg-muted/60 p-3">{grangerSentence(item)}</p>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </section>

          <TableCard
            title="Granger causality tests"
            description="P-value of the test that the indicator's past adds nothing to a forecast from remittances' own past. Below 0.05, the indicator helps."
            icon={FlaskConical}
            tone="--tone-violet"
          >
            <Table>
              <TableHeader className={HEADER_CLASS}>
                <TableRow>
                  <TableHead>Indicator</TableHead>
                  {data.indicators[0].granger.map((test) => (
                    <NumHead key={test.lags}>
                      {test.lags} {test.lags === 1 ? "lag" : "lags"}
                    </NumHead>
                  ))}
                  <TableHead>Helps predict</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.indicators.map((item) => (
                  <TableRow key={item.key}>
                    <TableCell>{item.label}</TableCell>
                    {item.granger.map((test) => (
                      <Num key={test.lags} className={test.significant ? "font-medium" : ""}>
                        {pValue(test.p_value)}
                      </Num>
                    ))}
                    <TableCell>
                      <Verdict
                        yes={item.granger_significant_lags.length > 0}
                        yesText="Yes"
                        noText="No"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>

          <TableCard
            title="Do the results hold under other choices?"
            description={`Two checks. First, remittances fell and rebounded sharply in 2020 and 2021, which could hide a real link, so the tests are repeated on ${data.sensitivity.recent_period} (${data.sensitivity.recent_months} months). Second, the two stationarity tests disagree about ${data.sensitivity.disputed.length} of the indicators, so for those the tests are repeated without differencing. ${
              data.sensitivity.same_conclusion
                ? "The Granger tests reach the same conclusion every time."
                : "The Granger tests do not reach the same conclusion every time, so the result depends on these choices."
            }`}
            icon={ShieldCheck}
            tone="--tone-green"
          >
            <Table>
              <TableHeader className={HEADER_CLASS}>
                <TableRow>
                  <TableHead>Indicator</TableHead>
                  <TableHead>Tested on</TableHead>
                  <NumHead>Strongest correlation</NumHead>
                  <NumHead>At lag (months)</NumHead>
                  <TableHead>Significant lags</TableHead>
                  <NumHead>Lowest Granger p-value</NumHead>
                  <TableHead>Helps predict</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.sensitivity.rows.flatMap((row) =>
                  row.results.map((result) => (
                    <TableRow key={`${row.label}-${result.key}`}>
                      <TableCell>{row.label}</TableCell>
                      <TableCell>{result.label}</TableCell>
                      <Num>{decimal(result.strongest_correlation, 2)}</Num>
                      <Num>{result.strongest_lag}</Num>
                      <TableCell>
                        {result.significant_lags.length > 0
                          ? result.significant_lags.join(", ")
                          : "None"}
                      </TableCell>
                      <Num>{pValue(result.granger_lowest_p)}</Num>
                      <TableCell>
                        <Verdict
                          yes={result.granger_significant_lags.length > 0}
                          yesText="Yes"
                          noText="No"
                        />
                      </TableCell>
                    </TableRow>
                  )),
                )}
              </TableBody>
            </Table>
          </TableCard>

          <TableCard
            title="Stationarity tests"
            description={`Two tests that ask opposite questions. ADF: a p-value below 0.05 means the series is stationary. KPSS: a p-value below 0.05 means it is not. The ADF test decides which form of each series is used; KPSS is a second opinion. The two indicators have a correlation of ${decimal(data.overlap.correlation, 2)} with each other (variance inflation factor ${decimal(data.overlap.variance_inflation_factor, 2)}).`}
            icon={Waves}
            tone="--tone-blue"
          >
            <Table>
              <TableHeader className={HEADER_CLASS}>
                <TableRow>
                  <TableHead>Series</TableHead>
                  <TableHead>Form</TableHead>
                  <NumHead>ADF p-value</NumHead>
                  <NumHead>KPSS p-value</NumHead>
                  <TableHead>Together</TableHead>
                  <TableHead>Used in the tests above</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.stationarity.flatMap((row) =>
                  (
                    [
                      ["As it is", row.level, row.differencing === 0],
                      ["Month-to-month change", row.first_difference, row.differencing === 1],
                    ] as const
                  ).map(([form, result, used]) => (
                    <TableRow key={`${row.series}-${form}`}>
                      <TableCell>{row.label}</TableCell>
                      <TableCell>{form}</TableCell>
                      <Num>{pValue(result.adf.p_value)}</Num>
                      <Num>{kpssPValue(result.kpss.p_value)}</Num>
                      <TableCell>{VERDICTS[result.verdict]}</TableCell>
                      <TableCell>{used ? "Yes" : ""}</TableCell>
                    </TableRow>
                  )),
                )}
              </TableBody>
            </Table>
          </TableCard>
        </>
      )}
    </PageBody>
  )
}
