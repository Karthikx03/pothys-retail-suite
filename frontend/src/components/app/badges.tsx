import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Invoice, PaymentMethod, Product, Role } from "@/lib/types";
import { Banknote, CreditCard, Landmark, Smartphone } from "lucide-react";

const tone = {
  green: "bg-success/12 text-success border-success/25",
  amber: "bg-warning/12 text-warning border-warning/30",
  red: "bg-destructive/10 text-destructive border-destructive/25",
  grey: "bg-muted text-muted-foreground border-border",
  maroon: "bg-primary/10 text-primary border-primary/20",
  gold: "bg-gold/15 text-accent-foreground border-gold/40",
};

export function Pill({ color, children, className }: { color: keyof typeof tone; children: React.ReactNode; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full font-medium", tone[color], className)}>
      {children}
    </Badge>
  );
}

export function InvoiceStatusBadge({ invoice }: { invoice: Pick<Invoice, "status" | "isOverdue"> }) {
  if (invoice.status === "cancelled") return <Pill color="grey">Cancelled</Pill>;
  if (invoice.status === "paid") return <Pill color="green">Paid</Pill>;
  if (invoice.isOverdue) return <Pill color="red">Overdue</Pill>;
  if (invoice.status === "partial") return <Pill color="amber">Partly paid</Pill>;
  return <Pill color="maroon">Unpaid</Pill>;
}

export function StockBadge({ product }: { product: Pick<Product, "stock" | "isLowStock" | "unit"> }) {
  if (product.stock <= 0) return <Pill color="red">Out of stock</Pill>;
  if (product.isLowStock) return <Pill color="amber">{product.stock} left</Pill>;
  return <Pill color="green">{product.stock} in stock</Pill>;
}

const methodIcon = { cash: Banknote, upi: Smartphone, card: CreditCard, bank: Landmark };
const methodLabel = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer" };

export function MethodBadge({ method }: { method: PaymentMethod }) {
  const Icon = methodIcon[method] ?? Banknote;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Icon className="size-3.5 text-muted-foreground" /> {methodLabel[method] ?? method}
    </span>
  );
}
export const METHOD_LABEL = methodLabel;
export const METHOD_ICON = methodIcon;

export function RoleBadge({ role }: { role: Role }) {
  const color = role === "admin" ? "maroon" : role === "manager" ? "gold" : "grey";
  return (
    <Pill color={color} className="capitalize">
      {role}
    </Pill>
  );
}
