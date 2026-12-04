import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, IndianRupee, PackageCheck, ReceiptText,
  ScanBarcode, UserPlus, Wallet, CalendarDays, History,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Panel } from "@/components/app/page";
import { EmptyState, ErrorState } from "@/components/app/states";
import { InvoiceStatusBadge, StockBadge } from "@/components/app/badges";
import { PALETTE, TrendChart, type TrendPoint } from "@/components/app/charts";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { compactMoney, date, money, money0, number, relativeTime } from "@/lib/format";
import type { Activity, Invoice, Product } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Dashboard {
  today: { revenue: number; invoices: number; collected: number };
  month: { revenue: number; invoices: number; growth: number | null; averageBill: number };
  receivables: { outstanding: number; openInvoices: number; overdueInvoices: number };
  customers: number;
  inventory: { lowStock: number; units: number; value: number };
  recentInvoices: Invoice[];
  lowStockItems: Product[];
  activity: Activity[];
}

function greeting() {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: typeof IndianRupee;
  label: string;
  value: React.ReactNode;
  sub: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border bg-card p-5 shadow-[0_1px_2px_rgba(60,20,30,0.04)]",
        accent && "silk-panel border-transparent text-[#F6E7C1]",
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn("text-sm", accent ? "text-[#F6E7C1]/80" : "text-muted-foreground")}>{label}</span>
        <span className={cn("grid size-8 place-items-center rounded-lg", accent ? "bg-white/10 text-gold" : "bg-accent text-primary")}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="num mt-3 font-heading text-[1.9rem] font-semibold leading-none tracking-tight">{value}</div>
      <div className={cn("mt-2 text-xs", accent ? "text-[#F6E7C1]/75" : "text-muted-foreground")}>{sub}</div>
    </div>
  );
}

