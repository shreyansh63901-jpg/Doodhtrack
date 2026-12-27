import type { UserProfile } from '@/types/domain';

export function isAdmin(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.isActive && user.role === 'admin');
}

export function isCustomer(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.isActive && user.role === 'customer' && user.customerId);
}

export function isDeliveryStaff(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.isActive && user.role === 'delivery_staff');
}

export function canManageBusiness(user: UserProfile | null | undefined, businessId: string): boolean {
  return isAdmin(user) && user?.businessId === businessId;
}

export function canAccessCustomer(
  user: UserProfile | null | undefined,
  businessId: string,
  customerId: string
): boolean {
  if (!user || !user.isActive || user.businessId !== businessId) return false;
  if (user.role === 'admin' || user.role === 'delivery_staff') return true;
  return user.role === 'customer' && user.customerId === customerId;
}

export function canApproveChangeRequest(user: UserProfile | null | undefined, businessId: string): boolean {
  return canManageBusiness(user, businessId);
}

export function canRecordOrVerifyPayments(user: UserProfile | null | undefined, businessId: string): boolean {
  return canManageBusiness(user, businessId);
}

export function canIssueOrLockInvoices(user: UserProfile | null | undefined, businessId: string): boolean {
  return canManageBusiness(user, businessId);
}
