import * as React from "react"
import { createPortal } from "react-dom"

import { PageActionsContext } from "@/lib/page-actions"

/** Shows its children in the page header, beside the page title. */
export function PageActions({ children }: { children: React.ReactNode }) {
  const target = React.useContext(PageActionsContext)
  return target ? createPortal(children, target) : null
}
