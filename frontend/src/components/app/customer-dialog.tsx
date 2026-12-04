import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "./page";
import { api } from "@/lib/api";
import type { Customer } from "@/lib/types";

const empty = { name: "", mobile: "", email: "", address: "", city: "Nagercoil", gstin: "", notes: "" };

export function CustomerDialog({
  open,
  onOpenChange,
  customer,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  customer?: Customer | null;
  onSaved?: (c: Customer) => void;
}) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const qc = useQueryClient();

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      customer
        ? {
            name: customer.name, mobile: customer.mobile, email: customer.email ?? "", address: customer.address ?? "",
            city: customer.city ?? "", gstin: customer.gstin ?? "", notes: customer.notes ?? "",
          }
        : empty,
    );
  }, [open, customer]);

  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, gstin: form.gstin.trim().toUpperCase() };
      return customer
        ? api.put<Customer>(`/customers/${customer.id}`, body)
        : api.post<Customer>("/customers", body);
    },
    onSuccess: (r) => {
      toast.success(customer ? "Customer updated" : `${r.name} added`);
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customer", r.id] });
      onSaved?.(r);
      onOpenChange(false);
    },
    onError: (e) => setError((e as Error).message),
  });

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^[6-9]\d{9}$/.test(form.mobile.trim())) return setError("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.");
    save.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{customer ? "Edit customer" : "New customer"}</DialogTitle>
            <DialogDescription>Mobile number identifies the customer at the counter.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" className="sm:col-span-2">
              <Input value={form.name} onChange={set("name")} required minLength={2} autoFocus />
            </Field>
            <Field label="Mobile">
              <Input value={form.mobile} onChange={set("mobile")} inputMode="numeric" maxLength={10} placeholder="98xxxxxxxx" required />
            </Field>
            <Field label="Email (optional)">
              <Input type="email" value={form.email} onChange={set("email")} />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <Input value={form.address} onChange={set("address")} />
            </Field>
            <Field label="City">
              <Input value={form.city} onChange={set("city")} />
            </Field>
            <Field label="GSTIN (business customers)">
              <Input value={form.gstin} onChange={set("gstin")} maxLength={15} className="uppercase" />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea value={form.notes} onChange={set("notes")} rows={2} placeholder="Preferences, sizes, occasions…" />
            </Field>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : customer ? "Save changes" : "Add customer"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
