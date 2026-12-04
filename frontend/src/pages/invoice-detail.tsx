import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Ban, MessageCircle, Printer, ReceiptText, Undo2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, Panel } from "@/components/app/page";
import { EmptyState, ErrorState } from "@/components/app/states";
import { InvoiceStatusBadge, MethodBadge } from "@/components/app/badges";
import { PaymentDialog } from "@/components/app/payment-dialog";
import { ReturnDialog } from "@/components/app/return-dialog";
import { Confirm } from "@/components/app/confirm";
import { BrandMark } from "@/components/app/brand";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { amountInWords, date, dateTime, money, titleCase } from "@/lib/format";
import type { Invoice, Payment, SalesReturn, Settings } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Detail {
  invoice: Invoice;
  payments: Payment[];
  returns: SalesReturn[];
  store: Settings;
}

function InvoiceDocument({ invoice: inv, store }: { invoice: Invoice; store: Settings }) {
  const intra = inv.taxType === "intra";
  const rates = Object.values(
    inv.items.reduce<Record<number, { rate: number; taxable: number; tax: number }>>((acc, l) => {
      acc[l.taxRate] ??= { rate: l.taxRate, taxable: 0, tax: 0 };
      acc[l.taxRate]!.taxable += l.taxableValue;
      acc[l.taxRate]!.tax += l.taxAmount;
      return acc;
    }, {}),
  ).sort((a, b) => a.rate - b.rate);

  return (
    <article className="print-area relative min-w-[680px] rounded-xl border bg-white p-8 text-[13px] leading-relaxed text-[#2a1a1f] shadow-sm sm:p-10">
      {inv.status === "cancelled" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="-rotate-12 rounded-lg border-4 border-destructive/40 px-6 py-2 font-heading text-6xl font-bold uppercase tracking-widest text-destructive/30">
            Cancelled
          </span>
        </div>
      )}
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex gap-4">
          <BrandMark className="size-14" />
          <div>
            <h2 className="font-heading text-2xl font-semibold text-[#7A1E3A]">{store.storeName}</h2>
            {store.tagline && <p className="text-xs italic text-[#8a6d2f]">{store.tagline}</p>}
            <p className="mt-1 max-w-xs whitespace-pre-line text-xs text-[#5b4a4f]">{store.address}</p>
            <p className="text-xs text-[#5b4a4f]">
              {store.phone}
              {store.email && ` · ${store.email}`}
            </p>
            <p className="mt-1 text-xs font-medium">GSTIN: {store.gstin}{store.stateCode && ` · State code ${store.stateCode}`}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="font-heading text-xl font-semibold tracking-[0.15em] text-[#7A1E3A]">TAX INVOICE</div>
          <dl className="mt-2 grid grid-cols-[auto_auto] justify-end gap-x-4 gap-y-0.5 text-xs">
            <dt className="text-[#7b6a6f]">Invoice no.</dt><dd className="font-semibold">{inv.invoiceNumber}</dd>
            <dt className="text-[#7b6a6f]">Date</dt><dd>{date(inv.invoiceDate)}</dd>
            <dt className="text-[#7b6a6f]">Due date</dt><dd>{date(inv.dueDate)}</dd>
            <dt className="text-[#7b6a6f]">Supply</dt><dd>{intra ? "Intra-state" : "Inter-state"}</dd>
          </dl>
        </div>
      </header>

      <div className="my-6 h-1 bg-[repeating-linear-gradient(90deg,#C9A24B_0_10px,transparent_10px_14px,#C9A24B_14px_16px,transparent_16px_22px)] opacity-80" />

      <section className="mb-6">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8a6d2f]">Bill to</div>
        <div className="mt-1 text-sm font-semibold">{inv.customer.name}</div>
        <div className="text-xs text-[#5b4a4f]">
          {inv.customer.mobile}
          {inv.customer.address && ` · ${inv.customer.address}`}
          {inv.customer.city && `, ${inv.customer.city}`}
        </div>
        {inv.customer.gstin && <div className="text-xs font-medium">GSTIN: {inv.customer.gstin}</div>}
      </section>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-xs">
          <thead>
            <tr className="bg-[#7A1E3A] text-left text-[#fff8ec]">
              <th className="px-2 py-2 font-medium">#</th>
              <th className="px-2 py-2 font-medium">Item</th>
              <th className="px-2 py-2 font-medium">HSN</th>
              <th className="px-2 py-2 text-right font-medium">Qty</th>
              <th className="px-2 py-2 text-right font-medium">Rate</th>
              <th className="px-2 py-2 text-right font-medium">Disc.</th>
              <th className="px-2 py-2 text-right font-medium">Taxable</th>
              <th className="px-2 py-2 text-right font-medium">GST</th>
              <th className="px-2 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="num">
            {inv.items.map((l, i) => (
              <tr key={l.id} className="border-b border-[#eadfce]">
                <td className="px-2 py-2 align-top text-[#7b6a6f]">{i + 1}</td>
                <td className="px-2 py-2 align-top">
                  <div className="font-medium">{l.name}</div>
                  <div className="text-[10px] text-[#7b6a6f]">
                    {l.sku}
                    {l.returnedQty > 0 && <span className="text-[#c2362f]"> · {l.returnedQty} returned</span>}
                  </div>
                </td>
                <td className="px-2 py-2 align-top">{l.hsnCode || "—"}</td>
                <td className="px-2 py-2 text-right align-top">{l.quantity}</td>
                <td className="px-2 py-2 text-right align-top">{money(l.unitPrice)}</td>
                <td className="px-2 py-2 text-right align-top">{l.discount ? money(l.discount) : "—"}</td>
                <td className="px-2 py-2 text-right align-top">{money(l.taxableValue)}</td>
                <td className="px-2 py-2 text-right align-top">{l.taxRate}%</td>
                <td className="px-2 py-2 text-right align-top font-medium">{money(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_280px]">
        <div>
          <table className="num w-full max-w-md border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-[#C9A24B] text-left text-[#7b6a6f]">
                <th className="py-1 font-medium">GST rate</th>
                <th className="py-1 text-right font-medium">Taxable</th>
                {intra ? (
                  <>
                    <th className="py-1 text-right font-medium">CGST</th>
                    <th className="py-1 text-right font-medium">SGST</th>
                  </>
                ) : (
                  <th className="py-1 text-right font-medium">IGST</th>
                )}
              </tr>
            </thead>
            <tbody>
              {rates.map((r) => (
                <tr key={r.rate} className="border-b border-[#eadfce]">
                  <td className="py-1">{r.rate}%</td>
                  <td className="py-1 text-right">{money(r.taxable)}</td>
                  {intra ? (
                    <>
                      <td className="py-1 text-right">{money(r.tax / 2)}</td>
                      <td className="py-1 text-right">{money(r.tax / 2)}</td>
                    </>
                  ) : (
                    <td className="py-1 text-right">{money(r.tax)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-xs">
            <span className="text-[#7b6a6f]">Amount in words: </span>
            <span className="font-medium">{amountInWords(inv.grandTotal)}</span>
          </p>
          {inv.notes && <p className="mt-2 text-xs text-[#5b4a4f]">Note: {inv.notes}</p>}
        </div>
        <dl className="num space-y-1 text-xs">
          <TotalRow label="Subtotal" value={money(inv.subtotal)} />
          {inv.discountTotal > 0 && <TotalRow label="Discount" value={`− ${money(inv.discountTotal)}`} />}
          <TotalRow label="Taxable value" value={money(inv.taxableTotal)} />
          {intra ? (
            <>
              <TotalRow label="CGST" value={money(inv.cgst)} />
              <TotalRow label="SGST" value={money(inv.sgst)} />
            </>
          ) : (
            <TotalRow label="IGST" value={money(inv.igst)} />
          )}
          {inv.roundOff !== 0 && <TotalRow label="Round off" value={money(inv.roundOff)} />}
          <div className="flex justify-between border-y-2 border-[#C9A24B] py-2 text-sm font-semibold text-[#7A1E3A]">
            <dt>Grand total</dt>
            <dd>{money(inv.grandTotal)}</dd>
          </div>
          {inv.amountReturned > 0 && <TotalRow label="Returned" value={`− ${money(inv.amountReturned)}`} />}
          <TotalRow label="Paid" value={money(inv.amountPaid)} />
          <TotalRow label="Balance due" value={money(inv.balance)} strong={inv.balance > 0} />
        </dl>
      </div>

      <footer className="mt-10 flex flex-wrap items-end justify-between gap-6 border-t border-[#eadfce] pt-6">
        <p className="max-w-sm text-[11px] text-[#7b6a6f]">{store.invoiceFooter}</p>
        <div className="text-center text-xs">
          <div className="mb-8 text-[#7b6a6f]">For {store.storeName}</div>
          <div className="border-t border-[#2a1a1f]/40 px-8 pt-1">Authorised signatory</div>
        </div>
      </footer>
    </article>
  );
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between", strong ? "font-semibold text-[#c2362f]" : "text-[#5b4a4f]")}>
      <dt>{label}</dt>
      <dd className="text-[#2a1a1f]">{value}</dd>
    </div>
  );
}

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const qc = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const q = useQuery({ queryKey: ["invoice", id], queryFn: () => api.get<Detail>(`/invoices/${id}`) });

  const cancel = useMutation({
    mutationFn: () => api.post(`/invoices/${id}/cancel`),
    onSuccess: () => {
      toast.success("Invoice cancelled and stock restored");
      qc.invalidateQueries();
      setCancelOpen(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  if (q.isError) return <Panel><ErrorState error={q.error} onRetry={q.refetch} /></Panel>;
  if (!q.data)
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Skeleton className="h-[720px] rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );

  const { invoice: inv, payments, returns, store } = q.data;
  const cancelled = inv.status === "cancelled";
  const returnable = inv.items.some((l) => l.quantity > l.returnedQty);
  const canCancel = !cancelled && inv.amountPaid === 0 && inv.amountReturned === 0;

  const waText = [
    `Dear ${inv.customer.name},`,
    `Thank you for shopping at ${store.storeName}.`,
    `Invoice ${inv.invoiceNumber} dated ${date(inv.invoiceDate)}`,
    `Amount: ${money(inv.grandTotal)}`,
    inv.balance > 0 ? `Balance due: ${money(inv.balance)} by ${date(inv.dueDate)}` : "Paid in full. 🙏",
  ].join("\n");
  const waLink = `https://wa.me/91${inv.customer.mobile}?text=${encodeURIComponent(waText)}`;

  return (
    <>
      <PageHeader
        back={{ to: "/invoices", label: "Invoices" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {inv.invoiceNumber} <InvoiceStatusBadge invoice={inv} />
          </span>
        }
        description={`Raised ${dateTime(inv.createdAt ?? inv.invoiceDate)}${inv.createdBy ? ` by ${inv.createdBy.name}` : ""}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <a href={waLink} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
            </Button>
            <Button variant="outline" onClick={() => window.print()}><Printer /> Print</Button>
            {!cancelled && inv.balance > 0 && <Button onClick={() => setPayOpen(true)}><Wallet /> Record payment</Button>}
          </>
        }
      />

      <div className="print-grid grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="invoice-scroll -mx-4 min-w-0 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <InvoiceDocument invoice={inv} store={store} />
        </div>

        <div className="space-y-4 no-print">
          <Panel className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">Paid</div>
                <div className="num font-semibold text-success">{money(inv.amountPaid)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Balance</div>
                <div className={cn("num font-semibold", inv.balance > 0 && "text-destructive")}>{money(inv.balance)}</div>
              </div>
            </div>
            <Link to={`/customers/${inv.customer.id}`} className="mt-4 block rounded-lg border px-3 py-2 text-sm hover:border-gold/60">
              <div className="font-medium">{inv.customer.name}</div>
              <div className="text-xs text-muted-foreground">{inv.customer.mobile} · view ledger</div>
            </Link>
            {can("manager") && !cancelled && (
              <div className="mt-4 grid gap-2">
                {returnable && (
                  <Button variant="outline" onClick={() => setReturnOpen(true)}><Undo2 /> Process return</Button>
                )}
                {canCancel && (
                  <Button variant="destructive" onClick={() => setCancelOpen(true)}><Ban /> Cancel invoice</Button>
                )}
              </div>
            )}
          </Panel>

          <Panel>
            <div className="border-b px-4 py-3 font-heading font-semibold">Payments</div>
            {!payments.length ? (
              <EmptyState icon={Wallet} title="No payments yet" className="py-8" />
            ) : (
              <ul className="divide-y">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div>
                      <MethodBadge method={p.method} />
                      <div className="text-xs text-muted-foreground">
                        {p.paymentNumber} · {date(p.paidAt)}
                        {p.reference && ` · ${p.reference}`}
                      </div>
                    </div>
                    <span className="num font-medium">{money(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {returns.length > 0 && (
            <Panel>
              <div className="border-b px-4 py-3 font-heading font-semibold">Returns</div>
              <ul className="divide-y">
                {returns.map((r) => (
                  <li key={r.id} className="px-4 py-3 text-sm">
                    <div className="flex justify-between">
                      <span className="font-medium">{r.returnNumber}</span>
                      <span className="num">{money(r.totalAmount)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {date(r.createdAt)} · {titleCase(r.reason)} · refunded {money(r.refundedAmount)}
                    </div>
                    <div className="mt-1 text-xs">{r.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {cancelled && (
            <Panel><EmptyState icon={ReceiptText} title="This invoice was cancelled" description="Stock was returned to the shelves." className="py-8" /></Panel>
          )}
        </div>
      </div>

      <PaymentDialog invoice={inv} open={payOpen} onOpenChange={setPayOpen} />
      <ReturnDialog invoice={inv} open={returnOpen} onOpenChange={setReturnOpen} />
      <Confirm
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={`Cancel ${inv.invoiceNumber}?`}
        description="The items go back into stock and the bill is removed from the customer's ledger. This can't be undone."
        confirmLabel="Cancel invoice"
        destructive
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate()}
      />
    </>
  );
}
