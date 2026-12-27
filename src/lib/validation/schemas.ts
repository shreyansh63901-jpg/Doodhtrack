import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$|^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$|^[6-9]\d{9}$/, 'Enter a valid WhatsApp number'),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  address: z.string().trim().min(5, 'Full delivery address is required'),
  landmark: z.string().trim().min(2, 'Landmark helps doorstep delivery'),
  locality: z.string().trim().min(2, 'Locality is required'),
  deliveryInstructions: z.string().trim().max(300, 'Keep instructions under 300 characters').optional().default(''),
  whatsappOptIn: z.boolean().default(true),
  status: z.enum(['active', 'paused', 'inactive']).default('active'),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required'),
  description: z.string().trim().max(240).optional().default(''),
  unit: z.enum(['litre', '500ml', 'pack']).default('litre'),
  priceRupees: z.coerce
    .number()
    .positive('Price must be greater than zero')
    .max(10000, 'Price seems unusually high'),
  active: z.boolean().default(true),
});

export const subscriptionSchema = z.object({
  customerId: z.string().min(1, 'Select a customer'),
  productId: z.string().min(1, 'Select a product'),
  quantity: z.coerce
    .number()
    .positive('Quantity must be greater than zero')
    .max(50, 'Maximum 50 units per subscription'),
  deliveryTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  deliveryDays: z
    .array(z.enum(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']))
    .min(1, 'Select at least one delivery day'),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  notificationMinutesBefore: z.coerce.number().refine((v) => [5, 10, 15, 30].includes(v), {
    message: 'Choose 5, 10, 15, or 30 minutes',
  }),
});

export const changeRequestSchema = z.object({
  subscriptionId: z.string().nullable().optional(),
  changeType: z.enum([
    'quantity_increase',
    'quantity_decrease',
    'product_change',
    'pause_subscription',
    'resume_subscription',
    'extra_delivery',
    'delivery_dispute',
  ]),
  requestedQuantity: z.coerce.number().positive('Quantity must be positive').optional(),
  requestedProductId: z.string().optional(),
  requestedEffectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  pauseEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  customerNote: z.string().trim().max(400).optional().default(''),
});

export const paymentSchema = z.object({
  customerId: z.string().min(1, 'Select a customer'),
  amountRupees: z.coerce.number().positive('Amount must be greater than zero'),
  method: z.enum(['cash', 'upi', 'bank_transfer']),
  transactionReference: z.string().trim().max(100).optional().default(''),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select payment date'),
  notes: z.string().trim().max(300).optional().default(''),
  autoAllocate: z.boolean().default(true),
});

export const settingsSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required'),
  tagline: z.string().trim().max(120),
  phone: z.string().trim().min(8),
  whatsappNumber: z.string().trim().min(8),
  address: z.string().trim().min(5),
  defaultReminderMinutes: z.coerce.number().refine((v) => [5, 10, 15, 30].includes(v)),
  invoiceNumberPrefix: z.string().trim().min(1).max(12),
  invoiceDueDays: z.coerce.number().int().min(1).max(31),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type SubscriptionInput = z.infer<typeof subscriptionSchema>;
export type ChangeRequestInput = z.infer<typeof changeRequestSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
