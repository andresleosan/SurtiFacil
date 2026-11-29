import { apiClient, emitDataChange, getActiveNegocioId, hasAuthSession } from './apiClient';
import {
  addDaysToIsoDate,
  computePayableDueState,
  getLocalTodayIso,
  resolvePayableStatus,
  summarizeSupplierPayables,
  validateCreatePayableInput,
  validatePayablePaymentInput,
} from '../utils/supplierPayablesAccounting';
import {
  CreateSupplierPayableInput,
  PayableDueState,
  PayableStatus,
  RecordPayablePaymentInput,
  SupplierPayable,
  SupplierPayablePayment,
  SupplierPayablesSummary,
} from '../types/supplierPayables';
import { mockSuppliers } from './mockData';

function isMockMode(): boolean {
  return import.meta.env.VITE_USE_MOCK_DATA === 'true';
}

function currentTenantId(): string {
  return getActiveNegocioId() || 'surtifacil';
}

function buildDefaultMockPayables(): SupplierPayable[] {
  const today = getLocalTodayIso();
  const threeDaysAgoIso = new Date(Date.now() - 3 * 86400000).toISOString();
  const oneDayAgoIso = new Date(Date.now() - 86400000).toISOString();
  return [
    {
      id: 'pay-mock-bavaria-1',
      negocio_id: 'surtifacil',
      supplier_id: 'sup-1',
      supplier_name: 'Distribuidora Central',
      purchase_order_id: null,
      invoice_number: 'FAC-BAV-4410',
      issue_date: addDaysToIsoDate(today, -17),
      due_date: addDaysToIsoDate(today, -2),
      total_cents: 68000000,
      paid_cents: 0,
      balance_cents: 68000000,
      status: 'pending',
      notes: 'Pedido semanal de abarrotes a 15 días',
      created_by_uid: 'mock-admin',
      created_by_name: 'Don Carlos (Administrador)',
      created_at: threeDaysAgoIso,
      updated_at: threeDaysAgoIso,
      payments: [],
    },
    {
      id: 'pay-mock-lacteos-1',
      negocio_id: 'surtifacil',
      supplier_id: 'sup-2',
      supplier_name: 'Lácteos del Valle',
      purchase_order_id: null,
      invoice_number: 'FAC-COL-8821',
      issue_date: addDaysToIsoDate(today, -7),
      due_date: addDaysToIsoDate(today, 3),
      total_cents: 45000000,
      paid_cents: 15000000,
      balance_cents: 30000000,
      status: 'partial',
      notes: 'Lácteos y quesitos semana en curso',
      created_by_uid: 'mock-admin',
      created_by_name: 'Don Carlos (Administrador)',
      created_at: oneDayAgoIso,
      updated_at: oneDayAgoIso,
      payments: [
        {
          id: 'ppay-mock-lacteos-1',
          negocio_id: 'surtifacil',
          payable_id: 'pay-mock-lacteos-1',
          supplier_id: 'sup-2',
          amount_cents: 15000000,
          payment_method: 'transfer',
          reference: 'NEQ-90412',
          notes: 'Abono inicial por transferencia Nequi',
          paid_at: threeDaysAgoIso,
          created_by_uid: 'mock-admin',
          created_by_name: 'Don Carlos (Administrador)',
          created_at: threeDaysAgoIso,
        },
      ],
    },
  ];
}

let mockPayablesStorage: SupplierPayable[] = buildDefaultMockPayables();

export function clearMockSupplierPayables(options?: { empty?: boolean }): void {
  mockPayablesStorage = options?.empty ? [] : buildDefaultMockPayables();
}

