import {
  LayoutDashboard, Users, Milk, ReceiptText, Wallet, Receipt, BarChart3, Settings, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  key: "dashboard" | "customers" | "deliveries" | "billing" | "payments" | "expenses" | "reports" | "settings";
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", key: "dashboard", icon: LayoutDashboard },
  { href: "/customers", key: "customers", icon: Users },
  { href: "/deliveries", key: "deliveries", icon: Milk },
  { href: "/billing", key: "billing", icon: ReceiptText },
  { href: "/payments", key: "payments", icon: Wallet },
  { href: "/expenses", key: "expenses", icon: Receipt },
  { href: "/reports", key: "reports", icon: BarChart3 },
  { href: "/settings", key: "settings", icon: Settings },
];

export const BOTTOM_NAV: NavItem["key"][] = ["dashboard", "deliveries", "customers", "billing"];
