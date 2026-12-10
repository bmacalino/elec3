import {
  CalendarRange,
  ChartLine,
  Globe,
  LayoutDashboard,
  Scale,
  Table2,
  TrendingUp,
  Waypoints,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  path: string
  icon: LucideIcon
  /** One line under the page title. */
  description: string
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    label: "Dashboard",
    items: [{ title: "Overview", path: "/", icon: LayoutDashboard,
        description: "Key insights and forecasts on overseas Filipino cash remittances" }],
  },
  {
    label: "Analysis",
    items: [
      { title: "Historical data", path: "/history", icon: Table2,
        description: "Remittances, the exchange rate and inflation, month by month" },
      { title: "Trends", path: "/trends", icon: TrendingUp,
        description: "Which way remittances are heading, and how fast" },
      { title: "Seasonality", path: "/seasonality", icon: CalendarRange,
        description: "The months when remittances are usually high or low" },
      { title: "Relationships", path: "/relationships", icon: Waypoints,
        description: "How remittances move with the exchange rate and inflation" },
      { title: "Sources and countries", path: "/sources", icon: Globe,
        description: "Remittances by source and by country" },
    ],
  },
  {
    label: "Forecasting",
    items: [
      { title: "Forecast", path: "/forecast", icon: ChartLine,
        description: "Remittances expected over the next 12 months" },
      { title: "Model comparison", path: "/models", icon: Scale,
        description: "How ARIMA, SARIMA and XGBoost score on the test windows" },
    ],
  },
]

export const navItems: NavItem[] = navGroups.flatMap((group) => group.items)
