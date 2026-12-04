import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "./page";
import { api } from "@/lib/api";
import { money, titleCase } from "@/lib/format";
import type { Invoice } from "@/lib/types";

const REASONS = ["defective", "wrong_item", "size_issue", "damaged", "customer_request", "other"];
const REFUNDS = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card reversal"], ["bank", "Bank transfer"]] as const;

export function ReturnDialog({ invoice, open, onOpenChange }: { invoice: Invoice; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [reason, setReason] = useState("customer_request");
  const [refundMethod, setRefundMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const qc = useQueryClient();

  useEffect(() => {
    if (open) {
      setQty({});
      setReason("customer_request");
      setRefundMethod("cash");
      setNotes("");
      setError("");
    }
  }, [open]);

  const lines = invoice.items.map((l) => ({ ...l, returnable: l.quantity - l.returnedQty }));
  const value = useMemo(
    () => lines.reduce((s, l) => s + (l.lineTotal / l.quantity) * (qty[l.id] ?? 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qty, invoice],
  );
  const netAfter = invoice.grandTotal - invoice.amountReturned - value;
  const refund = Math.max(0, Math.min(value, invoice.amountPaid - Math.max(0, netAfter)));

  const save = useMutation({
    mutationFn: () =>
      api.post("/sales-returns", {
        invoiceId: invoice.id,
        reason,
        refundMethod,
        notes,
        items: Object.entries(qty).filter(([, q]) => q > 0).map(([lineId, quantity]) => ({ lineId, quantity })),
      }),
    onSuccess: () => {
      toast.success("Return processed and stock restored");
      qc.invalidateQueries();
      onOpenChange(false);
    },
    onError: (e) => setError((e as Error).message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Process return</DialogTitle>
          <DialogDescription>Returned items go back into stock. Only the amount already paid beyond the new bill value is refunded.</DialogDescription>
        </DialogHeader>
        <div className="divide-y rounded-lg border">
          {lines.map((l) => (
            <div key={l.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{l.name}</div>
                <div className="text-xs text-muted-foreground">
                  Sold {l.quantity}
                  {l.returnedQty > 0 && ` · ${l.returnedQty} already returned`} · {money(l.lineTotal / l.quantity)} each
                </div>
              </div>
              <Input
                type="number"
                min={0}
                max={l.returnable}
                disabled={l.returnable <= 0}
                value={qty[l.id] ?? ""}
                placeholder="0"
                onChange={(e) => setQty((q) => ({ ...q, [l.id]: Math.max(0, Math.min(l.returnable, Math.floor(Number(e.target.value)) || 0)) }))}
                className="num h-8 w-20 text-right"
                aria-label={`Quantity to return for ${l.name}`}
              />
            </div>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Reason">
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{REASONS.map((r) => <SelectItem key={r} value={r}>{titleCase(r)}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Refund via">
            <Select value={refundMethod} onValueChange={setRefundMethod}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{REFUNDS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <div className="num flex justify-between rounded-lg bg-muted/50 px-4 py-3 text-sm">
          <span>Return value <b>{money(value)}</b></span>
          <span>Refund to customer <b className="text-primary">{money(refund)}</b></span>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || value <= 0}>
            {save.isPending ? "Processing…" : "Process return"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
