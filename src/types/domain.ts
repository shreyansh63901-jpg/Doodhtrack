export type UserRole = 'admin' | 'customer' | 'delivery_staff';

export type CustomerStatus = 'active' | 'paused' | 'inactive';

export type ProductUnit = 'litre' | '500ml' | 'pack';

export type SubscriptionStatus = 'active' | 'paused' | 'ended' | 'superseded';

export type DeliveryStatus =
  | 'scheduled'
  | 'out_for_delivery'
  | 'delivered'
  | 'partial'
  | 'missed'
  | 'customer_skipped'
  | 'cancelled';

export type ChangeRequestType =
  | 'quantity_increase'
  | 'quantity_decrease'
  | 'product_change'
  | 'pause_subscription'
  | 'resume_subscription'
  | 'extra_delivery'
  | 'delivery_dispute';

export type ChangeRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type InvoiceStatus = 'draft' | 'unpaid' | 'partially_paid' | 'paid' | 'overdue';

export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer';

export type PaymentVerificationStatus = 'pending' | 'verified' | 'rejected';

export type NotificationChannel = 'push' | 'whatsapp';

export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'cancelled';

export type ReminderIntervalMinutes = 5 | 10 | 15 | 30;

export type DayOfWeek = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface UserProfile {
  uid: string;
  businessId: string;
  role: UserRole;
  customerId: string | null;
  name: string;
  phone: string;
  email: string;
  isActive: boolean;
  inviteToken?: string;
  createdAt: string; // UTC ISO string
  updatedAt: string;
}

export interface Business {
  id: string;
  name: string;
  tagline: string;
  phone: string;
  whatsappNumber: string;
  address: string;
  locality: string;
  logoUrl: string | null;
  timezone: 'Asia/Kolkata';
  currency: 'INR';
  createdAt: string;
  updatedAt: string;
}

export interface BusinessSettings {
  id: string;
  businessId: string;
  defaultReminderMinutes: ReminderIntervalMinutes;
  workingDeliveryDays: DayOfWeek[];
  invoiceNumberPrefix: string;
  invoiceDueDays: number;
  acceptedPaymentMethods: PaymentMethod[];
  whatsappConfigured: boolean;
  fcmConfigured: boolean;
  maxNotificationRetries: number;
  templates: {
    deliveryReminder: string;
    outForDelivery: string;
    deliveryCompleted: string;
    missedDelivery: string;
    invoiceIssued: string;
    paymentReceived: string;
    requestUpdated: string;
  };
  updatedAt: string;
}

export interface CustomerNotificationPrefs {
  pushEnabled: boolean;
  whatsappEnabled: boolean;
  deliveryReminders: boolean;
  deliveryConfirmations: boolean;
  billingAlerts: boolean;
  requestUpdates: boolean;
}

export interface Customer {
  id: string;
  businessId: string;
  authUid: string | null;
  customerCode: string;
  name: string;
  phone: string;
  whatsappNumber: string;
  email?: string;
  address: string;
  landmark: string;
  locality: string;
  latitude?: number;
  longitude?: number;
  deliveryInstructions: string;
  whatsappOptIn: boolean;
  notificationPrefs: CustomerNotificationPrefs;
  status: CustomerStatus;
  inviteToken?: string;
  inviteSentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  description: string;
  unit: ProductUnit;
  active: boolean;
  currentPricePaise: number; // integer paise
  createdAt: string;
  updatedAt: string;
}

export interface ProductPriceHistory {
  id: string;
  businessId: string;
  productId: string;
  pricePerUnitPaise: number;
  effectiveFrom: string; // YYYY-MM-DD (IST)
  effectiveTo: string | null;
  changedBy: string;
  createdAt: string;
}

