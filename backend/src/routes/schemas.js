import { z } from 'zod';
import { ROLES } from '../models/User.js';
import { PAYMENT_METHODS } from '../models/Invoice.js';
import { ADJUSTMENT_REASONS } from '../models/StockAdjustment.js';
import { RETURN_REASONS, REFUND_METHODS } from '../models/SalesReturn.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'must be a valid id');
const text = (max = 200) => z.string().trim().max(max);
const optText = (max = 500) => z.string().trim().max(max).optional().default('');
const money = z.number().finite().min(0);
const mobile = z.string().trim().regex(/^[6-9]\d{9}$/, 'must be a 10-digit Indian mobile number');
const optEmail = z.union([z.literal(''), z.email('must be a valid email')]).optional().default('');
const optGstin = z
  .union([z.literal(''), z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'must be a valid 15-character GSTIN')])
  .optional()
  .default('');
const dateStr = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'must be a valid date');

export const loginSchema = z.object({
  identifier: text(100).min(1, 'is required'),
  password: z.string().min(1, 'is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'must be at least 8 characters'),
});

export const userCreateSchema = z.object({
  name: text(80).min(2),
  username: text(40).min(3).regex(/^[a-z0-9._]+$/i, 'may only contain letters, numbers, dot and underscore'),
  email: z.email(),
  password: z.string().min(8, 'must be at least 8 characters'),
  role: z.enum(ROLES),
});

export const userUpdateSchema = z.object({
  name: text(80).min(2).optional(),
  email: z.email().optional(),
  role: z.enum(ROLES).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, 'must be at least 8 characters').optional(),
});

export const customerSchema = z.object({
  name: text(100).min(2, 'must be at least 2 characters'),
  mobile,
  email: optEmail,
  address: optText(300),
  city: optText(60),
  gstin: optGstin,
  notes: optText(500),
});

export const productSchema = z.object({
  name: text(120).min(2),
  sku: text(40).min(2).regex(/^[A-Za-z0-9-]+$/, 'may only contain letters, numbers and dashes'),
  barcode: optText(40),
  category: text(60).min(1),
  brand: optText(60),
  description: optText(1000),
  price: money,
  costPrice: money.optional().default(0),
  taxRate: z.number().refine((n) => [0, 5, 12, 18, 28].includes(n), 'must be a GST slab (0, 5, 12, 18 or 28)'),
  hsnCode: optText(10),
  stock: z.number().int().min(0).optional().default(0),
  reorderLevel: z.number().int().min(0).optional().default(5),
  unit: text(10).optional().default('pcs'),
  imageUrl: z.union([z.literal(''), z.url()]).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

export const supplierSchema = z.object({
  name: text(120).min(2),
  contactPerson: optText(80),
  phone: text(20).min(6, 'is required'),
  email: optEmail,
  address: optText(300),
  city: optText(60),
  gstin: optGstin,
  paymentTermsDays: z.number().int().min(0).max(365).optional().default(30),
  isActive: z.boolean().optional().default(true),
  notes: optText(500),
});

export const invoiceSchema = z.object({
  customerId: objectId,
  invoiceDate: dateStr.optional(),
  dueDate: dateStr.optional(),
  taxType: z.enum(['intra', 'inter']).optional().default('intra'),
  notes: optText(500),
  items: z
    .array(
      z.object({
        productId: objectId,
        quantity: z.number().int().min(1, 'must be at least 1'),
        unitPrice: money.optional(),
        discount: money.optional().default(0),
      }),
    )
    .min(1, 'add at least one item'),
  payment: z
    .object({ amount: money, method: z.enum(PAYMENT_METHODS), reference: optText(80) })
    .optional(),
});

export const paymentSchema = z.object({
  invoiceId: objectId,
  amount: z.number().positive('must be greater than zero'),
  method: z.enum(PAYMENT_METHODS),
  reference: optText(80),
  paidAt: dateStr.optional(),
  notes: optText(300),
});

export const purchaseOrderSchema = z.object({
  supplierId: objectId,
  expectedDate: dateStr.optional(),
  taxTotal: money.optional().default(0),
  notes: optText(500),
  items: z
    .array(z.object({ productId: objectId, quantity: z.number().int().min(1), unitCost: money }))
    .min(1, 'add at least one item'),
});

export const stockAdjustmentSchema = z.object({
  productId: objectId,
  change: z.number().int().refine((n) => n !== 0, 'cannot be zero'),
  reason: z.enum(ADJUSTMENT_REASONS),
  notes: optText(300),
});

export const salesReturnSchema = z.object({
  invoiceId: objectId,
  reason: z.enum(RETURN_REASONS),
  refundMethod: z.enum(REFUND_METHODS),
  notes: optText(300),
  items: z.array(z.object({ lineId: objectId, quantity: z.number().int().min(1) })).min(1, 'select at least one item'),
});

export const settingsSchema = z.object({
  storeName: text(100).min(2).optional(),
  tagline: text(120).optional(),
  address: text(300).optional(),
  phone: text(30).optional(),
  email: z.union([z.literal(''), z.email('must be a valid email')]).optional(),
  gstin: z.union([z.literal(''), z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'must be a valid 15-character GSTIN')]).optional(),
  stateCode: text(2).optional(),
  invoicePrefix: text(6).regex(/^[A-Z]+$/, 'must be capital letters').optional(),
  defaultDueDays: z.number().int().min(0).max(120).optional(),
  invoiceFooter: text(400).optional(),
  loyaltyPointsPerHundred: z.number().min(0).max(10).optional(),
});
