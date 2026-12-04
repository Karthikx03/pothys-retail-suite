import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Mail, MapPin, Pencil, Phone, ReceiptText, ScanBarcode, Star, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Panel, Stat } from "@/components/app/page";
import { EmptyState, ErrorState } from "@/components/app/states";
import { InvoiceStatusBadge, MethodBadge } from "@/components/app/badges";
import { CustomerDialog } from "@/components/app/customer-dialog";
import { Confirm } from "@/components/app/confirm";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { date, dateTime, initials, money, number } from "@/lib/format";
import type { Customer, Invoice, Payment } from "@/lib/types";

export default function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { can } = useAuth();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const q = useQuery({
    queryKey: ["customer", id],
    queryFn: () => api.get<{ customer: Customer; invoices: Invoice[]; payments: Payment[] }>(`/customers/${id}`),
  });
  const remove = useMutation({
    mutationFn: () => api.del(`/customers/${id}`),
    onSuccess: () => {
      toast.success("Customer deleted");
      qc.invalidateQueries({ queryKey: ["customers"] });
      navigate("/customers");
    },
    onError: (e) => {
      toast.error((e as Error).message);
      setDel(false);
    },
  });

  if (q.isError) return <Panel><ErrorState error={q.error} onRetry={q.refetch} /></Panel>;
  if (!q.data) return <div className="space-y-4"><Skeleton className="h-40 rounded-xl" /><Skeleton className="h-96 rounded-xl" /></div>;
  const { customer: c, invoices, payments } = q.data;
  const outstanding = c.outstanding ?? 0;

  return (
    <>
      <PageHeader
        back={{ to: "/customers", label: "Customers" }}
        title={c.name}
        description={c.createdAt ? `Customer since ${date(c.createdAt)}` : undefined}
        actions={
          <>
            {can("manager") && (
              <Button variant="ghost" className="text-destructive" onClick={() => setDel(true)}><Trash2 /> Delete</Button>
            )}
            <Button variant="outline" onClick={() => setEdit(true)}><Pencil /> Edit</Button>
            <Button asChild><Link to="/pos"><ScanBarcode /> New sale</Link></Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Panel className="h-fit">
          <div className="silk-panel flex items-center gap-4 p-5 text-[#F6E7C1]">
            <div className="grid size-14 place-items-center rounded-full border border-gold/60 bg-white/10 font-heading text-xl font-semibold">{initials(c.name)}</div>
            <div>
              <div className="font-heading text-lg font-semibold">{c.name}</div>
              <div className="flex items-center gap-1 text-sm text-gold"><Star className="size-3.5 fill-gold" /> {number(c.loyaltyPoints)} loyalty points</div>
            </div>
          </div>
          <dl className="space-y-3 p-5 text-sm">
            <div className="flex items-center gap-2.5"><Phone className="size-4 text-muted-foreground" /> {c.mobile}</div>
            {c.email && <div className="flex items-center gap-2.5"><Mail className="size-4 text-muted-foreground" /> {c.email}</div>}
            {(c.address || c.city) && (
              <div className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 text-muted-foreground" /> {[c.address, c.city].filter(Boolean).join(", ")}</div>
            )}
            {c.gstin && <div className="text-xs"><span className="text-muted-foreground">GSTIN</span> <span className="font-medium">{c.gstin}</span></div>}
            {c.notes && <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">{c.notes}</p>}
          </dl>
        </Panel>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Total billed" value={money(c.totalBilled)} />
            <Stat label="Total paid" value={money(c.totalPaid)} tone="success" />
            <Stat label="Outstanding" value={money(outstanding)} tone={outstanding > 0 ? "danger" : undefined} />
            <Stat label="Invoices" value={number(invoices.length)} />
          </div>
          <Panel>
            <Tabs defaultValue="invoices">
              <div className="border-b px-4 pt-3">
                <TabsList variant="line">
                  <TabsTrigger value="invoices"><ReceiptText /> Invoices</TabsTrigger>
                  <TabsTrigger value="payments"><Wallet /> Payments</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="invoices">
                {!invoices.length ? (
                  <EmptyState icon={ReceiptText} title="No purchases yet" />
                ) : (
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead className="pl-5">Invoice</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead>
                      <TableHead className="text-right">Total</TableHead><TableHead className="pr-5 text-right">Balance</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {invoices.map((i) => (
                        <TableRow key={i.id}>
                          <TableCell className="pl-5"><Link to={`/invoices/${i.id}`} className="font-medium text-primary hover:underline">{i.invoiceNumber}</Link></TableCell>
                          <TableCell>{date(i.invoiceDate)}</TableCell>
                          <TableCell><InvoiceStatusBadge invoice={i} /></TableCell>
                          <TableCell className="num text-right">{money(i.grandTotal)}</TableCell>
                          <TableCell className="num pr-5 text-right">{i.balance > 0 ? money(i.balance) : "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>
              <TabsContent value="payments">
                {!payments.length ? (
                  <EmptyState icon={Wallet} title="No payments yet" />
                ) : (
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead className="pl-5">Receipt</TableHead><TableHead>Invoice</TableHead><TableHead>Method</TableHead><TableHead className="pr-5 text-right">Amount</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="pl-5"><div className="font-medium">{p.paymentNumber}</div><div className="text-xs text-muted-foreground">{dateTime(p.paidAt)}</div></TableCell>
                          <TableCell><Link to={`/invoices/${p.invoice?.id}`} className="text-primary hover:underline">{p.invoice?.invoiceNumber}</Link></TableCell>
                          <TableCell><MethodBadge method={p.method} /></TableCell>
                          <TableCell className="num pr-5 text-right font-medium">{money(p.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>
            </Tabs>
          </Panel>
        </div>
      </div>
      <CustomerDialog open={edit} onOpenChange={setEdit} customer={c} />
      <Confirm
        open={del}
        onOpenChange={setDel}
        title={`Delete ${c.name}?`}
        description="Customers who have invoices can't be deleted, to keep the books intact."
        confirmLabel="Delete customer"
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}
