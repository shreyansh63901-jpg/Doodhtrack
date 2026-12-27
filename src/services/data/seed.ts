import {
  addDaysToDateKey,
  calculateLineAmountPaise,
  getTodayIST,
  istDateTimeToUtcIso,
} from '@/lib/formatting';
import { deterministicDeliveryId, deterministicInvoiceId } from '@/services/domain/engine';
import type {
  DayOfWeek,
  DeliveryRecord,
  DoodhTrackDatabase,
  Invoice,
  Payment,
  PaymentAllocation,
  Subscription,
} from '@/types/domain';

const ALL_DAYS: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAYS: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
export const DEMO_BUSINESS_ID = 'biz_greenleaf';

/**
 * Isolated Demo / Seed dataset clearly labeled when credentials are absent.
 * Contains realistic Indian dairy operations including the exact Rahul Sharma
 * 10 Dec 2026 quantity change request scenario (Cow Milk 1L → 2L).
 */
export function createDemoSeedDatabase(referenceDate: Date = new Date('2026-12-26T05:00:00Z')): DoodhTrackDatabase {
  const today = getTodayIST(referenceDate); // 2026-12-26
  const nowIso = referenceDate.toISOString();

  const defaultPrefs = {
    pushEnabled: true,
    whatsappEnabled: true,
    deliveryReminders: true,
    deliveryConfirmations: true,
    billingAlerts: true,
    requestUpdates: true,
  };

  const customers = [
    {
      id: 'cust_rahul',
      businessId: DEMO_BUSINESS_ID,
      authUid: 'usr_rahul',
      customerCode: 'DT-101',
      name: 'Rahul Sharma',
      phone: '+91 98450 11223',
      whatsappNumber: '+91 98450 11223',
      email: 'rahul.sharma@example.in',
      address: 'Flat 302, Banyan Residency, 12th Main',
      landmark: 'Near ESI Hospital Signal',
      locality: 'Indiranagar',
      latitude: 12.9784,
      longitude: 77.6408,
      deliveryInstructions: 'Leave in steel milk bag hanging on door hook. Ring bell once.',
      whatsappOptIn: true,
      notificationPrefs: defaultPrefs,
      status: 'active' as const,
      createdAt: '2026-06-10T04:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'cust_priya',
      businessId: DEMO_BUSINESS_ID,
      authUid: 'usr_priya',
      customerCode: 'DT-102',
      name: 'Priya Nair',
      phone: '+91 98801 44556',
      whatsappNumber: '+91 98801 44556',
      email: 'priya.nair@example.in',
      address: '14, Palm Grove Villa, 6th Cross',
      landmark: 'Opposite Defence Colony Park',
      locality: 'Defence Colony',
      latitude: 12.9762,
      longitude: 77.6435,
      deliveryInstructions: 'Hand over at gate if open; otherwise keep on shoe rack.',
      whatsappOptIn: true,
      notificationPrefs: defaultPrefs,
      status: 'active' as const,
      createdAt: '2026-07-02T04:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'cust_vikram',
      businessId: DEMO_BUSINESS_ID,
      authUid: null,
      customerCode: 'DT-103',
      name: 'Vikram Mehta',
      phone: '+91 99002 77889',
      whatsappNumber: '+91 99002 77889',
      email: 'vikram.mehta@example.in',
      address: '208, Magnolia Heights, HAL 2nd Stage',
      landmark: 'Behind BDA Complex',
      locality: 'HAL 2nd Stage',
      deliveryInstructions: 'Do not ring bell before 7 AM.',
      whatsappOptIn: true,
      notificationPrefs: { ...defaultPrefs, pushEnabled: false },
      status: 'active' as const,
      createdAt: '2026-05-15T04:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'cust_ananya',
      businessId: DEMO_BUSINESS_ID,
      authUid: null,
      customerCode: 'DT-104',
      name: 'Ananya Iyer',
      phone: '+91 97410 33442',
      whatsappNumber: '+91 97410 33442',
      email: 'ananya.iyer@example.in',
      address: '89, 4th B Cross, Koramangala 3rd Block',
      landmark: 'Near St. John’s Back Gate',
      locality: 'Koramangala',
      deliveryInstructions: 'Keep inside blue insulated box next to pillar.',
      whatsappOptIn: true,
      notificationPrefs: defaultPrefs,
      status: 'active' as const,
      createdAt: '2026-08-01T04:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'cust_suresh',
      businessId: DEMO_BUSINESS_ID,
      authUid: null,
      customerCode: 'DT-105',
      name: 'Suresh Kulkarni',
      phone: '+91 98452 99001',
      whatsappNumber: '+91 98452 99001',
      email: 'suresh.k@example.in',
      address: 'House 7, Teachers Colony, 1st Main',
      landmark: 'Beside Ganesh Temple',
      locality: 'Domlur',
      deliveryInstructions: 'Watchman collects at ground floor desk.',
      whatsappOptIn: false,
      notificationPrefs: { ...defaultPrefs, whatsappEnabled: false },
      status: 'active' as const,
      createdAt: '2026-04-20T04:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'cust_deepa',
      businessId: DEMO_BUSINESS_ID,
      authUid: null,
      customerCode: 'DT-106',
      name: 'Deepa Joshi',
      phone: '+91 96111 22334',
      whatsappNumber: '+91 96111 22334',
      email: 'deepa.joshi@example.in',
      address: 'B-104, Cauvery Enclave, Cambridge Layout',
      landmark: 'Near Ulsoor Metro',
      locality: 'Ulsoor',
      deliveryInstructions: 'Knock softly on inner grille.',
      whatsappOptIn: true,
      notificationPrefs: defaultPrefs,
      status: 'active' as const,
      createdAt: '2026-09-12T04:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'cust_karthik',
      businessId: DEMO_BUSINESS_ID,
      authUid: null,
      customerCode: 'DT-107',
      name: 'Karthik Reddy',
      phone: '+91 98860 55443',
      whatsappNumber: '+91 98860 55443',
      email: 'karthik.r@example.in',
      address: '51, 80 Feet Road, Near CMH Junction',
      landmark: 'Above Nandini Medicals',
      locality: 'Indiranagar',
      deliveryInstructions: 'Use side staircase to 1st floor.',
      whatsappOptIn: true,
      notificationPrefs: defaultPrefs,
      status: 'paused' as const,
      createdAt: '2026-06-25T04:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'cust_meera',
      businessId: DEMO_BUSINESS_ID,
      authUid: null,
      customerCode: 'DT-108',
      name: 'Meera Deshmukh',
      phone: '+91 97399 66778',
      whatsappNumber: '+91 97399 66778',
      email: 'meera.d@example.in',
      address: 'Flat 101, Peepal Tree Apartments',
      landmark: 'Opposite New Horizon School',
      locality: 'Domlur',
      deliveryInstructions: 'Leave with security if out of station.',
      whatsappOptIn: true,
      notificationPrefs: defaultPrefs,
      status: 'active' as const,
      createdAt: '2026-07-19T04:00:00Z',
      updatedAt: nowIso,
    },
  ];

  const products = [
    {
      id: 'prod_cow',
      businessId: DEMO_BUSINESS_ID,
      name: 'Cow Milk',
      description: 'Fresh A2 farm cow milk, unhomogenized, chilled before doorstep delivery.',
      unit: 'litre' as const,
      active: true,
      currentPricePaise: 6000, // ₹60 / L
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: nowIso,
    },
    {
      id: 'prod_buffalo',
      businessId: DEMO_BUSINESS_ID,
      name: 'Buffalo Milk',
      description: 'Rich full-cream buffalo milk, ideal for curd, paneer, and malai.',
      unit: 'litre' as const,
      active: true,
      currentPricePaise: 7500, // ₹75 / L
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: nowIso,
    },
  ];

  const productPriceHistory = [
    {
      id: 'ph_cow_1',
      businessId: DEMO_BUSINESS_ID,
      productId: 'prod_cow',
      pricePerUnitPaise: 5600,
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-06-30',
      changedBy: 'usr_admin',
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'ph_cow_2',
      businessId: DEMO_BUSINESS_ID,
      productId: 'prod_cow',
      pricePerUnitPaise: 6000,
      effectiveFrom: '2026-07-01',
      effectiveTo: null,
      changedBy: 'usr_admin',
      createdAt: '2026-06-28T06:00:00Z',
    },
    {
      id: 'ph_buf_1',
      businessId: DEMO_BUSINESS_ID,
      productId: 'prod_buffalo',
      pricePerUnitPaise: 7500,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      changedBy: 'usr_admin',
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];

  const subscriptions: Subscription[] = [
    {
      id: 'sub_rahul_cow_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_rahul',
      productId: 'prod_cow',
      quantity: 1,
      unit: 'litre',
      deliveryTime: '06:30',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 6000,
      effectiveFrom: '2026-07-01',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 15,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-06-10T04:00:00Z',
      updatedAt: '2026-07-01T00:00:00Z',
    },
    {
      id: 'sub_rahul_buf_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_rahul',
      productId: 'prod_buffalo',
      quantity: 1,
      unit: 'litre',
      deliveryTime: '07:00',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 7500,
      effectiveFrom: '2026-07-01',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 15,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-06-10T04:00:00Z',
      updatedAt: '2026-07-01T00:00:00Z',
    },
    {
      id: 'sub_priya_cow_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_priya',
      productId: 'prod_cow',
      quantity: 1,
      unit: 'litre',
      deliveryTime: '06:15',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 6000,
      effectiveFrom: '2026-07-02',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 15,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-07-02T04:00:00Z',
      updatedAt: '2026-07-02T04:00:00Z',
    },
    {
      id: 'sub_vikram_buf_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_vikram',
      productId: 'prod_buffalo',
      quantity: 1.5,
      unit: 'litre',
      deliveryTime: '07:15',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 7500,
      effectiveFrom: '2026-07-01',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 30,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-05-15T04:00:00Z',
      updatedAt: '2026-07-01T00:00:00Z',
    },
    {
      id: 'sub_ananya_cow_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_ananya',
      productId: 'prod_cow',
      quantity: 2,
      unit: 'litre',
      deliveryTime: '06:00',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 6000,
      effectiveFrom: '2026-08-01',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 15,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-08-01T04:00:00Z',
      updatedAt: '2026-08-01T04:00:00Z',
    },
    {
      id: 'sub_suresh_buf_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_suresh',
      productId: 'prod_buffalo',
      quantity: 1,
      unit: 'litre',
      deliveryTime: '06:45',
      deliveryDays: WEEKDAYS,
      pricePerUnitPaise: 7500,
      effectiveFrom: '2026-07-01',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 10,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-04-20T04:00:00Z',
      updatedAt: '2026-07-01T00:00:00Z',
    },
    {
      id: 'sub_deepa_cow_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_deepa',
      productId: 'prod_cow',
      quantity: 1,
      unit: 'litre',
      deliveryTime: '07:30',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 6000,
      effectiveFrom: '2026-09-12',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 15,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-09-12T04:00:00Z',
      updatedAt: '2026-09-12T04:00:00Z',
    },
    {
      id: 'sub_karthik_cow_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_karthik',
      productId: 'prod_cow',
      quantity: 1,
      unit: 'litre',
      deliveryTime: '07:45',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 6000,
      effectiveFrom: '2026-07-01',
      effectiveTo: null,
      status: 'paused',
      notificationMinutesBefore: 15,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-06-25T04:00:00Z',
      updatedAt: '2026-12-20T12:00:00Z',
    },
    {
      id: 'sub_meera_buf_v1',
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_meera',
      productId: 'prod_buffalo',
      quantity: 1,
      unit: 'litre',
      deliveryTime: '08:00',
      deliveryDays: ALL_DAYS,
      pricePerUnitPaise: 7500,
      effectiveFrom: '2026-07-19',
      effectiveTo: null,
      status: 'active',
      notificationMinutesBefore: 15,
      previousSubscriptionId: null,
      version: 1,
      createdAt: '2026-07-19T04:00:00Z',
      updatedAt: '2026-07-19T04:00:00Z',
    },
  ];

  // Build historical deliveries across November & December 2026 so billing, reports & history are 100% real computed data.
  const deliveryRecords: DeliveryRecord[] = [];
  const startHistory = '2026-11-01';
  let cursor = startHistory;
  while (cursor <= today) {
    const dayIndex = new Date(`${cursor}T00:00:00Z`).getUTCDay();
    const dow = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as DayOfWeek;

    for (const sub of subscriptions) {
      if (sub.status !== 'active') continue;
      if (!sub.deliveryDays.includes(dow)) continue;
      if (sub.effectiveFrom > cursor) continue;

      const id = deterministicDeliveryId(DEMO_BUSINESS_ID, sub.id, cursor);
      const isToday = cursor === today;
      let status: DeliveryRecord['status'] = 'delivered';
      let deliveredQty = sub.quantity;
      let missedReason = '';
      let remarks = '';

      if (isToday) {
        // Morning snapshot mix so Today's Delivery Queue feels realistic and actionable
        if (sub.deliveryTime < '06:30') {
          status = 'delivered';
        } else if (sub.deliveryTime === '06:30') {
          status = 'out_for_delivery';
          deliveredQty = 0;
        } else {
          status = 'scheduled';
          deliveredQty = 0;
        }
      } else {
        // Occasional realistic missed/partial/skipped entries
        const dayNum = Number(cursor.slice(8, 10));
        if (sub.customerId === 'cust_rahul' && sub.productId === 'prod_cow' && dayNum === 14 && cursor.startsWith('2026-11')) {
          status = 'customer_skipped';
          deliveredQty = 0;
          remarks = 'Out of town for weekend';
        } else if (sub.customerId === 'cust_vikram' && dayNum === 19 && cursor.startsWith('2026-12')) {
          status = 'partial';
          deliveredQty = 1;
          remarks = 'Only 1 L available on morning crate';
        } else if (sub.customerId === 'cust_deepa' && dayNum === 8 && cursor.startsWith('2026-12')) {
          status = 'missed';
          deliveredQty = 0;
          missedReason = 'Gate locked, no response on phone';
        } else if (sub.customerId === 'cust_meera' && dayNum === 22 && cursor.startsWith('2026-11')) {
          status = 'missed';
          deliveredQty = 0;
          missedReason = 'Van delay on route';
        }
      }

      const amount =
        status === 'delivered' || status === 'partial'
          ? calculateLineAmountPaise(deliveredQty, sub.pricePerUnitPaise)
          : 0;

      deliveryRecords.push({
        id,
        businessId: DEMO_BUSINESS_ID,
        customerId: sub.customerId,
        subscriptionId: sub.id,
        productId: sub.productId,
        deliveryDate: cursor,
        scheduledAt: istDateTimeToUtcIso(cursor, sub.deliveryTime),
        scheduledTime: sub.deliveryTime,
        expectedQuantity: sub.quantity,
        deliveredQuantity: deliveredQty,
        unit: sub.unit,
        status,
        pricePerUnitPaise: sub.pricePerUnitPaise,
        totalAmountPaise: amount,
        deliveredAt:
          status === 'delivered' || status === 'partial'
            ? istDateTimeToUtcIso(cursor, sub.deliveryTime)
            : null,
        deliveryPersonId: status === 'delivered' || status === 'partial' || status === 'missed' ? 'usr_admin' : null,
        missedReason,
        remarks,
        createdAt: istDateTimeToUtcIso(cursor, '04:00'),
        updatedAt: nowIso,
      });
    }
    cursor = addDaysToDateKey(cursor, 1);
  }

  // Build real locked November 2026 invoices from actual November deliveries
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  const paymentAllocations: PaymentAllocation[] = [];

  const activeCustomersNov = ['cust_rahul', 'cust_priya', 'cust_vikram', 'cust_ananya', 'cust_suresh', 'cust_deepa', 'cust_meera'];
  activeCustomersNov.forEach((cid, idx) => {
    const novDeliveries = deliveryRecords.filter(
      (d) => d.customerId === cid && d.deliveryDate >= '2026-11-01' && d.deliveryDate <= '2026-11-30'
    );
    const byProduct = new Map<string, { qty: number; price: number; delivered: number; missed: number; skipped: number; subtotal: number }>();
    for (const d of novDeliveries) {
      const entry = byProduct.get(d.productId) ?? {
        qty: 0,
        price: d.pricePerUnitPaise,
        delivered: 0,
        missed: 0,
        skipped: 0,
        subtotal: 0,
      };
      if (d.status === 'delivered' || d.status === 'partial') {
        entry.qty = Math.round((entry.qty + d.deliveredQuantity) * 1000) / 1000;
        entry.delivered += 1;
        entry.subtotal += d.totalAmountPaise;
      } else if (d.status === 'missed') {
        entry.missed += 1;
      } else if (d.status === 'customer_skipped') {
        entry.skipped += 1;
      }
      byProduct.set(d.productId, entry);
    }

    const items = Array.from(byProduct.entries()).map(([productId, stats]) => ({
      productId,
      productName: productId === 'prod_cow' ? 'Cow Milk' : 'Buffalo Milk',
      unit: 'litre' as const,
      deliveredQuantity: stats.qty,
      pricePerUnitPaise: stats.price,
      subtotalPaise: stats.subtotal,
      deliveryCount: stats.delivered,
      missedCount: stats.missed,
      skippedCount: stats.skipped,
    }));

    const currentCharges = items.reduce((s, i) => s + i.subtotalPaise, 0);
    const invId = deterministicInvoiceId(DEMO_BUSINESS_ID, cid, '2026-11');
    const invNum = `DT-202611-${String(idx + 1).padStart(3, '0')}`;

    let paidPaise = 0;
    let status: Invoice['status'] = 'unpaid';

    if (cid === 'cust_priya' || cid === 'cust_ananya' || cid === 'cust_meera') {
      paidPaise = currentCharges;
      status = 'paid';
      const payId = `pay_nov_${cid}`;
      payments.push({
        id: payId,
        businessId: DEMO_BUSINESS_ID,
        customerId: cid,
        amountPaise: paidPaise,
        allocatedAmountPaise: paidPaise,
        method: cid === 'cust_meera' ? 'cash' : 'upi',
        transactionReference: cid === 'cust_meera' ? '' : `UPI6336${1000 + idx}`,
        paymentDate: '2026-12-04',
        verificationStatus: 'verified',
        verifiedBy: 'usr_admin',
        verifiedAt: '2026-12-04T11:30:00Z',
        receivedBy: 'usr_admin',
        notes: 'November 2026 bill settled',
        createdAt: '2026-12-04T11:25:00Z',
        updatedAt: '2026-12-04T11:30:00Z',
      });
      paymentAllocations.push({
        id: `alloc_nov_${cid}`,
        businessId: DEMO_BUSINESS_ID,
        paymentId: payId,
        invoiceId: invId,
        customerId: cid,
        amountPaise: paidPaise,
        createdAt: '2026-12-04T11:30:00Z',
      });
    } else if (cid === 'cust_rahul') {
      // Partial payment of ₹2,000 leaving balance due
      paidPaise = 200000;
      status = 'partially_paid';
      const payId = 'pay_nov_rahul';
      payments.push({
        id: payId,
        businessId: DEMO_BUSINESS_ID,
        customerId: cid,
        amountPaise: paidPaise,
        allocatedAmountPaise: paidPaise,
        method: 'upi',
        transactionReference: 'UPI63409822114',
        paymentDate: '2026-12-05',
        verificationStatus: 'verified',
        verifiedBy: 'usr_admin',
        verifiedAt: '2026-12-05T14:00:00Z',
        receivedBy: 'usr_admin',
        notes: 'Part payment via PhonePe',
        createdAt: '2026-12-05T13:45:00Z',
        updatedAt: '2026-12-05T14:00:00Z',
      });
      paymentAllocations.push({
        id: 'alloc_nov_rahul',
        businessId: DEMO_BUSINESS_ID,
        paymentId: payId,
        invoiceId: invId,
        customerId: cid,
        amountPaise: paidPaise,
        createdAt: '2026-12-05T14:00:00Z',
      });
    } else if (cid === 'cust_vikram') {
      status = 'overdue';
    }

    invoices.push({
      id: invId,
      businessId: DEMO_BUSINESS_ID,
      customerId: cid,
      invoiceNumber: invNum,
      billingPeriod: '2026-11',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      items,
      previousBalancePaise: 0,
      currentChargesPaise: currentCharges,
      adjustmentsPaise: 0,
      adjustments: [],
      paymentsAppliedPaise: paidPaise,
      totalAmountPaise: currentCharges,
      balancePaise: currentCharges - paidPaise,
      status,
      issuedAt: '2026-11-30T18:29:00Z',
      dueDate: '2026-12-07',
      locked: true,
      unresolvedDeliveriesCount: 0,
      createdAt: '2026-12-01T00:05:00Z',
      updatedAt: nowIso,
    });
  });

  // Add one pending UPI claim submitted by Rahul Sharma awaiting owner verification
  payments.unshift({
    id: 'pay_pending_upi_rahul',
    businessId: DEMO_BUSINESS_ID,
    customerId: 'cust_rahul',
    amountPaise: 199000,
    allocatedAmountPaise: 0,
    method: 'upi',
    transactionReference: 'UTR436188294021',
    paymentDate: '2026-12-25',
    verificationStatus: 'pending',
    verifiedBy: null,
    verifiedAt: null,
    receivedBy: 'usr_rahul',
    notes: 'Paid balance for November via GPay. Please verify.',
    createdAt: '2026-12-25T16:20:00Z',
    updatedAt: '2026-12-25T16:20:00Z',
  });

  return {
    users: [
      {
        uid: 'usr_admin',
        businessId: DEMO_BUSINESS_ID,
        role: 'admin',
        customerId: null,
        name: 'Arjun Patel',
        phone: '+91 98450 00100',
        email: 'admin@doodhtrack.in',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: nowIso,
      },
      {
        uid: 'usr_rahul',
        businessId: DEMO_BUSINESS_ID,
        role: 'customer',
        customerId: 'cust_rahul',
        name: 'Rahul Sharma',
        phone: '+91 98450 11223',
        email: 'rahul.sharma@example.in',
        isActive: true,
        createdAt: '2026-06-10T04:00:00Z',
        updatedAt: nowIso,
      },
      {
        uid: 'usr_priya',
        businessId: DEMO_BUSINESS_ID,
        role: 'customer',
        customerId: 'cust_priya',
        name: 'Priya Nair',
        phone: '+91 98801 44556',
        email: 'priya.nair@example.in',
        isActive: true,
        createdAt: '2026-07-02T04:00:00Z',
        updatedAt: nowIso,
      },
    ],
    businesses: [
      {
        id: DEMO_BUSINESS_ID,
        name: 'Greenleaf Dairy Farms',
        tagline: 'Fresh milk. Clear records. Simple management.',
        phone: '+91 98450 00100',
        whatsappNumber: '+91 98450 00100',
        address: '48, 100 Feet Road, Indiranagar, Bengaluru 560038',
        locality: 'Indiranagar',
        logoUrl: null,
        timezone: 'Asia/Kolkata',
        currency: 'INR',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: nowIso,
      },
    ],
    businessSettings: [
      {
        id: DEMO_BUSINESS_ID,
        businessId: DEMO_BUSINESS_ID,
        defaultReminderMinutes: 15,
        workingDeliveryDays: ALL_DAYS,
        invoiceNumberPrefix: 'DT',
        invoiceDueDays: 7,
        acceptedPaymentMethods: ['cash', 'upi', 'bank_transfer'],
        whatsappConfigured: false,
        fcmConfigured: false,
        maxNotificationRetries: 3,
        templates: {
          deliveryReminder: 'Your delivery is scheduled for {{time}} ({{quantity}} {{product}}).',
          outForDelivery: 'Your delivery is on the way ({{quantity}} {{product}}).',
          deliveryCompleted: 'Delivered {{quantity}} {{product}} on {{date}}.',
          missedDelivery: 'Today’s {{product}} delivery was missed ({{reason}}). You will not be charged.',
          invoiceIssued: 'Your {{month}} milk bill is {{amount}}. Due {{dueDate}}.',
          paymentReceived: 'Received {{amount}} via {{method}}. Thank you!',
          requestUpdated: 'Your subscription request effective {{date}} has been {{status}}.',
        },
        updatedAt: nowIso,
      },
    ],
    customers,
    products,
    productPriceHistory,
    subscriptions,
    subscriptionChanges: [],
    customerPauses: [
      {
        id: 'pause_karthik_dec',
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_karthik',
        subscriptionId: null,
        startDate: '2026-12-20',
        endDate: '2027-01-02',
        reason: 'Family travelling for holidays',
        approvedBy: 'usr_admin',
        createdAt: '2026-12-19T11:00:00Z',
      },
    ],
    changeRequests: [
      {
        id: 'req_rahul_cow_2l',
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_rahul',
        subscriptionId: 'sub_rahul_cow_v1',
        changeType: 'quantity_increase',
        oldValue: { quantity: 1, productId: 'prod_cow', deliveryTime: '06:30' },
        requestedValue: { quantity: 2, productId: 'prod_cow' },
        requestedEffectiveDate: '2026-12-10',
        status: 'pending',
        customerNote: 'Parents visiting from Pune — please increase Cow Milk to 2 L daily from 10 Dec.',
        reviewedBy: null,
        reviewedAt: null,
        adminNote: '',
        appliedAt: null,
        createdAt: '2026-12-08T13:15:00Z',
        updatedAt: '2026-12-08T13:15:00Z',
      },
      {
        id: 'req_priya_cow_15l',
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_priya',
        subscriptionId: 'sub_priya_cow_v1',
        changeType: 'quantity_increase',
        oldValue: { quantity: 1, productId: 'prod_cow', deliveryTime: '06:15' },
        requestedValue: { quantity: 1.5, productId: 'prod_cow' },
        requestedEffectiveDate: '2026-12-28',
        status: 'pending',
        customerNote: 'Need half litre extra daily starting Monday.',
        reviewedBy: null,
        reviewedAt: null,
        adminNote: '',
        appliedAt: null,
        createdAt: '2026-12-26T02:40:00Z',
        updatedAt: '2026-12-26T02:40:00Z',
      },
    ],
    deliveryRecords,
    deliveryEvents: [
      {
        id: 'devt_seed_1',
        businessId: DEMO_BUSINESS_ID,
        deliveryId: deterministicDeliveryId(DEMO_BUSINESS_ID, 'sub_rahul_cow_v1', today),
        event: 'status_changed_to_out_for_delivery',
        previousStatus: 'scheduled',
        newStatus: 'out_for_delivery',
        actorId: 'usr_admin',
        actorRole: 'admin',
        source: 'admin_web',
        eventTime: istDateTimeToUtcIso(today, '06:22'),
        remarks: 'Left Indiranagar cold point',
      },
    ],
    invoices,
    payments,
    paymentAllocations,
    notificationQueue: [
      {
        id: 'ntf_1',
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_rahul',
        deliveryId: deterministicDeliveryId(DEMO_BUSINESS_ID, 'sub_rahul_cow_v1', today),
        channel: 'push',
        template: 'out_for_delivery',
        templateVersion: 'v1',
        title: 'Cow Milk is on the way',
        body: 'Your delivery is on the way (1 L Cow Milk).',
        scheduledAt: istDateTimeToUtcIso(today, '06:22'),
        status: 'sent',
        attempts: 1,
        idempotencyKey: 'seed_ntf_1',
        errorMessage: null,
        sentAt: istDateTimeToUtcIso(today, '06:22'),
        createdAt: istDateTimeToUtcIso(today, '06:22'),
        updatedAt: istDateTimeToUtcIso(today, '06:22'),
      },
      {
        id: 'ntf_2',
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_deepa',
        deliveryId: deterministicDeliveryId(DEMO_BUSINESS_ID, 'sub_deepa_cow_v1', today),
        channel: 'whatsapp',
        template: 'delivery_reminder_v1',
        templateVersion: 'v1',
        title: 'Scheduled Delivery Reminder',
        body: 'Hi Deepa, your delivery is scheduled for 7:30 AM today (1 L Cow Milk).',
        scheduledAt: istDateTimeToUtcIso(today, '07:15'),
        status: 'pending',
        attempts: 0,
        idempotencyKey: 'seed_ntf_2',
        errorMessage: null,
        sentAt: null,
        createdAt: istDateTimeToUtcIso(today, '04:00'),
        updatedAt: istDateTimeToUtcIso(today, '04:00'),
      },
      {
        id: 'ntf_3',
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_vikram',
        deliveryId: null,
        channel: 'whatsapp',
        template: 'payment_reminder_v1',
        templateVersion: 'v1',
        title: 'Payment Reminder',
        body: 'Gentle reminder: your November 2026 bill (DT-202611-003) is overdue.',
        scheduledAt: '2026-12-20T05:30:00Z',
        status: 'failed',
        attempts: 2,
        idempotencyKey: 'seed_ntf_3',
        errorMessage: 'Meta WhatsApp Business Cloud API credentials not configured (WHATSAPP_ACCESS_TOKEN missing).',
        sentAt: null,
        createdAt: '2026-12-20T05:30:00Z',
        updatedAt: '2026-12-20T05:40:00Z',
      },
    ],
    notificationLogs: [
      {
        id: 'nlog_1',
        businessId: DEMO_BUSINESS_ID,
        queueId: 'ntf_1',
        customerId: 'cust_rahul',
        channel: 'push',
        template: 'out_for_delivery',
        status: 'sent',
        providerResponse: 'Demo mode simulated dispatch',
        errorMessage: null,
        timestamp: istDateTimeToUtcIso(today, '06:22'),
      },
      {
        id: 'nlog_2',
        businessId: DEMO_BUSINESS_ID,
        queueId: 'ntf_3',
        customerId: 'cust_vikram',
        channel: 'whatsapp',
        template: 'payment_reminder_v1',
        status: 'failed',
        providerResponse: 'HTTP 0 — Secret missing',
        errorMessage: 'WHATSAPP_ACCESS_TOKEN not configured on Cloud Functions.',
        timestamp: '2026-12-20T05:40:00Z',
      },
    ],
    expenses: [
      {
        id: 'exp_1',
        businessId: DEMO_BUSINESS_ID,
        category: 'fuel',
        description: 'Morning route diesel refill',
        amountPaise: 145000,
        expenseDate: '2026-12-22',
        createdBy: 'usr_admin',
        createdAt: '2026-12-22T06:00:00Z',
      },
    ],
    auditLogs: [
      {
        id: 'aud_seed_1',
        businessId: DEMO_BUSINESS_ID,
        entityType: 'payment',
        entityId: 'pay_nov_rahul',
        action: 'payment.recorded',
        actorId: 'usr_admin',
        actorName: 'Arjun Patel',
        actorRole: 'admin',
        summary: 'Recorded UPI payment of ₹2,000 from Rahul Sharma (DT-202611-001)',
        createdAt: '2026-12-05T14:00:00Z',
      },
      {
        id: 'aud_seed_2',
        businessId: DEMO_BUSINESS_ID,
        entityType: 'invoice',
        entityId: 'inv_biz_greenleaf_cust_rahul_2026-11',
        action: 'invoice.issued',
        actorId: 'usr_admin',
        actorName: 'Arjun Patel',
        actorRole: 'admin',
        summary: 'Issued locked November 2026 invoices for 7 active customers',
        createdAt: '2026-12-01T00:05:00Z',
      },
    ],
    invites: [
      {
        token: 'inv-rahul-demo-2026',
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_rahul',
        customerName: 'Rahul Sharma',
        phone: '+91 98450 11223',
        email: 'rahul.sharma@example.in',
        createdAt: '2026-12-20T09:00:00Z',
        expiresAt: '2027-01-20T09:00:00Z',
        usedAt: null,
      },
    ],
  };
}
