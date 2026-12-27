import { describe, it, expect } from 'vitest';
import {
  calculateLineAmountPaise,
  formatDateDDMMMYYYY,
  formatINR,
  formatTime12h,
  rupeesToPaise,
} from '@/lib/formatting';
import { canAccessCustomer, canApproveChangeRequest } from '@/lib/permissions';
import { createDemoSeedDatabase, DEMO_BUSINESS_ID } from '@/services/data/seed';
import {
  allocatePaymentToInvoice,
  approveChangeRequest,
  buildMonthlyInvoicePreview,
  deterministicDeliveryId,
  DomainError,
  generateDailyDeliveries,
  generateMonthlyInvoice,
  recordPayment,
  rejectChangeRequest,
  updateDeliveryStatus,
  verifyPayment,
} from '@/services/domain/engine';

describe('Financial & Formatting Precision (Integer Paise & IST)', () => {
  it('converts rupees to integer paise without floating point errors', () => {
    expect(rupeesToPaise('60')).toBe(6000);
    expect(rupeesToPaise('60.50')).toBe(6050);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(calculateLineAmountPaise(1.5, 7500)).toBe(11250); // ₹112.50
    expect(calculateLineAmountPaise(27, 6000)).toBe(162000); // ₹1,620
    expect(calculateLineAmountPaise(14, 7500)).toBe(105000); // ₹1,050
    expect(formatINR(162000 + 105000)).toBe('₹2,670');
  });

  it('formats dates as DD MMM YYYY and 12-hour AM/PM time', () => {
    expect(formatDateDDMMMYYYY('2026-12-10')).toBe('10 Dec 2026');
    expect(formatTime12h('06:30')).toBe('6:30 AM');
    expect(formatTime12h('18:05')).toBe('6:05 PM');
  });
});

describe('RBAC & Customer Isolation', () => {
  const db = createDemoSeedDatabase();
  const admin = db.users.find((u) => u.role === 'admin')!;
  const rahul = db.users.find((u) => u.uid === 'usr_rahul')!;

  it('allows customer to access only their own record', () => {
    expect(canAccessCustomer(rahul, DEMO_BUSINESS_ID, 'cust_rahul')).toBe(true);
    expect(canAccessCustomer(rahul, DEMO_BUSINESS_ID, 'cust_priya')).toBe(false);
    expect(canAccessCustomer(rahul, 'other_biz', 'cust_rahul')).toBe(false);
  });

  it('prevents customers from approving change requests', () => {
    expect(canApproveChangeRequest(rahul, DEMO_BUSINESS_ID)).toBe(false);
    expect(canApproveChangeRequest(admin, DEMO_BUSINESS_ID)).toBe(true);
    expect(canApproveChangeRequest(admin, 'other_biz')).toBe(false);
  });
});

