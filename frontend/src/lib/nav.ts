import {
  LayoutDashboard, ScanBarcode, ReceiptText, Wallet, Undo2, Users, Shirt, PackagePlus,
  Truck, Factory, BarChart3, History, UserCog, Settings as SettingsIcon, type LucideIcon,
} from "lucide-react";
import type { Role } from "./types";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[]; // omitted = every role
}

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard },
      { to: "/pos", label: "New sale", icon: ScanBarcode },
    ],
  },
  {
    group: "Sales",
    items: [
      { to: "/invoices", label: "Invoices", icon: ReceiptText },
      { to: "/payments", label: "Payments", icon: Wallet },
      { to: "/returns", label: "Returns", icon: Undo2, roles: ["manager"] },
      { to: "/customers", label: "Customers", icon: Users },
    ],
  },
  {
    group: "Inventory",
    items: [
      { to: "/products", label: "Products", icon: Shirt },
      { to: "/stock", label: "Stock adjustments", icon: PackagePlus, roles: ["manager"] },
      { to: "/purchase-orders", label: "Purchase orders", icon: Truck, roles: ["manager"] },
      { to: "/suppliers", label: "Suppliers", icon: Factory, roles: ["manager"] },
    ],
  },
  {
    group: "Insights",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3, roles: ["manager"] },
      { to: "/activity", label: "Activity", icon: History, roles: ["manager"] },
    ],
  },
  {
    group: "Admin",
    items: [
      { to: "/staff", label: "Staff", icon: UserCog, roles: ["admin"] },
      { to: "/settings", label: "Settings", icon: SettingsIcon },
    ],
  },
];
