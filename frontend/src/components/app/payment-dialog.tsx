import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "./page";
import { METHOD_ICON, METHOD_LABEL } from "./badges";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Invoice, PaymentMethod } from "@/lib/types";
import { cn } from "@/lib/utils";

export function PaymentDialog({ invoice, open, onOpenChange }: { invoice: Invoice; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const qc = useQueryClient();

  useEffect(() => {
    if (open) {
      setAmount(String(invoice.balance));
      setMethod("cash");
      setReference("");
      setNotes("");
      setError("");
    }
  }, [open, invoice.balance]);

  const save = useMutation({
    mutationFn: () => api.post("/payments", { invoiceId: invoice.id, amount: Number(amount), method, reference, notes }),
    onSuccess: () => {
      toast.success(`${money(Number(amount))} received against ${invoice.invoiceNumber}`);
      qc.invalidateQueries();
      onOpenChange(false);
    },
    onError: (e) => setError((e as Error).message),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!(n > 0)) return setError("Enter an amount greater than zero.");
    if (n > invoice.balance) return setError(`Amount can't exceed the balance of ${money(invoice.balance)}.`);
    save.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>
              {invoice.invoiceNumber} · balance due <span className="num font-medium text-foreground">{money(invoice.balance)}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-1.5">
            {(["cash", "upi", "card", "bank"] as PaymentMethod[]).map((m) => {
              const Icon = METHOD_ICON[m];
              return (
                <button
                  type="button"
                  key={m}
                  onClick={() => setMethod(m)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border py-2 text-xs",
                    method === m ? "border-primary bg-primary/8 font-medium text-primary" : "hover:border-gold/60",
                  )}
                >
                  <Icon className="size-4" /> {m === "bank" ? "Bank" : METHOD_LABEL[m]}
                </button>
              );
            })}
          </div>
          <Field label="Amount (₹)">
            <Input value={amount} onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, "")); setError(""); }} inputMode="decimal" className="num text-base" autoFocus />
          </Field>
          <Field label="Reference">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTR, cheque or card approval no." />
          </Field>
          <Field label="Notes">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Record payment"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
