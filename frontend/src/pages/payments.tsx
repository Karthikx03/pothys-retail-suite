import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { MethodBadge } from "@/components/app/badges";
import { SearchInput } from "@/components/app/search-input";
import { DateRange } from "@/components/app/date-range";
import { Confirm } from "@/components/app/confirm";
import { api, type Paged } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dateTime, money } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";
import { cn } from "@/lib/utils";

export default function PaymentsPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [s, set] = useSearchState({ q: "", method: "all", from: "", to: "", page: "1" });
  const [voiding, setVoiding] = useState<Payment | null>(null);
  const list = useQuery({
    queryKey: ["payments", s],
    queryFn: () => api.get<Paged<Payment>>("/payments", { ...s, method: s.method === "all" ? "" : s.method, limit: 20 }),
    placeholderData: (p) => p,
  });
  const voidPayment = useMutation({
    mutationFn: (id: string) => api.del(`/payments/${id}`),
    onSuccess: () => {
      toast.success("Payment voided; the invoice balance was restored");
      qc.invalidateQueries();
      setVoiding(null);
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const pageTotal = list.data?.data.reduce((sum, p) => sum + p.amount, 0) ?? 0;

  return (
    <>
      <PageHeader title="Payments" description="Money received against invoices, by every method." />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={s.method} onValueChange={(method) => set({ method })}>
            <SelectTrigger className="h-9 w-40 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All methods</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="upi">UPI</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="bank">Bank transfer</SelectItem>
            </SelectContent>
          </Select>
          <DateRange from={s.from} to={s.to} onChange={(r) => set(r)} />
        </div>
        <SearchInput value={s.q} onChange={(q) => set({ q })} placeholder="Receipt no. or reference" />
      </div>
      <Panel>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.isLoading ? (
          <TableSkeleton cols={6} />
        ) : !list.data?.data.length ? (
          <EmptyState icon={Wallet} title="No payments found" description="Payments recorded at billing or against dues show up here." />
        ) : (
          <>
            <Table className={cn(list.isFetching && "opacity-70")}>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-5">Receipt</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  {can("manager") && <TableHead className="w-12 pr-5" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="pl-5">
                      <div className="font-medium">{p.paymentNumber}</div>
                      <div className="text-xs text-muted-foreground">{dateTime(p.paidAt)}</div>
                    </TableCell>
                    <TableCell>
                      <Link to={`/customers/${p.customer?.id}`} className="hover:text-primary hover:underline">{p.customer?.name}</Link>
                      <div className="text-xs text-muted-foreground">{p.customer?.mobile}</div>
                    </TableCell>
                    <TableCell>
                      <Link to={`/invoices/${p.invoice?.id}`} className="text-primary hover:underline">{p.invoice?.invoiceNumber}</Link>
                    </TableCell>
                    <TableCell><MethodBadge method={p.method} /></TableCell>
                    <TableCell className="max-w-40 truncate text-muted-foreground">{p.reference || "—"}</TableCell>
                    <TableCell className="num text-right font-medium">{money(p.amount)}</TableCell>
                    {can("manager") && (
                      <TableCell className="pr-5">
                        <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" onClick={() => setVoiding(p)} aria-label="Void payment">
                          <Trash2 />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="num border-t bg-muted/30 px-5 py-2 text-right text-sm text-muted-foreground">
              This page: <span className="font-semibold text-foreground">{money(pageTotal)}</span>
            </div>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="payments" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
      <Confirm
        open={!!voiding}
        onOpenChange={(o) => !o && setVoiding(null)}
        title={`Void ${voiding?.paymentNumber}?`}
        description={`${money(voiding?.amount)} will be added back to the balance of ${voiding?.invoice?.invoiceNumber}. Use this only for payments entered by mistake.`}
        confirmLabel="Void payment"
        destructive
        busy={voidPayment.isPending}
        onConfirm={() => voiding && voidPayment.mutate(voiding.id)}
      />
    </>
  );
}
