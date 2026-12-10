import { ChartColumnIncreasing } from "lucide-react"
import { Link, useLocation } from "react-router"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { navGroups } from "@/lib/nav"

/** Bar heights for the decoration at the foot of the sidebar. */
const FOOT_BARS = [34, 48, 22, 44, 70, 50, 74, 102, 60]

/** Rising bars over a soft hill, at the foot of the sidebar. */
function SidebarSkyline() {
  return (
    <svg
      viewBox="0 0 280 190"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none h-48 w-full group-data-[collapsible=icon]:hidden"
      aria-hidden
    >
      <defs>
        <linearGradient id="sidebar-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d8ef0" stopOpacity="0.75" />
          <stop offset="1" stopColor="#3d8ef0" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path d="M0 60 C 70 20, 170 10, 280 50 L280 190 L0 190 Z" fill="#3d8ef0" opacity="0.12" />
      <path d="M0 100 C 90 70, 180 80, 280 60 L280 190 L0 190 Z" fill="#3d8ef0" opacity="0.1" />
      {FOOT_BARS.map((height, index) => (
        <rect
          key={index}
          x={38 + index * 26}
          y={190 - height}
          width="18"
          height={height}
          rx="2"
          fill="url(#sidebar-bar)"
        />
      ))}
    </svg>
  )
}

export function AppSidebar() {
  const { pathname } = useLocation()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 pt-5 pb-3 group-data-[collapsible=icon]:px-2">
        <Link to="/" className="flex items-center gap-3 rounded-lg">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-blue-950/40 group-data-[collapsible=icon]:size-8">
            <ChartColumnIncreasing className="size-5" strokeWidth={2.5} aria-hidden />
          </span>
          <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="text-lg leading-tight font-bold text-white">RemitTrend PH</span>
            <span className="text-[11px] leading-tight text-sidebar-foreground/70">
              Overseas Filipino Cash Remittances
            </span>
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="gap-0">
        {navGroups.map((group, index) => (
          <div key={group.label}>
            {index > 1 && <SidebarSeparator className="mx-4 my-1" />}
            <SidebarGroup className="px-3">
              {/* The first group holds only the overview, which needs no heading. */}
              {index > 0 && (
                <SidebarGroupLabel className="text-sm font-normal text-sidebar-foreground/60">
                  {group.label}
                </SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === item.path}
                      tooltip={item.title}
                      className="h-10 gap-3 rounded-lg px-3 text-[15px] text-sidebar-foreground data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground data-active:shadow-md data-active:shadow-blue-950/30 [&_svg]:size-5"
                    >
                      <Link to={item.path}>
                        <item.icon aria-hidden />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </div>
        ))}
      </SidebarContent>
      <SidebarFooter className="p-0">
        <SidebarSkyline />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
