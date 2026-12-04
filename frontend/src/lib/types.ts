export type Role = "admin" | "manager" | "cashier";
export type PaymentMethod = "cash" | "upi" | "card" | "bank";
export type InvoiceStatus = "unpaid" | "partial" | "paid" | "cancelled";

export interface User {
  id: string;
  name: string;
  username: string;
  email?: string;
  role: Role;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  address?: string;
  city?: string;
  gstin?: string;
  totalBilled: number;
  totalPaid: number;
  outstanding?: number;
  loyaltyPoints: number;
  notes?: string;
  createdAt?: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  category: string;
  brand?: string;
  description?: string;
  price: number;
  costPrice: number;
  taxRate: number;
  hsnCode?: string;
  stock: number;
  reorderLevel: number;
  unit: string;
  imageUrl?: string;
  isActive: boolean;
  isLowStock?: boolean;
}

export interface InvoiceLine {
  id: string;
  product: string;
  name: string;
  sku: string;
  hsnCode?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
  taxableValue: number;
  taxAmount: number;
  lineTotal: number;
  returnedQty: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  customer: Customer;
  items: InvoiceLine[];
  taxType: "intra" | "inter";
  subtotal: number;
  discountTotal: number;
  taxableTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  taxTotal: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  amountReturned: number;
  balance: number;
  status: InvoiceStatus;
  isOverdue: boolean;
  notes?: string;
  createdBy?: { name: string };
  createdAt?: string;
}

export interface Payment {
  id: string;
  paymentNumber: string;
  invoice: { id: string; invoiceNumber: string; grandTotal?: number };
  customer: { id: string; name: string; mobile: string };
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: string;
  notes?: string;
  receivedBy?: { name: string };
}

export interface SalesReturn {
  id: string;
  returnNumber: string;
  invoice: { id: string; invoiceNumber: string };
  customer: { id: string; name: string; mobile: string };
  items: { id: string; lineId: string; name: string; quantity: number; amount: number }[];
  reason: string;
  refundMethod: string;
  totalAmount: number;
  refundedAmount: number;
  notes?: string;
  processedBy?: { name: string };
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  gstin?: string;
  paymentTermsDays: number;
  isActive: boolean;
  notes?: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplier: Supplier;
  orderDate: string;
  expectedDate?: string;
  receivedAt?: string;
  items: { id: string; product: string; name: string; sku: string; quantity: number; unitCost: number; lineTotal: number }[];
  subtotal: number;
  taxTotal: number;
  total: number;
  status: "pending" | "received" | "cancelled";
  notes?: string;
  createdBy?: { name: string };
}

export interface StockAdjustment {
  id: string;
  adjustmentNumber: string;
  product: { id: string; name: string; sku: string } | string;
  productName: string;
  change: number;
  previousStock: number;
  newStock: number;
  reason: string;
  notes?: string;
  adjustedBy?: { name: string };
  createdAt: string;
}

export interface Activity {
  id: string;
  userName: string;
  action: string;
  entity: string;
  entityId?: string;
  message: string;
  createdAt: string;
}

export interface Settings {
  storeName: string;
  tagline?: string;
  address?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  stateCode?: string;
  invoicePrefix: string;
  defaultDueDays: number;
  invoiceFooter?: string;
  loyaltyPointsPerHundred: number;
  currencySymbol?: string;
}
