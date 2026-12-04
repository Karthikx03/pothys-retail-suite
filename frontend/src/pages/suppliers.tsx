import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Factory, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { Pill } from "@/components/app/badges";
import { SearchInput } from "@/components/app/search-input";
import { Confirm } from "@/components/app/confirm";
import { api, type Paged } from "@/lib/api";
import type { Supplier } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";

const blank = { name: "", contactPerson: "", phone: "", email: "", address: "", city: "", gstin: "", paymentTermsDays: "30", isActive: true, notes: "" };

function SupplierDialog({ open, onOpenChange, supplier }: { open: boolean; onOpenChange: (o: boolean) => void; supplier: Supplier | null }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      supplier
        ? {
            name: supplier.name, contactPerson: supplier.contactPerson ?? "", phone: supplier.phone ?? "", email: supplier.email ?? "",
            address: supplier.address ?? "", city: supplier.city ?? "", gstin: supplier.gstin ?? "",
            paymentTermsDays: String(supplier.paymentTermsDays ?? 30), isActive: supplier.isActive, notes: supplier.notes ?? "",
          }
        : blank,
    );
  }, [open, supplier]);
  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, gstin: form.gstin.trim().toUpperCase(), paymentTermsDays: Number(form.paymentTermsDays) || 0 };
      return supplier ? api.put<Supplier>(`/suppliers/${supplier.id}`, body) : api.post<Supplier>("/suppliers", body);
    },
    onSuccess: (s) => {
      toast.success(supplier ? `${s.name} updated` : `${s.name} added`);
      qc.invalidateQueries({ queryKey: ["suppliers"] });
      onOpenChange(false);
    },
    onError: (e) => setError((e as Error).message),
  });
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="grid gap-4">
          <DialogHeader><DialogTitle>{supplier ? "Edit supplier" : "New supplier"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" className="sm:col-span-2"><Input value={form.name} onChange={set("name")} required minLength={2} autoFocus /></Field>
            <Field label="Contact person"><Input value={form.contactPerson} onChange={set("contactPerson")} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={set("phone")} required /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={set("email")} /></Field>
            <Field label="City"><Input value={form.city} onChange={set("city")} /></Field>
            <Field label="Address" className="sm:col-span-2"><Input value={form.address} onChange={set("address")} /></Field>
            <Field label="GSTIN"><Input value={form.gstin} onChange={set("gstin")} maxLength={15} className="uppercase" /></Field>
            <Field label="Payment terms (days)"><Input value={form.paymentTermsDays} onChange={(e) => setForm((f) => ({ ...f, paymentTermsDays: e.target.value.replace(/\D/g, "") }))} inputMode="numeric" /></Field>
            <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={set("notes")} rows={2} /></Field>
            <label className="flex items-center gap-3 text-sm"><Switch checked={form.isActive} onCheckedChange={(isActive) => setForm((f) => ({ ...f, isActive }))} /> Active supplier</label>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save supplier"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function SuppliersPage() {
  const qc = useQueryClient();
  const [s, set] = useSearchState({ q: "", page: "1" });
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<Supplier | null>(null);
  const list = useQuery({ queryKey: ["suppliers", s], queryFn: () => api.get<Paged<Supplier>>("/suppliers", { ...s, limit: 20 }), placeholderData: (p) => p });
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/suppliers/${id}`),
    onSuccess: () => { toast.success("Supplier removed"); qc.invalidateQueries({ queryKey: ["suppliers"] }); setDeleting(null); },
    onError: (e) => { toast.error((e as Error).message); setDeleting(null); },
  });
  return (
    <>
      <PageHeader
        title="Suppliers"
        description="Weavers, mills and wholesalers you buy from."
        actions={<><SearchInput value={s.q} onChange={(q) => set({ q })} placeholder="Name, contact, phone or city" /><Button onClick={() => { setEditing(null); setOpen(true); }}><Plus /> Add supplier</Button></>}
      />
      <Panel>
        {list.isError ? <ErrorState error={list.error} onRetry={list.refetch} /> : list.isLoading ? <TableSkeleton cols={5} /> : !list.data?.data.length ? (
          <EmptyState icon={Factory} title="No suppliers" action={<Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>Add supplier</Button>} />
        ) : (
          <>
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-5">Supplier</TableHead><TableHead>Contact</TableHead><TableHead>City</TableHead><TableHead>GSTIN</TableHead><TableHead>Terms</TableHead><TableHead className="w-12 pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((sp) => (
                  <TableRow key={sp.id}>
                    <TableCell className="pl-5"><div className="font-medium">{sp.name}</div>{!sp.isActive && <Pill color="grey">Inactive</Pill>}</TableCell>
                    <TableCell><div>{sp.contactPerson || "—"}</div><div className="text-xs text-muted-foreground">{sp.phone}</div></TableCell>
                    <TableCell className="text-muted-foreground">{sp.city || "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{sp.gstin || "—"}</TableCell>
                    <TableCell>{sp.paymentTermsDays} days</TableCell>
                    <TableCell className="pr-5">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => { setEditing(sp); setOpen(true); }}><Pencil /> Edit</DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(sp)}><Trash2 /> Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="suppliers" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
      <SupplierDialog open={open} onOpenChange={setOpen} supplier={editing} />
      <Confirm open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete ${deleting?.name}?`} description="Suppliers with purchase orders can't be deleted; mark them inactive instead." confirmLabel="Delete" destructive busy={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting.id)} />
    </>
  );
}