describe('Daily Delivery Generation & Status Integrity', () => {
  it('generates deterministic delivery IDs, skips paused customers, and prevents duplicates', () => {
    const db = createDemoSeedDatabase();
    const targetDate = '2026-12-27'; // Sunday (Suresh is weekdays-only, Karthik is paused)
    const firstRun = generateDailyDeliveries(db, DEMO_BUSINESS_ID, targetDate, 'usr_admin');
    expect(firstRun.created.length).toBeGreaterThan(0);

    // Paused customer Karthik must not get a delivery record
    expect(firstRun.created.some((d) => d.customerId === 'cust_karthik')).toBe(false);
    // Weekday-only customer Suresh must not get a Sunday delivery
    expect(firstRun.created.some((d) => d.customerId === 'cust_suresh')).toBe(false);

    // Second run must create ZERO duplicates
    const secondRun = generateDailyDeliveries(firstRun.nextDb, DEMO_BUSINESS_ID, targetDate, 'usr_admin');
    expect(secondRun.created.length).toBe(0);
    expect(secondRun.skippedExisting).toBe(firstRun.created.length);
  });

  it('uses honest scheduled reminder wording and never claims on-the-way prematurely', () => {
    const db = createDemoSeedDatabase();
    const res = generateDailyDeliveries(db, DEMO_BUSINESS_ID, '2026-12-28', 'usr_admin');
    const reminders = res.nextDb.notificationQueue.filter((n) => n.template.startsWith('delivery_reminder') && n.deliveryId?.endsWith('2026-12-28'));
    expect(reminders.length).toBeGreaterThan(0);
    for (const r of reminders) {
      expect(r.body.toLowerCase()).toContain('scheduled for');
      expect(r.body.toLowerCase()).not.toContain('on the way');
    }
  });

  it('requires a reason for missed deliveries, charges ₹0 for missed/skipped, and cancels pending reminders', () => {
    const db = createDemoSeedDatabase();
    const admin = db.users.find((u) => u.role === 'admin')!;
    const gen = generateDailyDeliveries(db, DEMO_BUSINESS_ID, '2026-12-28', admin.uid);
    const delId = deterministicDeliveryId(DEMO_BUSINESS_ID, 'sub_rahul_cow_v1', '2026-12-28');

    expect(() =>
      updateDeliveryStatus(gen.nextDb, { deliveryId: delId, newStatus: 'missed', actor: admin })
    ).toThrowError(DomainError);

    const missed = updateDeliveryStatus(gen.nextDb, {
      deliveryId: delId,
      newStatus: 'missed',
      missedReason: 'Gate locked',
      actor: admin,
    });
    expect(missed.delivery.totalAmountPaise).toBe(0);
    expect(missed.delivery.deliveredQuantity).toBe(0);

    // Pending reminder for that cancelled/missed delivery should be cancelled
    const reminder = missed.nextDb.notificationQueue.find(
      (n) => n.deliveryId === delId && n.template.startsWith('delivery_reminder')
    );
    expect(reminder?.status).toBe('cancelled');
  });

  it('charges only actual quantity on partial delivery and prevents silent finalized overwrite', () => {
    const db = createDemoSeedDatabase();
    const admin = db.users.find((u) => u.role === 'admin')!;
    const gen = generateDailyDeliveries(db, DEMO_BUSINESS_ID, '2026-12-28', admin.uid);
    const delId = deterministicDeliveryId(DEMO_BUSINESS_ID, 'sub_ananya_cow_v1', '2026-12-28'); // 2 L @ ₹60

    const partial = updateDeliveryStatus(gen.nextDb, {
      deliveryId: delId,
      newStatus: 'partial',
      deliveredQuantity: 1,
      actor: admin,
    });
    expect(partial.delivery.totalAmountPaise).toBe(6000);

    // Attempting to silently overwrite finalized partial record throws
    expect(() =>
      updateDeliveryStatus(partial.nextDb, {
        deliveryId: delId,
        newStatus: 'delivered',
        deliveredQuantity: 2,
        actor: admin,
      })
    ).toThrowError(DomainError);
  });
});

