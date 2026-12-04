import { useQuery } from "@tanstack/react-query";
import { Boxes, History, KeyRound, PackagePlus, ReceiptText, Settings, Truck, Undo2, UserCog, Users, Wallet, type LucideIcon } from "lucide-react";
import { PageHeader, Pagination, Panel } from "@/components/app/page";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/app/states";
import { api, type Paged } from "@/lib/api";
import { dateTime, relativeTime } from "@/lib/format";
import type { Activity } from "@/lib/types";
import { useSearchState } from "@/hooks/use-search-state";

const ICONS: Record<string, LucideIcon> = {
  invoice: ReceiptText, payment: Wallet, customer: Users, product: Boxes, supplier: Truck, purchase_order: Truck,
  purchaseOrder: Truck, stock: PackagePlus, stock_adjustment: PackagePlus, return: Undo2, sales_return: Undo2,
  user: UserCog, settings: Settings, auth: KeyRound,
};

function dayLabel(d: string) {
  const day = new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const yest = new Date(Date.now() - 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  if (day === today) return "Today";
  if (day === yest) return "Yesterday";
  return new Date(d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
}

export default function ActivityPage() {
  const [s, set] = useSearchState({ page: "1" });
  const list = useQuery({ queryKey: ["activity", s], queryFn: () => api.get<Paged<Activity>>("/activity", { ...s, limit: 40 }), placeholderData: (p) => p });

  const groups: [string, Activity[]][] = [];
  for (const a of list.data?.data ?? []) {
    const label = dayLabel(a.createdAt);
    const last = groups[groups.length - 1];
    if (last && last[0] === label) last[1].push(a);
    else groups.push([label, [a]]);
  }

  return (
    <>
      <PageHeader title="Activity" description="Who did what, and when. Kept for audit." />
      <Panel>
        {list.isError ? <ErrorState error={list.error} onRetry={list.refetch} /> : list.isLoading ? <TableSkeleton cols={3} rows={10} /> : !groups.length ? (
          <EmptyState icon={History} title="No activity yet" />
        ) : (
          <>
            <div className="px-5 py-4">
              {groups.map(([label, items]) => (
                <section key={label} className="mb-6 last:mb-0">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</h3>
                  <ol className="relative space-y-4 border-l border-gold/40 pl-6">
                    {items.map((a) => {
                      const Icon = ICONS[a.entity] ?? ICONS[a.action.split(".")[0]!] ?? History;
                      return (
                        <li key={a.id} className="relative">
                          <span className="absolute -left-[37px] grid size-6 place-items-center rounded-full border border-gold/50 bg-card text-primary">
                            <Icon className="size-3" />
                          </span>
                          <p className="text-sm">{a.message}</p>
                          <p className="text-xs text-muted-foreground" title={dateTime(a.createdAt)}>
                            {a.userName} · {relativeTime(a.createdAt)}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
            <Pagination page={list.data!.page} pages={list.data!.pages} total={list.data!.total} noun="events" onPage={(p) => set({ page: String(p) }, false)} />
          </>
        )}
      </Panel>
    </>
  );
}
