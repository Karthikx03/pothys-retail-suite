import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileSpreadsheet, Landmark, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Panel, Stat } from "@/components/app/page";
import { EmptyState, ErrorState } from "@/components/app/states";
import { DateRange } from "@/components/app/date-range";
import { METHOD_LABEL } from "@/components/app/badges";
import { PALETTE, TrendChart, type TrendPoint } from "@/components/app/charts";
import { api } from "@/lib/api";
import { compactMoney, date, isoDay, money, number } from "@/lib/format";
import type { PaymentMethod } from "@/lib/types";
import { cn } from "@/lib/utils";

const monthStart = () => `${isoDay(0).slice(0, 8)}01`;
const PRESETS = [
  { label: "Today", from: () => isoDay(0) },
  { label: "7 days", from: () => isoDay(-6) },
  { label: "This month", from: monthStart },
  { label: "30 days", from: () => isoDay(-29) },
  { label: "90 days", from: () => isoDay(-89) },
];

interface Gst {
  rates: { rate: number; taxable: number; cgst: number; sgst: number; igst: number; totalTax: number }[];
  hsn: { hsn: string; units: number; taxable: number; tax: number }[];
  totals: { taxable: number; cgst: number; sgst: number; igst: number; totalTax: number };
}

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <Panel className={cn("p-5", className)}>
      <h3 className="mb-4 font-heading text-lg font-semibold">{title}</h3>
      {children}
    </Panel>
  );
}

