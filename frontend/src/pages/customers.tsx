import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Star, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { SearchInput } from "@/components/app/search-input";
import { CustomerDialog } from "@/components/app/customer-dialog";
import { api, type Paged } from "@/lib/api";
import { money, number } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";
import { cn } from "@/lib/utils";

export default function CustomersPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [s, set] = useSearchState({ q: "", withDues: "", page: "1" });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (params.get("new") === "1") {
      setOpen(true);
      params.delete("new");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const list = useQuery({
    queryKey: ["customers", s],
    queryFn: () => api.get<Paged<Customer>>("/customers", { ...s, limit: 20 }),
    placeholderData: (p) => p,
  });

  return (
    <>
      <PageHeader
        title="Customers"
        description="Ledgers, dues and loyalty points for every shopper."
        actions={<Button onClick={() => setOpen(true)}><UserPlus /> Add customer</Button>}
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={s.withDues === "true"} onCheckedChange={(c) => set({ withDues: c ? "true" : "" })} />
          Only customers with dues
        </label>
        <SearchInput value={s.q} onChange={(q) => set({ q })} placeholder="Name, mobile or city" />
      </div>
      <Panel>
        {list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : list.isLoading ? (
          <TableSkeleton cols={5} />
        ) : !list.data?.data.length ? (
          <EmptyState
            icon={Users}
            title={s.withDues ? "No outstanding dues" : "No customers found"}
            description={s.withDues ? "Every account is settled." : "Add a customer or try a different search."}
            action={!s.withDues ? <Button size="sm" onClick={() => setOpen(true)}><UserPlus /> Add customer</Button> : undefined}
          />
        ) : (
          <>
            <Table className={cn(list.isFetching && "opacity-70")}>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-5">Customer</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead className="text-right">Total billed</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead className="pr-5 text-right">Points</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.data.map((c) => (
                  <TableRow key={c.id} className="cursor-pointer" onClick={() => navigate(`/customers/${c.id}`)}>
                    <TableCell className="pl-5">
                      <Link to={`/customers/${c.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:text-primary hover:underline">{c.name}</Link>
                      <div className="text-xs text-muted-foreground">{c.mobile}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{c.city || "—"}</TableCell>
                    <TableCell className="num text-right">{money(c.totalBilled)}</TableCell>
                    <TableCell className={cn("num text-right", (c.outstanding ?? 0) > 0 ? "font-medium text-destructive" : "text-muted-foreground")}>
                      {(c.outstanding ?? 0) > 0 ? money(c.outstanding) : "—"}
                    </TableCell>
                    <TableCell className="num pr-5 text-right">
                      {c.loyaltyPoints > 0 ? (
                        <span className="inline-flex items-center gap-1 text-accent-foreground"><Star className="size-3.5 fill-gold text-gold" />{number(c.loyaltyPoints)}</span>
                      ) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={list.data.page} pages={list.data.pages} total={list.data.total} noun="customers" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
      <CustomerDialog open={open} onOpenChange={setOpen} onSaved={(c) => navigate(`/customers/${c.id}`)} />
    </>
  );
}
