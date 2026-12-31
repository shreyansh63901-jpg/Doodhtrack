import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  isFcmConfigured,
  isFirebaseConfigured,
  getFirebaseServices,
  registerMessagingServiceWorker,
} from '@/lib/firebase/config';
import { onAuthStateChanged } from 'firebase/auth';
import {
  callApproveChangeRequestTx,
  createEmptyDatabase,
  createFirestoreInvite,
  fetchUserProfile,
  firebaseSignIn,
  firebaseSignOut,
  subscribeAuthorizedDatabase,
  syncStateDiffToFirestore,
} from '@/services/firebase/repository';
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
  actionLabel?: string;
  onAction?: () => void;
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
  notify: (
    tone: ToastMessage['tone'],
    title: string,
    description?: string,
    options?: { actionLabel?: string; onAction?: () => void; durationMs?: number }
  ) => void;

  // Auth
  authLoading: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string; user?: UserProfile }>;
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
  const mode: 'demo' | 'firebase' = isFirebaseConfigured ? 'firebase' : 'demo';
  const [db, setDb] = useState<DoodhTrackDatabase>(() =>
    isFirebaseConfigured ? createEmptyDatabase() : createDemoSeedDatabase()
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const todayIST = getTodayIST();

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (
      tone: ToastMessage['tone'],
      title: string,
      description?: string,
      options?: { actionLabel?: string; onAction?: () => void; durationMs?: number }
    ) => {
      const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const duration = options?.durationMs ?? (options?.onAction ? 8000 : 3400);
      setToasts((prev) => [
        ...prev.slice(-1),
        { id, tone, title, description, actionLabel: options?.actionLabel, onAction: options?.onAction },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    []
  );

  const persistIfLive = useCallback(
    (
      prev: DoodhTrackDatabase,
      next: DoodhTrackDatabase,
      collections: Array<keyof DoodhTrackDatabase>
    ) => {
      if (!isFirebaseConfigured) return;
      void syncStateDiffToFirestore(prev, next, collections).catch((err) => {
        console.error('[DoodhTrack] Firestore sync error:', err);
        notify(
          'error',
          'Could not save to cloud database',
          err instanceof Error ? err.message : 'Please check your connection and retry.'
        );
      });
    },
    [notify]
  );

  // Real Firebase Auth session & role-scoped Firestore real-time listeners
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const svc = getFirebaseServices();
    if (!svc) {
      setAuthLoading(false);
      return;
    }
    const unsubAuth = onAuthStateChanged(svc.auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setDb(createEmptyDatabase());
        setAuthLoading(false);
        return;
      }
      try {
        const profile = await fetchUserProfile(fbUser.uid);
        if (profile && profile.isActive) {
          setCurrentUser(profile);
        } else {
          setCurrentUser(null);
        }
      } catch (err) {
        console.error('[DoodhTrack] Failed loading user profile:', err);
        setCurrentUser(null);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser) return;
    const unsubDb = subscribeAuthorizedDatabase(
      currentUser,
      (key, rows) => {
        setDb((prev) => ({ ...prev, [key]: rows }));
      },
      (err) => {
        console.error('[DoodhTrack] Firestore listener error:', err);
      }
    );
    return () => unsubDb();
  }, [currentUser]);

  useEffect(() => {
    void registerMessagingServiceWorker();
  }, []);

  const business = db.businesses[0] ?? createEmptyDatabase().businesses[0];
  const settings = db.businessSettings[0] ?? createEmptyDatabase().businessSettings[0];

  const login = useCallback(
    async (email: string, password: string) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 6) {
        return { ok: false, error: 'Enter a valid email and password (min 6 characters).' };
      }

      if (isFirebaseConfigured) {
        try {
          const profile = await firebaseSignIn(normalized, password);
          setCurrentUser(profile);
          notify('success', `Signed in as ${profile.name}`);
          return { ok: true, user: profile };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Sign-in failed. Check your email and password.',
          };
        }
      }

      // Isolated demo/seed mode accounts (active only when Firebase env keys are absent).
      const matched = db.users.find((u) => u.email.toLowerCase() === normalized && u.isActive);
      if (!matched) {
        return {
          ok: false,
          error: 'Demo mode accounts: admin@doodhtrack.in or rahul.sharma@example.in (any 6+ char password).',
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
    if (isFirebaseConfigured) {
      void firebaseSignOut();
    }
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
      const bizId = currentUser?.businessId ?? DEMO_BUSINESS_ID;
      const nextNum = 101 + db.customers.length;
      const newCust: Customer = {
        ...input,
        id: `cust_${Date.now().toString(36)}`,
        businessId: bizId,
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
      const next: DoodhTrackDatabase = {
        ...db,
        customers: [newCust, ...db.customers],
        auditLogs: [
          {
            id: `aud_${Date.now()}`,
            businessId: bizId,
            entityType: 'customer',
            entityId: newCust.id,
            action: 'customer.created',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Added customer ${newCust.name} (${newCust.locality})`,
            createdAt: nowIso,
          },
          ...db.auditLogs,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['customers', 'auditLogs']);
      notify('success', 'Customer added', `${newCust.name} (${newCust.customerCode}) created.`);
      return newCust;
    },
    [currentUser, db, notify, persistIfLive]
  );

  const updateCustomer = useCallback(
    (customerId: string, patch: Partial<Customer>) => {
      const nowIso = new Date().toISOString();
      const next: DoodhTrackDatabase = {
        ...db,
        customers: db.customers.map((c) => (c.id === customerId ? { ...c, ...patch, updatedAt: nowIso } : c)),
      };
      setDb(next);
      persistIfLive(db, next, ['customers']);
      notify('success', 'Customer updated');
    },
    [db, notify, persistIfLive]
  );

  const generateCustomerInvite = useCallback(
    (customerId: string) => {
      const customer = db.customers.find((c) => c.id === customerId);
      const randBytes = new Uint8Array(12);
      crypto.getRandomValues(randBytes);
      const randHex = Array.from(randBytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const token = `inv_${randHex}`;
      if (customer) {
        const nowIso = new Date().toISOString();
        const inviteRecord = {
          token,
          businessId: customer.businessId,
          customerId: customer.id,
          customerName: customer.name,
          phone: customer.phone,
          email: customer.email ?? '',
          createdAt: nowIso,
          expiresAt: `${addDaysToDateKey(todayIST, 30)}T23:59:59Z`,
          usedAt: null,
        };
        const next: DoodhTrackDatabase = {
          ...db,
          invites: [inviteRecord, ...db.invites],
          customers: db.customers.map((c) =>
            c.id === customerId ? { ...c, inviteToken: token, inviteSentAt: nowIso } : c
          ),
        };
        setDb(next);
        if (isFirebaseConfigured) {
          void createFirestoreInvite(inviteRecord).catch((err) => {
            console.error('[DoodhTrack] Failed saving invite to Firestore:', err);
          });
        }
        persistIfLive(db, next, ['customers']);
      }
      return `${window.location.origin}/invite/${token}`;
    },
    [db, persistIfLive, todayIST]
  );

  const addProduct: AppContextValue['addProduct'] = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const bizId = currentUser?.businessId ?? DEMO_BUSINESS_ID;
      const pricePaise = rupeesToPaise(input.priceRupees);
      const id = `prod_${Date.now().toString(36)}`;
      const next: DoodhTrackDatabase = {
        ...db,
        products: [
          ...db.products,
          {
            id,
            businessId: bizId,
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
          ...db.productPriceHistory,
          {
            id: `ph_${Date.now().toString(36)}`,
            businessId: bizId,
            productId: id,
            pricePerUnitPaise: pricePaise,
            effectiveFrom: todayIST,
            effectiveTo: null,
            changedBy: currentUser?.uid ?? 'usr_admin',
            createdAt: nowIso,
          },
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['products', 'productPriceHistory']);
      notify('success', 'Product added', `${input.name} at ${formatINR(pricePaise)} / ${input.unit}`);
    },
    [currentUser, db, notify, persistIfLive, todayIST]
  );

  const updateProductPrice = useCallback(
    (productId: string, priceRupees: number, effectiveFrom: string = todayIST) => {
      const bizId = currentUser?.businessId ?? DEMO_BUSINESS_ID;
      const pricePaise = rupeesToPaise(priceRupees);
      const nowIso = new Date().toISOString();
      const prevEnd = addDaysToDateKey(effectiveFrom, -1);
      const next: DoodhTrackDatabase = {
        ...db,
        products: db.products.map((p) =>
          p.id === productId ? { ...p, currentPricePaise: pricePaise, updatedAt: nowIso } : p
        ),
        productPriceHistory: [
          ...db.productPriceHistory.map((h) =>
            h.productId === productId && h.effectiveTo === null ? { ...h, effectiveTo: prevEnd } : h
          ),
          {
            id: `ph_${Date.now().toString(36)}`,
            businessId: bizId,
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
            businessId: bizId,
            entityType: 'product',
            entityId: productId,
            action: 'product.price_updated',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Updated product rate to ${formatINR(pricePaise)} effective ${effectiveFrom}. Historical delivery prices preserved.`,
            createdAt: nowIso,
          },
          ...db.auditLogs,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['products', 'productPriceHistory', 'auditLogs']);
      notify('success', 'Price updated', `New rate ${formatINR(pricePaise)} logged to price history.`);
    },
    [currentUser, db, notify, persistIfLive, todayIST]
  );

  const toggleProductActive = useCallback(
    (productId: string) => {
      const next: DoodhTrackDatabase = {
        ...db,
        products: db.products.map((p) => (p.id === productId ? { ...p, active: !p.active } : p)),
      };
      setDb(next);
      persistIfLive(db, next, ['products']);
      notify('info', 'Product status updated');
    },
    [db, notify, persistIfLive]
  );

  const createSubscription: AppContextValue['createSubscription'] = useCallback(
    (input) => {
      const product = db.products.find((p) => p.id === input.productId);
      if (!product) return;
      const bizId = currentUser?.businessId ?? DEMO_BUSINESS_ID;
      const nowIso = new Date().toISOString();
      const id = `sub_${Date.now().toString(36)}`;
      const next: DoodhTrackDatabase = {
        ...db,
        subscriptions: [
          {
            id,
            businessId: bizId,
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
          ...db.subscriptions,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['subscriptions']);
      notify('success', 'Subscription created');
    },
    [currentUser?.businessId, db, notify, persistIfLive]
  );

  const pauseSubscription = useCallback(
    (subscriptionId: string) => {
      const nowIso = new Date().toISOString();
      const target = db.subscriptions.find((s) => s.id === subscriptionId);
      const next: DoodhTrackDatabase = {
        ...db,
        subscriptions: db.subscriptions.map((s) =>
          s.id === subscriptionId ? { ...s, status: 'paused', updatedAt: nowIso } : s
        ),
        auditLogs: [
          {
            id: `aud_${Date.now()}`,
            businessId: target?.businessId ?? currentUser?.businessId ?? DEMO_BUSINESS_ID,
            entityType: 'subscription',
            entityId: subscriptionId,
            action: 'subscription.paused',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Paused subscription ${subscriptionId}`,
            createdAt: nowIso,
          },
          ...db.auditLogs,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['subscriptions', 'auditLogs']);
      notify('info', 'Subscription paused');
    },
    [currentUser, db, notify, persistIfLive]
  );

  const resumeSubscription = useCallback(
    (subscriptionId: string) => {
      const nowIso = new Date().toISOString();
      const target = db.subscriptions.find((s) => s.id === subscriptionId);
      const next: DoodhTrackDatabase = {
        ...db,
        subscriptions: db.subscriptions.map((s) =>
          s.id === subscriptionId ? { ...s, status: 'active', updatedAt: nowIso } : s
        ),
        auditLogs: [
          {
            id: `aud_${Date.now()}`,
            businessId: target?.businessId ?? currentUser?.businessId ?? DEMO_BUSINESS_ID,
            entityType: 'subscription',
            entityId: subscriptionId,
            action: 'subscription.resumed',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Resumed subscription ${subscriptionId}`,
            createdAt: nowIso,
          },
          ...db.auditLogs,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['subscriptions', 'auditLogs']);
      notify('success', 'Subscription resumed');
    },
    [currentUser, db, notify, persistIfLive]
  );

  const endSubscription = useCallback(
    (subscriptionId: string) => {
      const nowIso = new Date().toISOString();
      const target = db.subscriptions.find((s) => s.id === subscriptionId);
      const next: DoodhTrackDatabase = {
        ...db,
        subscriptions: db.subscriptions.map((s) =>
          s.id === subscriptionId
            ? { ...s, status: 'ended', effectiveTo: todayIST, updatedAt: nowIso }
            : s
        ),
        auditLogs: [
          {
            id: `aud_${Date.now()}`,
            businessId: target?.businessId ?? currentUser?.businessId ?? DEMO_BUSINESS_ID,
            entityType: 'subscription',
            entityId: subscriptionId,
            action: 'subscription.ended',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Ended subscription ${subscriptionId} effective ${todayIST}`,
            createdAt: nowIso,
          },
          ...db.auditLogs,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['subscriptions', 'auditLogs']);
      notify('info', 'Subscription ended');
    },
    [currentUser, db, notify, persistIfLive, todayIST]
  );

  const editSubscriptionVersioned = useCallback(
    (subscriptionId: string, quantity: number, effectiveFrom: string, deliveryTime: string) => {
      const nowIso = new Date().toISOString();
      const old = db.subscriptions.find((s) => s.id === subscriptionId);
      if (!old) return;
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
      const next: DoodhTrackDatabase = {
        ...db,
        subscriptions: [
          newSub,
          ...db.subscriptions.map((s) =>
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
          ...db.subscriptionChanges,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['subscriptions', 'subscriptionChanges']);
      notify('success', 'New subscription version created', 'Previous version preserved for historical billing.');
    },
    [currentUser?.uid, db, notify, persistIfLive]
  );

  const generateDeliveriesForDate = useCallback(
    (dateKey: string) => {
      const bizId = currentUser?.businessId ?? DEMO_BUSINESS_ID;
      const res = generateDailyDeliveries(db, bizId, dateKey, currentUser?.uid ?? 'usr_admin');
      setDb(res.nextDb);
      persistIfLive(db, res.nextDb, ['deliveryRecords', 'deliveryEvents', 'notificationQueue']);
      notify(
        'success',
        'Daily deliveries synced',
        `Created ${res.created.length} record(s), skipped ${res.skippedExisting} existing.`
      );
      return { created: res.created.length, skipped: res.skippedExisting };
    },
    [currentUser, db, notify, persistIfLive]
  );

  const updateDelivery: AppContextValue['updateDelivery'] = useCallback(
    (params) => {
      if (!currentUser) return false;
      const previousRecord = db.deliveryRecords.find((d) => d.id === params.deliveryId);
      try {
        const res = updateDeliveryStatus(db, { ...params, actor: currentUser });
        setDb(res.nextDb);
        persistIfLive(db, res.nextDb, ['deliveryRecords', 'deliveryEvents', 'auditLogs', 'notificationQueue']);

        const canUndo = previousRecord && !params.allowOverrideFinalized && previousRecord.status !== params.newStatus;
        notify(
          'success',
          `Marked ${params.newStatus.replace(/_/g, ' ')}`,
          canUndo ? 'Tap Undo within 8 seconds if you tapped the wrong row.' : undefined,
          canUndo
            ? {
                actionLabel: 'Undo',
                durationMs: 8000,
                onAction: () => {
                  const nowIso = new Date().toISOString();
                  setDb((latest) => {
                    const revertedRecords = latest.deliveryRecords.map((d) =>
                      d.id === previousRecord.id ? { ...previousRecord, updatedAt: nowIso } : d
                    );
                    const undoAudit = {
                      id: `aud_undo_${Date.now()}`,
                      businessId: previousRecord.businessId,
                      entityType: 'delivery' as const,
                      entityId: previousRecord.id,
                      action: 'delivery.undone',
                      actorId: currentUser.uid,
                      actorName: currentUser.name,
                      actorRole: currentUser.role,
                      summary: `Reverted delivery (${previousRecord.deliveryDate}) back to ${previousRecord.status} via Undo`,
                      createdAt: nowIso,
                    };
                    const undoEvent = {
                      id: `devt_undo_${Date.now()}`,
                      businessId: previousRecord.businessId,
                      deliveryId: previousRecord.id,
                      event: 'status_reverted_undo',
                      previousStatus: params.newStatus,
                      newStatus: previousRecord.status,
                      actorId: currentUser.uid,
                      actorRole: currentUser.role,
                      source: 'admin_web' as const,
                      eventTime: nowIso,
                      remarks: 'One-tap Undo pressed within 8s window',
                    };
                    const undoneDb: DoodhTrackDatabase = {
                      ...latest,
                      deliveryRecords: revertedRecords,
                      deliveryEvents: [...latest.deliveryEvents, undoEvent],
                      auditLogs: [undoAudit, ...latest.auditLogs],
                    };
                    persistIfLive(latest, undoneDb, ['deliveryRecords', 'deliveryEvents', 'auditLogs']);
                    return undoneDb;
                  });
                  notify('info', 'Delivery restored', `Reverted back to ${previousRecord.status.replace(/_/g, ' ')}.`);
                },
              }
            : undefined
        );
        return true;
      } catch (err) {
        notify('error', 'Update failed', err instanceof Error ? err.message : 'Unable to update delivery');
        return false;
      }
    },
    [currentUser, db, notify, persistIfLive]
  );

  const submitChangeRequest: AppContextValue['submitChangeRequest'] = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const bizId = currentUser?.businessId ?? DEMO_BUSINESS_ID;
      const sub = input.subscriptionId ? db.subscriptions.find((s) => s.id === input.subscriptionId) : null;
      const req: ChangeRequest = {
        id: `req_${Date.now().toString(36)}`,
        businessId: bizId,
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
      const next: DoodhTrackDatabase = { ...db, changeRequests: [req, ...db.changeRequests] };
      setDb(next);
      persistIfLive(db, next, ['changeRequests']);
      notify('success', 'Request submitted', 'Sent to the dairy owner for approval.');
      return req;
    },
    [currentUser?.businessId, db, notify, persistIfLive]
  );

  const cancelChangeRequest = useCallback(
    (requestId: string) => {
      const next: DoodhTrackDatabase = {
        ...db,
        changeRequests: db.changeRequests.map((r) =>
          r.id === requestId && r.status === 'pending'
            ? { ...r, status: 'cancelled', updatedAt: new Date().toISOString() }
            : r
        ),
      };
      setDb(next);
      persistIfLive(db, next, ['changeRequests']);
      notify('info', 'Request cancelled');
    },
    [db, notify, persistIfLive]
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
        // Persist directly via Firestore batch (works on free Spark plan without Cloud Functions;
        // firestore.rules enforces admin-only writes). When Cloud Functions are deployed on Blaze,
        // set VITE_USE_CLOUD_FUNCTIONS=true to invoke approveChangeRequestTx instead.
        if (isFirebaseConfigured) {
          if (import.meta.env.VITE_USE_CLOUD_FUNCTIONS === 'true') {
            void callApproveChangeRequestTx({ requestId, adminNote, allowRetroactive }).catch((err) => {
              console.error('[DoodhTrack] Backend approval tx failed:', err);
            });
          } else {
            persistIfLive(db, res.nextDb, [
              'subscriptions',
              'subscriptionChanges',
              'customerPauses',
              'deliveryRecords',
              'deliveryEvents',
              'changeRequests',
              'notificationQueue',
              'auditLogs',
            ]);
          }
        }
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
    [currentUser, db, notify, persistIfLive]
  );

  const rejectRequest = useCallback(
    (requestId: string, adminNote?: string) => {
      if (!currentUser) return false;
      try {
        const res = rejectChangeRequest(db, { requestId, actor: currentUser, adminNote });
        setDb(res.nextDb);
        persistIfLive(db, res.nextDb, ['changeRequests', 'notificationQueue', 'auditLogs']);
        notify('info', 'Request rejected');
        return true;
      } catch (err) {
        notify('error', 'Action failed', err instanceof Error ? err.message : 'Unable to reject');
        return false;
      }
    },
    [currentUser, db, notify, persistIfLive]
  );

  const issueInvoiceForCustomer = useCallback(
    (customerId: string, billingPeriod: string, allowWithUnresolved?: boolean) => {
      if (!currentUser) return false;
      try {
        const res = generateMonthlyInvoice(db, {
          businessId: currentUser.businessId,
          customerId,
          billingPeriod,
          actor: currentUser,
          allowWithUnresolved,
        });
        setDb(res.nextDb);
        persistIfLive(db, res.nextDb, ['invoices', 'notificationQueue', 'auditLogs']);
        notify('success', 'Invoice generated & locked');
        return true;
      } catch (err) {
        notify('error', 'Cannot issue invoice', err instanceof Error ? err.message : 'Error');
        return false;
      }
    },
    [currentUser, db, notify, persistIfLive]
  );

  const issueAllInvoicesForMonth = useCallback(
    (billingPeriod: string, allowWithUnresolved?: boolean) => {
      if (!currentUser) return 0;
      let issued = 0;
      let next = db;
      for (const c of db.customers) {
        try {
          const res = generateMonthlyInvoice(next, {
            businessId: currentUser.businessId,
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
        persistIfLive(db, next, ['invoices', 'notificationQueue', 'auditLogs']);
        notify('success', `Issued ${issued} invoice(s)`, `Locked for ${billingPeriod}`);
      } else {
        notify('info', 'No new invoices issued', 'Either already generated or unresolved deliveries remain.');
      }
      return issued;
    },
    [currentUser, db, notify, persistIfLive]
  );

  const addPayment: AppContextValue['addPayment'] = useCallback(
    (input) => {
      if (!currentUser) return false;
      try {
        const amountPaise = rupeesToPaise(input.amountRupees);
        const res = recordPayment(db, {
          businessId: currentUser.businessId,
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
        persistIfLive(db, res.nextDb, ['payments', 'paymentAllocations', 'invoices', 'auditLogs']);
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
    [currentUser, db, notify, persistIfLive]
  );

  const verifyCustomerPayment = useCallback(
    (paymentId: string, approve: boolean) => {
      if (!currentUser) return false;
      try {
        const res = verifyPayment(db, { paymentId, approve, actor: currentUser });
        setDb(res.nextDb);
        persistIfLive(db, res.nextDb, ['payments', 'paymentAllocations', 'invoices', 'auditLogs']);
        notify('success', approve ? 'UPI payment verified & allocated' : 'UPI claim rejected');
        return true;
      } catch (err) {
        notify('error', 'Verification failed', err instanceof Error ? err.message : 'Error');
        return false;
      }
    },
    [currentUser, db, notify, persistIfLive]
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
        persistIfLive(db, res.nextDb, ['payments', 'paymentAllocations', 'invoices']);
        notify('success', 'Payment allocated');
        return true;
      } catch (err) {
        notify('error', 'Allocation failed', err instanceof Error ? err.message : 'Error');
        return false;
      }
    },
    [currentUser, db, notify, persistIfLive]
  );

  const retryNotification = useCallback(
    (notificationId: string) => {
      const nowIso = new Date().toISOString();
      const target = db.notificationQueue.find((n) => n.id === notificationId);
      if (!target) return;
      const canSend = target.channel === 'push' ? isFcmConfigured : settings.whatsappConfigured;
      const next: DoodhTrackDatabase = {
        ...db,
        notificationQueue: db.notificationQueue.map((n) => {
          if (n.id !== notificationId) return n;
          if (!canSend) {
            return {
              ...n,
              attempts: n.attempts + 1,
              errorMessage:
                n.channel === 'whatsapp'
                  ? 'Still waiting for WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID secrets on Cloud Functions.'
                  : 'FCM Web Push VAPID key not configured in environment.',
              updatedAt: nowIso,
            };
          }
          return {
            ...n,
            status: 'pending',
            attempts: n.attempts + 1,
            errorMessage: null,
            updatedAt: nowIso,
          };
        }),
      };
      setDb(next);
      persistIfLive(db, next, ['notificationQueue']);
      notify('info', 'Retry queued', canSend ? 'Will be dispatched by notification worker.' : 'Credentials not yet configured.');
    },
    [db, notify, persistIfLive, settings.whatsappConfigured]
  );

  const updateSettings = useCallback(
    (businessPatch: Partial<Business>, settingsPatch: Partial<BusinessSettings>) => {
      const nowIso = new Date().toISOString();
      const bizId = currentUser?.businessId ?? business.id ?? DEMO_BUSINESS_ID;
      const next: DoodhTrackDatabase = {
        ...db,
        businesses: db.businesses.map((b, i) => (i === 0 ? { ...b, ...businessPatch, updatedAt: nowIso } : b)),
        businessSettings: db.businessSettings.map((s, i) => (i === 0 ? { ...s, ...settingsPatch, updatedAt: nowIso } : s)),
        auditLogs: [
          {
            id: `aud_${Date.now()}`,
            businessId: bizId,
            entityType: 'settings',
            entityId: bizId,
            action: 'settings.updated',
            actorId: currentUser?.uid ?? 'usr_admin',
            actorName: currentUser?.name ?? 'Admin',
            actorRole: currentUser?.role ?? 'admin',
            summary: `Updated business/billing settings`,
            createdAt: nowIso,
          },
          ...db.auditLogs,
        ],
      };
      setDb(next);
      persistIfLive(db, next, ['businesses', 'businessSettings', 'auditLogs']);
      notify('success', 'Settings saved');
    },
    [business.id, currentUser, db, notify, persistIfLive]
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
      authLoading,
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
      authLoading,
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
      {/* Toast viewport with Undo support */}
      <div
        aria-live="polite"
        className="fixed top-16 md:top-auto md:bottom-5 right-3 md:right-4 z-[60] flex flex-col gap-2 max-w-xs md:max-w-sm w-[calc(100%-1.5rem)] pointer-events-none no-print"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-start gap-2.5 bg-surface border-2 border-surface-border shadow-popover rounded-card px-3.5 py-3 text-[13.5px]"
          >
            {toast.tone === 'success' && <CheckCircle2 className="h-4.5 w-4.5 text-status-success shrink-0 mt-0.5" />}
            {toast.tone === 'error' && <AlertTriangle className="h-4.5 w-4.5 text-status-error shrink-0 mt-0.5" />}
            {toast.tone === 'info' && <Info className="h-4.5 w-4.5 text-status-info shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-ink">{toast.title}</p>
              {toast.description && <p className="text-[12.5px] text-ink-secondary mt-0.5">{toast.description}</p>}
            </div>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  dismissToast(toast.id);
                }}
                className="min-h-[36px] px-3 rounded-control bg-butter text-butter-ink font-bold text-[13px] hover:opacity-90 shrink-0"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded text-ink-secondary hover:text-ink"
            >
              <X className="h-4 w-4" />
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
