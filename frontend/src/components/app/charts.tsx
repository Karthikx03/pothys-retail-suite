import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compactMoney, money, shortDate } from "@/lib/format";

export interface TrendPoint {
  date: string;
  revenue: number;
  collected: number;
  invoices: number;
}

function TrendTooltip({ active, payload, label }: { active?: boolean; payload?: { payload: TrendPoint }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!.payload;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">{label ? shortDate(label) : ""}</div>
      <div className="flex items-center gap-2"><span className="size-2 rounded-full bg-chart-1" /> Sales <span className="num ml-auto pl-4 font-medium">{money(p.revenue)}</span></div>
      <div className="flex items-center gap-2"><span className="size-2 rounded-full bg-chart-2" /> Collected <span className="num ml-auto pl-4 font-medium">{money(p.collected)}</span></div>
      <div className="mt-1 text-muted-foreground">{p.invoices} invoices</div>
    </div>
  );
}

export function TrendChart({ data, height = 280 }: { data: TrendPoint[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gCol" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          dataKey="date"
          tickFormatter={shortDate}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          minTickGap={24}
        />
        <YAxis
          tickFormatter={(v: number) => compactMoney(v)}
          tickLine={false}
          axisLine={false}
          width={64}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
        />
        <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--gold)", strokeDasharray: "3 3" }} />
        <Area type="monotone" dataKey="revenue" stroke="var(--chart-1)" strokeWidth={2} fill="url(#gRev)" />
        <Area type="monotone" dataKey="collected" stroke="var(--chart-2)" strokeWidth={2} fill="url(#gCol)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export const PALETTE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "#8c6d74", "#a9875b", "#5c7a8a", "#9b5f3d", "#6b5b95", "#c48b9f"];
