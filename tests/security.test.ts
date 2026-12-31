import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  canAccessCustomer,
  canApproveChangeRequest,
  canIssueOrLockInvoices,
  canManageBusiness,
  canRecordOrVerifyPayments,
} from '@/lib/permissions';
import { createDemoSeedDatabase, DEMO_BUSINESS_ID } from '@/services/data/seed';
import type { UserProfile } from '@/types/domain';

describe('Security Hardening & Cross-Tenant Isolation', () => {
  const db = createDemoSeedDatabase();
  const adminA = db.users.find((u) => u.role === 'admin')!;
  const customerA = db.users.find((u) => u.uid === 'usr_rahul')!;
  const staffA: UserProfile = {
    uid: 'usr_staff_a',
    businessId: DEMO_BUSINESS_ID,
    role: 'delivery_staff',
    customerId: null,
    name: 'Ramesh Staff',
    phone: '+91 90000 00001',
    email: 'staff@doodhtrack.in',
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
  const adminB: UserProfile = {
    uid: 'usr_admin_b',
    businessId: 'biz_other_dairy',
    role: 'admin',
    customerId: null,
    name: 'Other Dairy Owner',
    phone: '+91 90000 00002',
    email: 'owner@other.in',
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };

  it('isolates one dairy admin completely from another dairy', () => {
    expect(canManageBusiness(adminA, DEMO_BUSINESS_ID)).toBe(true);
    expect(canManageBusiness(adminB, DEMO_BUSINESS_ID)).toBe(false);
    expect(canAccessCustomer(adminB, DEMO_BUSINESS_ID, 'cust_rahul')).toBe(false);
    expect(canIssueOrLockInvoices(adminB, DEMO_BUSINESS_ID)).toBe(false);
    expect(canRecordOrVerifyPayments(adminB, DEMO_BUSINESS_ID)).toBe(false);
  });

  it('enforces least privilege for delivery_staff role', () => {
    expect(canAccessCustomer(staffA, DEMO_BUSINESS_ID, 'cust_rahul')).toBe(true);
    expect(canAccessCustomer(staffA, 'biz_other_dairy', 'cust_rahul')).toBe(false);
    expect(canApproveChangeRequest(staffA, DEMO_BUSINESS_ID)).toBe(false);
    expect(canIssueOrLockInvoices(staffA, DEMO_BUSINESS_ID)).toBe(false);
    expect(canRecordOrVerifyPayments(staffA, DEMO_BUSINESS_ID)).toBe(false);
  });

  it('prevents inactive users from accessing any record', () => {
    const disabledCustomer: UserProfile = { ...customerA, isActive: false };
    const disabledAdmin: UserProfile = { ...adminA, isActive: false };
    expect(canAccessCustomer(disabledCustomer, DEMO_BUSINESS_ID, 'cust_rahul')).toBe(false);
    expect(canManageBusiness(disabledAdmin, DEMO_BUSINESS_ID)).toBe(false);
  });

  it('firestore.rules enforces invite expiry, customer role lock, locked-invoice math, and cross-tenant guards', () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    // Invite expiry & role lock
    expect(rules).toContain("request.resource.data.role == 'customer'");
    expect(rules).toContain('request.resource.data.usedAt <= resource.data.expiresAt');
    expect(rules).toContain('request.resource.data.createdAt <=');
    // Locked invoice financial math invariants
    expect(rules).toContain('request.resource.data.balancePaise == resource.data.totalAmountPaise - request.resource.data.paymentsAppliedPaise');
    expect(rules).toContain('request.resource.data.paymentsAppliedPaise <= resource.data.totalAmountPaise');
    // Payment allocation safety
    expect(rules).toContain('request.resource.data.allocatedAmountPaise <= request.resource.data.amountPaise');
    // Historical delivery price immutability after finalization
    expect(rules).toContain('request.resource.data.pricePerUnitPaise == resource.data.pricePerUnitPaise');
    // Cross-tenant update guard & bounded sizes
    expect(rules).toContain('request.resource.data.businessId == resource.data.businessId');
    expect(rules).toContain('customerNote.size() <= 500');
  });

  it('vercel.json includes Content-Security-Policy and essential security headers', () => {
    const vercelCfg = readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8');
    expect(vercelCfg).toContain('Content-Security-Policy');
    expect(vercelCfg).toContain('X-Content-Type-Options');
    expect(vercelCfg).toContain('X-Frame-Options');
    expect(vercelCfg).toContain('Referrer-Policy');
    expect(vercelCfg).toContain('Permissions-Policy');
  });
});
