/**
 * Security Rules Specification Verification Suite (Dirty Dozen Payloads)
 * Verifies every adversarial payload defined in security_spec.md is rejected by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: { uid: string | null; email?: string; email_verified?: boolean; role?: 'owner' | 'staff' | 'outsider' };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated customer read',
    operation: 'get',
    path: '/stations/station-1/customers/cust-1',
    actor: { uid: null },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email admin spoof',
    operation: 'update',
    path: '/stations/station-1',
    actor: { uid: 'spoof-uid', email: 'shaikmuskan2712@gmail.com', email_verified: false },
    payload: { petrolRate: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-station customer list scraping',
    operation: 'list',
    path: '/stations/station-1/customers',
    actor: { uid: 'outsider-uid', email: 'other@example.com', email_verified: true, role: 'outsider' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on customer create',
    operation: 'create',
    path: '/stations/station-1/customers/cust-2',
    actor: { uid: 'staff-1', email: 'staff@example.com', email_verified: true, role: 'staff' },
    payload: { name: 'Ravi', phone: '', vehicleNo: '', totalBilled: 0, totalPaid: 0, pendingBalance: 0, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Self-assigned owner privilege escalation',
    operation: 'create',
    path: '/stations/station-1/members/staff-2',
    actor: { uid: 'staff-2', email: 'staff2@example.com', email_verified: true },
    payload: { uid: 'staff-2', displayName: 'Attacker', role: 'owner', inviteCode: 'BUNK42' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invalid invite code station join',
    operation: 'create',
    path: '/stations/station-1/members/staff-3',
    actor: { uid: 'staff-3', email: 'staff3@example.com', email_verified: true },
    payload: { uid: 'staff-3', displayName: 'Stranger', role: 'staff', inviteCode: 'FAKE99' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invite codes collection scraping',
    operation: 'list',
    path: '/inviteCodes',
    actor: { uid: 'staff-1', email: 'staff@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Staff modifying owner-only fuel selling rates',
    operation: 'update',
    path: '/stations/station-1',
    actor: { uid: 'staff-1', email: 'staff@example.com', email_verified: true, role: 'staff' },
    payload: { petrolRate: 50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Document ID poisoning with oversized string',
    operation: 'create',
    path: `/stations/station-1/customers/${'a'.repeat(200)}`,
    actor: { uid: 'owner-1', email: 'owner@example.com', email_verified: true, role: 'owner' },
    payload: { name: 'BadId' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned transaction referencing non-existent customer',
    operation: 'create',
    path: '/stations/station-1/transactions/tx-orphan',
    actor: { uid: 'staff-1', email: 'staff@example.com', email_verified: true, role: 'staff' },
    payload: { type: 'sale', customerId: 'nonexistent-cust', fuelType: 'petrol', litres: 10, totalAmount: 1050 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-backdated timestamp injection',
    operation: 'create',
    path: '/stations/station-1/stockLogs/log-1',
    actor: { uid: 'staff-1', email: 'staff@example.com', email_verified: true, role: 'staff' },
    payload: { fuelType: 'diesel', litres: 5000, date: '2026-01-01', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Tampering immutable transaction record',
    operation: 'update',
    path: '/stations/station-1/transactions/tx-1',
    actor: { uid: 'owner-1', email: 'owner@example.com', email_verified: true, role: 'owner' },
    payload: { amountPaid: 99999 },
    expected: 'PERMISSION_DENIED',
  },
];