function CategoryDonut() {
  const q = useQuery({
    queryKey: ["reports", "category-sales", "30"],
    queryFn: () => api.get<{ data: { category: string; revenue: number; units: number }[] }>("/reports/category-sales"),
  });
  const data = q.data?.data ?? [];
  const total = data.reduce((s, d) => s + d.revenue, 0);
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-heading text-lg font-semibold">Sales by category</h3>
          <p className="text-xs text-muted-foreground">Last 30 days</p>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/reports">Reports <ArrowRight /></Link>
        </Button>
      </div>
      {q.isLoading ? (
        <Skeleton className="mx-auto mt-6 size-44 rounded-full" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : !data.length ? (
        <EmptyState icon={Boxes} title="No sales yet" />
      ) : (
        <div className="mt-2 grid items-center gap-4 sm:grid-cols-[148px_minmax(0,1fr)]">
          <div className="relative mx-auto h-[148px] w-[148px]">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data} dataKey="revenue" nameKey="category" innerRadius={48} outerRadius={70} paddingAngle={2} stroke="none">
                  {data.map((d, i) => (
                    <Cell key={d.category} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="num font-heading text-lg font-semibold">{compactMoney(total)}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">total</div>
              </div>
            </div>
          </div>
          <ul className="min-w-0 space-y-1.5 text-sm">
            {data.slice(0, 6).map((d, i) => (
              <li key={d.category} className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
                <span className="truncate">{d.category}</span>
                <span className="num ml-auto shrink-0 pl-2 text-muted-foreground">{Math.round((d.revenue / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

export default function DashboardPage() {
  const { user, can } = useAuth();
  const [days, setDays] = useState("30");
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/reports/dashboard") });
  const trend = useQuery({
    queryKey: ["sales-trend", days],
    queryFn: () => api.get<{ data: TrendPoint[] }>("/reports/sales-trend", { days }),
  });

  const d = dash.data;
  const firstName = user?.name.split(" ")[0];
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-4" /> {today}
          </p>
          <h1 className="mt-1 font-heading text-3xl font-semibold tracking-tight">
            {greeting()}, {firstName}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/customers?new=1"><UserPlus /> Add customer</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/invoices?status=unpaid"><Wallet /> Record payment</Link>
          </Button>
          <Button asChild>
            <Link to="/pos"><ScanBarcode /> New sale</Link>
          </Button>
        </div>
      </div>

      {dash.isError ? (
        <Panel><ErrorState error={dash.error} onRetry={dash.refetch} /></Panel>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {!d ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[132px] rounded-xl" />)
          ) : (
            <>
              <Kpi
                accent
                icon={IndianRupee}
                label="Today's sales"
                value={money0(d.today.revenue)}
                sub={`${d.today.invoices} invoices · ${money0(d.today.collected)} collected`}
              />
              <Kpi
                icon={ReceiptText}
                label="This month"
                value={compactMoney(d.month.revenue)}
                sub={
                  <span className="flex items-center gap-1">
                    {d.month.growth === null ? (
                      "No sales last month to compare"
                    ) : (
                      <>
                        <span className={cn("inline-flex items-center font-medium", d.month.growth >= 0 ? "text-success" : "text-destructive")}>
                          {d.month.growth >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                          {Math.abs(d.month.growth).toFixed(1)}%
                        </span>
                        vs last month · avg bill {money0(d.month.averageBill)}
                      </>
                    )}
                  </span>
                }
              />
              <Kpi
                icon={Wallet}
                label="Outstanding dues"
                value={compactMoney(d.receivables.outstanding)}
                sub={
                  <>
                    {d.receivables.openInvoices} open invoices ·{" "}
                    <span className={cn(d.receivables.overdueInvoices > 0 && "font-medium text-destructive")}>
                      {d.receivables.overdueInvoices} overdue
                    </span>
                  </>
                }
              />
              <Kpi
                icon={PackageCheck}
                label="Inventory value"
                value={compactMoney(d.inventory.value)}
                sub={
                  <>
                    {number(d.inventory.units)} units ·{" "}
                    <span className={cn(d.inventory.lowStock > 0 && "font-medium text-warning")}>{d.inventory.lowStock} low on stock</span>
                  </>
                }
              />
            </>
          )}
        </div>
      )}

      <div className={cn("grid gap-6", can("manager") && "xl:grid-cols-[1fr_380px]")}>
        <Panel className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-heading text-lg font-semibold">Sales vs collections</h3>
              <p className="text-xs text-muted-foreground">Daily totals, India Standard Time</p>
            </div>
            <Tabs value={days} onValueChange={setDays}>
              <TabsList>
                <TabsTrigger value="7">7 days</TabsTrigger>
                <TabsTrigger value="30">30 days</TabsTrigger>
                <TabsTrigger value="90">90 days</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="mt-4">
            {trend.isLoading ? (
              <Skeleton className="h-[280px] w-full" />
            ) : trend.isError ? (
              <ErrorState error={trend.error} onRetry={trend.refetch} />
            ) : (
              <TrendChart data={trend.data!.data} />
            )}
          </div>
        </Panel>
        {can("manager") && <CategoryDonut />}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel>
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h3 className="font-heading text-lg font-semibold">Recent invoices</h3>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/invoices">View all <ArrowRight /></Link>
            </Button>
          </div>
          {!d ? (
            <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
          ) : !d.recentInvoices.length ? (
            <EmptyState icon={ReceiptText} title="No invoices yet" action={<Button asChild size="sm"><Link to="/pos">Create the first sale</Link></Button>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <tbody className="divide-y">
                  {d.recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-muted/40">
                      <td className="px-5 py-3">
                        <Link to={`/invoices/${inv.id}`} className="font-medium text-primary hover:underline">{inv.invoiceNumber}</Link>
                        <div className="text-xs text-muted-foreground">{date(inv.invoiceDate)}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="max-w-[220px] truncate">{inv.customer?.name}</div>
                        <div className="text-xs text-muted-foreground">{inv.customer?.mobile}</div>
                      </td>
                      <td className="px-3 py-3"><InvoiceStatusBadge invoice={inv} /></td>
                      <td className="num px-5 py-3 text-right font-medium">{money(inv.grandTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel>
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h3 className="flex items-center gap-2 font-heading text-lg font-semibold">
                <AlertTriangle className="size-4 text-warning" /> Low stock
              </h3>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/products?lowStock=true">All <ArrowRight /></Link>
              </Button>
            </div>
            {!d ? (
              <div className="space-y-3 p-5">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
            ) : !d.lowStockItems.length ? (
              <EmptyState icon={PackageCheck} title="Shelves are well stocked" className="py-8" />
            ) : (
              <ul className="divide-y">
                {d.lowStockItems.map((p) => (
                  <li key={p.id}>
                    <Link to={`/products?q=${encodeURIComponent(p.sku)}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku} · reorder at {p.reorderLevel}</div>
                      </div>
                      <StockBadge product={p} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {d && d.activity.length > 0 && (
            <Panel>
              <div className="flex items-center justify-between border-b px-5 py-4">
                <h3 className="flex items-center gap-2 font-heading text-lg font-semibold">
                  <History className="size-4 text-muted-foreground" /> Activity
                </h3>
                {can("manager") && (
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/activity">All <ArrowRight /></Link>
                  </Button>
                )}
              </div>
              <ul className="space-y-3 px-5 py-4">
                {d.activity.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" />
                    <div className="min-w-0">
                      <p className="leading-snug">{a.message}</p>
                      <p className="text-xs text-muted-foreground">{relativeTime(a.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
