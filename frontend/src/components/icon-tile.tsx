import type * as React from "react"
import type { LucideIcon } from "lucide-react"

/** An icon on a rounded square of one colour, beside a card's heading. */
export function IconTile({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return (
    <span
      style={{ "--tone": `var(${tone})` } as React.CSSProperties}
      className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-(--tone)/10 text-(--tone)"
    >
      <Icon className="size-5" strokeWidth={2.25} aria-hidden />
    </span>
  )
}
