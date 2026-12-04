import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Ban, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Panel } from "@/components/app/page";
import { ErrorState } from "@/components/app/states";
import { Confirm } from "@/components/app/confirm";
import { PoStatus } from "./purchase-orders";
import { api } from "@/lib/api";
import { date, dateTime, money } from "@/lib/format";
import type { PurchaseOrder } from "@/lib/types";

export default function PurchaseOrderDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState<"receive" | "cancel" | null>(null);
  const q = useQuery({ queryKey: ["purchase-order", id], queryFn: () => api.get<PurchaseOrder>(`/purchase-orders/${id}`) });
  const act = useMutation({
    mutationFn: (action: "receive" | "cancel") => api.post(`/purchase-orders/${id}/${action}`),
    onSuccess: (_r, action) => {
      toast.success(action === "receive" ? "Goods received and stock updated" : "Purchase order cancelled");
      qc.invalidateQueries();
      setConfirm(null);
    },
    onError: (e) => { toast.error((e as Error).message); setConfirm(null); },
  });

  if (q.isError) return <Panel><ErrorState error={q.error} onRetry={q.refetch} /></Panel>;
  if (!q.data) return <Skeleton className="h-96 rounded-xl" />;
  const po = q.data;

  return (
    <>
      <PageHeader
        back={{ to: "/purchase-orders", label: "Purchase orders" }}
        title={<span className="flex items-center gap-3">{po.poNumber} <PoStatus status={po.status} /></span>}
        description={`Ordered ${date(po.orderDate)}${po.createdBy ? ` by ${po.createdBy.name}` : ""}`}
        actions={
          po.status === "pending" && (
            <>
              <Button variant="destructive" onClick={() => setConfirm("cancel")}><Ban /> Cancel</Button>
              <Button onClick={() => setConfirm("receive")}><PackageCheck /> Mark as received</Button>
            </>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel>
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="pl-5">Item</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit cost</TableHead>
                <TableHead className="pr-5 text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {po.items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="pl-5"><div className="font-medium">{i.name}</div><div className="text-xs text-muted-foreground">{i.sku}</div></TableCell>
                  <TableCell className="num text-right">{i.quantity}</TableCell>
                  <TableCell className="num text-right">{money(i.unitCost)}</TableCell>
                  <TableCell className="num pr-5 text-right font-medium">{money(i.lineTotal)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <dl className="num ml-auto max-w-xs space-y-1.5 border-t px-5 py-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{money(po.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Input GST</dt><dd>{money(po.taxTotal)}</dd></div>
            <div className="flex justify-between font-heading text-lg font-semibold"><dt>Total</dt><dd className="text-primary">{money(po.total)}</dd></div>
          </dl>
        </Panel>
        <Panel className="h-fit space-y-4 p-5 text-sm">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Supplier</div>
            <div className="mt-1 font-medium">{po.supplier.name}</div>
            <div className="text-muted-foreground">{[po.supplier.contactPerson, po.supplier.phone].filter(Boolean).join(" · ")}</div>
            {po.supplier.gstin && <div className="text-xs text-muted-foreground">GSTIN {po.supplier.gstin}</div>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><div className="text-xs text-muted-foreground">Expected</div>{date(po.expectedDate)}</div>
            <div><div className="text-xs text-muted-foreground">Received</div>{po.receivedAt ? dateTime(po.receivedAt) : "—"}</div>
          </div>
          {po.notes && <p className="rounded-lg bg-muted/60 p-3 text-muted-foreground">{po.notes}</p>}
        </Panel>
      </div>
      <Confirm
        open={confirm === "receive"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Receive this order?"
        description={`${po.items.reduce((n, i) => n + i.quantity, 0)} units will be added to stock and each product's cost price updated. This can only be done once.`}
        confirmLabel="Receive goods"
        busy={act.isPending}
        onConfirm={() => act.mutate("receive")}
      />
      <Confirm
        open={confirm === "cancel"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Cancel ${po.poNumber}?`}
        description="The supplier order will be marked cancelled. Stock is not affected."
        confirmLabel="Cancel order"
        destructive
        busy={act.isPending}
        onConfirm={() => act.mutate("cancel")}
      />
    </>
  );
}