export default function ReportsPage() {
  const [range, setRange] = useState({ from: isoDay(-29), to: isoDay(0) });
  const [downloading, setDownloading] = useState(false);
  const r = { from: range.from, to: range.to || isoDay(0) };
  const key = [r.from, r.to];

  const trend = useQuery({ queryKey: ["r-trend", ...key], queryFn: () => api.get<{ data: TrendPoint[] }>("/reports/sales-trend", r) });
  const categories = useQuery({ queryKey: ["r-cat", ...key], queryFn: () => api.get<{ data: { category: string; revenue: number; units: number }[] }>("/reports/category-sales", r) });
  const products = useQuery({ queryKey: ["r-prod", ...key], queryFn: () => api.get<{ data: { productId: string; name: string; sku: string; units: number; revenue: number }[] }>("/reports/top-products", r) });
  const customers = useQuery({ queryKey: ["r-cust", ...key], queryFn: () => api.get<{ data: { customerId: string; name: string; mobile: string; invoices: number; revenue: number }[] }>("/reports/top-customers", r) });
  const methods = useQuery({ queryKey: ["r-pay", ...key], queryFn: () => api.get<{ data: { method: PaymentMethod; total: number; count: number }[] }>("/reports/payment-methods", r) });
  const gst = useQuery({ queryKey: ["r-gst", ...key], queryFn: () => api.get<Gst>("/reports/gst", r) });

  const totals = trend.data?.data.reduce((t, d) => ({ revenue: t.revenue + d.revenue, collected: t.collected + d.collected, invoices: t.invoices + d.invoices }), { revenue: 0, collected: 0, invoices: 0 });

  async function download() {
    setDownloading(true);
    try {
      await api.download("/reports/sales-register.csv", r, `sales-register-${r.from}.csv`);
      toast.success("Sales register downloaded");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description={`${date(r.from)} – ${date(r.to)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border bg-card p-0.5">
              {PRESETS.map((p) => {
                const active = range.from === p.from() && (range.to === isoDay(0) || !range.to);
                return (
                  <button
                    key={p.label}
                    onClick={() => setRange({ from: p.from(), to: isoDay(0) })}
                    className={cn("rounded-md px-2.5 py-1 text-sm", active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <DateRange from={range.from} to={range.to} onChange={(v) => setRange({ from: v.from || isoDay(-29), to: v.to })} />
          </div>
        }
      />

      <Tabs defaultValue="sales">
        <TabsList className="mb-5">
          <TabsTrigger value="sales">Sales</TabsTrigger>
          <TabsTrigger value="gst">GST summary</TabsTrigger>
          <TabsTrigger value="export">Export</TabsTrigger>
        </TabsList>

        <TabsContent value="sales" className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Net sales" value={totals ? money(totals.revenue) : "…"} />
            <Stat label="Collected" value={totals ? money(totals.collected) : "…"} tone="success" />
            <Stat label="Invoices" value={totals ? number(totals.invoices) : "…"} />
            <Stat label="Average bill" value={totals ? money(totals.invoices ? totals.revenue / totals.invoices : 0) : "…"} />
          </div>
          <Section title="Daily sales and collections">
            {trend.isError ? <ErrorState error={trend.error} onRetry={trend.refetch} /> : trend.data ? <TrendChart data={trend.data.data} height={300} /> : <Skeleton className="h-[300px]" />}
          </Section>
          <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
            <Section title="Sales by category">
              {!categories.data ? <Skeleton className="h-72" /> : !categories.data.data.length ? <EmptyState icon={FileSpreadsheet} title="No sales in this period" /> : (
                <ResponsiveContainer width="100%" height={Math.max(220, categories.data.data.length * 34)}>
                  <BarChart data={categories.data.data} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis type="number" tickFormatter={(v: number) => compactMoney(v)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="category" width={130} tick={{ fontSize: 12, fill: "var(--foreground)" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => money(Number(v))} cursor={{ fill: "var(--muted)" }} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="revenue" name="Revenue" radius={[0, 6, 6, 0]} fill="var(--chart-1)" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Section>
            <Section title="Payment methods">
              {!methods.data ? <Skeleton className="h-72" /> : !methods.data.data.length ? <EmptyState icon={Landmark} title="No payments in this period" /> : (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={methods.data.data} dataKey="total" nameKey="method" innerRadius={55} outerRadius={85} paddingAngle={2} stroke="none">
                        {methods.data.data.map((m, i) => <Cell key={m.method} fill={PALETTE[i]} />)}
                      </Pie>
                      <Tooltip formatter={(v, n) => [money(Number(v)), METHOD_LABEL[n as PaymentMethod] ?? n]} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="mt-2 space-y-2 text-sm">
                    {methods.data.data.map((m, i) => (
                      <li key={m.method} className="flex items-center gap-2">
                        <span className="size-2.5 rounded-sm" style={{ background: PALETTE[i] }} />
                        {METHOD_LABEL[m.method] ?? m.method}
                        <span className="text-xs text-muted-foreground">({m.count})</span>
                        <span className="num ml-auto font-medium">{money(m.total)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Section>
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Panel>
              <h3 className="border-b px-5 py-4 font-heading text-lg font-semibold">Top products</h3>
              {!products.data ? <Skeleton className="m-5 h-64" /> : !products.data.data.length ? <EmptyState icon={FileSpreadsheet} title="No sales in this period" /> : (
                <Table>
                  <TableHeader><TableRow><TableHead className="pl-5">#</TableHead><TableHead>Product</TableHead><TableHead className="text-right">Units</TableHead><TableHead className="pr-5 text-right">Revenue</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {products.data.data.map((p, i) => (
                      <TableRow key={p.productId}>
                        <TableCell className="pl-5 text-muted-foreground">{i + 1}</TableCell>
                        <TableCell><div className="font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{p.sku}</div></TableCell>
                        <TableCell className="num text-right">{p.units}</TableCell>
                        <TableCell className="num pr-5 text-right font-medium">{money(p.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Panel>
            <Panel>
              <h3 className="border-b px-5 py-4 font-heading text-lg font-semibold">Top customers</h3>
              {!customers.data ? <Skeleton className="m-5 h-64" /> : !customers.data.data.length ? <EmptyState icon={FileSpreadsheet} title="No sales in this period" /> : (
                <Table>
                  <TableHeader><TableRow><TableHead className="pl-5">#</TableHead><TableHead>Customer</TableHead><TableHead className="text-right">Bills</TableHead><TableHead className="pr-5 text-right">Revenue</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {customers.data.data.map((c, i) => (
                      <TableRow key={c.customerId}>
                        <TableCell className="pl-5 text-muted-foreground">{i + 1}</TableCell>
                        <TableCell><div className="font-medium">{c.name}</div><div className="text-xs text-muted-foreground">{c.mobile}</div></TableCell>
                        <TableCell className="num text-right">{c.invoices}</TableCell>
                        <TableCell className="num pr-5 text-right font-medium">{money(c.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="gst" className="space-y-6">
          {gst.isError ? <Panel><ErrorState error={gst.error} onRetry={gst.refetch} /></Panel> : !gst.data ? <Skeleton className="h-96 rounded-xl" /> : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <Stat label="Taxable value" value={money(gst.data.totals.taxable)} />
                <Stat label="CGST" value={money(gst.data.totals.cgst)} />
                <Stat label="SGST" value={money(gst.data.totals.sgst)} />
                <Stat label="IGST" value={money(gst.data.totals.igst)} />
                <Stat label="Total tax" value={money(gst.data.totals.totalTax)} />
              </div>
              <div className="grid gap-6 xl:grid-cols-2">
                <Panel>
                  <h3 className="border-b px-5 py-4 font-heading text-lg font-semibold">Rate-wise summary</h3>
                  <Table>
                    <TableHeader><TableRow><TableHead className="pl-5">Rate</TableHead><TableHead className="text-right">Taxable</TableHead><TableHead className="text-right">CGST</TableHead><TableHead className="text-right">SGST</TableHead><TableHead className="pr-5 text-right">IGST</TableHead></TableRow></TableHeader>
                    <TableBody className="num">
                      {gst.data.rates.map((x) => (
                        <TableRow key={x.rate}>
                          <TableCell className="pl-5 font-medium">{x.rate}%</TableCell>
                          <TableCell className="text-right">{money(x.taxable)}</TableCell>
                          <TableCell className="text-right">{money(x.cgst)}</TableCell>
                          <TableCell className="text-right">{money(x.sgst)}</TableCell>
                          <TableCell className="pr-5 text-right">{money(x.igst)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter className="num">
                      <TableRow>
                        <TableCell className="pl-5">Total</TableCell>
                        <TableCell className="text-right">{money(gst.data.totals.taxable)}</TableCell>
                        <TableCell className="text-right">{money(gst.data.totals.cgst)}</TableCell>
                        <TableCell className="text-right">{money(gst.data.totals.sgst)}</TableCell>
                        <TableCell className="pr-5 text-right">{money(gst.data.totals.igst)}</TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </Panel>
                <Panel>
                  <h3 className="border-b px-5 py-4 font-heading text-lg font-semibold">HSN-wise summary</h3>
                  <Table>
                    <TableHeader><TableRow><TableHead className="pl-5">HSN</TableHead><TableHead className="text-right">Units</TableHead><TableHead className="text-right">Taxable</TableHead><TableHead className="pr-5 text-right">Tax</TableHead></TableRow></TableHeader>
                    <TableBody className="num">
                      {gst.data.hsn.map((h) => (
                        <TableRow key={h.hsn}>
                          <TableCell className="pl-5 font-medium">{h.hsn}</TableCell>
                          <TableCell className="text-right">{number(h.units)}</TableCell>
                          <TableCell className="text-right">{money(h.taxable)}</TableCell>
                          <TableCell className="pr-5 text-right">{money(h.tax)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Panel>
              </div>
              <p className="text-xs text-muted-foreground">Cancelled invoices are excluded. Figures are before returns; reconcile credit notes separately when filing GSTR-1.</p>
            </>
          )}
        </TabsContent>

        <TabsContent value="export">
          <Panel className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
            <div className="grid size-12 place-items-center rounded-xl bg-accent text-primary"><FileSpreadsheet className="size-6" /></div>
            <div className="flex-1">
              <h3 className="font-heading text-lg font-semibold">Sales register (CSV)</h3>
              <p className="text-sm text-muted-foreground">
                Every invoice from {date(r.from)} to {date(r.to)} with taxable value, CGST, SGST, IGST, payments and balance. Opens in Excel or Google Sheets.
              </p>
            </div>
            <Button onClick={download} disabled={downloading}>
              {downloading ? <Loader2 className="animate-spin" /> : <Download />} Download CSV
            </Button>
          </Panel>
        </TabsContent>
      </Tabs>
    </>
  );
}
