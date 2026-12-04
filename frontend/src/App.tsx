import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { lazy, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { AppLayout } from "@/components/app/layout";
import { EmptyState } from "@/components/app/states";
import { ShieldAlert } from "lucide-react";
import LoginPage from "@/pages/login";
const DashboardPage = lazy(() => import("@/pages/dashboard"));
const PosPage = lazy(() => import("@/pages/pos"));
const InvoicesPage = lazy(() => import("@/pages/invoices"));
const InvoiceDetailPage = lazy(() => import("@/pages/invoice-detail"));
const PaymentsPage = lazy(() => import("@/pages/payments"));
const ReturnsPage = lazy(() => import("@/pages/returns"));
const CustomersPage = lazy(() => import("@/pages/customers"));
const CustomerDetailPage = lazy(() => import("@/pages/customer-detail"));
const ProductsPage = lazy(() => import("@/pages/products"));
const StockPage = lazy(() => import("@/pages/stock"));
const PurchaseOrdersPage = lazy(() => import("@/pages/purchase-orders"));
const PurchaseOrderNewPage = lazy(() => import("@/pages/purchase-order-new"));
const PurchaseOrderDetailPage = lazy(() => import("@/pages/purchase-order-detail"));
const SuppliersPage = lazy(() => import("@/pages/suppliers"));
const ReportsPage = lazy(() => import("@/pages/reports"));
const ActivityPage = lazy(() => import("@/pages/activity"));
const StaffPage = lazy(() => import("@/pages/staff"));
const SettingsPage = lazy(() => import("@/pages/settings"));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading)
    return (
      <div className="grid min-h-svh place-items-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

function Guard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(...roles))
    return (
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this page"
        description="Ask a manager or the store admin if you need it."
        className="py-24"
      />
    );
  return <>{children}</>;
}

const M: Role[] = ["manager"];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="pos" element={<PosPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="invoices/:id" element={<InvoiceDetailPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="returns" element={<Guard roles={M}><ReturnsPage /></Guard>} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerDetailPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="stock" element={<Guard roles={M}><StockPage /></Guard>} />
        <Route path="purchase-orders" element={<Guard roles={M}><PurchaseOrdersPage /></Guard>} />
        <Route path="purchase-orders/new" element={<Guard roles={M}><PurchaseOrderNewPage /></Guard>} />
        <Route path="purchase-orders/:id" element={<Guard roles={M}><PurchaseOrderDetailPage /></Guard>} />
        <Route path="suppliers" element={<Guard roles={M}><SuppliersPage /></Guard>} />
        <Route path="reports" element={<Guard roles={M}><ReportsPage /></Guard>} />
        <Route path="activity" element={<Guard roles={M}><ActivityPage /></Guard>} />
        <Route path="staff" element={<Guard roles={["admin"]}><StaffPage /></Guard>} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<EmptyState icon={ShieldAlert} title="Page not found" description="That address doesn't match any page." className="py-24" />} />
      </Route>
    </Routes>
  );
}
