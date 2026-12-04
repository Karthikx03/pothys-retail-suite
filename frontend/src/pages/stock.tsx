import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Minus, PackagePlus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { Pill } from "@/components/app/badges";
import { ProductPicker } from "@/components/app/product-picker";
import { api, type Paged } from "@/lib/api";
import { dateTime, titleCase } from "@/lib/format";
import type { Product, StockAdjustment } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";
import { cn } from "@/lib/utils";

const REASONS = ["damage", "theft", "correction", "return_to_supplier", "opening_stock", "other"];

function AdjustDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const [product, setProduct] = useState<Product | null>(null);
  const [mode, setMode] = useState<"add" | "remove">("remove");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("damage");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const reset = () => { setProduct(null); setMode("remove"); setQty(""); setReason("damage"); setNotes(""); setError(""); };
  const n = Math.floor(Number(qty) || 0);
  const change = mode === "add" ? n : -n;

  const save = useMutation({
    mutationFn: () => api.post("/stock-adjustments", { productId: product!.id, change, reason, notes }),
    onSuccess: () => {
      toast.success(`Stock for ${product!.name} is now ${product!.stock + change}`);
      qc.invalidateQueries({ queryKey: ["stock-adjustments"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      reset();
      onOpenChange(false);
    },
    onError: (e) => setError((e as Error).message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            if (!product) return setError("Choose a product.");
            if (n <= 0) return setError("Enter a quantity of at least 1.");
            if (product.stock + change < 0) return setError(`Only ${product.stock} in stock; can't remove ${n}.`);
            save.mutate();
          }}
        >
          <DialogHeader>
            <DialogTitle>New stock adjustment</DialogTitle>
            <DialogDescription>For damage, shrinkage and count corrections. Purchases go through purchase orders.</DialogDescription>
          </DialogHeader>
          <Field label="Product"><ProductPicker value={product} onChange={setProduct} /></Field>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
            {(["remove", "add"] as const).map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => setMode(m)}
                className={cn("flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm", mode === m ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}
              >
                {m === "add" ? <Plus className="size-4" /> : <Minus className="size-4" />} {m === "add" ? "Add stock" : "Remove stock"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Quantity"><Input value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className="num" /></Field>
            <Field label="Reason">
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{REASONS.map((r) => <SelectItem key={r} value={r}>{titleCase(r)}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Notes"><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What happened?" /></Field>
          {product && n > 0 && (
            <p className="num flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">
              Stock {product.stock} <ArrowRight className="size-3.5" />
              <b className={cn(product.stock + change < 0 && "text-destructive")}>{product.stock + change}</b>
            </p>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save adjustment"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function StockPage() {
  const [s, set] = useSearchState({ page: "1" });
  const [open, setOpen] = useState(false);
  const list = useQuery({
    queryKey: ["stock-adjustments", s],
    queryFn: () => api.get<Paged<StockAdjustment>>("/stock-adjustments", { ...s, limit: 20 }),
    placeholderData: (p) => p,
  });
  return (
    <>
      <PageHeader
        title="Stock adjustments"
        description="An audit trail of every manual change to stock."
        actions={<Button onClick={() => setOpen(true)}><PackagePlus /> New adjustment</Button>}
      />
      <Panel>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.isLoading ? (
          <TableSkeleton cols={6} />
        ) : !list.data?.data.length ? (
          <EmptyState icon={PackagePlus} title="No adjustments yet" description="Record damaged pieces or count corrections here." action={<Button size="sm" onClick={() => setOpen(true)}>New adjustment</Button>} />
        ) : (
          <>
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-5">Adjustment</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Change</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead className="pr-5">By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="pl-5"><div className="font-medium">{a.adjustmentNumber}</div><div className="text-xs text-muted-foreground">{dateTime(a.createdAt)}</div></TableCell>
                    <TableCell>{a.productName}</TableCell>
                    <TableCell className={cn("num text-right font-semibold", a.change > 0 ? "text-success" : "text-destructive")}>{a.change > 0 ? `+${a.change}` : a.change}</TableCell>
                    <TableCell className="num text-muted-foreground">{a.previousStock} → <span className="text-foreground">{a.newStock}</span></TableCell>
                    <TableCell>
                      <Pill color={a.change > 0 ? "green" : "amber"}>{titleCase(a.reason)}</Pill>
                      {a.notes && <div className="mt-1 max-w-56 truncate text-xs text-muted-foreground">{a.notes}</div>}
                    </TableCell>
                    <TableCell className="pr-5 text-muted-foreground">{a.adjustedBy?.name ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="adjustments" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
      <AdjustDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
