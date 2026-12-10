import { signedPercent } from "@/lib/format"

/** A percent change as a small pill: green when up, red when down. */
export function ChangePill({ value }: { value: number }) {
  const tone =
    value > 0
      ? "bg-(--delta-good)/10 text-(--delta-good)"
      : value < 0
        ? "bg-(--delta-bad)/10 text-(--delta-bad)"
        : "bg-muted text-muted-foreground"
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${tone}`}>
      {signedPercent(value)}
    </span>
  )
}