export function getMockShiftSupplierCashPayments(sinceIso: string): {
  count: number;
  total_cents: number;
} {
  const tenantId = currentTenantId();
  const threshold = new Date(sinceIso).getTime();
  let count = 0;
  let total_cents = 0;
  for (const payable of mockPayablesStorage) {
    if (payable.negocio_id !== tenantId) continue;
    for (const payment of payable.payments || []) {
      if (payment.payment_method !== 'cash') continue;
      if (new Date(payment.created_at || payment.paid_at).getTime() >= threshold) {
        count += 1;
        total_cents += Number(payment.amount_cents) || 0;
      }
    }
  }
  return { count, total_cents };
}

function enrichMockPayable(row: SupplierPayable): SupplierPayable {
  const { due_state, days_until_due } = computePayableDueState({
    status: row.status,
    due_date: row.due_date,
    balance_cents: row.balance_cents,
  });
  return {
    ...row,
    due_state,
    days_until_due,
    payments_count: (row.payments || []).length,
    payments: [...(row.payments || [])].sort(
      (a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime()
    ),
  };
}

export interface SupplierPayablesFilters {
  status?: PayableStatus | 'all';
  supplierId?: string;
  dueState?: PayableDueState | 'due_soon_or_today' | 'all';
}

export async function getSupplierPayables(
  filters?: SupplierPayablesFilters
): Promise<SupplierPayable[]> {
  if (isMockMode() || !hasAuthSession()) {
    const tenantId = currentTenantId();
    let list = mockPayablesStorage
      .filter((item) => item.negocio_id === tenantId)
      .map(enrichMockPayable);

    if (filters?.status && filters.status !== 'all') {
      list = list.filter((item) => item.status === filters.status);
    }
    if (filters?.supplierId && filters.supplierId !== 'all') {
      list = list.filter((item) => item.supplier_id === filters.supplierId);
    }
    if (filters?.dueState && filters.dueState !== 'all') {
      if (filters.dueState === 'due_soon_or_today') {
        list = list.filter(
          (item) => item.due_state === 'due_soon' || item.due_state === 'due_today'
        );
      } else {
        list = list.filter((item) => item.due_state === filters.dueState);
      }
    }

    const priority = (state?: PayableDueState) => {
      if (state === 'overdue') return 0;
      if (state === 'due_today') return 1;
      if (state === 'due_soon') return 2;
      if (state === 'upcoming') return 3;
      if (state === 'paid') return 4;
      return 5;
    };

    return list.sort((a, b) => {
      const diff = priority(a.due_state) - priority(b.due_state);
      if (diff !== 0) return diff;
      return a.due_date.localeCompare(b.due_date);
    });
  }

  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters?.supplierId && filters.supplierId !== 'all') {
    params.set('supplier_id', filters.supplierId);
  }
  if (filters?.dueState && filters.dueState !== 'all') {
    params.set('due_state', filters.dueState);
  }
  const query = params.toString();
  return apiClient.get<SupplierPayable[]>(
    query ? `/supplier-payables?${query}` : '/supplier-payables'
  );
}

export async function getSupplierPayablesSummary(): Promise<SupplierPayablesSummary> {
  if (isMockMode() || !hasAuthSession()) {
    const tenantId = currentTenantId();
    const list = mockPayablesStorage.filter((item) => item.negocio_id === tenantId);
    return summarizeSupplierPayables(list);
  }
  return apiClient.get<SupplierPayablesSummary>('/supplier-payables/summary');
}

export async function getSupplierPayableDetail(id: string): Promise<SupplierPayable> {
  if (!id) throw new Error('ID de factura inválido.');
  if (isMockMode() || !hasAuthSession()) {
    const tenantId = currentTenantId();
    const found = mockPayablesStorage.find((item) => item.id === id && item.negocio_id === tenantId);
    if (!found) throw new Error('Factura por pagar no encontrada.');
    return enrichMockPayable(found);
  }
  return apiClient.get<SupplierPayable>(`/supplier-payables/${encodeURIComponent(id)}`);
}

