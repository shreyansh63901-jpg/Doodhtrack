import {
  addDaysToDateKey,
  calculateLineAmountPaise,
  formatDateDDMMMYYYY,
  formatINR,
  formatLitres,
  formatTime12h,
  getDayOfWeekForDateKey,
  getMonthRange,
  getTodayIST,
  istDateTimeToUtcIso,
} from '@/lib/formatting';
import type {
  AuditLog,
  ChangeRequest,
  DeliveryEvent,
  DeliveryRecord,
  DeliveryStatus,
  DoodhTrackDatabase,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  NotificationQueueItem,
  Payment,
  PaymentAllocation,
  PaymentMethod,
  Subscription,
  UserProfile,
} from '@/types/domain';

export class DomainError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}

export function deterministicDeliveryId(
  businessId: string,
  subscriptionId: string,
  deliveryDate: string
): string {
  return `del_${businessId}_${subscriptionId}_${deliveryDate}`;
}

export function deterministicInvoiceId(
  businessId: string,
  customerId: string,
  billingPeriod: string
): string {
  return `inv_${businessId}_${customerId}_${billingPeriod}`;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const FINALIZED_DELIVERY_STATUSES: ReadonlySet<DeliveryStatus> = new Set([
  'delivered',
  'partial',
  'missed',
  'customer_skipped',
  'cancelled',
]);

export function isDeliveryFinalized(status: DeliveryStatus): boolean {
  return FINALIZED_DELIVERY_STATUSES.has(status);
}

/**
 * Determine whether a subscription is eligible on a given YYYY-MM-DD (IST) date.
 */
export function isSubscriptionEligibleOnDate(
  db: DoodhTrackDatabase,
  sub: Subscription,
  dateKey: string
): boolean {
  if (sub.status !== 'active' && sub.status !== 'superseded') return false;
  // Superseded versions remain eligible for their historical effective window!
  if (sub.effectiveFrom > dateKey) return false;
  if (sub.effectiveTo && sub.effectiveTo < dateKey) return false;

  const customer = db.customers.find((c) => c.id === sub.customerId && c.businessId === sub.businessId);
  if (!customer || customer.status !== 'active') return false;

  const dayOfWeek = getDayOfWeekForDateKey(dateKey);
  if (!sub.deliveryDays.includes(dayOfWeek)) return false;

  const paused = db.customerPauses.some(
    (p) =>
      p.businessId === sub.businessId &&
      p.customerId === sub.customerId &&
      (p.subscriptionId === null || p.subscriptionId === sub.id) &&
      p.startDate <= dateKey &&
      p.endDate >= dateKey
  );

  return !paused;
}

/**
 * Generate daily delivery records for a date using deterministic IDs.
 * Never duplicates existing records and skips approved pauses.
 */
export function generateDailyDeliveries(
  db: DoodhTrackDatabase,
  businessId: string,
  dateKey: string,
  actorId: string = 'system',
  nowIso: string = new Date().toISOString()
): { created: DeliveryRecord[]; skippedExisting: number; nextDb: DoodhTrackDatabase } {
  const existingIds = new Set(db.deliveryRecords.map((d) => d.id));
  const created: DeliveryRecord[] = [];
  const newEvents: DeliveryEvent[] = [];
  const newQueue: NotificationQueueItem[] = [];
  let skippedExisting = 0;

  const settings = db.businessSettings.find((s) => s.businessId === businessId);
  const subs = db.subscriptions.filter((s) => s.businessId === businessId);

  for (const sub of subs) {
    if (!isSubscriptionEligibleOnDate(db, sub, dateKey)) continue;

    const detId = deterministicDeliveryId(businessId, sub.id, dateKey);
    if (existingIds.has(detId)) {
      skippedExisting += 1;
      continue;
    }

    const scheduledAt = istDateTimeToUtcIso(dateKey, sub.deliveryTime);
    const product = db.products.find((p) => p.id === sub.productId);
    const customer = db.customers.find((c) => c.id === sub.customerId);
    const pricePaise = sub.pricePerUnitPaise || product?.currentPricePaise || 0;

    const record: DeliveryRecord = {
      id: detId,
      businessId,
      customerId: sub.customerId,
      subscriptionId: sub.id,
      productId: sub.productId,
      deliveryDate: dateKey,
      scheduledAt,
      scheduledTime: sub.deliveryTime,
      expectedQuantity: sub.quantity,
      deliveredQuantity: 0,
      unit: sub.unit,
      status: 'scheduled',
      pricePerUnitPaise: pricePaise,
      totalAmountPaise: 0, // Charged only upon actual delivery
      deliveredAt: null,
      deliveryPersonId: null,
      missedReason: '',
      remarks: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    created.push(record);
    existingIds.add(detId);

    newEvents.push({
      id: makeId('devt'),
      businessId,
      deliveryId: detId,
      event: 'delivery_generated',
      previousStatus: null,
      newStatus: 'scheduled',
      actorId,
      actorRole: actorId === 'system' ? 'system' : 'admin',
      source: actorId === 'system' ? 'scheduler' : 'admin_web',
      eventTime: nowIso,
      remarks: `Scheduled ${formatLitres(sub.quantity)} for ${formatDateDDMMMYYYY(dateKey)} at ${formatTime12h(sub.deliveryTime)}`,
    });

    // Queue reminder using honest wording: "Your delivery is scheduled for..."
    if (customer && customer.notificationPrefs.deliveryReminders) {
      const reminderMinutes = sub.notificationMinutesBefore || settings?.defaultReminderMinutes || 15;
      const reminderAt = new Date(new Date(scheduledAt).getTime() - reminderMinutes * 60 * 1000).toISOString();
      const idempKey = `reminder_${detId}`;
      const productName = product?.name ?? 'Milk';
      if (customer.notificationPrefs.pushEnabled) {
        newQueue.push({
          id: makeId('ntf'),
          businessId,
          customerId: customer.id,
          deliveryId: detId,
          channel: 'push',
          template: 'delivery_reminder',
          templateVersion: 'v1',
          title: `Upcoming ${productName} delivery`,
          body: `Your delivery is scheduled for ${formatTime12h(sub.deliveryTime)} (${formatLitres(sub.quantity)} ${productName}).`,
          scheduledAt: reminderAt,
          status: 'pending',
          attempts: 0,
          idempotencyKey: `${idempKey}_push`,
          errorMessage: null,
          sentAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
      if (customer.whatsappOptIn && customer.notificationPrefs.whatsappEnabled) {
        newQueue.push({
          id: makeId('ntf'),
          businessId,
          customerId: customer.id,
          deliveryId: detId,
          channel: 'whatsapp',
          template: 'delivery_reminder_v1',
          templateVersion: 'v1',
          title: `Scheduled Delivery Reminder`,
          body: `Hi ${customer.name.split(' ')[0]}, your delivery is scheduled for ${formatTime12h(sub.deliveryTime)} today (${formatLitres(sub.quantity)} ${productName}).`,
          scheduledAt: reminderAt,
          status: 'pending',
          attempts: 0,
          idempotencyKey: `${idempKey}_whatsapp`,
          errorMessage: null,
          sentAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  }

  return {
    created,
    skippedExisting,
    nextDb: {
      ...db,
      deliveryRecords: [...db.deliveryRecords, ...created],
      deliveryEvents: [...db.deliveryEvents, ...newEvents],
      notificationQueue: [...db.notificationQueue, ...newQueue],
    },
  };
}

/**
 * Update a delivery record's status with strict billing & audit integrity.
 */
export function updateDeliveryStatus(
  db: DoodhTrackDatabase,
  params: {
    deliveryId: string;
    newStatus: DeliveryStatus;
    deliveredQuantity?: number;
    missedReason?: string;
    remarks?: string;
    actor: UserProfile;
    nowIso?: string;
    allowOverrideFinalized?: boolean;
  }
): { delivery: DeliveryRecord; nextDb: DoodhTrackDatabase } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const idx = db.deliveryRecords.findIndex((d) => d.id === params.deliveryId);
  if (idx === -1) {
    throw new DomainError('DELIVERY_NOT_FOUND', 'Delivery record not found.');
  }

  const existing = db.deliveryRecords[idx];
  if (existing.businessId !== params.actor.businessId) {
    throw new DomainError('UNAUTHORIZED_BUSINESS', 'You cannot modify deliveries from another business.');
  }

  if (params.newStatus === 'missed' && (!params.missedReason || !params.missedReason.trim())) {
    throw new DomainError('REASON_REQUIRED', 'A reason is required when marking a delivery as missed.');
  }

  // Prevent accidental silent overwrite of already finalized records unless explicitly flagged.
  if (isDeliveryFinalized(existing.status) && !params.allowOverrideFinalized) {
    throw new DomainError(
      'DELIVERY_ALREADY_FINALIZED',
      `Delivery is already finalized as "${existing.status}". Use explicit reconciliation to modify it.`
    );
  }

  let actualQty = existing.deliveredQuantity;
  let totalAmountPaise = 0;

  if (params.newStatus === 'delivered') {
    actualQty = params.deliveredQuantity ?? existing.expectedQuantity;
    if (actualQty <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'Delivered quantity must be greater than zero.');
    }
    totalAmountPaise = calculateLineAmountPaise(actualQty, existing.pricePerUnitPaise);
  } else if (params.newStatus === 'partial') {
    actualQty = params.deliveredQuantity ?? 0;
    if (actualQty <= 0 || actualQty >= existing.expectedQuantity) {
      throw new DomainError(
        'INVALID_PARTIAL_QUANTITY',
        'Partial delivery quantity must be greater than 0 and less than expected quantity.'
      );
    }
    totalAmountPaise = calculateLineAmountPaise(actualQty, existing.pricePerUnitPaise);
  } else if (
    params.newStatus === 'missed' ||
    params.newStatus === 'customer_skipped' ||
    params.newStatus === 'cancelled'
  ) {
    actualQty = 0;
    totalAmountPaise = 0; // Never charge for supplier-missed, skipped, or cancelled deliveries
  } else {
    actualQty = 0;
    totalAmountPaise = 0;
  }

  const updated: DeliveryRecord = {
    ...existing,
    status: params.newStatus,
    deliveredQuantity: actualQty,
    totalAmountPaise,
    deliveredAt:
      params.newStatus === 'delivered' || params.newStatus === 'partial' ? nowIso : existing.deliveredAt,
    deliveryPersonId: params.actor.uid,
    missedReason: params.newStatus === 'missed' ? (params.missedReason ?? '').trim() : existing.missedReason,
    remarks: params.remarks !== undefined ? params.remarks.trim() : existing.remarks,
    needsReconciliation: false,
    updatedAt: nowIso,
  };

  const deliveryRecords = [...db.deliveryRecords];
  deliveryRecords[idx] = updated;

  const event: DeliveryEvent = {
    id: makeId('devt'),
    businessId: existing.businessId,
    deliveryId: existing.id,
    event: `status_changed_to_${params.newStatus}`,
    previousStatus: existing.status,
    newStatus: params.newStatus,
    actorId: params.actor.uid,
    actorRole: params.actor.role,
    source: 'admin_web',
    eventTime: nowIso,
    remarks:
      params.newStatus === 'missed'
        ? updated.missedReason
        : params.remarks?.trim() || `Marked ${params.newStatus.replace(/_/g, ' ')}`,
  };

  const audit: AuditLog = {
    id: makeId('aud'),
    businessId: existing.businessId,
    entityType: 'delivery',
    entityId: existing.id,
    action: `delivery.${params.newStatus}`,
    actorId: params.actor.uid,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    summary: `Updated delivery (${formatDateDDMMMYYYY(existing.deliveryDate)}) from ${existing.status} to ${params.newStatus}${actualQty > 0 ? ` (${formatLitres(actualQty)}, ${formatINR(totalAmountPaise)})` : ''}`,
    createdAt: nowIso,
  };

  // Cancel pending reminders if delivery is cancelled/skipped/missed/delivered
  let notificationQueue = db.notificationQueue.map((item) => {
    if (
      item.deliveryId === existing.id &&
      item.template.startsWith('delivery_reminder') &&
      item.status === 'pending' &&
      (params.newStatus === 'cancelled' ||
        params.newStatus === 'customer_skipped' ||
        params.newStatus === 'missed' ||
        params.newStatus === 'delivered' ||
        params.newStatus === 'partial')
    ) {
      return { ...item, status: 'cancelled' as const, updatedAt: nowIso };
    }
    return item;
  });

  // Queue event-accurate notification
  const customer = db.customers.find((c) => c.id === existing.customerId);
  const product = db.products.find((p) => p.id === existing.productId);
  const productName = product?.name ?? 'Milk';
  if (customer) {
    let notifTitle = '';
    let notifBody = '';
    let notifTemplate = '';

    if (params.newStatus === 'out_for_delivery') {
      notifTemplate = 'out_for_delivery';
      notifTitle = `${productName} is on the way`;
      notifBody = `Your delivery is on the way (${formatLitres(existing.expectedQuantity)} ${productName}).`;
    } else if (params.newStatus === 'delivered' && customer.notificationPrefs.deliveryConfirmations) {
      notifTemplate = 'delivery_completed';
      notifTitle = `${productName} delivered`;
      notifBody = `Delivered ${formatLitres(actualQty)} ${productName} for ${formatDateDDMMMYYYY(existing.deliveryDate)}.`;
    } else if (params.newStatus === 'partial' && customer.notificationPrefs.deliveryConfirmations) {
      notifTemplate = 'partial_delivery';
      notifTitle = `Partial ${productName} delivery`;
      notifBody = `Delivered ${formatLitres(actualQty)} of ${formatLitres(existing.expectedQuantity)} ${productName}. You are charged only for ${formatLitres(actualQty)}.`;
    } else if (params.newStatus === 'missed') {
      notifTemplate = 'missed_delivery';
      notifTitle = `Delivery missed`;
      notifBody = `Today's ${productName} delivery was missed (${updated.missedReason}). You will not be charged.`;
    }

    if (notifTemplate) {
      const idempKey = `${notifTemplate}_${existing.id}_${nowIso.slice(0, 13)}`;
      if (!notificationQueue.some((n) => n.idempotencyKey === `${idempKey}_push`) && customer.notificationPrefs.pushEnabled) {
        notificationQueue = [
          ...notificationQueue,
          {
            id: makeId('ntf'),
            businessId: existing.businessId,
            customerId: customer.id,
            deliveryId: existing.id,
            channel: 'push',
            template: notifTemplate,
            templateVersion: 'v1',
            title: notifTitle,
            body: notifBody,
            scheduledAt: nowIso,
            status: 'pending',
            attempts: 0,
            idempotencyKey: `${idempKey}_push`,
            errorMessage: null,
            sentAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ];
      }
      if (
        customer.whatsappOptIn &&
        customer.notificationPrefs.whatsappEnabled &&
        !notificationQueue.some((n) => n.idempotencyKey === `${idempKey}_whatsapp`)
      ) {
        notificationQueue = [
          ...notificationQueue,
          {
            id: makeId('ntf'),
            businessId: existing.businessId,
            customerId: customer.id,
            deliveryId: existing.id,
            channel: 'whatsapp',
            template: `${notifTemplate}_v1`,
            templateVersion: 'v1',
            title: notifTitle,
            body: notifBody,
            scheduledAt: nowIso,
            status: 'pending',
            attempts: 0,
            idempotencyKey: `${idempKey}_whatsapp`,
            errorMessage: null,
            sentAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ];
      }
    }
  }

  return {
    delivery: updated,
    nextDb: {
      ...db,
      deliveryRecords,
      deliveryEvents: [...db.deliveryEvents, event],
      auditLogs: [audit, ...db.auditLogs],
      notificationQueue,
    },
  };
}

/**
 * CRITICAL BUSINESS WORKFLOW: Approve a Customer Change Request.
 * Implements all 19 rules including Rahul Sharma's 10 Dec 2026 quantity change:
 * - Preserves old subscription version (sets effectiveTo = effectiveFrom - 1 day)
 * - Creates new version linked via previousSubscriptionId
 * - Updates only eligible future `scheduled` deliveries
 * - Never mutates finalized deliveries or issued invoices
 * - Flags in-progress (`out_for_delivery`) or retroactive past-date requests for explicit reconciliation
 * - Strictly idempotent against duplicate approvals
 */
export interface ApproveRequestResult {
  request: ChangeRequest;
  oldSubscription?: Subscription;
  newSubscription?: Subscription;
  updatedDeliveriesCount: number;
  flaggedReconciliationCount: number;
  notificationQueued: boolean;
  notificationError?: string;
  nextDb: DoodhTrackDatabase;
}

export function approveChangeRequest(
  db: DoodhTrackDatabase,
  params: {
    requestId: string;
    actor: UserProfile;
    adminNote?: string;
    allowRetroactiveReconciliation?: boolean;
    nowIso?: string;
    simulateNotificationFailure?: boolean;
    simulateTransactionFailure?: boolean;
  }
): ApproveRequestResult {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const todayIST = getTodayIST(new Date(nowIso));

  if (params.actor.role !== 'admin' || !params.actor.isActive) {
    throw new DomainError('UNAUTHORIZED', 'Only an authorized admin can approve change requests.');
  }

  const reqIdx = db.changeRequests.findIndex((r) => r.id === params.requestId);
  if (reqIdx === -1) {
    throw new DomainError('REQUEST_NOT_FOUND', 'Change request not found.');
  }

  const request = db.changeRequests[reqIdx];

  // 1. Verify request is still pending (prevents duplicate approval / double-click).
  if (request.status === 'approved') {
    throw new DomainError(
      'DUPLICATE_APPROVAL',
      'This request has already been approved. Duplicate subscription versions were prevented.'
    );
  }
  if (request.status !== 'pending') {
    throw new DomainError('INVALID_STATUS', `Cannot approve a request with status "${request.status}".`);
  }

  // Idempotency guard against duplicate version creation via requestId key
  const idempKey = `approve_${request.id}`;
  if (db.subscriptionChanges.some((sc) => sc.requestId === request.id)) {
    throw new DomainError('DUPLICATE_APPROVAL', 'Subscription change for this request already exists.');
  }

  // 2. Verify business isolation
  if (request.businessId !== params.actor.businessId) {
    throw new DomainError('CROSS_BUSINESS_DENIED', 'Customer request belongs to a different business.');
  }

  const customer = db.customers.find((c) => c.id === request.customerId && c.businessId === request.businessId);
  if (!customer) {
    throw new DomainError('CUSTOMER_NOT_FOUND', 'Associated customer record was not found.');
  }

  // Validate effective date format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(request.requestedEffectiveDate)) {
    throw new DomainError('INVALID_EFFECTIVE_DATE', 'Effective date must be in YYYY-MM-DD format.');
  }

  // Reject impossible dates before subscription even started (even before retroactive check).
  if (
    request.subscriptionId &&
    (request.changeType === 'quantity_increase' ||
      request.changeType === 'quantity_decrease' ||
      request.changeType === 'product_change')
  ) {
    const targetSub = db.subscriptions.find(
      (s) => s.id === request.subscriptionId && s.businessId === request.businessId
    );
    if (targetSub && request.requestedEffectiveDate < targetSub.effectiveFrom) {
      throw new DomainError(
        'INVALID_EFFECTIVE_DATE',
        `Effective date cannot be earlier than the current subscription start (${formatDateDDMMMYYYY(targetSub.effectiveFrom)}).`
      );
    }
  }

  // Check if retroactive relative to system date
  const isRetroactive = request.requestedEffectiveDate < todayIST;
  if (isRetroactive && !params.allowRetroactiveReconciliation) {
    throw new DomainError(
      'RETROACTIVE_RECONCILIATION_REQUIRED',
      `Effective date (${formatDateDDMMMYYYY(request.requestedEffectiveDate)}) is in the past relative to today (${formatDateDDMMMYYYY(todayIST)}). Confirm explicit admin reconciliation before approving — finalized records will never be silently overwritten.`
    );
  }

  if (params.simulateTransactionFailure) {
    throw new DomainError('TRANSACTION_FAILED', 'Simulated transaction failure — no records were modified.');
  }

  const subscriptions = [...db.subscriptions];
  const subscriptionChanges = [...db.subscriptionChanges];
  const customerPauses = [...db.customerPauses];
  let deliveryRecords = [...db.deliveryRecords];
  const deliveryEvents = [...db.deliveryEvents];
  let oldSubscription: Subscription | undefined;
  let newSubscription: Subscription | undefined;
  let updatedDeliveriesCount = 0;
  let flaggedReconciliationCount = 0;
  let reconciliationRequired = false;
  const reconciliationNotes: string[] = [];

  // Handle pause subscription request
  if (request.changeType === 'pause_subscription') {
    const startDate = request.requestedValue.pauseStartDate ?? request.requestedEffectiveDate;
    const endDate = request.requestedValue.pauseEndDate ?? startDate;
    if (endDate < startDate) {
      throw new DomainError('INVALID_DATE_RANGE', 'Pause end date cannot be before start date.');
    }
    customerPauses.push({
      id: makeId('pause'),
      businessId: request.businessId,
      customerId: customer.id,
      subscriptionId: request.subscriptionId,
      startDate,
      endDate,
      reason: request.customerNote || 'Customer requested pause',
      approvedBy: params.actor.uid,
      createdAt: nowIso,
    });
    // Cancel only future scheduled deliveries inside pause window
    deliveryRecords = deliveryRecords.map((del) => {
      if (
        del.customerId === customer.id &&
        (request.subscriptionId === null || del.subscriptionId === request.subscriptionId) &&
        del.deliveryDate >= startDate &&
        del.deliveryDate <= endDate
      ) {
        if (del.status === 'scheduled') {
          updatedDeliveriesCount += 1;
          return { ...del, status: 'customer_skipped' as const, totalAmountPaise: 0, updatedAt: nowIso };
        }
        if (del.status === 'out_for_delivery') {
          flaggedReconciliationCount += 1;
          reconciliationRequired = true;
          return { ...del, needsReconciliation: true, updatedAt: nowIso };
        }
      }
      return del;
    });
  } else if (
    request.changeType === 'quantity_increase' ||
    request.changeType === 'quantity_decrease' ||
    request.changeType === 'product_change'
  ) {
    // 3. Verify old subscription version
    if (!request.subscriptionId) {
      throw new DomainError('SUBSCRIPTION_REQUIRED', 'Subscription reference is required.');
    }
    const subIdx = subscriptions.findIndex(
      (s) => s.id === request.subscriptionId && s.businessId === request.businessId
    );
    if (subIdx === -1) {
      throw new DomainError('SUBSCRIPTION_NOT_FOUND', 'Target subscription version was not found.');
    }
    oldSubscription = subscriptions[subIdx];
    if (oldSubscription.customerId !== customer.id) {
      throw new DomainError('SUBSCRIPTION_MISMATCH', 'Subscription does not belong to this customer.');
    }
    if (oldSubscription.status !== 'active') {
      throw new DomainError(
        'SUBSCRIPTION_NOT_ACTIVE',
        `Subscription version v${oldSubscription.version} is "${oldSubscription.status}" and cannot be replaced.`
      );
    }

    // 4. Verify positive quantity
    const newQuantity = request.requestedValue.quantity ?? oldSubscription.quantity;
    if (typeof newQuantity !== 'number' || Number.isNaN(newQuantity) || newQuantity <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'Requested quantity must be a positive number.');
    }

    const newProductId = request.requestedValue.productId ?? oldSubscription.productId;
    const newProduct = db.products.find((p) => p.id === newProductId && p.businessId === request.businessId);
    const newPricePaise =
      newProductId !== oldSubscription.productId && newProduct
        ? newProduct.currentPricePaise
        : oldSubscription.pricePerUnitPaise;

    // 5. Verify effective date >= old effectiveFrom
    if (request.requestedEffectiveDate < oldSubscription.effectiveFrom) {
      throw new DomainError(
        'INVALID_EFFECTIVE_DATE',
        `Effective date cannot be earlier than the current subscription start (${formatDateDDMMMYYYY(oldSubscription.effectiveFrom)}).`
      );
    }

    // 7 & 8. Preserve old subscription version; set effectiveTo to day BEFORE effectiveFrom
    const prevEffectiveTo = addDaysToDateKey(request.requestedEffectiveDate, -1);
    const updatedOldSub: Subscription = {
      ...oldSubscription,
      effectiveTo: prevEffectiveTo,
      status: 'superseded',
      updatedAt: nowIso,
    };
    subscriptions[subIdx] = updatedOldSub;
    oldSubscription = updatedOldSub;

    // 9, 10, 11. Create new subscription version linked via previousSubscriptionId
    const newSubId = `sub_${request.id.slice(-6)}_${Date.now().toString(36)}`;
    newSubscription = {
      ...oldSubscription,
      id: newSubId,
      productId: newProductId,
      quantity: newQuantity,
      pricePerUnitPaise: newPricePaise,
      effectiveFrom: request.requestedEffectiveDate,
      effectiveTo: null,
      status: 'active',
      previousSubscriptionId: oldSubscription.id,
      version: oldSubscription.version + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    subscriptions.push(newSubscription);

    subscriptionChanges.push({
      id: makeId('subchg'),
      businessId: request.businessId,
      customerId: customer.id,
      oldSubscriptionId: oldSubscription.id,
      newSubscriptionId: newSubscription.id,
      requestId: request.id,
      changeType: request.changeType,
      previousQuantity: oldSubscription.quantity,
      newQuantity: newSubscription.quantity,
      effectiveFrom: request.requestedEffectiveDate,
      actorId: params.actor.uid,
      note: params.adminNote?.trim() || request.customerNote || 'Approved customer request',
      createdAt: nowIso,
    });

    // 15 & 16. Update ONLY eligible future `scheduled` deliveries on/after effective date.
    // NEVER touch finalized (delivered/partial/missed/skipped/cancelled) records.
    // Flag `out_for_delivery` records for manual reconciliation.
    deliveryRecords = deliveryRecords.map((del) => {
      if (
        del.businessId === request.businessId &&
        del.customerId === customer.id &&
        del.subscriptionId === oldSubscription!.id &&
        del.deliveryDate >= request.requestedEffectiveDate
      ) {
        if (del.status === 'scheduled' && !isRetroactive) {
          updatedDeliveriesCount += 1;
          deliveryEvents.push({
            id: makeId('devt'),
            businessId: del.businessId,
            deliveryId: del.id,
            event: 'subscription_change_applied',
            previousStatus: del.status,
            newStatus: del.status,
            actorId: params.actor.uid,
            actorRole: 'admin',
            source: 'approval_workflow',
            eventTime: nowIso,
            remarks: `Updated scheduled quantity from ${formatLitres(del.expectedQuantity)} to ${formatLitres(newQuantity)}`,
          });
          return {
            ...del,
            subscriptionId: newSubscription!.id,
            productId: newProductId,
            expectedQuantity: newQuantity,
            pricePerUnitPaise: newPricePaise,
            updatedAt: nowIso,
          };
        }
        if (del.status === 'scheduled' && isRetroactive) {
          updatedDeliveriesCount += 1;
          return {
            ...del,
            subscriptionId: newSubscription!.id,
            productId: newProductId,
            expectedQuantity: newQuantity,
            pricePerUnitPaise: newPricePaise,
            updatedAt: nowIso,
          };
        }
        if (del.status === 'out_for_delivery') {
          flaggedReconciliationCount += 1;
          reconciliationRequired = true;
          reconciliationNotes.push(
            `${formatDateDDMMMYYYY(del.deliveryDate)} delivery is already out for delivery — manual reconciliation needed.`
          );
          return {
            ...del,
            needsReconciliation: true,
            updatedAt: nowIso,
          };
        }
        // Finalized deliveries (delivered, partial, missed, customer_skipped, cancelled) stay UNTOUCHED
        if (isDeliveryFinalized(del.status)) {
          reconciliationRequired = true;
          reconciliationNotes.push(
            `${formatDateDDMMMYYYY(del.deliveryDate)} was already finalized (${del.status}, ${formatLitres(del.deliveredQuantity || del.expectedQuantity)}) and preserved unchanged.`
          );
        }
      }
      return del;
    });

    // 17. Check issued invoices covering effective date — never rewrite issued invoices.
    const affectedMonth = request.requestedEffectiveDate.slice(0, 7);
    const issuedInvoice = db.invoices.find(
      (inv) =>
        inv.businessId === request.businessId &&
        inv.customerId === customer.id &&
        inv.billingPeriod === affectedMonth &&
        inv.locked
    );
    if (issuedInvoice) {
      reconciliationRequired = true;
      reconciliationNotes.push(
        `Invoice ${issuedInvoice.invoiceNumber} is locked and was NOT rewritten. Use an adjustment/credit note if billing corrections are needed.`
      );
    }
  } else if (request.changeType === 'extra_delivery') {
    const product = db.products.find(
      (p) => p.id === (request.requestedValue.productId ?? '') && p.businessId === request.businessId
    );
    const qty = request.requestedValue.quantity ?? 1;
    if (!product || qty <= 0) {
      throw new DomainError('INVALID_REQUEST', 'Select a valid product and positive quantity for extra delivery.');
    }
    const extraId = `del_extra_${request.id}`;
    if (!deliveryRecords.some((d) => d.id === extraId)) {
      deliveryRecords.push({
        id: extraId,
        businessId: request.businessId,
        customerId: customer.id,
        subscriptionId: request.subscriptionId ?? 'extra',
        productId: product.id,
        deliveryDate: request.requestedEffectiveDate,
        scheduledAt: istDateTimeToUtcIso(request.requestedEffectiveDate, request.requestedValue.deliveryTime ?? '06:30'),
        scheduledTime: request.requestedValue.deliveryTime ?? '06:30',
        expectedQuantity: qty,
        deliveredQuantity: 0,
        unit: product.unit,
        status: 'scheduled',
        pricePerUnitPaise: product.currentPricePaise,
        totalAmountPaise: 0,
        deliveredAt: null,
        deliveryPersonId: null,
        missedReason: '',
        remarks: `Extra delivery approved (${request.customerNote || 'customer request'})`,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      updatedDeliveriesCount = 1;
    }
  }

  // 12 & 13. Mark request approved
  const approvedRequest: ChangeRequest = {
    ...request,
    status: 'approved',
    reviewedBy: params.actor.uid,
    reviewedAt: nowIso,
    adminNote: params.adminNote?.trim() ?? '',
    appliedAt: nowIso,
    reconciliationRequired,
    reconciliationNote: reconciliationNotes.join(' '),
    idempotencyKey: idempKey,
    updatedAt: nowIso,
  };

  const changeRequests = [...db.changeRequests];
  changeRequests[reqIdx] = approvedRequest;

  // 14. Create audit event
  const audit: AuditLog = {
    id: makeId('aud'),
    businessId: request.businessId,
    entityType: 'change_request',
    entityId: request.id,
    action: 'change_request.approved',
    actorId: params.actor.uid,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    summary: newSubscription
      ? `Approved ${customer.name}'s request: ${formatLitres(oldSubscription?.quantity ?? 0)} → ${formatLitres(newSubscription.quantity)} effective ${formatDateDDMMMYYYY(request.requestedEffectiveDate)} (v${oldSubscription?.version} preserved, v${newSubscription.version} created)`
      : `Approved ${customer.name}'s ${request.changeType.replace(/_/g, ' ')} request`,
    createdAt: nowIso,
  };

  // 18. Post-commit notification (failure MUST NOT roll back approved transaction)
  let notificationQueue = [...db.notificationQueue];
  let notificationQueued = false;
  let notificationError: string | undefined;

  if (params.simulateNotificationFailure) {
    notificationError = 'Simulated notification gateway error — approval succeeded and was committed.';
    notificationQueue.push({
      id: makeId('ntf'),
      businessId: request.businessId,
      customerId: customer.id,
      deliveryId: null,
      channel: 'whatsapp',
      template: 'subscription_change_approved_v1',
      templateVersion: 'v1',
      title: 'Request Approved',
      body: `Your change request effective ${formatDateDDMMMYYYY(request.requestedEffectiveDate)} has been approved.`,
      scheduledAt: nowIso,
      status: 'failed',
      attempts: 1,
      idempotencyKey: `notif_req_approved_${request.id}`,
      errorMessage: notificationError,
      sentAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } else {
    notificationQueued = true;
    const body = newSubscription
      ? `Your request for ${formatLitres(newSubscription.quantity)} daily effective ${formatDateDDMMMYYYY(request.requestedEffectiveDate)} has been approved.`
      : `Your ${request.changeType.replace(/_/g, ' ')} request effective ${formatDateDDMMMYYYY(request.requestedEffectiveDate)} has been approved.`;
    if (customer.notificationPrefs.pushEnabled) {
      notificationQueue.push({
        id: makeId('ntf'),
        businessId: request.businessId,
        customerId: customer.id,
        deliveryId: null,
        channel: 'push',
        template: 'subscription_change_approved',
        templateVersion: 'v1',
        title: 'Change request approved',
        body,
        scheduledAt: nowIso,
        status: 'pending',
        attempts: 0,
        idempotencyKey: `notif_req_approved_${request.id}_push`,
        errorMessage: null,
        sentAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    if (customer.whatsappOptIn && customer.notificationPrefs.whatsappEnabled) {
      notificationQueue.push({
        id: makeId('ntf'),
        businessId: request.businessId,
        customerId: customer.id,
        deliveryId: null,
        channel: 'whatsapp',
        template: 'subscription_change_approved_v1',
        templateVersion: 'v1',
        title: 'Change request approved',
        body,
        scheduledAt: nowIso,
        status: 'pending',
        attempts: 0,
        idempotencyKey: `notif_req_approved_${request.id}_whatsapp`,
        errorMessage: null,
        sentAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return {
    request: approvedRequest,
    oldSubscription,
    newSubscription,
    updatedDeliveriesCount,
    flaggedReconciliationCount,
    notificationQueued,
    notificationError,
    nextDb: {
      ...db,
      subscriptions,
      subscriptionChanges,
      customerPauses,
      deliveryRecords,
      deliveryEvents,
      changeRequests,
      notificationQueue,
      auditLogs: [audit, ...db.auditLogs],
    },
  };
}

export function rejectChangeRequest(
  db: DoodhTrackDatabase,
  params: {
    requestId: string;
    actor: UserProfile;
    adminNote?: string;
    nowIso?: string;
  }
): { request: ChangeRequest; nextDb: DoodhTrackDatabase } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const idx = db.changeRequests.findIndex((r) => r.id === params.requestId);
  if (idx === -1) throw new DomainError('REQUEST_NOT_FOUND', 'Change request not found.');
  const existing = db.changeRequests[idx];
  if (existing.businessId !== params.actor.businessId) {
    throw new DomainError('CROSS_BUSINESS_DENIED', 'Request belongs to another business.');
  }
  if (existing.status !== 'pending') {
    throw new DomainError('INVALID_STATUS', `Request is already ${existing.status}.`);
  }

  const updated: ChangeRequest = {
    ...existing,
    status: 'rejected',
    reviewedBy: params.actor.uid,
    reviewedAt: nowIso,
    adminNote: params.adminNote?.trim() ?? '',
    updatedAt: nowIso,
  };
  const changeRequests = [...db.changeRequests];
  changeRequests[idx] = updated;

  const customer = db.customers.find((c) => c.id === existing.customerId);
  const notificationQueue = [...db.notificationQueue];
  if (customer && customer.notificationPrefs.requestUpdates) {
    notificationQueue.push({
      id: makeId('ntf'),
      businessId: existing.businessId,
      customerId: customer.id,
      deliveryId: null,
      channel: 'push',
      template: 'subscription_change_rejected',
      templateVersion: 'v1',
      title: 'Change request declined',
      body: `Your request for ${formatDateDDMMMYYYY(existing.requestedEffectiveDate)} was declined.${updated.adminNote ? ` Reason: ${updated.adminNote}` : ''}`,
      scheduledAt: nowIso,
      status: 'pending',
      attempts: 0,
      idempotencyKey: `notif_req_rejected_${existing.id}`,
      errorMessage: null,
      sentAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const audit: AuditLog = {
    id: makeId('aud'),
    businessId: existing.businessId,
    entityType: 'change_request',
    entityId: existing.id,
    action: 'change_request.rejected',
    actorId: params.actor.uid,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    summary: `Rejected ${customer?.name ?? 'customer'}'s ${existing.changeType.replace(/_/g, ' ')} request`,
    createdAt: nowIso,
  };

  return {
    request: updated,
    nextDb: {
      ...db,
      changeRequests,
      notificationQueue,
      auditLogs: [audit, ...db.auditLogs],
    },
  };
}

/**
 * Preview or finalize a monthly invoice strictly from ACTUAL delivered quantities
 * using each delivery record's saved historical pricePerUnitPaise.
 */
export function buildMonthlyInvoicePreview(
  db: DoodhTrackDatabase,
  businessId: string,
  customerId: string,
  billingPeriod: string // YYYY-MM
): {
  items: InvoiceLineItem[];
  currentChargesPaise: number;
  previousBalancePaise: number;
  totalAmountPaise: number;
  unresolvedDeliveries: DeliveryRecord[];
  periodStart: string;
  periodEnd: string;
} {
  const { start, end } = getMonthRange(billingPeriod);
  const deliveries = db.deliveryRecords.filter(
    (d) =>
      d.businessId === businessId &&
      d.customerId === customerId &&
      d.deliveryDate >= start &&
      d.deliveryDate <= end
  );

  const unresolvedDeliveries = deliveries.filter(
    (d) => d.status === 'scheduled' || d.status === 'out_for_delivery' || d.needsReconciliation
  );

  // Group by productId + historical pricePerUnitPaise so mid-month price changes keep exact line items.
  const lineMap = new Map<string, InvoiceLineItem>();

  for (const d of deliveries) {
    const product = db.products.find((p) => p.id === d.productId);
    const key = `${d.productId}__${d.pricePerUnitPaise}`;
    const existing = lineMap.get(key) ?? {
      productId: d.productId,
      productName: product?.name ?? 'Milk',
      unit: d.unit,
      deliveredQuantity: 0,
      pricePerUnitPaise: d.pricePerUnitPaise,
      subtotalPaise: 0,
      deliveryCount: 0,
      missedCount: 0,
      skippedCount: 0,
    };

    if (d.status === 'delivered' || d.status === 'partial') {
      existing.deliveredQuantity = Math.round((existing.deliveredQuantity + d.deliveredQuantity) * 1000) / 1000;
      existing.subtotalPaise += calculateLineAmountPaise(d.deliveredQuantity, d.pricePerUnitPaise);
      existing.deliveryCount += 1;
    } else if (d.status === 'missed') {
      existing.missedCount += 1;
    } else if (d.status === 'customer_skipped') {
      existing.skippedCount += 1;
    }

    lineMap.set(key, existing);
  }

  const items = Array.from(lineMap.values()).filter(
    (item) => item.deliveredQuantity > 0 || item.missedCount > 0 || item.skippedCount > 0
  );
  const currentChargesPaise = items.reduce((sum, item) => sum + item.subtotalPaise, 0);

  // Previous unpaid balance carried forward from strictly earlier months
  const previousBalancePaise = db.invoices
    .filter(
      (inv) =>
        inv.businessId === businessId &&
        inv.customerId === customerId &&
        inv.billingPeriod < billingPeriod &&
        inv.balancePaise > 0
    )
    .reduce((sum, inv) => sum + inv.balancePaise, 0);

  return {
    items,
    currentChargesPaise,
    previousBalancePaise,
    totalAmountPaise: currentChargesPaise + previousBalancePaise,
    unresolvedDeliveries,
    periodStart: start,
    periodEnd: end,
  };
}

export function generateMonthlyInvoice(
  db: DoodhTrackDatabase,
  params: {
    businessId: string;
    customerId: string;
    billingPeriod: string;
    actor: UserProfile;
    allowWithUnresolved?: boolean;
    nowIso?: string;
  }
): { invoice: Invoice; nextDb: DoodhTrackDatabase } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const detId = deterministicInvoiceId(params.businessId, params.customerId, params.billingPeriod);

  if (db.invoices.some((i) => i.id === detId)) {
    throw new DomainError(
      'DUPLICATE_INVOICE',
      `An invoice already exists for ${params.billingPeriod}. Duplicate invoices are prevented.`
    );
  }

  const preview = buildMonthlyInvoicePreview(db, params.businessId, params.customerId, params.billingPeriod);
  if (preview.unresolvedDeliveries.length > 0 && !params.allowWithUnresolved) {
    throw new DomainError(
      'UNRESOLVED_DELIVERIES',
      `There are ${preview.unresolvedDeliveries.length} unresolved deliveries in ${params.billingPeriod}. Review them before issuing the invoice.`
    );
  }

  const settings = db.businessSettings.find((s) => s.businessId === params.businessId);
  const prefix = settings?.invoiceNumberPrefix ?? 'DT';
  const seqNum = db.invoices.filter((i) => i.billingPeriod === params.billingPeriod).length + 1;
  const invoiceNumber = `${prefix}-${params.billingPeriod.replace('-', '')}-${String(seqNum).padStart(3, '0')}`;
  const dueDate = addDaysToDateKey(preview.periodEnd, settings?.invoiceDueDays ?? 7);

  const status: InvoiceStatus = preview.totalAmountPaise === 0 ? 'paid' : 'unpaid';

  const invoice: Invoice = {
    id: detId,
    businessId: params.businessId,
    customerId: params.customerId,
    invoiceNumber,
    billingPeriod: params.billingPeriod,
    periodStart: preview.periodStart,
    periodEnd: preview.periodEnd,
    items: preview.items,
    previousBalancePaise: preview.previousBalancePaise,
    currentChargesPaise: preview.currentChargesPaise,
    adjustmentsPaise: 0,
    adjustments: [],
    paymentsAppliedPaise: 0,
    totalAmountPaise: preview.totalAmountPaise,
    balancePaise: preview.totalAmountPaise,
    status,
    issuedAt: istDateTimeToUtcIso(preview.periodEnd, '23:59'),
    dueDate,
    locked: true, // Issued invoices are locked immediately
    unresolvedDeliveriesCount: preview.unresolvedDeliveries.length,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const customer = db.customers.find((c) => c.id === params.customerId);
  const audit: AuditLog = {
    id: makeId('aud'),
    businessId: params.businessId,
    entityType: 'invoice',
    entityId: invoice.id,
    action: 'invoice.issued',
    actorId: params.actor.uid,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    summary: `Issued locked invoice ${invoiceNumber} for ${customer?.name ?? params.customerId} — ${formatINR(invoice.totalAmountPaise)}`,
    createdAt: nowIso,
  };

  const notificationQueue = [...db.notificationQueue];
  if (customer && customer.notificationPrefs.billingAlerts) {
    notificationQueue.push({
      id: makeId('ntf'),
      businessId: params.businessId,
      customerId: customer.id,
      deliveryId: null,
      channel: 'push',
      template: 'new_monthly_invoice',
      templateVersion: 'v1',
      title: `Bill ready: ${invoiceNumber}`,
      body: `Your ${params.billingPeriod} milk bill is ${formatINR(invoice.totalAmountPaise)}. Due ${formatDateDDMMMYYYY(dueDate)}.`,
      scheduledAt: nowIso,
      status: 'pending',
      attempts: 0,
      idempotencyKey: `invoice_issued_${invoice.id}_push`,
      errorMessage: null,
      sentAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  return {
    invoice,
    nextDb: {
      ...db,
      invoices: [invoice, ...db.invoices],
      notificationQueue,
      auditLogs: [audit, ...db.auditLogs],
    },
  };
}

/**
 * Record a payment and optionally auto-allocate to oldest unpaid invoices.
 * Customer-submitted UPI claims remain `pending` verification until verified by admin.
 */
export function recordPayment(
  db: DoodhTrackDatabase,
  params: {
    businessId: string;
    customerId: string;
    amountPaise: number;
    method: PaymentMethod;
    transactionReference?: string;
    paymentDate: string;
    notes?: string;
    actor: UserProfile;
    autoAllocate?: boolean;
    nowIso?: string;
  }
): { payment: Payment; allocations: PaymentAllocation[]; nextDb: DoodhTrackDatabase } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  if (params.amountPaise <= 0 || !Number.isInteger(params.amountPaise)) {
    throw new DomainError('INVALID_AMOUNT', 'Payment amount must be a positive integer in paise.');
  }

  const isAdminActor = params.actor.role === 'admin' && params.actor.businessId === params.businessId;
  const isCustomerClaim = params.actor.role === 'customer' && params.actor.customerId === params.customerId;

  if (!isAdminActor && !isCustomerClaim) {
    throw new DomainError('UNAUTHORIZED', 'You do not have permission to record this payment.');
  }

  // Customer UPI claims MUST stay pending until owner verifies.
  const verificationStatus = isAdminActor ? 'verified' : 'pending';

  let payment: Payment = {
    id: makeId('pay'),
    businessId: params.businessId,
    customerId: params.customerId,
    amountPaise: params.amountPaise,
    allocatedAmountPaise: 0,
    method: params.method,
    transactionReference: (params.transactionReference ?? '').trim(),
    paymentDate: params.paymentDate,
    verificationStatus,
    verifiedBy: isAdminActor ? params.actor.uid : null,
    verifiedAt: isAdminActor ? nowIso : null,
    receivedBy: params.actor.uid,
    notes: (params.notes ?? '').trim(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let nextDb: DoodhTrackDatabase = {
    ...db,
    payments: [payment, ...db.payments],
  };

  const allocations: PaymentAllocation[] = [];

  if (verificationStatus === 'verified' && (params.autoAllocate ?? true)) {
    let remaining = payment.amountPaise;
    const unpaidInvoices = nextDb.invoices
      .filter(
        (i) =>
          i.businessId === params.businessId &&
          i.customerId === params.customerId &&
          i.balancePaise > 0
      )
      .sort((a, b) => a.billingPeriod.localeCompare(b.billingPeriod));

    for (const inv of unpaidInvoices) {
      if (remaining <= 0) break;
      const allocAmount = Math.min(remaining, inv.balancePaise);
      const res = allocatePaymentToInvoice(nextDb, {
        paymentId: payment.id,
        invoiceId: inv.id,
        amountPaise: allocAmount,
        actor: params.actor,
        nowIso,
      });
      nextDb = res.nextDb;
      allocations.push(res.allocation);
      payment = nextDb.payments.find((p) => p.id === payment.id)!;
      remaining -= allocAmount;
    }
  }

  const customer = nextDb.customers.find((c) => c.id === params.customerId);
  const audit: AuditLog = {
    id: makeId('aud'),
    businessId: params.businessId,
    entityType: 'payment',
    entityId: payment.id,
    action: verificationStatus === 'verified' ? 'payment.recorded' : 'payment.upi_claim_submitted',
    actorId: params.actor.uid,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    summary:
      verificationStatus === 'verified'
        ? `Recorded ${payment.method.toUpperCase()} payment of ${formatINR(payment.amountPaise)} from ${customer?.name ?? params.customerId}`
        : `Customer ${customer?.name ?? ''} submitted UPI claim of ${formatINR(payment.amountPaise)} (pending verification)`,
    createdAt: nowIso,
  };

  nextDb = { ...nextDb, auditLogs: [audit, ...nextDb.auditLogs] };
  return { payment, allocations, nextDb };
}

export function allocatePaymentToInvoice(
  db: DoodhTrackDatabase,
  params: {
    paymentId: string;
    invoiceId: string;
    amountPaise: number;
    actor: UserProfile;
    nowIso?: string;
  }
): { allocation: PaymentAllocation; invoice: Invoice; nextDb: DoodhTrackDatabase } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const payIdx = db.payments.findIndex((p) => p.id === params.paymentId);
  const invIdx = db.invoices.findIndex((i) => i.id === params.invoiceId);

  if (payIdx === -1) throw new DomainError('PAYMENT_NOT_FOUND', 'Payment not found.');
  if (invIdx === -1) throw new DomainError('INVOICE_NOT_FOUND', 'Invoice not found.');

  const payment = db.payments[payIdx];
  const invoice = db.invoices[invIdx];

  if (payment.verificationStatus !== 'verified') {
    throw new DomainError('PAYMENT_NOT_VERIFIED', 'Verify the payment before allocating it to an invoice.');
  }
  if (payment.customerId !== invoice.customerId || payment.businessId !== invoice.businessId) {
    throw new DomainError('MISMATCH', 'Payment and invoice must belong to the same customer and business.');
  }

  const unallocated = payment.amountPaise - payment.allocatedAmountPaise;
  if (params.amountPaise <= 0 || params.amountPaise > unallocated) {
    throw new DomainError(
      'ALLOCATION_EXCEEDS_AVAILABLE',
      `Allocation (${formatINR(params.amountPaise)}) exceeds unallocated payment amount (${formatINR(unallocated)}).`
    );
  }
  if (params.amountPaise > invoice.balancePaise) {
    throw new DomainError(
      'ALLOCATION_EXCEEDS_INVOICE',
      `Allocation (${formatINR(params.amountPaise)}) exceeds invoice remaining balance (${formatINR(invoice.balancePaise)}).`
    );
  }

  const allocation: PaymentAllocation = {
    id: makeId('alloc'),
    businessId: payment.businessId,
    paymentId: payment.id,
    invoiceId: invoice.id,
    customerId: payment.customerId,
    amountPaise: params.amountPaise,
    createdAt: nowIso,
  };

  const updatedPayment: Payment = {
    ...payment,
    allocatedAmountPaise: payment.allocatedAmountPaise + params.amountPaise,
    updatedAt: nowIso,
  };

  const newBalance = invoice.balancePaise - params.amountPaise;
  const newStatus: InvoiceStatus = newBalance === 0 ? 'paid' : 'partially_paid';

  const updatedInvoice: Invoice = {
    ...invoice,
    paymentsAppliedPaise: invoice.paymentsAppliedPaise + params.amountPaise,
    balancePaise: newBalance,
    status: newStatus,
    updatedAt: nowIso,
  };

  const payments = [...db.payments];
  payments[payIdx] = updatedPayment;
  const invoices = [...db.invoices];
  invoices[invIdx] = updatedInvoice;

  return {
    allocation,
    invoice: updatedInvoice,
    nextDb: {
      ...db,
      payments,
      invoices,
      paymentAllocations: [allocation, ...db.paymentAllocations],
    },
  };
}

export function verifyPayment(
  db: DoodhTrackDatabase,
  params: {
    paymentId: string;
    approve: boolean;
    actor: UserProfile;
    autoAllocate?: boolean;
    nowIso?: string;
  }
): { payment: Payment; nextDb: DoodhTrackDatabase } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const idx = db.payments.findIndex((p) => p.id === params.paymentId);
  if (idx === -1) throw new DomainError('PAYMENT_NOT_FOUND', 'Payment not found.');
  const existing = db.payments[idx];
  if (params.actor.role !== 'admin' || params.actor.businessId !== existing.businessId) {
    throw new DomainError('UNAUTHORIZED', 'Only an admin can verify payments.');
  }

  let updated: Payment = {
    ...existing,
    verificationStatus: params.approve ? 'verified' : 'rejected',
    verifiedBy: params.actor.uid,
    verifiedAt: nowIso,
    updatedAt: nowIso,
  };
  const payments = [...db.payments];
  payments[idx] = updated;
  let nextDb: DoodhTrackDatabase = { ...db, payments };

  if (params.approve && (params.autoAllocate ?? true)) {
    let remaining = updated.amountPaise - updated.allocatedAmountPaise;
    const unpaid = nextDb.invoices
      .filter((i) => i.customerId === updated.customerId && i.balancePaise > 0)
      .sort((a, b) => a.billingPeriod.localeCompare(b.billingPeriod));
    for (const inv of unpaid) {
      if (remaining <= 0) break;
      const amt = Math.min(remaining, inv.balancePaise);
      const res = allocatePaymentToInvoice(nextDb, {
        paymentId: updated.id,
        invoiceId: inv.id,
        amountPaise: amt,
        actor: params.actor,
        nowIso,
      });
      nextDb = res.nextDb;
      updated = nextDb.payments.find((p) => p.id === updated.id)!;
      remaining -= amt;
    }
  }

  const audit: AuditLog = {
    id: makeId('aud'),
    businessId: existing.businessId,
    entityType: 'payment',
    entityId: existing.id,
    action: params.approve ? 'payment.verified' : 'payment.rejected',
    actorId: params.actor.uid,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    summary: `${params.approve ? 'Verified' : 'Rejected'} ${existing.method.toUpperCase()} claim of ${formatINR(existing.amountPaise)}`,
    createdAt: nowIso,
  };

  return { payment: updated, nextDb: { ...nextDb, auditLogs: [audit, ...nextDb.auditLogs] } };
}
