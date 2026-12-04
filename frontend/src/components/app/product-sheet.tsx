import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "./page";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";

const blank = {
  name: "", sku: "", barcode: "", category: "Silk Sarees", brand: "", description: "", price: "", costPrice: "",
  taxRate: "5", hsnCode: "5007", stock: "0", reorderLevel: "5", unit: "pcs", imageUrl: "", isActive: true,
};
type Form = typeof blank;

export function ProductSheet({ open, onOpenChange, product }: { open: boolean; onOpenChange: (o: boolean) => void; product?: Product | null }) {
  const [form, setForm] = useState<Form>(blank);
  const [error, setError] = useState("");
  const qc = useQueryClient();
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api.get<{ data: string[] }>("/products/categories"), staleTime: Infinity });

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      product
        ? {
            name: product.name, sku: product.sku, barcode: product.barcode ?? "", category: product.category, brand: product.brand ?? "",
            description: product.description ?? "", price: String(product.price), costPrice: String(product.costPrice ?? 0),
            taxRate: String(product.taxRate), hsnCode: product.hsnCode ?? "", stock: String(product.stock),
            reorderLevel: String(product.reorderLevel), unit: product.unit, imageUrl: product.imageUrl ?? "", isActive: product.isActive,
          }
        : blank,
    );
  }, [open, product]);

  const price = Number(form.price) || 0;
  const cost = Number(form.costPrice) || 0;
  const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
  const suggestedSlab = price > 2500 ? "18" : "5";

  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...form,
        sku: form.sku.trim().toUpperCase(),
        price,
        costPrice: cost,
        taxRate: Number(form.taxRate),
        stock: Math.floor(Number(form.stock) || 0),
        reorderLevel: Math.floor(Number(form.reorderLevel) || 0),
      };
      if (product) {
        const { stock: _ignored, ...rest } = body;
        void _ignored;
        return api.put<Product>(`/products/${product.id}`, rest);
      }
      return api.post<Product>("/products", body);
    },
    onSuccess: (p) => {
      toast.success(product ? `${p.name} updated` : `${p.name} added to the catalogue`);
      qc.invalidateQueries({ queryKey: ["products"] });
      onOpenChange(false);
    },
    onError: (e) => setError((e as Error).message),
  });

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const num = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value.replace(/[^\d.]/g, "") }));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            if (!(price > 0)) return setError("Enter a selling price.");
            save.mutate();
          }}
          className="flex min-h-full flex-col"
        >
          <SheetHeader>
            <SheetTitle className="font-heading text-xl">{product ? "Edit product" : "New product"}</SheetTitle>
            <SheetDescription>{product ? "Stock changes go through Stock adjustments or purchase orders." : "Add a new item to the catalogue."}</SheetDescription>
          </SheetHeader>
          <div className="grid flex-1 gap-4 px-4 sm:grid-cols-2">
            <Field label="Product name" className="sm:col-span-2"><Input value={form.name} onChange={set("name")} required minLength={2} /></Field>
            <Field label="SKU"><Input value={form.sku} onChange={set("sku")} required className="uppercase" placeholder="PTH-0100" /></Field>
            <Field label="Barcode"><Input value={form.barcode} onChange={set("barcode")} inputMode="numeric" /></Field>
            <Field label="Category">
              <Select value={form.category} onValueChange={(category) => setForm((f) => ({ ...f, category }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{(categories.data?.data ?? [form.category]).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Brand / weaver"><Input value={form.brand} onChange={set("brand")} /></Field>
            <Field label="Selling price (₹)"><Input value={form.price} onChange={num("price")} inputMode="decimal" required className="num" /></Field>
            <Field label="Cost price (₹)" hint={price > 0 ? `Margin ${margin.toFixed(1)}%` : undefined}>
              <Input value={form.costPrice} onChange={num("costPrice")} inputMode="decimal" className="num" />
            </Field>
            <Field label="GST slab" hint={price > 0 ? `Textiles priced ${price > 2500 ? "above" : "at or below"} ₹2,500 usually fall in ${suggestedSlab}%` : undefined}>
              <Select value={form.taxRate} onValueChange={(taxRate) => setForm((f) => ({ ...f, taxRate }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{["0", "5", "12", "18", "28"].map((r) => <SelectItem key={r} value={r}>{r}%</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="HSN code"><Input value={form.hsnCode} onChange={set("hsnCode")} /></Field>
            {!product && <Field label="Opening stock"><Input value={form.stock} onChange={num("stock")} inputMode="numeric" className="num" /></Field>}
            <Field label="Reorder level"><Input value={form.reorderLevel} onChange={num("reorderLevel")} inputMode="numeric" className="num" /></Field>
            <Field label="Unit"><Input value={form.unit} onChange={set("unit")} placeholder="pcs, set, m" /></Field>
            <Field label="Image URL" className="sm:col-span-2"><Input value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://…" /></Field>
            <Field label="Description" className="sm:col-span-2"><Textarea value={form.description} onChange={set("description")} rows={3} /></Field>
            <label className="flex items-center gap-3 text-sm sm:col-span-2">
              <Switch checked={form.isActive} onCheckedChange={(isActive) => setForm((f) => ({ ...f, isActive }))} />
              Available for sale
            </label>
            {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
          </div>
          <SheetFooter className="flex-row justify-end border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : product ? "Save changes" : "Add product"}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
