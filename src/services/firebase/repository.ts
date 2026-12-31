import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { getFirebaseServices } from '@/lib/firebase/config';
import type {
  Business,
  BusinessSettings,
  DoodhTrackDatabase,
  InviteRecord,
  UserProfile,
} from '@/types/domain';

export function createEmptyDatabase(): DoodhTrackDatabase {
  const nowIso = new Date().toISOString();
  const placeholderBusiness: Business = {
    id: '',
    name: 'DoodhTrack',
    tagline: 'Fresh milk. Clear records. Simple management.',
    phone: '',
    whatsappNumber: '',
    address: '',
    locality: '',
    logoUrl: null,
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const placeholderSettings: BusinessSettings = {
    id: '',
    businessId: '',
    defaultReminderMinutes: 15,
    workingDeliveryDays: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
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
  };
  return {
    users: [],
    businesses: [placeholderBusiness],
    businessSettings: [placeholderSettings],
    customers: [],
    products: [],
    productPriceHistory: [],
    subscriptions: [],
    subscriptionChanges: [],
    customerPauses: [],
    changeRequests: [],
    deliveryRecords: [],
    deliveryEvents: [],
    invoices: [],
    payments: [],
    paymentAllocations: [],
    notificationQueue: [],
    notificationLogs: [],
    expenses: [],
    auditLogs: [],
    invites: [],
  };
}

export async function firebaseSignIn(email: string, password: string): Promise<UserProfile> {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase is not configured.');
  const cred = await signInWithEmailAndPassword(svc.auth, email.trim(), password);
  const profile = await fetchUserProfile(cred.user.uid);
  if (!profile || !profile.isActive) {
    await signOut(svc.auth);
    throw new Error('Account profile is missing or inactive. Contact the dairy administrator.');
  }
  return profile;
}

export async function firebaseSignOut(): Promise<void> {
  const svc = getFirebaseServices();
  if (!svc) return;
  await signOut(svc.auth);
}

export async function firebaseSendPasswordReset(email: string): Promise<void> {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase is not configured.');
  await sendPasswordResetEmail(svc.auth, email.trim());
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const svc = getFirebaseServices();
  if (!svc) return null;
  const snap = await getDoc(doc(svc.db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

/**
 * Subscribe strictly to the Firestore documents the signed-in role is allowed
 * to read per firestore.rules. Never loads demo data in live Firebase mode.
 */
export function subscribeAuthorizedDatabase(
  user: UserProfile,
  onCollectionUpdate: <K extends keyof DoodhTrackDatabase>(
    key: K,
    rows: DoodhTrackDatabase[K]
  ) => void,
  onError: (err: Error) => void
): () => void {
  const svc = getFirebaseServices();
  if (!svc) return () => {};
  const { db } = svc;
  const unsubs: Unsubscribe[] = [];

  const listen = <K extends keyof DoodhTrackDatabase>(
    key: K,
    q: ReturnType<typeof query>
  ) => {
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) })) as DoodhTrackDatabase[K];
          onCollectionUpdate(key, rows);
        },
        (err) => onError(err)
      )
    );
  };

  // Single-document business record
  unsubs.push(
    onSnapshot(
      doc(db, 'businesses', user.businessId),
      (snap) => {
        if (snap.exists()) {
          onCollectionUpdate('businesses', [{ id: snap.id, ...(snap.data() as object) } as Business]);
        }
      },
      onError
    )
  );

  // Products are readable by all active users in the business
  listen('products', query(collection(db, 'products'), where('businessId', '==', user.businessId)));
  listen(
    'productPriceHistory',
    query(collection(db, 'productPriceHistory'), where('businessId', '==', user.businessId))
  );

  if (user.role === 'admin') {
    unsubs.push(
      onSnapshot(
        doc(db, 'businessSettings', user.businessId),
        (snap) => {
          if (snap.exists()) {
            onCollectionUpdate('businessSettings', [
              { id: snap.id, ...(snap.data() as object) } as BusinessSettings,
            ]);
          }
        },
        onError
      )
    );

    const adminCollections: Array<keyof DoodhTrackDatabase> = [
      'users',
      'customers',
      'subscriptions',
      'subscriptionChanges',
      'customerPauses',
      'changeRequests',
      'deliveryRecords',
      'deliveryEvents',
      'invoices',
      'payments',
      'paymentAllocations',
      'notificationQueue',
      'notificationLogs',
      'expenses',
      'auditLogs',
    ];
    for (const col of adminCollections) {
      listen(col, query(collection(db, col), where('businessId', '==', user.businessId)));
    }
  } else if (user.role === 'delivery_staff') {
    const staffCollections: Array<keyof DoodhTrackDatabase> = [
      'customers',
      'subscriptions',
      'customerPauses',
      'deliveryRecords',
      'deliveryEvents',
    ];
    for (const col of staffCollections) {
      listen(col, query(collection(db, col), where('businessId', '==', user.businessId)));
    }
  } else if (user.role === 'customer' && user.customerId) {
    unsubs.push(
      onSnapshot(
        doc(db, 'customers', user.customerId),
        (snap) => {
          if (snap.exists()) {
            onCollectionUpdate('customers', [
              { id: snap.id, ...(snap.data() as object) } as DoodhTrackDatabase['customers'][number],
            ]);
          }
        },
        onError
      )
    );
    const customerCollections: Array<keyof DoodhTrackDatabase> = [
      'subscriptions',
      'subscriptionChanges',
      'customerPauses',
      'changeRequests',
      'deliveryRecords',
      'invoices',
      'payments',
      'paymentAllocations',
      'notificationQueue',
      'notificationLogs',
    ];
    for (const col of customerCollections) {
      listen(
        col,
        query(
          collection(db, col),
          where('businessId', '==', user.businessId),
          where('customerId', '==', user.customerId)
        )
      );
    }
  }

  return () => {
    for (const u of unsubs) u();
  };
}