export interface Subscription {
  id: string;
  businessId: string;
  customerId: string;
  productId: string;
  quantity: number; // e.g. 0.5, 1, 1.5, 2
  unit: ProductUnit;
  deliveryTime: string; // HH:mm (24h IST), displayed in 12h AM/PM
  deliveryDays: DayOfWeek[];
  pricePerUnitPaise: number; // integer paise snapshot
  effectiveFrom: string; // YYYY-MM-DD (IST)
  effectiveTo: string | null; // inclusive YYYY-MM-DD (IST)
  status: SubscriptionStatus;
  notificationMinutesBefore: ReminderIntervalMinutes;
  previousSubscriptionId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionChange {
  id: string;
  businessId: string;
  customerId: string;
  oldSubscriptionId: string;
  newSubscriptionId: string;
  requestId: string | null;
  changeType: ChangeRequestType;
  previousQuantity: number;
  newQuantity: number;
  effectiveFrom: string;
  actorId: string;
  note: string;
  createdAt: string;
}

export interface CustomerPause {
  id: string;
  businessId: string;
  customerId: string;
  subscriptionId: string | null; // null = all subscriptions paused
  startDate: string; // YYYY-MM-DD (IST)
  endDate: string; // YYYY-MM-DD (IST)
  reason: string;
  approvedBy: string;
  createdAt: string;
}

export interface ChangeRequest {
  id: string;
  businessId: string;
  customerId: string;
  subscriptionId: string | null;
  deliveryId?: string | null;
  changeType: ChangeRequestType;
  oldValue: {
    quantity?: number;
    productId?: string;
    deliveryTime?: string;
    status?: SubscriptionStatus;
  };
  requestedValue: {
    quantity?: number;
    productId?: string;
    deliveryTime?: string;
    pauseStartDate?: string;
    pauseEndDate?: string;
    extraDate?: string;
    disputeReason?: string;
  };
  requestedEffectiveDate: string; // YYYY-MM-DD (IST)
  status: ChangeRequestStatus;
  customerNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  adminNote: string;
  appliedAt: string | null;
  reconciliationRequired?: boolean;
  reconciliationNote?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryRecord {
  id: string; // deterministic: del_{businessId}_{subscriptionId}_{YYYY-MM-DD}
  businessId: string;
  customerId: string;
  subscriptionId: string;
  productId: string;
  deliveryDate: string; // YYYY-MM-DD (IST)
  scheduledAt: string; // UTC ISO string matching IST date + deliveryTime
  scheduledTime: string; // HH:mm IST for quick sorting
  expectedQuantity: number;
  deliveredQuantity: number;
  unit: ProductUnit;
  status: DeliveryStatus;
  pricePerUnitPaise: number; // historical snapshot at delivery/creation time
  totalAmountPaise: number; // integer paise
  deliveredAt: string | null;
  deliveryPersonId: string | null;
  missedReason: string;
  remarks: string;
  needsReconciliation?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryEvent {
  id: string;
  businessId: string;
  deliveryId: string;
  event: string;
  previousStatus: DeliveryStatus | null;
  newStatus: DeliveryStatus;
  actorId: string;
  actorRole: UserRole | 'system';
  source: 'admin_web' | 'customer_portal' | 'scheduler' | 'approval_workflow';
  eventTime: string;
  remarks: string;
}

export interface InvoiceLineItem {
  productId: string;
  productName: string;
  unit: ProductUnit;
  deliveredQuantity: number;
  pricePerUnitPaise: number;
  subtotalPaise: number;
  deliveryCount: number;
  missedCount: number;
  skippedCount: number;
}

export interface InvoiceAdjustment {
  id: string;
  amountPaise: number; // negative for credit note, positive for debit note
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface Invoice {
  id: string; // deterministic: inv_{businessId}_{customerId}_{YYYY-MM}
  businessId: string;
  customerId: string;
  invoiceNumber: string;
  billingPeriod: string; // YYYY-MM
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  items: InvoiceLineItem[];
  previousBalancePaise: number;
  currentChargesPaise: number;
  adjustmentsPaise: number;
  adjustments: InvoiceAdjustment[];
  paymentsAppliedPaise: number;
  totalAmountPaise: number;
  balancePaise: number;
  status: InvoiceStatus;
  issuedAt: string; // last day of billing month display date (ISO)
  dueDate: string; // YYYY-MM-DD
  locked: boolean;
  unresolvedDeliveriesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  businessId: string;
  customerId: string;
  amountPaise: number;
  allocatedAmountPaise: number;
  method: PaymentMethod;
  transactionReference: string;
  paymentDate: string; // YYYY-MM-DD (IST)
  verificationStatus: PaymentVerificationStatus;
  verifiedBy: string | null;
  verifiedAt: string | null;
  receivedBy: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAllocation {
  id: string;
  businessId: string;
  paymentId: string;
  invoiceId: string;
  customerId: string;
  amountPaise: number;
  createdAt: string;
}

export interface NotificationQueueItem {
  id: string;
  businessId: string;
  customerId: string;
  deliveryId: string | null;
  channel: NotificationChannel;
  template: string;
  templateVersion: string;
  title: string;
  body: string;
  scheduledAt: string;
  status: NotificationStatus;
  attempts: number;
  idempotencyKey: string;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationLog {
  id: string;
  businessId: string;
  queueId: string;
  customerId: string;
  channel: NotificationChannel;
  template: string;
  status: 'sent' | 'failed';
  providerResponse: string;
  errorMessage: string | null;
  timestamp: string;
}

export interface Expense {
  id: string;
  businessId: string;
  category: 'feed' | 'fuel' | 'packaging' | 'staff' | 'maintenance' | 'other';
  description: string;
  amountPaise: number;
  expenseDate: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  businessId: string;
  entityType:
    | 'customer'
    | 'product'
    | 'subscription'
    | 'delivery'
    | 'change_request'
    | 'invoice'
    | 'payment'
    | 'notification'
    | 'settings';
  entityId: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface InviteRecord {
  token: string;
  businessId: string;
  customerId: string;
  customerName: string;
  phone: string;
  email: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
}

/** Complete operational state container used by the demo/seed engine & snapshots. */
export interface DoodhTrackDatabase {
  users: UserProfile[];
  businesses: Business[];
  businessSettings: BusinessSettings[];
  customers: Customer[];
  products: Product[];
  productPriceHistory: ProductPriceHistory[];
  subscriptions: Subscription[];
  subscriptionChanges: SubscriptionChange[];
  customerPauses: CustomerPause[];
  changeRequests: ChangeRequest[];
  deliveryRecords: DeliveryRecord[];
  deliveryEvents: DeliveryEvent[];
  invoices: Invoice[];
  payments: Payment[];
  paymentAllocations: PaymentAllocation[];
  notificationQueue: NotificationQueueItem[];
  notificationLogs: NotificationLog[];
  expenses: Expense[];
  auditLogs: AuditLog[];
  invites: InviteRecord[];
}