export async function createSupplierPayable(
  input: CreateSupplierPayableInput
): Promise<SupplierPayable> {
  const validated = validateCreatePayableInput(input);
  if (!validated.valid) {
    throw new Error(validated.error);
  }

  if (!isMockMode() && hasAuthSession()) {
    const created = await apiClient.post<SupplierPayable>('/supplier-payables', {
      supplier_id: validated.supplier_id,
      invoice_number: validated.invoice_number,
      total_cents: validated.total_cents,
      issue_date: validated.issue_date,
      due_date: validated.due_date,
      initial_paid_cents: validated.initial_paid_cents,
      initial_payment_method: validated.initial_payment_method,
      initial_payment_reference: validated.initial_payment_reference || undefined,
      purchase_order_id: validated.purchase_order_id || undefined,
      notes: validated.notes || undefined,
    });
    emitDataChange('supplier-payables');
    if (validated.initial_paid_cents > 0 && validated.initial_payment_method === 'cash') {
      emitDataChange('cash-shifts');
      emitDataChange('cash-closings');
    }
    return created;
  }

  const tenantId = currentTenantId();
  const supplier = mockSuppliers.find((s) => s.id === validated.supplier_id);
  const supplierName = supplier?.name || 'Distribuidora';
  const nowIso = new Date().toISOString();
  const payableId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const paidCents = validated.initial_paid_cents;
  const balanceCents = Math.max(0, validated.total_cents - paidCents);
  const status = resolvePayableStatus(validated.total_cents, paidCents);

  const payments: SupplierPayablePayment[] = [];
  if (paidCents > 0) {
    payments.push({
      id: `ppay-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      negocio_id: tenantId,
      payable_id: payableId,
      supplier_id: validated.supplier_id,
      amount_cents: paidCents,
      payment_method: validated.initial_payment_method,
      reference: validated.initial_payment_reference,
      notes: 'Abono inicial al registrar factura',
      paid_at: nowIso,
      created_by_uid: 'mock-admin',
      created_by_name: 'Administrador',
      created_at: nowIso,
    });
  }

  const record: SupplierPayable = {
    id: payableId,
    negocio_id: tenantId,
    supplier_id: validated.supplier_id,
    supplier_name: supplierName,
    purchase_order_id: validated.purchase_order_id,
    invoice_number: validated.invoice_number,
    issue_date: validated.issue_date,
    due_date: validated.due_date,
    total_cents: validated.total_cents,
    paid_cents: paidCents,
    balance_cents: balanceCents,
    status,
    notes: validated.notes,
    created_by_uid: 'mock-admin',
    created_by_name: 'Administrador',
    created_at: nowIso,
    updated_at: nowIso,
    payments,
  };

  mockPayablesStorage.unshift(record);
  emitDataChange('supplier-payables');
  if (paidCents > 0 && validated.initial_payment_method === 'cash') {
    emitDataChange('cash-shifts');
    emitDataChange('cash-closings');
  }
  return enrichMockPayable(record);
}

export async function recordSupplierPayablePayment(
  payableId: string,
  input: RecordPayablePaymentInput
): Promise<{ payment: SupplierPayablePayment; payable: SupplierPayable }> {
  if (!payableId) throw new Error('ID de factura inválido.');

  if (!isMockMode() && hasAuthSession()) {
    const res = await apiClient.post<{ payment: SupplierPayablePayment; payable: SupplierPayable }>(
      `/supplier-payables/${encodeURIComponent(payableId)}/payments`,
      {
        amount_cents: input.amount_cents,
        payment_method: input.payment_method,
        reference: input.reference?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
      }
    );
    emitDataChange('supplier-payables');
    if (input.payment_method === 'cash') {
      emitDataChange('cash-shifts');
      emitDataChange('cash-closings');
    }
    return res;
  }

  const tenantId = currentTenantId();
  const target = mockPayablesStorage.find(
    (item) => item.id === payableId && item.negocio_id === tenantId
  );
  if (!target) throw new Error('Factura por pagar no encontrada.');
  if (target.status === 'cancelled') {
    throw new Error('No se pueden registrar abonos en una factura anulada.');
  }
  if (target.status === 'paid' || target.balance_cents <= 0) {
    throw new Error('Esta factura ya se encuentra saldada en su totalidad.');
  }

  const validated = validatePayablePaymentInput(input, target.balance_cents);
  if (!validated.valid) {
    throw new Error(validated.error);
  }

  const nowIso = new Date().toISOString();
  const payment: SupplierPayablePayment = {
    id: `ppay-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    negocio_id: tenantId,
    payable_id: target.id,
    supplier_id: target.supplier_id,
    amount_cents: validated.amount_cents,
    payment_method: validated.payment_method,
    reference: validated.reference,
    notes: validated.notes,
    paid_at: nowIso,
    created_by_uid: 'mock-admin',
    created_by_name: 'Administrador',
    created_at: nowIso,
  };

  target.paid_cents += validated.amount_cents;
  target.balance_cents = Math.max(0, target.total_cents - target.paid_cents);
  target.status = resolvePayableStatus(target.total_cents, target.paid_cents);
  target.updated_at = nowIso;
  target.payments = [payment, ...(target.payments || [])];

  emitDataChange('supplier-payables');
  if (validated.payment_method === 'cash') {
    emitDataChange('cash-shifts');
    emitDataChange('cash-closings');
  }

  return {
    payment,
    payable: enrichMockPayable(target),
  };
}

export async function deleteSupplierPayablePayment(
  payableId: string,
  paymentId: string
): Promise<SupplierPayable> {
  if (!payableId || !paymentId) throw new Error('Identificadores inválidos.');

  if (!isMockMode() && hasAuthSession()) {
    const res = await apiClient.delete<{ payable: SupplierPayable }>(
      `/supplier-payables/${encodeURIComponent(payableId)}/payments/${encodeURIComponent(paymentId)}`
    );
    emitDataChange('supplier-payables');
    emitDataChange('cash-shifts');
    emitDataChange('cash-closings');
    return res.payable;
  }

  const tenantId = currentTenantId();
  const target = mockPayablesStorage.find(
    (item) => item.id === payableId && item.negocio_id === tenantId
  );
  if (!target) throw new Error('Factura por pagar no encontrada.');

  const payment = (target.payments || []).find((p) => p.id === paymentId);
  if (!payment) throw new Error('Abono no encontrado.');

  target.payments = (target.payments || []).filter((p) => p.id !== paymentId);
  target.paid_cents = Math.max(0, target.paid_cents - payment.amount_cents);
  target.balance_cents = Math.max(0, target.total_cents - target.paid_cents);
  target.status = resolvePayableStatus(target.total_cents, target.paid_cents, target.status);
  target.updated_at = new Date().toISOString();

  emitDataChange('supplier-payables');
  if (payment.payment_method === 'cash') {
    emitDataChange('cash-shifts');
    emitDataChange('cash-closings');
  }

  return enrichMockPayable(target);
}

export async function cancelSupplierPayable(payableId: string): Promise<SupplierPayable> {
  if (!payableId) throw new Error('ID de factura inválido.');

  if (!isMockMode() && hasAuthSession()) {
    const updated = await apiClient.put<SupplierPayable>(
      `/supplier-payables/${encodeURIComponent(payableId)}/cancel`,
      {}
    );
    emitDataChange('supplier-payables');
    return updated;
  }

  const tenantId = currentTenantId();
  const target = mockPayablesStorage.find(
    (item) => item.id === payableId && item.negocio_id === tenantId
  );
  if (!target) throw new Error('Factura por pagar no encontrada.');
  if (target.status === 'cancelled') throw new Error('La factura ya está anulada.');
  if (target.paid_cents > 0) {
    throw new Error('No se puede anular una factura con abonos registrados. Revierte los abonos primero.');
  }

  target.status = 'cancelled';
  target.balance_cents = 0;
  target.updated_at = new Date().toISOString();
  emitDataChange('supplier-payables');
  return enrichMockPayable(target);
}