export async function fetchInviteRecord(token: string): Promise<InviteRecord | null> {
  const svc = getFirebaseServices();
  if (!svc || !token) return null;
  const snap = await getDoc(doc(svc.db, 'invites', token));
  if (!snap.exists()) return null;
  return snap.data() as InviteRecord;
}

/** Recursively remove undefined values so Firestore never rejects writes. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function createFirestoreInvite(invite: InviteRecord): Promise<void> {
  const svc = getFirebaseServices();
  if (!svc) return;
  await setDoc(doc(svc.db, 'invites', invite.token), stripUndefined(invite));
}

/**
 * Create a real Firebase Auth customer account and bind it strictly to the
 * admin-issued invite's customerId & businessId inside one atomic batch.
 */
export async function redeemFirestoreInvite(params: {
  token: string;
  invite: InviteRecord;
  email: string;
  password: string;
}): Promise<UserProfile> {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase is not configured.');
  const cleanEmail = params.email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(svc.auth, cleanEmail, params.password);
  const uid = cred.user.uid;
  const nowIso = new Date().toISOString();

  const profile: UserProfile = {
    uid,
    businessId: params.invite.businessId,
    role: 'customer',
    customerId: params.invite.customerId,
    name: params.invite.customerName,
    phone: params.invite.phone,
    email: cleanEmail,
    isActive: true,
    inviteToken: params.token,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const batch = writeBatch(svc.db);
  batch.set(doc(svc.db, 'users', uid), profile);
  batch.update(doc(svc.db, 'invites', params.token), {
    usedAt: nowIso,
    usedByUid: uid,
  });
  await batch.commit();
  return profile;
}

/** Commit one document create/overwrite cleanly to Firestore. */
export async function upsertFirestoreDoc<T extends { id: string }>(
  collectionName: string,
  record: T
): Promise<void> {
  const svc = getFirebaseServices();
  if (!svc) return;
  await setDoc(doc(svc.db, collectionName, record.id), stripUndefined(record), { merge: true });
}

export async function patchFirestoreDoc(
  collectionName: string,
  id: string,
  patch: Record<string, unknown>
): Promise<void> {
  const svc = getFirebaseServices();
  if (!svc) return;
  await updateDoc(doc(svc.db, collectionName, id), stripUndefined(patch));
}

/** Persist newly created/changed items in atomic Firestore batches (up to 450 ops per batch). */
export async function commitCollectionItems<T extends { id: string }>(
  collectionName: string,
  items: T[]
): Promise<void> {
  const svc = getFirebaseServices();
  if (!svc || items.length === 0) return;
  const CHUNK = 450;
  for (let i = 0; i < items.length; i += CHUNK) {
    const batch = writeBatch(svc.db);
    for (const item of items.slice(i, i + CHUNK)) {
      batch.set(doc(svc.db, collectionName, item.id), stripUndefined(item), { merge: true });
    }
    await batch.commit();
  }
}

/** Call backend transactional Cloud Function for change request approval. */
export async function callApproveChangeRequestTx(params: {
  requestId: string;
  adminNote?: string;
  allowRetroactive?: boolean;
}): Promise<{ newSubscriptionId: string; customerId: string }> {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase is not configured.');
  const fn = httpsCallable<
    { requestId: string; adminNote?: string; allowRetroactive?: boolean },
    { newSubscriptionId: string; customerId: string }
  >(svc.functions, 'approveChangeRequestTx');
  const res = await fn(params);
  return res.data;
}

/**
 * Compute changed/added docs between two DoodhTrackDatabase snapshots and
 * persist them to Firestore cleanly (used in live Firebase mode).
 */
export async function syncStateDiffToFirestore(
  prev: DoodhTrackDatabase,
  next: DoodhTrackDatabase,
  collections: Array<keyof DoodhTrackDatabase>
): Promise<void> {
  const svc = getFirebaseServices();
  if (!svc) return;
  const tasks: Promise<void>[] = [];
  for (const col of collections) {
    const prevRows = prev[col] as Array<{ id?: string }>;
    const nextRows = next[col] as Array<{ id?: string }>;
    const prevMap = new Map(prevRows.map((r) => [r.id ?? '', JSON.stringify(r)]));
    const changed = nextRows.filter((r) => {
      if (!r.id) return false;
      return prevMap.get(r.id) !== JSON.stringify(r);
    }) as Array<{ id: string }>;
    if (changed.length > 0) {
      tasks.push(commitCollectionItems(col, changed));
    }
  }
  await Promise.all(tasks);
}
