import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, PageHeader, Panel } from "@/components/app/page";
import { ProductPicker } from "@/components/app/product-picker";
import { api, type Paged } from "@/lib/api";
import { isoDay, money } from "@/lib/format";
import type { Product, PurchaseOrder, Supplier } from "@/lib/types";

interface Line { key: number; product: Product | null; quantity: string; unitCost: string }
let seq = 0;
const newLine = (): Line => ({ key: ++seq, product: null, quantity: "1", unitCost: "" });

export default function PurchaseOrderNewPage() {
  const navigate = useNavigate();
  const suppliers = useQuery({ queryKey: ["suppliers", "all"], queryFn: () => api.get<Paged<Supplier>>("/suppliers", { limit: 100 }) });
  const [supplierId, setSupplierId] = useState("");
  const [expectedDate, setExpectedDate] = useState(isoDay(7));
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [taxTotal, setTaxTotal] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const subtotal = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);
  const total = subtotal + (Number(taxTotal) || 0);
  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const save = useMutation({
    mutationFn: () =>
      api.post<PurchaseOrder>("/purchase-orders", {
        supplierId,
        expectedDate,
        taxTotal: Number(taxTotal) || 0,
        notes,
        items: lines.map((l) => ({ productId: l.product!.id, quantity: Math.floor(Number(l.quantity)), unitCost: Number(l.unitCost) })),
      }),
    onSuccess: (po) => {
      toast.success(`${po.poNumber} created`);
      navigate(`/purchase-orders/${po.id}`);
    },
    onError: (e) => setError((e as Error).message),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!supplierId) return setError("Choose a supplier.");
    if (lines.some((l) => !l.product)) return setError("Pick a product on every line, or remove empty lines.");
    if (lines.some((l) => !(Number(l.quantity) >= 1))) return setError("Every line needs a quantity of at least 1.");
    if (new Set(lines.map((l) => l.product!.id)).size !== lines.length) return setError("The same product appears on two lines.");
    save.mutate();
  }

  return (
    <form onSubmit={submit}>
      <PageHeader back={{ to: "/purchase-orders", label: "Purchase orders" }} title="New purchase order" />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel>
          <div className="grid gap-4 border-b p-5 sm:grid-cols-2">
            <Field label="Supplier">
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger className="w-full"><SelectValue placeholder={suppliers.isLoading ? "Loading…" : "Choose supplier"} /></SelectTrigger>
                <SelectContent>
                  {suppliers.data?.data.filter((s) => s.isActive).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}{s.city && ` · ${s.city}`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Expected delivery"><Input type="date" value={expectedDate} min={isoDay(0)} onChange={(e) => setExpectedDate(e.target.value)} /></Field>
          </div>
          <div className="divide-y">
            <div className="hidden grid-cols-[1fr_90px_130px_110px_36px] gap-3 px-5 py-2 text-xs font-medium text-muted-foreground sm:grid">
              <span>Product</span><span className="text-right">Qty</span><span className="text-right">Unit cost (₹)</span><span className="text-right">Line total</span><span />
            </div>
            {lines.map((l) => (
              <div key={l.key} className="grid gap-3 px-5 py-3 sm:grid-cols-[1fr_90px_130px_110px_36px] sm:items-center">
                <ProductPicker value={l.product} onChange={(p) => update(l.key, { product: p, unitCost: l.unitCost || String(p.costPrice || "") })} />
                <Input value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className="num text-right" aria-label="Quantity" />
                <Input value={l.unitCost} onChange={(e) => update(l.key, { unitCost: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" className="num text-right" aria-label="Unit cost" />
                <span className="num text-right text-sm font-medium">{money((Number(l.quantity) || 0) * (Number(l.unitCost) || 0))}</span>
                <Button type="button" variant="ghost" size="icon-sm" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove line">
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
          <div className="border-t p-3">
            <Button type="button" variant="ghost" onClick={() => setLines((ls) => [...ls, newLine()])}><Plus /> Add line</Button>
          </div>
        </Panel>
        <Panel className="h-fit space-y-4 p-5">
          <dl className="num space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{money(subtotal)}</dd></div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Input GST (₹)</dt>
              <dd><Input value={taxTotal} onChange={(e) => setTaxTotal(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder="0" className="num h-8 w-28 text-right" /></dd>
            </div>
            <div className="zari-line" />
            <div className="flex justify-between font-heading text-lg font-semibold"><dt>Total</dt><dd className="text-primary">{money(total)}</dd></div>
          </dl>
          <Field label="Notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Colours, borders, delivery instructions…" /></Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" size="lg" disabled={save.isPending}>{save.isPending ? "Creating…" : "Create purchase order"}</Button>
        </Panel>
      </div>
    </form>
  );
}
