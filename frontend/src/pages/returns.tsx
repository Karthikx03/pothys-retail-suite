import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { Pill } from "@/components/app/badges";
import { SearchInput } from "@/components/app/search-input";
import { api, type Paged } from "@/lib/api";
import { dateTime, money, titleCase } from "@/lib/format";
import type { SalesReturn } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";

export default function ReturnsPage() {
  const [s, set] = useSearchState({ q: "", page: "1" });
  const list = useQuery({
    queryKey: ["returns", s],
    queryFn: () => api.get<Paged<SalesReturn>>("/sales-returns", { ...s, limit: 20 }),
    placeholderData: (p) => p,
  });
  return (
    <>
      <PageHeader
        title="Returns"
        description="Goods taken back from customers. Start a return from the invoice it belongs to."
        actions={<SearchInput value={s.q} onChange={(q) => set({ q })} placeholder="Return number" />}
      />
      <Panel>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.isLoading ? (
          <TableSkeleton cols={6} />
        ) : !list.data?.data.length ? (
          <EmptyState icon={Undo2} title="No returns" description="Open an invoice and choose Process return to take goods back." />
        ) : (
          <>
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-5">Return</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead className="pr-5 text-right">Refunded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="pl-5">
                      <div className="font-medium">{r.returnNumber}</div>
                      <div className="text-xs text-muted-foreground">{dateTime(r.createdAt)}{r.processedBy && ` · ${r.processedBy.name}`}</div>
                    </TableCell>
                    <TableCell><Link to={`/invoices/${r.invoice?.id}`} className="text-primary hover:underline">{r.invoice?.invoiceNumber}</Link></TableCell>
                    <TableCell>
                      <div>{r.customer?.name}</div>
                      <div className="text-xs text-muted-foreground">{r.customer?.mobile}</div>
                    </TableCell>
                    <TableCell className="max-w-56 text-sm">{r.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</TableCell>
                    <TableCell><Pill color="gold">{titleCase(r.reason)}</Pill></TableCell>
                    <TableCell className="num text-right">{money(r.totalAmount)}</TableCell>
                    <TableCell className="num pr-5 text-right font-medium">
                      {money(r.refundedAmount)}
                      <div className="text-xs font-normal text-muted-foreground">{r.refundedAmount > 0 ? titleCase(r.refundMethod) : "adjusted to dues"}</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="returns" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
    </>
  );
}
