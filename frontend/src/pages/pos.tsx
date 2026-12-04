import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Minus, PackageSearch, Plus, ScanBarcode, Search, ShoppingBag, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, ErrorState } from "@/components/app/states";
import { Panel } from "@/components/app/page";
import { ProductThumb } from "@/components/app/product-thumb";
import { CustomerPicker } from "@/components/app/customer-picker";
import { CustomerDialog } from "@/components/app/customer-dialog";
import { METHOD_ICON, METHOD_LABEL } from "@/components/app/badges";
import { api, type Paged } from "@/lib/api";
import { computeTotals } from "@/lib/gst";
import { money } from "@/lib/format";
import type { Customer, Invoice, PaymentMethod, Product } from "@/lib/types";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/utils";

interface CartLine {
  product: Product;
  quantity: number;
  discount: number;
}

const WALK_IN_MOBILE = "9000000000";
const METHODS: PaymentMethod[] = ["cash", "upi", "card", "bank"];

export default function PosPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const searchRef = useRef<HTMLInputElement>(null);
  const scanRef = useRef<HTMLInputElement>(null);

  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 250);
  const [category, setCategory] = useState("");
  const [scan, setScan] = useState("");
  const [scanning, setScanning] = useState(false);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [newCustomer, setNewCustomer] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [taxType, setTaxType] = useState<"intra" | "inter">("intra");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [received, setReceived] = useState<string | null>(null); // null = follow grand total
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<{ data: string[] }>("/products/categories"),
    staleTime: Infinity,
  });
  const products = useQuery({
    queryKey: ["products", "pos", term, category],
    queryFn: () => api.get<Paged<Product>>("/products", { q: term, category, active: true, limit: 24 }),
    placeholderData: (prev) => prev,
  });

  useQuery({
    queryKey: ["customers", "walk-in"],
    queryFn: async () => {
      const r = await api.get<Paged<Customer>>("/customers", { q: WALK_IN_MOBILE, limit: 1 });
      const walkIn = r.data.find((c) => c.mobile === WALK_IN_MOBILE) ?? null;
      setCustomer((cur) => cur ?? walkIn);
      return walkIn;
    },
    staleTime: Infinity,
  });

  const totals = useMemo(
    () =>
      computeTotals(
        cart.map((l) => ({ quantity: l.quantity, unitPrice: l.product.price, discount: l.discount, taxRate: l.product.taxRate })),
        taxType,
      ),
    [cart, taxType],
  );

  const receivedAmount = received === null ? totals.grandTotal : Number(received) || 0;
  const payNow = Math.min(receivedAmount, totals.grandTotal);
  const change = method === "cash" ? Math.max(0, receivedAmount - totals.grandTotal) : 0;
  const due = Math.max(0, totals.grandTotal - receivedAmount);
  const isWalkIn = customer?.mobile === WALK_IN_MOBILE;
  const overpaidNonCash = method !== "cash" && receivedAmount > totals.grandTotal;

  function addProduct(p: Product, qty = 1) {
    if (p.stock <= 0) {
      toast.error(`${p.name} is out of stock`);
      return;
    }
    setCart((c) => {
      const existing = c.find((l) => l.product.id === p.id);
      if (existing) {
        if (existing.quantity + qty > p.stock) {
          toast.warning(`Only ${p.stock} ${p.unit} of ${p.name} in stock`);
          return c;
        }
        return c.map((l) => (l.product.id === p.id ? { ...l, quantity: l.quantity + qty } : l));
      }
      return [...c, { product: p, quantity: Math.min(qty, p.stock), discount: 0 }];
    });
  }

  function setQty(id: string, qty: number) {
    setCart((c) =>
      c.map((l) => (l.product.id === id ? { ...l, quantity: Math.max(1, Math.min(l.product.stock, Math.floor(qty) || 1)) } : l)),
    );
  }

  function setDiscount(id: string, value: string) {
    setCart((c) =>
      c.map((l) => {
        if (l.product.id !== id) return l;
        const max = l.quantity * l.product.price;
        return { ...l, discount: Math.max(0, Math.min(max, Number(value) || 0)) };
      }),
    );
  }

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    const code = scan.trim();
    if (!code) return;
    setScanning(true);
    try {
      const p = await api.get<Product>(`/products/lookup/${encodeURIComponent(code)}`);
      addProduct(p);
      setScan("");
    } catch {
      toast.error(`No active product with barcode or SKU "${code}"`);
    } finally {
      setScanning(false);
      scanRef.current?.focus();
    }
  }

  const charge = useMutation({
    mutationFn: () =>
      api.post<Invoice>("/invoices", {
        customerId: customer!.id,
        taxType,
        notes: notes.trim(),
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity, discount: l.discount })),
        ...(payNow > 0 ? { payment: { amount: payNow, method, reference: reference.trim() } } : {}),
      }),
    onSuccess: (inv) => {
      toast.success(`Invoice ${inv.invoiceNumber} created`, {
        description: change > 0 ? `Return ${money(change)} change to the customer.` : undefined,
      });
      qc.invalidateQueries();
      navigate(`/invoices/${inv.id}`);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const blocker = !customer
    ? "Select a customer"
    : !cart.length
      ? "Add at least one item"
      : due > 0 && isWalkIn
        ? "Credit sales need a named customer"
        : overpaidNonCash
          ? "Amount can't exceed the bill for non-cash payments"
          : null;

  function submit() {
    if (blocker) {
      toast.error(blocker);
      return;
    }
    if (!charge.isPending) charge.mutate();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "F9") {
        e.preventDefault();
        submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const cartQty = (id: string) => cart.find((l) => l.product.id === id)?.quantity ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-[1.75rem] font-semibold tracking-tight">New sale</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <kbd className="rounded border bg-muted px-1.5 font-mono text-[11px]">F2</kbd> search ·{" "}
            <kbd className="rounded border bg-muted px-1.5 font-mono text-[11px]">F9</kbd> charge · scan a barcode into the scanner box
          </p>
        </div>
        {cart.length > 0 && (
          <Button variant="ghost" onClick={() => { setCart([]); setReceived(null); }}>
            <X /> Clear bill
          </Button>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_260px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name, SKU or brand"
                className="h-10 bg-card pl-9"
              />
            </div>
            <form onSubmit={lookup} className="relative">
              <ScanBarcode className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary" />
              <Input
                ref={scanRef}
                value={scan}
                onChange={(e) => setScan(e.target.value)}
                placeholder="Scan barcode / SKU ↵"
                className="h-10 border-gold/50 bg-card pl-9"
              />
              {scanning && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin" />}
            </form>
          </div>

          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {["", ...(categories.data?.data ?? [])].map((c) => (
              <button
                key={c || "all"}
                onClick={() => setCategory(c)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                  category === c ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-gold/60",
                )}
              >
                {c || "All"}
              </button>
            ))}
          </div>

          {products.isError ? (
            <Panel><ErrorState error={products.error} onRetry={products.refetch} /></Panel>
          ) : products.isLoading ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}
            </div>
          ) : !products.data?.data.length ? (
            <Panel>
              <EmptyState icon={PackageSearch} title="No products match" description="Try another name, or clear the category filter." />
            </Panel>
          ) : (
            <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4", products.isFetching && "opacity-70")}>
              {products.data.data.map((p) => {
                const inCart = cartQty(p.id);
                const out = p.stock <= 0;
                return (
                  <button
                    key={p.id}
                    disabled={out}
                    onClick={() => addProduct(p)}
                    className={cn(
                      "group relative flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-all",
                      out ? "cursor-not-allowed opacity-55" : "hover:-translate-y-0.5 hover:border-gold/70 hover:shadow-md",
                      inCart > 0 && "border-primary ring-1 ring-primary/30",
                    )}
                  >
                    <ProductThumb name={p.name} category={p.category} imageUrl={p.imageUrl} className="h-24 w-full" />
                    {inCart > 0 && (
                      <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-gold text-xs font-bold text-[#2a0a15] shadow">
                        {inCart}
                      </span>
                    )}
                    <div className="flex flex-1 flex-col gap-1 p-3">
                      <div className="line-clamp-2 text-sm font-medium leading-snug">{p.name}</div>
                      <div className="text-[11px] text-muted-foreground">{p.sku} · {p.category}</div>
                      <div className="mt-auto flex items-end justify-between pt-2">
                        <span className="num font-semibold text-primary">{money(p.price)}</span>
                        <span className={cn("text-[11px]", out ? "text-destructive" : p.isLowStock ? "text-warning" : "text-muted-foreground")}>
                          {out ? "Out of stock" : `${p.stock} ${p.unit}`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <Panel className="flex h-fit flex-col xl:sticky xl:top-20">
          <div className="border-b p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Customer</div>
            <CustomerPicker value={customer} onChange={setCustomer} onCreate={() => setNewCustomer(true)} />
            {(customer?.outstanding ?? 0) > 0 && (
              <p className="mt-2 text-xs text-destructive">Previous dues: {money(customer!.outstanding)}</p>
            )}
          </div>

          <div className="max-h-[38vh] min-h-[120px] overflow-y-auto">
            {!cart.length ? (
              <EmptyState icon={ShoppingBag} title="Bill is empty" description="Tap a product or scan a barcode to add it." className="py-10" />
            ) : (
              <ul className="divide-y">
                {cart.map((l) => {
                  const gross = l.quantity * l.product.price;
                  return (
                    <li key={l.product.id} className="px-4 py-3">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{l.product.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {money(l.product.price)} · GST {l.product.taxRate}%
                          </div>
                        </div>
                        <span className="num text-sm font-medium">{money(gross - l.discount)}</span>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => setCart((c) => c.filter((x) => x.product.id !== l.product.id))}
                          aria-label={`Remove ${l.product.name}`}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="flex items-center rounded-lg border">
                          <Button variant="ghost" size="icon-sm" onClick={() => setQty(l.product.id, l.quantity - 1)} disabled={l.quantity <= 1} aria-label="Decrease">
                            <Minus />
                          </Button>
                          <input
                            value={l.quantity}
                            onChange={(e) => setQty(l.product.id, Number(e.target.value))}
                            inputMode="numeric"
                            className="num w-9 bg-transparent text-center text-sm outline-none"
                            aria-label="Quantity"
                          />
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setQty(l.product.id, l.quantity + 1)}
                            disabled={l.quantity >= l.product.stock}
                            aria-label="Increase"
                          >
                            <Plus />
                          </Button>
                        </div>
                        <label className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                          Discount ₹
                          <Input
                            value={l.discount || ""}
                            onChange={(e) => setDiscount(l.product.id, e.target.value)}
                            inputMode="decimal"
                            placeholder="0"
                            className="num h-7 w-20 text-right"
                          />
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="space-y-3 border-t bg-muted/30 p-4">
            <Tabs value={taxType} onValueChange={(v) => setTaxType(v as "intra" | "inter")}>
              <TabsList className="w-full">
                <TabsTrigger value="intra" className="flex-1">Within Tamil Nadu</TabsTrigger>
                <TabsTrigger value="inter" className="flex-1">Other state (IGST)</TabsTrigger>
              </TabsList>
            </Tabs>
            <dl className="num space-y-1.5 text-sm">
              <Row label="Subtotal" value={money(totals.subtotal)} />
              {totals.discountTotal > 0 && <Row label="Discount" value={`− ${money(totals.discountTotal)}`} />}
              <Row label="Taxable value" value={money(totals.taxableTotal)} />
              {taxType === "intra" ? (
                <>
                  <Row label="CGST" value={money(totals.cgst)} />
                  <Row label="SGST" value={money(totals.sgst)} />
                </>
              ) : (
                <Row label="IGST" value={money(totals.igst)} />
              )}
              {totals.roundOff !== 0 && <Row label="Round off" value={money(totals.roundOff)} />}
              <div className="zari-line my-2" />
              <div className="flex items-baseline justify-between">
                <dt className="font-heading text-base font-semibold">Grand total</dt>
                <dd className="font-heading text-2xl font-semibold text-primary">{money(totals.grandTotal)}</dd>
              </div>
            </dl>
          </div>

          <div className="space-y-3 border-t p-4">
            <div className="grid grid-cols-4 gap-1.5">
              {METHODS.map((m) => {
                const Icon = METHOD_ICON[m];
                return (
                  <button
                    key={m}
                    onClick={() => setMethod(m)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-lg border py-2 text-xs transition-colors",
                      method === m ? "border-primary bg-primary/8 font-medium text-primary" : "hover:border-gold/60",
                    )}
                  >
                    <Icon className="size-4" />
                    {m === "bank" ? "Bank" : METHOD_LABEL[m]}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-xs text-muted-foreground">
                Amount received
                <Input
                  value={received ?? String(totals.grandTotal)}
                  onChange={(e) => setReceived(e.target.value.replace(/[^\d.]/g, ""))}
                  inputMode="decimal"
                  className="num h-9 text-base font-medium text-foreground"
                />
              </label>
              <label className="grid gap-1 text-xs text-muted-foreground">
                {method === "cash" ? "Reference (optional)" : method === "upi" ? "UPI ref / UTR" : method === "card" ? "Card last 4 / approval" : "Transfer ref"}
                <Input value={reference} onChange={(e) => setReference(e.target.value)} className="h-9" />
              </label>
            </div>
            {change > 0 && (
              <p className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
                Return change <span className="num font-semibold">{money(change)}</span>
              </p>
            )}
            {due > 0 && cart.length > 0 && (
              <p className={cn("rounded-lg px-3 py-2 text-sm", isWalkIn ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning")}>
                {isWalkIn ? "Credit sales need a named customer." : <>Balance <span className="num font-semibold">{money(due)}</span> will be due on this invoice.</>}
              </p>
            )}
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes for this bill (optional)" rows={1} className="min-h-9 resize-none" />
            <Button size="lg" className="h-12 w-full text-base" onClick={submit} disabled={charge.isPending || !!blocker}>
              {charge.isPending ? <Loader2 className="animate-spin" /> : null}
              {blocker ?? (due > 0 ? `Save bill · collect ${money(payNow)}` : `Charge ${money(totals.grandTotal)}`)}
              {!blocker && <kbd className="ml-1 rounded bg-white/15 px-1.5 font-mono text-[11px]">F9</kbd>}
            </Button>
          </div>
        </Panel>
      </div>

      <CustomerDialog open={newCustomer} onOpenChange={setNewCustomer} onSaved={setCustomer} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <dt>{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  );
}
