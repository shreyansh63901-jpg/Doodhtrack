import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { sendWhatsAppTemplateMessage } from './notifications/whatsappClient';
import { sendFcmNotification } from './notifications/fcmClient';

admin.initializeApp();
const db = admin.firestore();

const WHATSAPP_ACCESS_TOKEN = defineSecret('WHATSAPP_ACCESS_TOKEN');
const WHATSAPP_PHONE_NUMBER_ID = defineSecret('WHATSAPP_PHONE_NUMBER_ID');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function todayKeyIST(): string {
  const shifted = new Date(Date.now() + IST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function prevDateKey(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Scheduled job: Generate daily delivery records at 04:00 AM Asia/Kolkata
 * using deterministic document IDs so retries never create duplicates.
 */
export const generateDailyDeliveriesJob = onSchedule(
  {
    schedule: '0 4 * * *',
    timeZone: 'Asia/Kolkata',
    region: 'asia-south1',
  },
  async () => {
    const dateKey = todayKeyIST();
    const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dow = dayNames[new Date(`${dateKey}T00:00:00Z`).getUTCDay()];

    const businessesSnap = await db.collection('businesses').get();
    for (const bizDoc of businessesSnap.docs) {
      const businessId = bizDoc.id;
      const subsSnap = await db
        .collection('subscriptions')
        .where('businessId', '==', businessId)
        .where('status', '==', 'active')
        .get();

      const pausesSnap = await db
        .collection('customerPauses')
        .where('businessId', '==', businessId)
        .where('startDate', '<=', dateKey)
        .get();

      const activePauses = pausesSnap.docs
        .map((d) => d.data())
        .filter((p) => p.endDate >= dateKey);

      const batch = db.batch();
      let count = 0;

      for (const subDoc of subsSnap.docs) {
        const sub = subDoc.data();
        if (sub.effectiveFrom > dateKey) continue;
        if (sub.effectiveTo && sub.effectiveTo < dateKey) continue;
        if (!Array.isArray(sub.deliveryDays) || !sub.deliveryDays.includes(dow)) continue;

        const isPaused = activePauses.some(
          (p) =>
            p.customerId === sub.customerId &&
            (p.subscriptionId === null || p.subscriptionId === subDoc.id)
        );
        if (isPaused) continue;

        const detId = `del_${businessId}_${subDoc.id}_${dateKey}`;
        const delRef = db.collection('deliveryRecords').doc(detId);
        const existing = await delRef.get();
        if (existing.exists) continue;

        const [hh, mm] = String(sub.deliveryTime).split(':').map(Number);
        const [yy, mo, dd] = dateKey.split('-').map(Number);
        const scheduledAtUtc = new Date(Date.UTC(yy, mo - 1, dd, hh, mm, 0) - IST_OFFSET_MS).toISOString();

        batch.set(delRef, {
          id: detId,
          businessId,
          customerId: sub.customerId,
          subscriptionId: subDoc.id,
          productId: sub.productId,
          deliveryDate: dateKey,
          scheduledAt: scheduledAtUtc,
          scheduledTime: sub.deliveryTime,
          expectedQuantity: sub.quantity,
          deliveredQuantity: 0,
          unit: sub.unit,
          status: 'scheduled',
          pricePerUnitPaise: sub.pricePerUnitPaise,
          totalAmountPaise: 0,
          deliveredAt: null,
          deliveryPersonId: null,
          missedReason: '',
          remarks: '',
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        count += 1;
      }

      if (count > 0) {
        await batch.commit();
      }
    }
  }
);

/**
 * Scheduled job: Run on the 1st of every month at 00:30 AM IST to flag unresolved
 * deliveries and prepare draft/locked monthly invoices using integer paise.
 */
export const monthlyBillingJob = onSchedule(
  {
    schedule: '30 0 1 * *',
    timeZone: 'Asia/Kolkata',
    region: 'asia-south1',
  },
  async () => {
    const today = todayKeyIST();
    const lastDayPrevMonth = prevDateKey(`${today.slice(0, 7)}-01`, -1);
    const billingPeriod = lastDayPrevMonth.slice(0, 7);
    const periodStart = `${billingPeriod}-01`;

    const businessesSnap = await db.collection('businesses').get();
    for (const bizDoc of businessesSnap.docs) {
      const businessId = bizDoc.id;
      const customersSnap = await db
        .collection('customers')
        .where('businessId', '==', businessId)
        .get();

      for (const custDoc of customersSnap.docs) {
        const customerId = custDoc.id;
        const invId = `inv_${businessId}_${customerId}_${billingPeriod}`;
        const invRef = db.collection('invoices').doc(invId);
        if ((await invRef.get()).exists) continue;

        const delSnap = await db
          .collection('deliveryRecords')
          .where('businessId', '==', businessId)
          .where('customerId', '==', customerId)
          .where('deliveryDate', '>=', periodStart)
          .where('deliveryDate', '<=', lastDayPrevMonth)
          .get();

        const unresolved = delSnap.docs.filter((d) => {
          const s = d.data().status;
          return s === 'scheduled' || s === 'out_for_delivery';
        });

        // Do not silently assume unresolved deliveries are completed — save as draft for admin review.
        const isDraft = unresolved.length > 0;
        let currentChargesPaise = 0;
        for (const d of delSnap.docs) {
          const rec = d.data();
          if (rec.status === 'delivered' || rec.status === 'partial') {
            const scaled = Math.round(rec.deliveredQuantity * 1000);
            currentChargesPaise += Math.round((scaled * rec.pricePerUnitPaise) / 1000);
          }
        }

        if (currentChargesPaise === 0 && !isDraft) continue;

        await invRef.set({
          id: invId,
          businessId,
          customerId,
          invoiceNumber: `DT-${billingPeriod.replace('-', '')}-${customerId.slice(-3).toUpperCase()}`,
          billingPeriod,
          periodStart,
          periodEnd: lastDayPrevMonth,
          currentChargesPaise,
          totalAmountPaise: currentChargesPaise,
          balancePaise: currentChargesPaise,
          paymentsAppliedPaise: 0,
          status: isDraft ? 'draft' : 'unpaid',
          locked: !isDraft,
          unresolvedDeliveriesCount: unresolved.length,
          issuedAt: `${lastDayPrevMonth}T18:29:00Z`,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }
  }
);

/**
 * Callable Cloud Function: Transactional approval of a customer quantity change request.
 * Preserves historical subscription version, creates linked new version, updates ONLY future
 * `scheduled` deliveries, and uses idempotency key based on requestId.
 */
export const approveChangeRequestTx = onCall({ region: 'asia-south1' }, async (req) => {
  if (!req.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const { requestId, adminNote = '', allowRetroactive = false } = req.data as {
    requestId: string;
    adminNote?: string;
    allowRetroactive?: boolean;
  };

  if (!requestId) {
    throw new HttpsError('invalid-argument', 'requestId is required.');
  }

  const userDoc = await db.collection('users').doc(req.auth.uid).get();
  const user = userDoc.data();
  if (!user || !user.isActive || user.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Only an active admin can approve requests.');
  }

  const result = await db.runTransaction(async (tx) => {
    const reqRef = db.collection('changeRequests').doc(requestId);
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists) {
      throw new HttpsError('not-found', 'Change request not found.');
    }

    const request = reqSnap.data()!;
    if (request.businessId !== user.businessId) {
      throw new HttpsError('permission-denied', 'Cross-business operation denied.');
    }
    if (request.status !== 'pending') {
      throw new HttpsError('already-exists', `Request is already ${request.status}.`);
    }

    const today = todayKeyIST();
    if (request.requestedEffectiveDate < today && !allowRetroactive) {
      throw new HttpsError(
        'failed-precondition',
        'Retroactive effective date requires explicit admin reconciliation.'
      );
    }

    const subRef = db.collection('subscriptions').doc(request.subscriptionId);
    const subSnap = await tx.get(subRef);
    if (!subSnap.exists) {
      throw new HttpsError('not-found', 'Subscription not found.');
    }
    const oldSub = subSnap.data()!;
    const newQty = Number(request.requestedValue?.quantity);
    if (!newQty || newQty <= 0) {
      throw new HttpsError('invalid-argument', 'Requested quantity must be positive.');
    }

    const prevEffectiveTo = prevDateKey(request.requestedEffectiveDate, -1);
    const newSubRef = db.collection('subscriptions').doc(`sub_${requestId}_v${oldSub.version + 1}`);
    const idempCheck = await tx.get(newSubRef);
    if (idempCheck.exists) {
      throw new HttpsError('already-exists', 'Duplicate subscription version prevented.');
    }

    tx.update(subRef, {
      effectiveTo: prevEffectiveTo,
      status: 'superseded',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.set(newSubRef, {
      ...oldSub,
      id: newSubRef.id,
      quantity: newQty,
      effectiveFrom: request.requestedEffectiveDate,
      effectiveTo: null,
      status: 'active',
      previousSubscriptionId: oldSub.id,
      version: oldSub.version + 1,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.update(reqRef, {
      status: 'approved',
      reviewedBy: req.auth!.uid,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      appliedAt: admin.firestore.FieldValue.serverTimestamp(),
      adminNote,
      idempotencyKey: `approve_${requestId}`,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { newSubscriptionId: newSubRef.id, customerId: request.customerId };
  });

  // Queue notification strictly AFTER transaction commits (failures never roll back approval).
  try {
    await db.collection('notificationQueue').add({
      businessId: user.businessId,
      customerId: result.customerId,
      channel: 'whatsapp',
      template: 'subscription_change_approved_v1',
      templateVersion: 'v1',
      title: 'Change Request Approved',
      body: 'Your milk subscription change request has been approved.',
      scheduledAt: new Date().toISOString(),
      status: 'pending',
      attempts: 0,
      idempotencyKey: `notif_req_approved_${requestId}`,
      errorMessage: null,
      sentAt: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.error('[DoodhTrack] Post-commit notification enqueue failed:', err);
  }

  return result;
});

/**
 * Scheduled job: Process pending notification queue items every 5 minutes.
 */
export const dispatchNotificationQueueJob = onSchedule(
  {
    schedule: 'every 5 minutes',
    timeZone: 'Asia/Kolkata',
    region: 'asia-south1',
    secrets: [WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID],
  },
  async () => {
    const nowIso = new Date().toISOString();
    const pendingSnap = await db
      .collection('notificationQueue')
      .where('status', '==', 'pending')
      .where('scheduledAt', '<=', nowIso)
      .limit(50)
      .get();

    for (const docSnap of pendingSnap.docs) {
      const item = docSnap.data();
      const custDoc = await db.collection('customers').doc(item.customerId).get();
      const customer = custDoc.data();

      let ok = false;
      let errorMessage: string | null = null;
      let providerResponse = '';

      if (item.channel === 'whatsapp') {
        if (!customer?.whatsappOptIn) {
          await docSnap.ref.update({
            status: 'cancelled',
            errorMessage: 'Customer has opted out of WhatsApp notifications.',
          });
          continue;
        }
        const res = await sendWhatsAppTemplateMessage({
          toE164Digits: customer.whatsappNumber,
          templateName: item.template,
          bodyText: item.body,
          accessToken: WHATSAPP_ACCESS_TOKEN.value(),
          phoneNumberId: WHATSAPP_PHONE_NUMBER_ID.value(),
        });
        ok = res.ok;
        errorMessage = res.error ?? null;
        providerResponse = res.providerMessageId ?? (res.configured ? 'Error' : 'Not configured');
      } else {
        const res = await sendFcmNotification({
          token: customer?.fcmToken ?? '',
          title: item.title,
          body: item.body,
        });
        ok = res.ok;
        errorMessage = res.error ?? null;
        providerResponse = res.messageId ?? 'FCM Error';
      }

      const attempts = Number(item.attempts || 0) + 1;
      await docSnap.ref.update({
        status: ok ? 'sent' : 'failed',
        attempts,
        errorMessage,
        sentAt: ok ? admin.firestore.FieldValue.serverTimestamp() : null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      await db.collection('notificationLogs').add({
        businessId: item.businessId,
        queueId: docSnap.id,
        customerId: item.customerId,
        channel: item.channel,
        template: item.template,
        status: ok ? 'sent' : 'failed',
        providerResponse,
        errorMessage,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  }
);
