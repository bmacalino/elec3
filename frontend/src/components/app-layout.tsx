import * as React from "react"
import { Outlet, useLocation } from "react-router"

import { AppSidebar } from "@/components/app-sidebar"
import { ThemeToggle } from "@/components/theme"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { navItems } from "@/lib/nav"
import { PageActionsContext } from "@/lib/page-actions"

export function AppLayout() {
  const { pathname } = useLocation()
  const current = navItems.find((item) => item.path === pathname)
  const Icon = current?.icon
  // Pages put their own header controls here, through <PageActions>.
  const [actions, setActions] = React.useState<HTMLElement | null>(null)

  return (
    <SidebarProvider>
      <AppSidebar />
      {/* min-w-0 lets the page be narrower than its widest table, which then scrolls in its card. */}
      <SidebarInset className="min-w-0">
        <header className="flex min-h-20 shrink-0 flex-wrap items-center gap-3 border-b bg-card px-4 py-3 md:px-6">
          <SidebarTrigger className="-ml-1 md:hidden" />
          {Icon && (
            <Icon className="hidden size-9 shrink-0 text-primary sm:block" strokeWidth={2.25} aria-hidden />
          )}
          <div className="flex min-w-0 flex-col">
            <h1 className="text-2xl leading-tight font-bold tracking-tight">
              {current?.title ?? "Page not found"}
            </h1>
            {current && (
              <p className="truncate text-[15px] text-muted-foreground">{current.description}</p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div ref={setActions} className="flex items-center gap-2 empty:hidden" />
            <SidebarTrigger className="hidden md:inline-flex" />
            <ThemeToggle />
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6">
          <PageActionsContext.Provider value={actions}>
            <Outlet />
          </PageActionsContext.Provider>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
