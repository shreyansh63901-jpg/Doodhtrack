import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  isFcmConfigured,
  isFirebaseConfigured,
  registerMessagingServiceWorker,
} from '@/lib/firebase/config';
import { addDaysToDateKey, formatINR, getTodayIST, rupeesToPaise } from '@/lib/formatting';
import { createDemoSeedDatabase, DEMO_BUSINESS_ID } from '@/services/data/seed';
import {
  allocatePaymentToInvoice,
  approveChangeRequest,
  DomainError,
  generateDailyDeliveries,
  generateMonthlyInvoice,
  recordPayment,
  rejectChangeRequest,
  updateDeliveryStatus,
  verifyPayment,
} from '@/services/domain/engine';
import type {
  Business,
  BusinessSettings,
  ChangeRequest,
  ChangeRequestType,
  Customer,
  DayOfWeek,
  DeliveryStatus,
  DoodhTrackDatabase,
  PaymentMethod,
  Product,
  ReminderIntervalMinutes,
  UserProfile,
} from '@/types/domain';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface AppContextValue {
  mode: 'demo' | 'firebase';
  firebaseConfigured: boolean;
  fcmConfigured: boolean;
  whatsappConfigured: boolean;
  db: DoodhTrackDatabase;
  currentUser: UserProfile | null;
  business: Business;
  settings: BusinessSettings;
  todayIST: string;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (tone: ToastMessage['tone'], title: string, description?: string) => void;

  // Auth
  login: (email: string, password: string) => { ok: boolean; error?: string; user?: UserProfile };
  loginAsDemoRole: (role: 'admin' | 'customer') => UserProfile;
  logout: () => void;
  acceptInvite: (token: string, password: string) => { ok: boolean; error?: string; user?: UserProfile };

  // Mutations
  addCustomer: (input: Omit<Customer, 'id' | 'businessId' | 'authUid' | 'customerCode' | 'createdAt' | 'updatedAt' | 'notificationPrefs'>) => Customer;
  updateCustomer: (customerId: string, patch: Partial<Customer>) => void;
  generateCustomerInvite: (customerId: string) => string;

  addProduct: (input: { name: string; description: string; unit: Product['unit']; priceRupees: number; active: boolean }) => void;
  updateProductPrice: (productId: string, priceRupees: number, effectiveFrom?: string) => void;
  toggleProductActive: (productId: string) => void;

  createSubscription: (input: {
    customerId: string;
    productId: string;
    quantity: number;
    deliveryTime: string;
    deliveryDays: DayOfWeek[];
    effectiveFrom: string;
    notificationMinutesBefore: ReminderIntervalMinutes;
  }) => void;
  pauseSubscription: (subscriptionId: string) => void;
  resumeSubscription: (subscriptionId: string) => void;
  endSubscription: (subscriptionId: string) => void;
  editSubscriptionVersioned: (subscriptionId: string, quantity: number, effectiveFrom: string, deliveryTime: string) => void;

  generateDeliveriesForDate: (dateKey: string) => { created: number; skipped: number };
  updateDelivery: (params: {
    deliveryId: string;
    newStatus: DeliveryStatus;
    deliveredQuantity?: number;
    missedReason?: string;
    remarks?: string;
    allowOverrideFinalized?: boolean;
  }) => boolean;

  submitChangeRequest: (input: {
    customerId: string;
    subscriptionId: string | null;
    deliveryId?: string | null;
    changeType: ChangeRequestType;
    requestedQuantity?: number;
    requestedProductId?: string;
    requestedEffectiveDate: string;
    pauseEndDate?: string;
    customerNote: string;
  }) => ChangeRequest;
  cancelChangeRequest: (requestId: string) => void;
  approveRequest: (requestId: string, adminNote?: string, allowRetroactive?: boolean) => { ok: boolean; error?: string; code?: string; message?: string };
  rejectRequest: (requestId: string, adminNote?: string) => boolean;

  issueInvoiceForCustomer: (customerId: string, billingPeriod: string, allowWithUnresolved?: boolean) => boolean;
  issueAllInvoicesForMonth: (billingPeriod: string, allowWithUnresolved?: boolean) => number;

  addPayment: (input: {
    customerId: string;
    amountRupees: number;
    method: PaymentMethod;
    transactionReference?: string;
    paymentDate: string;
    notes?: string;
    autoAllocate?: boolean;
  }) => boolean;
  verifyCustomerPayment: (paymentId: string, approve: boolean) => boolean;
  manualAllocatePayment: (paymentId: string, invoiceId: string, amountRupees: number) => boolean;

  retryNotification: (notificationId: string) => void;
  updateSettings: (businessPatch: Partial<Business>, settingsPatch: Partial<BusinessSettings>) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<DoodhTrackDatabase>(() => createDemoSeedDatabase());
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const mode: 'demo' | 'firebase' = isFirebaseConfigured ? 'firebase' : 'demo';
  const todayIST = getTodayIST();

  useEffect(() => {
    void registerMessagingServiceWorker();
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((tone: ToastMessage['tone'], title: string, description?: string) => {
    const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-1), { id, tone, title, description }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const business = db.businesses[0];
  const settings = db.businessSettings[0];

  const login = useCallback(
    (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 6) {
        return { ok: false, error: 'Enter a valid email and password (min 6 characters).' };
      }
      // In demo/seed mode, match seeded user accounts cleanly.
      const matched = db.users.find((u) => u.email.toLowerCase() === normalized && u.isActive);
      if (!matched) {
        return {
          ok: false,
          error: isFirebaseConfigured
            ? 'No active account found for this email.'
            : 'Demo mode accounts: admin@doodhtrack.in or rahul.sharma@example.in (any 6+ char password).',
        };
      }
      setCurrentUser(matched);
      notify('success', `Signed in as ${matched.name}`, matched.role === 'admin' ? 'Admin workspace ready' : 'Customer portal ready');
      return { ok: true, user: matched };
    },
    [db.users, notify]
  );

  const loginAsDemoRole = useCallback(
    (role: 'admin' | 'customer') => {
      const target =
        role === 'admin'
          ? db.users.find((u) => u.role === 'admin')!
          : db.users.find((u) => u.uid === 'usr_rahul')!;
      setCurrentUser(target);
      notify('info', `Demo mode: ${target.name}`, `Viewing as ${role === 'admin' ? 'Business Owner' : 'Customer (Rahul Sharma)'}`);
      return target;
    },
    [db.users, notify]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    notify('info', 'Signed out');
  }, [notify]);

  const acceptInvite = useCallback(
    (token: string, password: string) => {
      const invite = db.invites.find((i) => i.token === token);
      if (!invite) return { ok: false, error: 'Invitation link is invalid or expired.' };
      if (invite.usedAt) return { ok: false, error: 'This invitation link has already been used.' };
      if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };

      const nowIso = new Date().toISOString();
      let user = db.users.find((u) => u.customerId === invite.customerId);
      if (!user) {
        user = {
          uid: `usr_${invite.customerId}`,
          businessId: invite.businessId,
          role: 'customer',
          customerId: invite.customerId,
          name: invite.customerName,
          phone: invite.phone,
          email: invite.email,
          isActive: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      setDb((prev) => ({
        ...prev,
        users: prev.users.some((u) => u.uid === user!.uid) ? prev.users : [...prev.users, user!],
        customers: prev.customers.map((c) => (c.id === invite.customerId ? { ...c, authUid: user!.uid } : c)),
        invites: prev.invites.map((i) => (i.token === token ? { ...i, usedAt: nowIso } : i)),
      }));
      setCurrentUser(user);
      notify('success', 'Account activated', `Welcome to ${business.name}, ${user.name}!`);
      return { ok: true, user };
    },
    [business.name, db.invites, db.users, notify]
  );

  const addCustomer: AppContextValue['addCustomer'] = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const nextNum = 101 + db.customers.length;
      const newCust: Customer = {
        ...input,
        id: `cust_${Date.now().toString(36)}`,
        businessId: DEMO_BUSINESS_ID,
        authUid: null,
        customerCode: `DT-${nextNum}`,
        notificationPrefs: {
          pushEnabled: true,
          whatsappEnabled: input.whatsappOptIn,
          deliveryReminders: true,
          deliveryConfirmations: true,
          billingAlerts: true,
          requestUpdates: true,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setDb((prev) => ({
        ...prev,
        customers: [newCust, ...prev.customers],
        auditLogs: [
          {
            id: `aud_${Date.now()}`,
            businessId: DEMO_BUSINESS_ID,
            entityType: 'customer',
            entityId: newCust.id,
            action: 'customer.created',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Added customer ${newCust.name} (${newCust.locality})`,
            createdAt: nowIso,
          },
          ...prev.auditLogs,
        ],
      }));
      notify('success', 'Customer added', `${newCust.name} (${newCust.customerCode}) created.`);
      return newCust;
    },
    [currentUser, db.customers.length, notify]
  );

  const updateCustomer = useCallback(
    (customerId: string, patch: Partial<Customer>) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === customerId ? { ...c, ...patch, updatedAt: nowIso } : c)),
      }));
      notify('success', 'Customer updated');
    },
    [notify]
  );

  const generateCustomerInvite = useCallback(
    (customerId: string) => {
      const customer = db.customers.find((c) => c.id === customerId);
      const token = `inv-${customerId.replace('cust_', '')}-${Date.now().toString(36)}`;
      if (customer) {
        const nowIso = new Date().toISOString();
        setDb((prev) => ({
          ...prev,
          invites: [
            {
              token,
              businessId: customer.businessId,
              customerId: customer.id,
              customerName: customer.name,
              phone: customer.phone,
              email: customer.email ?? `${customerId}@portal.doodhtrack.in`,
              createdAt: nowIso,
              expiresAt: `${addDaysToDateKey(todayIST, 30)}T23:59:59Z`,
              usedAt: null,
            },
            ...prev.invites,
          ],
          customers: prev.customers.map((c) =>
            c.id === customerId ? { ...c, inviteToken: token, inviteSentAt: nowIso } : c
          ),
        }));
      }
      return `${window.location.origin}/invite/${token}`;
    },
    [db.customers, todayIST]
  );

  const addProduct: AppContextValue['addProduct'] = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const pricePaise = rupeesToPaise(input.priceRupees);
      const id = `prod_${Date.now().toString(36)}`;
      setDb((prev) => ({
        ...prev,
        products: [
          ...prev.products,
          {
            id,
            businessId: DEMO_BUSINESS_ID,
            name: input.name,
            description: input.description,
            unit: input.unit,
            active: input.active,
            currentPricePaise: pricePaise,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ],
        productPriceHistory: [
          ...prev.productPriceHistory,
          {
            id: `ph_${Date.now().toString(36)}`,
            businessId: DEMO_BUSINESS_ID,
            productId: id,
            pricePerUnitPaise: pricePaise,
            effectiveFrom: todayIST,
            effectiveTo: null,
            changedBy: currentUser?.uid ?? 'usr_admin',
            createdAt: nowIso,
          },
        ],
      }));
      notify('success', 'Product added', `${input.name} at ${formatINR(pricePaise)} / ${input.unit}`);
    },
    [currentUser?.uid, notify, todayIST]
  );

  const updateProductPrice = useCallback(
    (productId: string, priceRupees: number, effectiveFrom: string = todayIST) => {
      const pricePaise = rupeesToPaise(priceRupees);
      const nowIso = new Date().toISOString();
      const prevEnd = addDaysToDateKey(effectiveFrom, -1);
      setDb((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, currentPricePaise: pricePaise, updatedAt: nowIso } : p
        ),
        productPriceHistory: [
          ...prev.productPriceHistory.map((h) =>
            h.productId === productId && h.effectiveTo === null ? { ...h, effectiveTo: prevEnd } : h
          ),
          {
            id: `ph_${Date.now().toString(36)}`,
            businessId: DEMO_BUSINESS_ID,
            productId,
            pricePerUnitPaise: pricePaise,
            effectiveFrom,
            effectiveTo: null,
            changedBy: currentUser?.uid ?? 'usr_admin',
            createdAt: nowIso,
          },
        ],
        auditLogs: [
          {
            id: `aud_${Date.now()}`,
            businessId: DEMO_BUSINESS_ID,
            entityType: 'product',
            entityId: productId,
            action: 'product.price_updated',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Updated product rate to ${formatINR(pricePaise)} effective ${effectiveFrom}. Historical delivery prices preserved.`,
            createdAt: nowIso,
          },
          ...prev.auditLogs,
        ],
      }));
      notify('success', 'Price updated', `New rate ${formatINR(pricePaise)} logged to price history.`);
    },
    [currentUser, notify, todayIST]
  );

  const toggleProductActive = useCallback(
    (productId: string) => {
      setDb((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === productId ? { ...p, active: !p.active } : p)),
      }));
      notify('info', 'Product status updated');
    },
    [notify]
  );

  const createSubscription: AppContextValue['createSubscription'] = useCallback(
    (input) => {
      const product = db.products.find((p) => p.id === input.productId);
      if (!product) return;
      const nowIso = new Date().toISOString();
      const id = `sub_${Date.now().toString(36)}`;
      setDb((prev) => ({
        ...prev,
        subscriptions: [
          {
            id,
            businessId: DEMO_BUSINESS_ID,
            customerId: input.customerId,
            productId: input.productId,
            quantity: input.quantity,
            unit: product.unit,
            deliveryTime: input.deliveryTime,
            deliveryDays: input.deliveryDays,
            pricePerUnitPaise: product.currentPricePaise,
            effectiveFrom: input.effectiveFrom,
            effectiveTo: null,
            status: 'active',
            notificationMinutesBefore: input.notificationMinutesBefore,
            previousSubscriptionId: null,
            version: 1,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...prev.subscriptions,
        ],
      }));
      notify('success', 'Subscription created');
    },
    [db.products, notify]
  );

  const pauseSubscription = useCallback(
    (subscriptionId: string) => {
      setDb((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) =>
          s.id === subscriptionId ? { ...s, status: 'paused', updatedAt: new Date().toISOString() } : s
        ),
      }));
      notify('info', 'Subscription paused');
    },
    [notify]
  );

  const resumeSubscription = useCallback(
    (subscriptionId: string) => {
      setDb((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) =>
          s.id === subscriptionId ? { ...s, status: 'active', updatedAt: new Date().toISOString() } : s
        ),
      }));
      notify('success', 'Subscription resumed');
    },
    [notify]
  );

  const endSubscription = useCallback(
    (subscriptionId: string) => {
      setDb((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) =>
          s.id === subscriptionId
            ? { ...s, status: 'ended', effectiveTo: todayIST, updatedAt: new Date().toISOString() }
            : s
        ),
      }));
      notify('info', 'Subscription ended');
    },
    [notify, todayIST]
  );

  const editSubscriptionVersioned = useCallback(
    (subscriptionId: string, quantity: number, effectiveFrom: string, deliveryTime: string) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => {
        const old = prev.subscriptions.find((s) => s.id === subscriptionId);
        if (!old) return prev;
        const newSub = {
          ...old,
          id: `sub_${Date.now().toString(36)}`,
          quantity,
          deliveryTime,
          effectiveFrom,
          effectiveTo: null,
          status: 'active' as const,
          previousSubscriptionId: old.id,
          version: old.version + 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        return {
          ...prev,
          subscriptions: [
            newSub,
            ...prev.subscriptions.map((s) =>
              s.id === subscriptionId
                ? { ...s, status: 'superseded' as const, effectiveTo: addDaysToDateKey(effectiveFrom, -1), updatedAt: nowIso }
                : s
            ),
          ],
          subscriptionChanges: [
            {
              id: `subchg_${Date.now().toString(36)}`,
              businessId: old.businessId,
              customerId: old.customerId,
              oldSubscriptionId: old.id,
              newSubscriptionId: newSub.id,
              requestId: null,
              changeType: quantity >= old.quantity ? 'quantity_increase' : 'quantity_decrease',
              previousQuantity: old.quantity,
              newQuantity: quantity,
              effectiveFrom,
              actorId: currentUser?.uid ?? 'usr_admin',
              note: 'Admin versioned update',
              createdAt: nowIso,
            },
            ...prev.subscriptionChanges,
          ],
        };
      });
      notify('success', 'New subscription version created', 'Previous version preserved for historical billing.');
    },
    [currentUser?.uid, notify]
  );

  const generateDeliveriesForDate = useCallback(
    (dateKey: string) => {
      const res = generateDailyDeliveries(db, DEMO_BUSINESS_ID, dateKey, currentUser?.uid ?? 'usr_admin');
      setDb(res.nextDb);
      notify(
        'success',
        'Daily deliveries synced',
        `Created ${res.created.length} record(s), skipped ${res.skippedExisting} existing.`
      );
      return { created: res.created.length, skipped: res.skippedExisting };
    },
    [currentUser?.uid, db, notify]
  );

  const updateDelivery: AppContextValue['updateDelivery'] = useCallback(
    (params) => {
      if (!currentUser) return false;
      try {
        const res = updateDeliveryStatus(db, { ...params, actor: currentUser });
        setDb(res.nextDb);
        notify('success', `Marked ${params.newStatus.replace(/_/g, ' ')}`);
        return true;
      } catch (err) {
        notify('error', 'Update failed', err instanceof Error ? err.message : 'Unable to update delivery');
        return false;
      }
    },
    [currentUser, db, notify]
  );

  const submitChangeRequest: AppContextValue['submitChangeRequest'] = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const sub = input.subscriptionId ? db.subscriptions.find((s) => s.id === input.subscriptionId) : null;
      const req: ChangeRequest = {
        id: `req_${Date.now().toString(36)}`,
        businessId: DEMO_BUSINESS_ID,
        customerId: input.customerId,
        subscriptionId: input.subscriptionId,
        deliveryId: input.deliveryId ?? null,
        changeType: input.changeType,
        oldValue: sub ? { quantity: sub.quantity, productId: sub.productId, deliveryTime: sub.deliveryTime } : {},
        requestedValue: {
          quantity: input.requestedQuantity,
          productId: input.requestedProductId,
          pauseStartDate: input.changeType === 'pause_subscription' ? input.requestedEffectiveDate : undefined,
          pauseEndDate: input.changeType === 'pause_subscription' ? input.pauseEndDate || input.requestedEffectiveDate : undefined,
        },
        requestedEffectiveDate: input.requestedEffectiveDate,
        status: 'pending',
        customerNote: input.customerNote,
        reviewedBy: null,
        reviewedAt: null,
        adminNote: '',
        appliedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setDb((prev) => ({ ...prev, changeRequests: [req, ...prev.changeRequests] }));
      notify('success', 'Request submitted', 'Sent to the dairy owner for approval.');
      return req;
    },
    [db.subscriptions, notify]
  );

  const cancelChangeRequest = useCallback(
    (requestId: string) => {
      setDb((prev) => ({
        ...prev,
        changeRequests: prev.changeRequests.map((r) =>
          r.id === requestId && r.status === 'pending'
            ? { ...r, status: 'cancelled', updatedAt: new Date().toISOString() }
            : r
        ),
      }));
      notify('info', 'Request cancelled');
    },
    [notify]
  );

  const approveRequest: AppContextValue['approveRequest'] = useCallback(
    (requestId, adminNote, allowRetroactive) => {
      if (!currentUser) return { ok: false, error: 'Sign in required' };
      try {
        const res = approveChangeRequest(db, {
          requestId,
          actor: currentUser,
          adminNote,
          allowRetroactiveReconciliation: allowRetroactive,
        });
        const outMsg = res.newSubscription
          ? `Created v${res.newSubscription.version} (${res.newSubscription.quantity} L). Updated ${res.updatedDeliveriesCount} future scheduled deliveries.`
          : 'Request approved and applied.';
        setDb(res.nextDb);
        notify('success', 'Request approved', outMsg);
        return { ok: true, message: outMsg };
      } catch (err) {
        if (err instanceof DomainError) {
          if (err.code !== 'RETROACTIVE_RECONCILIATION_REQUIRED') {
            notify('error', 'Approval blocked', err.message);
          }
          return { ok: false, code: err.code, error: err.message };
        }
        return { ok: false, error: 'Failed to approve request' };
      }
    },
    [currentUser, db, notify]
  );

  const rejectRequest = useCallback(
    (requestId: string, adminNote?: string) => {
      if (!currentUser) return false;
      try {
        const res = rejectChangeRequest(db, { requestId, actor: currentUser, adminNote });
        setDb(res.nextDb);
        notify('info', 'Request rejected');
        return true;
      } catch (err) {
        notify('error', 'Action failed', err instanceof Error ? err.message : 'Unable to reject');
        return false;
      }
    },
    [currentUser, db, notify]
  );

  const issueInvoiceForCustomer = useCallback(
    (customerId: string, billingPeriod: string, allowWithUnresolved?: boolean) => {
      if (!currentUser) return false;
      try {
        const res = generateMonthlyInvoice(db, {
          businessId: DEMO_BUSINESS_ID,
          customerId,
          billingPeriod,
          actor: currentUser,
          allowWithUnresolved,
        });
        setDb(res.nextDb);
        notify('success', 'Invoice generated & locked');
        return true;
      } catch (err) {
        notify('error', 'Cannot issue invoice', err instanceof Error ? err.message : 'Error');
        return false;
      }
    },
    [currentUser, db, notify]
  );

  const issueAllInvoicesForMonth = useCallback(
    (billingPeriod: string, allowWithUnresolved?: boolean) => {
      if (!currentUser) return 0;
      let issued = 0;
      let next = db;
      for (const c of db.customers) {
        try {
          const res = generateMonthlyInvoice(next, {
            businessId: DEMO_BUSINESS_ID,
            customerId: c.id,
            billingPeriod,
            actor: currentUser,
            allowWithUnresolved,
          });
          next = res.nextDb;
          issued += 1;
        } catch {
          // Skip duplicate or unresolved customer invoices cleanly
        }
      }
      setDb(next);
      if (issued > 0) {
        notify('success', `Issued ${issued} invoice(s)`, `Locked for ${billingPeriod}`);
      } else {
        notify('info', 'No new invoices issued', 'Either already generated or unresolved deliveries remain.');
      }
      return issued;
    },
    [currentUser, db, notify]
  );

  const addPayment: AppContextValue['addPayment'] = useCallback(
    (input) => {
      if (!currentUser) return false;
      try {
        const amountPaise = rupeesToPaise(input.amountRupees);
        const res = recordPayment(db, {
          businessId: DEMO_BUSINESS_ID,
          customerId: input.customerId,
          amountPaise,
          method: input.method,
          transactionReference: input.transactionReference,
          paymentDate: input.paymentDate,
          notes: input.notes,
          actor: currentUser,
          autoAllocate: input.autoAllocate,
        });
        setDb(res.nextDb);
        notify(
          'success',
          currentUser.role === 'admin' ? 'Payment recorded' : 'UPI claim submitted',
          currentUser.role === 'admin'
            ? `${formatINR(amountPaise)} allocated cleanly.`
            : 'Your claim is pending owner verification.'
        );
        return true;
      } catch (err) {
        notify('error', 'Payment error', err instanceof Error ? err.message : 'Unable to record payment');
        return false;
      }
    },
    [currentUser, db, notify]
  );

  const verifyCustomerPayment = useCallback(
    (paymentId: string, approve: boolean) => {
      if (!currentUser) return false;
      try {
        const res = verifyPayment(db, { paymentId, approve, actor: currentUser });
        setDb(res.nextDb);
        notify('success', approve ? 'UPI payment verified & allocated' : 'UPI claim rejected');
        return true;
      } catch (err) {
        notify('error', 'Verification failed', err instanceof Error ? err.message : 'Error');
        return false;
      }
    },
    [currentUser, db, notify]
  );

  const manualAllocatePayment = useCallback(
    (paymentId: string, invoiceId: string, amountRupees: number) => {
      if (!currentUser) return false;
      try {
        const res = allocatePaymentToInvoice(db, {
          paymentId,
          invoiceId,
          amountPaise: rupeesToPaise(amountRupees),
          actor: currentUser,
        });
        setDb(res.nextDb);
        notify('success', 'Payment allocated');
        return true;
      } catch (err) {
        notify('error', 'Allocation failed', err instanceof Error ? err.message : 'Error');
        return false;
      }
    },
    [currentUser, db, notify]
  );

  const retryNotification = useCallback(
    (notificationId: string) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => {
        const target = prev.notificationQueue.find((n) => n.id === notificationId);
        if (!target) return prev;
        const canSend = target.channel === 'push' ? isFcmConfigured : prev.businessSettings[0].whatsappConfigured;
        if (!canSend) {
          return {
            ...prev,
            notificationQueue: prev.notificationQueue.map((n) =>
              n.id === notificationId
                ? {
                    ...n,
                    attempts: n.attempts + 1,
                    errorMessage:
                      n.channel === 'whatsapp'
                        ? 'Still waiting for WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID secrets on Cloud Functions.'
                        : 'FCM Web Push VAPID key not configured in environment.',
                    updatedAt: nowIso,
                  }
                : n
            ),
          };
        }
        return {
          ...prev,
          notificationQueue: prev.notificationQueue.map((n) =>
            n.id === notificationId ? { ...n, status: 'sent', attempts: n.attempts + 1, errorMessage: null, sentAt: nowIso, updatedAt: nowIso } : n
          ),
        };
      });
      notify('info', 'Retry attempted', 'Credentials check recorded in notification log.');
    },
    [notify]
  );

  const updateSettings = useCallback(
    (businessPatch: Partial<Business>, settingsPatch: Partial<BusinessSettings>) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        businesses: prev.businesses.map((b, i) => (i === 0 ? { ...b, ...businessPatch, updatedAt: nowIso } : b)),
        businessSettings: prev.businessSettings.map((s, i) => (i === 0 ? { ...s, ...settingsPatch, updatedAt: nowIso } : s)),
      }));
      notify('success', 'Settings saved');
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    setDb(createDemoSeedDatabase());
    notify('info', 'Demo dataset reset to clean seed state');
  }, [notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      mode,
      firebaseConfigured: isFirebaseConfigured,
      fcmConfigured: isFcmConfigured,
      whatsappConfigured: settings.whatsappConfigured,
      db,
      currentUser,
      business,
      settings,
      todayIST,
      toasts,
      dismissToast,
      notify,
      login,
      loginAsDemoRole,
      logout,
      acceptInvite,
      addCustomer,
      updateCustomer,
      generateCustomerInvite,
      addProduct,
      updateProductPrice,
      toggleProductActive,
      createSubscription,
      pauseSubscription,
      resumeSubscription,
      endSubscription,
      editSubscriptionVersioned,
      generateDeliveriesForDate,
      updateDelivery,
      submitChangeRequest,
      cancelChangeRequest,
      approveRequest,
      rejectRequest,
      issueInvoiceForCustomer,
      issueAllInvoicesForMonth,
      addPayment,
      verifyCustomerPayment,
      manualAllocatePayment,
      retryNotification,
      updateSettings,
      resetDemoData,
    }),
    [
      mode,
      settings,
      db,
      currentUser,
      business,
      todayIST,
      toasts,
      dismissToast,
      notify,
      login,
      loginAsDemoRole,
      logout,
      acceptInvite,
      addCustomer,
      updateCustomer,
      generateCustomerInvite,
      addProduct,
      updateProductPrice,
      toggleProductActive,
      createSubscription,
      pauseSubscription,
      resumeSubscription,
      endSubscription,
      editSubscriptionVersioned,
      generateDeliveriesForDate,
      updateDelivery,
      submitChangeRequest,
      cancelChangeRequest,
      approveRequest,
      rejectRequest,
      issueInvoiceForCustomer,
      issueAllInvoicesForMonth,
      addPayment,
      verifyCustomerPayment,
      manualAllocatePayment,
      retryNotification,
      updateSettings,
      resetDemoData,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {/* Toast viewport */}
      <div className="fixed top-16 md:top-auto md:bottom-5 right-3 md:right-4 z-[60] flex flex-col gap-2 max-w-xs md:max-w-sm w-[calc(100%-1.5rem)] pointer-events-none no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-2.5 bg-surface border border-surface-border shadow-popover rounded-card px-3.5 py-3 text-[13px]"
          >
            {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-status-success shrink-0 mt-0.5" />}
            {toast.tone === 'error' && <AlertTriangle className="h-4 w-4 text-status-error shrink-0 mt-0.5" />}
            {toast.tone === 'info' && <Info className="h-4 w-4 text-status-info shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-ink">{toast.title}</p>
              {toast.description && <p className="text-[12px] text-ink-secondary mt-0.5">{toast.description}</p>}
            </div>
            <button onClick={() => dismissToast(toast.id)} className="text-ink-muted hover:text-ink">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
