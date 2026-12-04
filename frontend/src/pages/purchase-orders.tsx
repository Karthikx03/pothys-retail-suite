import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { Pill } from "@/components/app/badges";
import { api, type Paged } from "@/lib/api";
import { date, money } from "@/lib/format";
import type { PurchaseOrder } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";

export function PoStatus({ status }: { status: PurchaseOrder["status"] }) {
  if (status === "received") return <Pill color="green">Received</Pill>;
  if (status === "cancelled") return <Pill color="grey">Cancelled</Pill>;
  return <Pill color="gold">Pending</Pill>;
}

export default function PurchaseOrdersPage() {
  const navigate = useNavigate();
  const [s, set] = useSearchState({ status: "all", page: "1" });
  const list = useQuery({
    queryKey: ["purchase-orders", s],
    queryFn: () => api.get<Paged<PurchaseOrder>>("/purchase-orders", { ...s, status: s.status === "all" ? "" : s.status, limit: 20 }),
    placeholderData: (p) => p,
  });
  return (
    <>
      <PageHeader
        title="Purchase orders"
        description="Restock orders to weavers and suppliers. Receiving an order adds its items to stock."
        actions={<Button asChild><Link to="/purchase-orders/new"><Plus /> New purchase order</Link></Button>}
      />
      <Tabs value={s.status} onValueChange={(status) => set({ status })} className="mb-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="received">Received</TabsTrigger>
          <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
        </TabsList>
      </Tabs>
      <Panel>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.isLoading ? (
          <TableSkeleton cols={5} />
        ) : !list.data?.data.length ? (
          <EmptyState icon={Truck} title="No purchase orders" action={<Button size="sm" asChild><Link to="/purchase-orders/new">Create one</Link></Button>} />
        ) : (
          <>
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-5">Order</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Expected</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-5 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((po) => (
                  <TableRow key={po.id} className="cursor-pointer" onClick={() => navigate(`/purchase-orders/${po.id}`)}>
                    <TableCell className="pl-5">
                      <Link to={`/purchase-orders/${po.id}`} className="font-medium text-primary hover:underline" onClick={(e) => e.stopPropagation()}>{po.poNumber}</Link>
                      <div className="text-xs text-muted-foreground">{date(po.orderDate)}</div>
                    </TableCell>
                    <TableCell>{po.supplier?.name}</TableCell>
                    <TableCell className="text-muted-foreground">{po.items.reduce((n, i) => n + i.quantity, 0)} units · {po.items.length} lines</TableCell>
                    <TableCell>{date(po.expectedDate)}</TableCell>
                    <TableCell><PoStatus status={po.status} /></TableCell>
                    <TableCell className="num pr-5 text-right font-medium">{money(po.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="orders" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
    </>
  );
}
