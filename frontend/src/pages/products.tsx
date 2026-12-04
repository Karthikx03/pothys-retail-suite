import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LayoutGrid, List, MoreHorizontal, PackagePlus, Pencil, Plus, Shirt, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { Pill, StockBadge } from "@/components/app/badges";
import { SearchInput } from "@/components/app/search-input";
import { ProductThumb } from "@/components/app/product-thumb";
import { ProductSheet } from "@/components/app/product-sheet";
import { Confirm } from "@/components/app/confirm";
import { api, type Paged } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";
import { cn } from "@/lib/utils";

const margin = (p: Product) => (p.price > 0 ? ((p.price - (p.costPrice ?? 0)) / p.price) * 100 : 0);

export default function ProductsPage() {
  const { can } = useAuth();
  const isManager = can("manager");
  const qc = useQueryClient();
  const [s, set] = useSearchState({ q: "", category: "all", lowStock: "", view: "grid", page: "1" });
  const [editing, setEditing] = useState<Product | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api.get<{ data: string[] }>("/products/categories"), staleTime: Infinity });
  const list = useQuery({
    queryKey: ["products", "list", s.q, s.category, s.lowStock, s.page],
    queryFn: () =>
      api.get<Paged<Product>>("/products", { q: s.q, category: s.category === "all" ? "" : s.category, lowStock: s.lowStock, page: s.page, limit: 24 }),
    placeholderData: (p) => p,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.del<{ archived?: boolean }>(`/products/${id}`),
    onSuccess: (r) => {
      toast.success(r?.archived ? "Product has sales history, so it was archived instead of deleted" : "Product deleted");
      qc.invalidateQueries({ queryKey: ["products"] });
      setDeleting(null);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const openNew = () => { setEditing(null); setSheetOpen(true); };
  const openEdit = (p: Product) => { setEditing(p); setSheetOpen(true); };

  const actions = (p: Product) =>
    isManager && (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`} onClick={(e) => e.stopPropagation()}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => openEdit(p)}><Pencil /> Edit</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(p)}><Trash2 /> Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

  return (
    <>
      <PageHeader
        title="Products"
        description="The showroom catalogue with live stock."
        actions={isManager && <Button onClick={openNew}><Plus /> Add product</Button>}
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={s.category} onValueChange={(category) => set({ category })}>
            <SelectTrigger className="h-9 w-48 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.data?.data.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={s.lowStock === "true"} onCheckedChange={(c) => set({ lowStock: c ? "true" : "" })} /> Low stock only
          </label>
        </div>
        <div className="flex items-center gap-2">
          <SearchInput value={s.q} onChange={(q) => set({ q })} placeholder="Name, SKU, barcode or brand" />
          <div className="flex rounded-lg border bg-card p-0.5">
            <Button variant={s.view === "grid" ? "secondary" : "ghost"} size="icon-sm" onClick={() => set({ view: "grid" }, false)} aria-label="Grid view"><LayoutGrid /></Button>
            <Button variant={s.view === "table" ? "secondary" : "ghost"} size="icon-sm" onClick={() => set({ view: "table" }, false)} aria-label="Table view"><List /></Button>
          </div>
        </div>
      </div>

      {list.isError ? (
        <Panel><ErrorState error={list.error} onRetry={list.refetch} /></Panel>
      ) : list.isLoading ? (
        s.view === "grid" ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}</div>
        ) : (
          <Panel><TableSkeleton cols={6} /></Panel>
        )
      ) : !list.data?.data.length ? (
        <Panel>
          <EmptyState
            icon={s.lowStock ? PackagePlus : Shirt}
            title={s.lowStock ? "Nothing is running low" : "No products found"}
            description={s.lowStock ? "Every item is above its reorder level." : "Try a different search or category."}
            action={isManager && !s.lowStock ? <Button size="sm" onClick={openNew}><Plus /> Add product</Button> : undefined}
          />
        </Panel>
      ) : s.view === "grid" ? (
        <>
          <div className={cn("grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4", list.isFetching && "opacity-70")}>
            {list.data.data.map((p) => (
              <div key={p.id} className={cn("group overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md", !p.isActive && "opacity-60")}>
                <div className="relative">
                  <ProductThumb name={p.name} category={p.category} imageUrl={p.imageUrl} className="h-36 w-full" />
                  <div className="absolute right-2 top-2 rounded-md bg-card/90 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">{actions(p)}</div>
                  {!p.isActive && <Pill color="grey" className="absolute left-2 top-2 bg-card">Archived</Pill>}
                </div>
                <div className="space-y-2 p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{p.category}</div>
                  <div className="line-clamp-2 min-h-10 font-medium leading-snug">{p.name}</div>
                  <div className="text-xs text-muted-foreground">{p.sku}{p.brand && ` · ${p.brand}`}</div>
                  <div className="flex items-end justify-between pt-1">
                    <div>
                      <div className="num font-heading text-lg font-semibold text-primary">{money(p.price)}</div>
                      {isManager && <div className="text-[11px] text-muted-foreground">GST {p.taxRate}% · margin {margin(p).toFixed(0)}%</div>}
                    </div>
                    <StockBadge product={p} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Panel className="mt-4">
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="products" onPage={(p) => set({ page: String(p) }, false)} />
          </Panel>
        </>
      ) : (
        <Panel>
          <Table className={cn(list.isFetching && "opacity-70")}>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="pl-5">Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Price</TableHead>
                {isManager && <TableHead className="text-right">Margin</TableHead>}
                <TableHead className="text-right">GST</TableHead>
                <TableHead>Stock</TableHead>
                {isManager && <TableHead className="w-12 pr-5" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.data.map((p) => (
                <TableRow key={p.id} className={cn(!p.isActive && "opacity-60")}>
                  <TableCell className="pl-5">
                    <div className="flex items-center gap-3">
                      <ProductThumb name={p.name} category={p.category} imageUrl={p.imageUrl} className="size-10 shrink-0 rounded-lg [&>span:first-of-type]:text-sm" />
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.sku}{p.barcode && ` · ${p.barcode}`}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.category}</TableCell>
                  <TableCell className="num text-right font-medium">{money(p.price)}</TableCell>
                  {isManager && <TableCell className="num text-right text-muted-foreground">{margin(p).toFixed(1)}%</TableCell>}
                  <TableCell className="num text-right">{p.taxRate}%</TableCell>
                  <TableCell><StockBadge product={p} /></TableCell>
                  {isManager && <TableCell className="pr-5">{actions(p)}</TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="products" onPage={(p) => set({ page: String(p) }, false)} />
        </Panel>
      )}

      <ProductSheet open={sheetOpen} onOpenChange={setSheetOpen} product={editing} />
      <Confirm
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="If this item has ever been sold it will be archived instead, so past invoices stay intact."
        confirmLabel="Delete"
        destructive
        busy={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}
