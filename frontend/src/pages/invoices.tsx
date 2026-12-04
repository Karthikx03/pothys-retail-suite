import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ReceiptText, ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { InvoiceStatusBadge } from "@/components/app/badges";
import { SearchInput } from "@/components/app/search-input";
import { DateRange } from "@/components/app/date-range";
import { api, type Paged } from "@/lib/api";
import { date, money } from "@/lib/format";
import type { Invoice } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";
import { cn } from "@/lib/utils";

const STATUSES = [
  ["all", "All"],
  ["unpaid", "Unpaid"],
  ["partial", "Partly paid"],
  ["overdue", "Overdue"],
  ["paid", "Paid"],
  ["cancelled", "Cancelled"],
] as const;

export default function InvoicesPage() {
  const navigate = useNavigate();
  const [s, set] = useSearchState({ q: "", status: "all", from: "", to: "", page: "1" });
  const list = useQuery({
    queryKey: ["invoices", s],
    queryFn: () => api.get<Paged<Invoice>>("/invoices", { ...s, status: s.status === "all" ? "" : s.status, limit: 20 }),
    placeholderData: (p) => p,
  });

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Every GST bill raised at the counter, with payment status."
        actions={
          <Button asChild>
            <Link to="/pos"><ScanBarcode /> New sale</Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={s.status} onValueChange={(v) => set({ status: v })}>
          <TabsList className="flex-wrap">
            {STATUSES.map(([v, l]) => (
              <TabsTrigger key={v} value={v}>{l}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2">
          <DateRange from={s.from} to={s.to} onChange={(r) => set(r)} />
          <SearchInput value={s.q} onChange={(q) => set({ q })} placeholder="Invoice no., customer or mobile" />
        </div>
      </div>
      <Panel>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.isLoading ? (
          <TableSkeleton cols={6} />
        ) : !list.data?.data.length ? (
          <EmptyState
            icon={ReceiptText}
            title="No invoices found"
            description={s.q || s.status !== "all" || s.from ? "Try clearing the filters." : "Bills you raise at the counter will appear here."}
          />
        ) : (
          <>
            <Table className={cn(list.isFetching && "opacity-70")}>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-5">Invoice</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="pr-5 text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((inv) => (
                  <TableRow key={inv.id} className="cursor-pointer" onClick={() => navigate(`/invoices/${inv.id}`)}>
                    <TableCell className="pl-5">
                      <Link to={`/invoices/${inv.id}`} className="font-medium text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
                        {inv.invoiceNumber}
                      </Link>
                      <div className="text-xs text-muted-foreground">{date(inv.invoiceDate)}</div>
                    </TableCell>
                    <TableCell>
                      <div>{inv.customer?.name}</div>
                      <div className="text-xs text-muted-foreground">{inv.customer?.mobile}</div>
                    </TableCell>
                    <TableCell><InvoiceStatusBadge invoice={inv} /></TableCell>
                    <TableCell className="num text-right font-medium">{money(inv.grandTotal)}</TableCell>
                    <TableCell className="num text-right text-muted-foreground">{money(inv.amountPaid)}</TableCell>
                    <TableCell className={cn("num pr-5 text-right", inv.balance > 0 && (inv.isOverdue ? "font-medium text-destructive" : "font-medium"))}>
                      {inv.balance > 0 ? money(inv.balance) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="invoices" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
    </>
  );
}