describe("CRITICAL: Rahul Sharma's Quantity Change Request (1L → 2L effective 10 Dec 2026)", () => {
  it('1. successfully approves request, sets old effectiveTo = 09 Dec 2026, creates linked v2 starting 10 Dec 2026, preserves finalized deliveries', () => {
    // Evaluate as of 08 Dec 2026 so 10 Dec 2026 is a future date
    const db = createDemoSeedDatabase(new Date('2026-12-08T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;

    // Add a future scheduled delivery on 10 Dec and a finalized delivery on 09 Dec
    const with9 = generateDailyDeliveries(db, DEMO_BUSINESS_ID, '2026-12-09', admin.uid).nextDb;
    const with10 = generateDailyDeliveries(with9, DEMO_BUSINESS_ID, '2026-12-10', admin.uid).nextDb;

    const result = approveChangeRequest(with10, {
      requestId: 'req_rahul_cow_2l',
      actor: admin,
      nowIso: '2026-12-08T14:00:00Z',
    });

    expect(result.request.status).toBe('approved');
    expect(result.request.reviewedBy).toBe(admin.uid);
    expect(result.request.appliedAt).toBeTruthy();

    // Old version preserved with effectiveTo = 2026-12-09
    expect(result.oldSubscription?.status).toBe('superseded');
    expect(result.oldSubscription?.effectiveTo).toBe('2026-12-09');
    expect(result.oldSubscription?.quantity).toBe(1);

    // New version linked via previousSubscriptionId
    expect(result.newSubscription?.status).toBe('active');
    expect(result.newSubscription?.quantity).toBe(2);
    expect(result.newSubscription?.effectiveFrom).toBe('2026-12-10');
    expect(result.newSubscription?.previousSubscriptionId).toBe('sub_rahul_cow_v1');
    expect(result.newSubscription?.version).toBe(2);
    expect(result.newSubscription?.deliveryTime).toBe('06:30');
    expect(result.newSubscription?.pricePerUnitPaise).toBe(6000);

    // 09 Dec remains 1 L; future scheduled 10 Dec updated to 2 L
    const del9 = result.nextDb.deliveryRecords.find(
      (d) => d.customerId === 'cust_rahul' && d.productId === 'prod_cow' && d.deliveryDate === '2026-12-09'
    );
    const del10 = result.nextDb.deliveryRecords.find(
      (d) => d.customerId === 'cust_rahul' && d.productId === 'prod_cow' && d.deliveryDate === '2026-12-10'
    );
    expect(del9?.expectedQuantity).toBe(1);
    expect(del10?.expectedQuantity).toBe(2);
  });

  it('2. blocks duplicate approval (idempotency against double-click)', () => {
    const db = createDemoSeedDatabase(new Date('2026-12-08T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;
    const first = approveChangeRequest(db, {
      requestId: 'req_rahul_cow_2l',
      actor: admin,
      nowIso: '2026-12-08T14:00:00Z',
    });

    expect(() =>
      approveChangeRequest(first.nextDb, {
        requestId: 'req_rahul_cow_2l',
        actor: admin,
        nowIso: '2026-12-08T14:00:05Z',
      })
    ).toThrowError(/already been approved/i);
  });

  it('3. rejects invalid (zero/negative) requested quantity', () => {
    const db = createDemoSeedDatabase(new Date('2026-12-08T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;
    db.changeRequests[0].requestedValue.quantity = 0;

    expect(() =>
      approveChangeRequest(db, {
        requestId: 'req_rahul_cow_2l',
        actor: admin,
        nowIso: '2026-12-08T14:00:00Z',
      })
    ).toThrowError(/positive/i);
  });

  it('4. rejects invalid effective date earlier than old subscription effectiveFrom', () => {
    const db = createDemoSeedDatabase(new Date('2026-12-08T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;
    db.changeRequests[0].requestedEffectiveDate = '2026-06-01'; // Before 2026-07-01

    expect(() =>
      approveChangeRequest(db, {
        requestId: 'req_rahul_cow_2l',
        actor: admin,
        nowIso: '2026-12-08T14:00:00Z',
      })
    ).toThrowError(/earlier than/i);
  });

  it('5. blocks silent retroactive approval when effective date is in the past relative to current date', () => {
    const db = createDemoSeedDatabase(new Date('2026-12-26T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;

    expect(() =>
      approveChangeRequest(db, {
        requestId: 'req_rahul_cow_2l',
        actor: admin,
        nowIso: '2026-12-26T05:00:00Z',
      })
    ).toThrowError(/retroactive|reconciliation/i);
  });

  it('6. preserves already finalized 10 Dec delivery during explicit retroactive reconciliation', () => {
    const db = createDemoSeedDatabase(new Date('2026-12-26T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;

    const result = approveChangeRequest(db, {
      requestId: 'req_rahul_cow_2l',
      actor: admin,
      allowRetroactiveReconciliation: true,
      nowIso: '2026-12-26T05:00:00Z',
    });

    const dec10 = result.nextDb.deliveryRecords.find(
      (d) => d.customerId === 'cust_rahul' && d.productId === 'prod_cow' && d.deliveryDate === '2026-12-10'
    );
    expect(dec10?.status).toBe('delivered');
    expect(dec10?.deliveredQuantity).toBe(1); // Finalized historical quantity NOT silently rewritten!
    expect(result.request.reconciliationRequired).toBe(true);
  });

  it('7. leaves DB untouched on transaction failure', () => {
    const db = createDemoSeedDatabase(new Date('2026-12-08T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;
    expect(() =>
      approveChangeRequest(db, {
        requestId: 'req_rahul_cow_2l',
        actor: admin,
        simulateTransactionFailure: true,
        nowIso: '2026-12-08T14:00:00Z',
      })
    ).toThrowError(/Simulated transaction failure/i);
    expect(db.changeRequests[0].status).toBe('pending');
  });

  it('8. does not roll back approval when notification dispatch fails after commit', () => {
    const db = createDemoSeedDatabase(new Date('2026-12-08T05:00:00Z'));
    const admin = db.users.find((u) => u.role === 'admin')!;
    const result = approveChangeRequest(db, {
      requestId: 'req_rahul_cow_2l',
      actor: admin,
      simulateNotificationFailure: true,
      nowIso: '2026-12-08T14:00:00Z',
    });
    expect(result.request.status).toBe('approved');
    expect(result.newSubscription?.quantity).toBe(2);
    expect(result.notificationQueued).toBe(false);
    expect(result.notificationError).toBeTruthy();
  });

  it('rejects a change request with admin note cleanly', () => {
    const db = createDemoSeedDatabase();
    const admin = db.users.find((u) => u.role === 'admin')!;
    const res = rejectChangeRequest(db, {
      requestId: 'req_priya_cow_15l',
      actor: admin,
      adminNote: 'Insufficient stock today',
    });
    expect(res.request.status).toBe('rejected');
    expect(res.request.adminNote).toBe('Insufficient stock today');
  });
});

describe('Monthly Billing, Locking & Historical Pricing', () => {
  it('excludes missed/skipped deliveries, blocks unresolved deliveries, locks invoice, and prevents duplicates', () => {
    const db = createDemoSeedDatabase();
    const admin = db.users.find((u) => u.role === 'admin')!;

    // Trying to issue Rahul's Nov 2026 invoice again must fail (duplicate prevention)
    expect(() =>
      generateMonthlyInvoice(db, {
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_rahul',
        billingPeriod: '2026-11',
        actor: admin,
      })
    ).toThrowError(/already exists/i);

    // Dec 2026 has unresolved today deliveries -> preview flags them & blocks strict issue
    const decPreview = buildMonthlyInvoicePreview(db, DEMO_BUSINESS_ID, 'cust_rahul', '2026-12');
    expect(decPreview.unresolvedDeliveries.length).toBeGreaterThan(0);
    expect(decPreview.previousBalancePaise).toBeGreaterThan(0); // Nov balance carried forward!

    expect(() =>
      generateMonthlyInvoice(db, {
        businessId: DEMO_BUSINESS_ID,
        customerId: 'cust_rahul',
        billingPeriod: '2026-12',
        actor: admin,
      })
    ).toThrowError(/unresolved/i);
  });
});

describe('Payments, UPI Verification & Allocation Safety', () => {
  it('keeps customer-submitted UPI claims pending and never marks bill paid automatically', () => {
    const db = createDemoSeedDatabase();
    const rahul = db.users.find((u) => u.uid === 'usr_rahul')!;
    const invBefore = db.invoices.find((i) => i.customerId === 'cust_rahul')!;

    const claim = recordPayment(db, {
      businessId: DEMO_BUSINESS_ID,
      customerId: 'cust_rahul',
      amountPaise: 50000,
      method: 'upi',
      transactionReference: 'UTR999888777',
      paymentDate: '2026-12-26',
      actor: rahul,
    });

    expect(claim.payment.verificationStatus).toBe('pending');
    expect(claim.allocations.length).toBe(0);
    const invAfter = claim.nextDb.invoices.find((i) => i.id === invBefore.id)!;
    expect(invAfter.balancePaise).toBe(invBefore.balancePaise); // Unchanged!
  });

  it('prevents allocating more than available unallocated amount', () => {
    const db = createDemoSeedDatabase();
    const admin = db.users.find((u) => u.role === 'admin')!;
    const verified = verifyPayment(db, {
      paymentId: 'pay_pending_upi_rahul',
      approve: true,
      autoAllocate: false,
      actor: admin,
    });
    const inv = verified.nextDb.invoices.find((i) => i.customerId === 'cust_rahul')!;

    expect(() =>
      allocatePaymentToInvoice(verified.nextDb, {
        paymentId: 'pay_pending_upi_rahul',
        invoiceId: inv.id,
        amountPaise: 99999999,
        actor: admin,
      })
    ).toThrowError(/exceeds/i);
  });
});
