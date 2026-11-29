export type PayableStatus = 'pending' | 'partial' | 'paid' | 'cancelled';

export type PayableDueState =
  | 'overdue'
  | 'due_today'
  | 'due_soon'
  | 'upcoming'
  | 'paid'
  | 'cancelled';

export type PayablePaymentMethod = 'cash' | 'transfer' | 'owner_funds';

export interface PayablePaymentMethodMeta {
  id: PayablePaymentMethod;
  label: string;
  emoji: string;
  hint: string;
}

export interface SupplierPayablePayment {
  id: string;
  negocio_id: string;
  payable_id: string;
  supplier_id: string;
  amount_cents: number;
  payment_method: PayablePaymentMethod;
  reference?: string | null;
  notes?: string | null;
  paid_at: string;
  created_by_uid: string;
  created_by_name?: string | null;
  created_at: string;
}

export interface SupplierPayable {
  id: string;
  negocio_id: string;
  supplier_id: string;
  supplier_name: string;
  purchase_order_id?: string | null;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  total_cents: number;
  paid_cents: number;
  balance_cents: number;
  status: PayableStatus;
  due_state?: PayableDueState;
  days_until_due?: number;
  payments_count?: number;
  notes?: string | null;
  created_by_uid: string;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  payments?: SupplierPayablePayment[];
}

export interface SupplierPayableBySupplierSummary {
  supplier_id: string;
  supplier_name: string;
  open_invoices_count: number;
  overdue_count: number;
  total_cents: number;
  paid_cents: number;
  balance_cents: number;
  nearest_due_date: string | null;
}

export interface SupplierPayablesSummary {
  total_payables_count: number;
  total_balance_cents: number;
  overdue_count: number;
  overdue_balance_cents: number;
  due_soon_count: number;
  due_soon_balance_cents: number;
  paid_count: number;
  total_paid_cents: number;
  by_supplier: SupplierPayableBySupplierSummary[];
}

export const PAYABLE_PAYMENT_METHODS: readonly PayablePaymentMethodMeta[] = [
  {
    id: 'cash',
    label: 'Efectivo de Caja',
    emoji: '💵',
    hint: 'Se descuenta del Arqueo del Turno',
  },
  {
    id: 'transfer',
    label: 'Transferencia Nequi / Bancolombia',
    emoji: '📲',
    hint: 'No afecta el efectivo del cajón',
  },
  {
    id: 'owner_funds',
    label: 'Efectivo Dueño / Caja Fuerte',
    emoji: '🤝',
    hint: 'Fondos externos al cajón POS',
  },
];

export const CREDIT_TERM_PRESETS = [7, 15, 30, 45] as const;
export const QUICK_INVOICE_PRESETS = [100000, 250000, 500000, 1000000] as const;
export const QUICK_PAYABLE_PAYMENT_PRESETS = [50000, 100000, 200000, 500000] as const;
export const MAX_PAYABLE_CENTS = 50000000000; // $ 500.000.000 COP

export function getPayablePaymentMethodMeta(method: string): PayablePaymentMethodMeta {
  return PAYABLE_PAYMENT_METHODS.find((item) => item.id === method) || PAYABLE_PAYMENT_METHODS[0];
}

export function getLocalTodayIso(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(value: string): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const base = isValidIsoDate(isoDate) ? isoDate.trim() : getLocalTodayIso();
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + Math.trunc(Number(days) || 0));
  return getLocalTodayIso(dt);
}

export function getDaysUntilDue(dueDateIso: string, referenceDate: Date = new Date()): number {
  if (!isValidIsoDate(dueDateIso)) return 0;
  const [y, m, d] = dueDateIso.trim().split('-').map(Number);
  const dueMidnight = new Date(y, m - 1, d).getTime();
  const todayMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();
  return Math.round((dueMidnight - todayMidnight) / 86400000);
}

export function resolvePayableStatus(
  totalCents: number,
  paidCents: number,
  currentStatus?: string
): PayableStatus {
  if (currentStatus === 'cancelled') return 'cancelled';
  const safeTotal = Math.max(0, Math.round(Number(totalCents) || 0));
  const safePaid = Math.max(0, Math.round(Number(paidCents) || 0));
  if (safeTotal > 0 && safePaid >= safeTotal) return 'paid';
  if (safePaid > 0) return 'partial';
  return 'pending';
}

export function computePayableDueState(
  payable: { status: string; due_date: string; balance_cents: number },
  referenceDate: Date = new Date()
): { due_state: PayableDueState; days_until_due: number } {
  const days_until_due = getDaysUntilDue(payable.due_date, referenceDate);
  if (payable.status === 'cancelled') {
    return { due_state: 'cancelled', days_until_due };
  }
  if (payable.status === 'paid' || Number(payable.balance_cents) <= 0) {
    return { due_state: 'paid', days_until_due };
  }
  if (days_until_due < 0) {
    return { due_state: 'overdue', days_until_due };
  }
  if (days_until_due === 0) {
    return { due_state: 'due_today', days_until_due };
  }
  if (days_until_due <= 7) {
    return { due_state: 'due_soon', days_until_due };
  }
  return { due_state: 'upcoming', days_until_due };
}

export function validateCreatePayableInput(input: {
  supplier_id?: unknown;
  invoice_number?: unknown;
  total_cents?: unknown;
  issue_date?: unknown;
  due_date?: unknown;
  initial_paid_cents?: unknown;
  initial_payment_method?: unknown;
  initial_payment_reference?: unknown;
  purchase_order_id?: unknown;
  notes?: unknown;
}):
  | {
      valid: true;
      supplier_id: string;
      invoice_number: string;
      total_cents: number;
      issue_date: string;
      due_date: string;
      initial_paid_cents: number;
      initial_payment_method: PayablePaymentMethod;
      initial_payment_reference: string | null;
      purchase_order_id: string | null;
      notes: string | null;
    }
  | { valid: false; error: string } {
  const supplier_id = typeof input.supplier_id === 'string' ? input.supplier_id.trim() : '';
  if (!supplier_id) {
    return { valid: false, error: 'Selecciona el proveedor o distribuidora de la factura.' };
  }

  const invoice_number =
    typeof input.invoice_number === 'string' ? input.invoice_number.trim() : '';
  if (invoice_number.length < 2 || invoice_number.length > 60) {
    return {
      valid: false,
      error: 'El número de factura o remisión debe tener entre 2 y 60 caracteres.',
    };
  }

  const rawTotal = Number(input.total_cents);
  const total_cents = Math.floor(rawTotal);
  if (!Number.isFinite(rawTotal) || total_cents <= 0) {
    return { valid: false, error: 'El valor total de la factura debe ser mayor a $ 0 COP.' };
  }
  if (total_cents > MAX_PAYABLE_CENTS) {
    return {
      valid: false,
      error: 'El valor total de la factura supera el límite máximo permitido ($ 500.000.000 COP).',
    };
  }

  const rawIssueDate = typeof input.issue_date === 'string' ? input.issue_date.trim() : '';
  const issue_date = rawIssueDate || getLocalTodayIso();
  if (!isValidIsoDate(issue_date)) {
    return { valid: false, error: 'La fecha de emisión debe tener un formato válido (YYYY-MM-DD).' };
  }

  const rawDueDate = typeof input.due_date === 'string' ? input.due_date.trim() : '';
  if (!isValidIsoDate(rawDueDate)) {
    return { valid: false, error: 'La fecha de vencimiento es obligatoria y debe ser válida (YYYY-MM-DD).' };
  }
  if (rawDueDate < issue_date) {
    return {
      valid: false,
      error: 'La fecha de vencimiento no puede ser anterior a la fecha de emisión.',
    };
  }

  const rawInitialPaid =
    input.initial_paid_cents === undefined || input.initial_paid_cents === null || input.initial_paid_cents === ''
      ? 0
      : Number(input.initial_paid_cents);
  if (!Number.isFinite(rawInitialPaid) || rawInitialPaid < 0) {
    return { valid: false, error: 'El abono inicial debe ser igual o mayor a $ 0 COP.' };
  }
  const initial_paid_cents = Math.floor(rawInitialPaid);
  if (initial_paid_cents > total_cents) {
    return {
      valid: false,
      error: 'El abono inicial no puede superar el valor total de la factura.',
    };
  }

  const rawMethod =
    typeof input.initial_payment_method === 'string' ? input.initial_payment_method.trim() : '';
  const validMethod = PAYABLE_PAYMENT_METHODS.find((item) => item.id === rawMethod)?.id;
  if (rawMethod && !validMethod) {
    return { valid: false, error: 'Medio de pago inicial inválido.' };
  }
  const initial_payment_method: PayablePaymentMethod = validMethod || 'cash';

  const rawRef =
    typeof input.initial_payment_reference === 'string'
      ? input.initial_payment_reference.trim()
      : '';
  const initial_payment_reference = rawRef ? rawRef.slice(0, 100) : null;

  const rawPoId =
    typeof input.purchase_order_id === 'string' ? input.purchase_order_id.trim() : '';
  const purchase_order_id = rawPoId || null;

  const rawNotes = typeof input.notes === 'string' ? input.notes.trim() : '';
  const notes = rawNotes ? rawNotes.slice(0, 400) : null;

  return {
    valid: true,
    supplier_id,
    invoice_number,
    total_cents,
    issue_date,
    due_date: rawDueDate,
    initial_paid_cents,
    initial_payment_method,
    initial_payment_reference,
    purchase_order_id,
    notes,
  };
}

export function validatePayablePaymentInput(
  input: {
    amount_cents?: unknown;
    payment_method?: unknown;
    reference?: unknown;
    notes?: unknown;
  },
  currentBalanceCents: number
):
  | {
      valid: true;
      amount_cents: number;
      payment_method: PayablePaymentMethod;
      reference: string | null;
      notes: string | null;
    }
  | { valid: false; error: string } {
  const safeBalance = Math.max(0, Math.floor(Number(currentBalanceCents) || 0));
  const rawAmount = Number(input.amount_cents);
  const amount_cents = Math.floor(rawAmount);

  if (!Number.isFinite(rawAmount) || amount_cents <= 0) {
    return { valid: false, error: 'El valor del abono debe ser mayor a $ 0 COP.' };
  }

  if (amount_cents > safeBalance) {
    return {
      valid: false,
      error: 'El abono no puede superar el saldo pendiente de la factura.',
    };
  }

  const rawMethod = typeof input.payment_method === 'string' ? input.payment_method.trim() : '';
  const validMethod = PAYABLE_PAYMENT_METHODS.find((item) => item.id === rawMethod)?.id;
  if (rawMethod && !validMethod) {
    return { valid: false, error: 'Medio de pago inválido.' };
  }
  const payment_method: PayablePaymentMethod = validMethod || 'cash';

  const rawRef = typeof input.reference === 'string' ? input.reference.trim() : '';
  const reference = rawRef ? rawRef.slice(0, 100) : null;

  const rawNotes = typeof input.notes === 'string' ? input.notes.trim() : '';
  const notes = rawNotes ? rawNotes.slice(0, 300) : null;

  return {
    valid: true,
    amount_cents,
    payment_method,
    reference,
    notes,
  };
}

export function summarizeSupplierPayables(
  payables: Array<
    Pick<
      SupplierPayable,
      | 'supplier_id'
      | 'supplier_name'
      | 'due_date'
      | 'total_cents'
      | 'paid_cents'
      | 'balance_cents'
      | 'status'
    >
  >,
  referenceDate: Date = new Date()
): SupplierPayablesSummary {
  let total_payables_count = 0;
  let total_balance_cents = 0;
  let overdue_count = 0;
  let overdue_balance_cents = 0;
  let due_soon_count = 0;
  let due_soon_balance_cents = 0;
  let paid_count = 0;
  let total_paid_cents = 0;

  const bySupplierMap = new Map<string, SupplierPayableBySupplierSummary>();

  for (const row of payables || []) {
    if (row.status === 'cancelled') continue;

    const totalCents = Math.max(0, Math.round(Number(row.total_cents) || 0));
    const paidCents = Math.max(0, Math.round(Number(row.paid_cents) || 0));
    const balanceCents = Math.max(0, Math.round(Number(row.balance_cents) || 0));
    const { due_state } = computePayableDueState(
      { status: row.status, due_date: row.due_date, balance_cents: balanceCents },
      referenceDate
    );

    total_payables_count += 1;
    total_paid_cents += paidCents;

    if (due_state === 'paid') {
      paid_count += 1;
    } else {
      total_balance_cents += balanceCents;
      if (due_state === 'overdue') {
        overdue_count += 1;
        overdue_balance_cents += balanceCents;
      } else if (due_state === 'due_today' || due_state === 'due_soon') {
        due_soon_count += 1;
        due_soon_balance_cents += balanceCents;
      }
    }

    const existing = bySupplierMap.get(row.supplier_id) || {
      supplier_id: row.supplier_id,
      supplier_name: row.supplier_name,
      open_invoices_count: 0,
      overdue_count: 0,
      total_cents: 0,
      paid_cents: 0,
      balance_cents: 0,
      nearest_due_date: null,
    };

    existing.total_cents += totalCents;
    existing.paid_cents += paidCents;
    existing.balance_cents += balanceCents;

    if (due_state !== 'paid') {
      existing.open_invoices_count += 1;
      if (due_state === 'overdue') {
        existing.overdue_count += 1;
      }
      if (!existing.nearest_due_date || row.due_date < existing.nearest_due_date) {
        existing.nearest_due_date = row.due_date;
      }
    }

    bySupplierMap.set(row.supplier_id, existing);
  }

  const by_supplier = Array.from(bySupplierMap.values()).sort(
    (a, b) => b.balance_cents - a.balance_cents || a.supplier_name.localeCompare(b.supplier_name)
  );

  return {
    total_payables_count,
    total_balance_cents,
    overdue_count,
    overdue_balance_cents,
    due_soon_count,
    due_soon_balance_cents,
    paid_count,
    total_paid_cents,
    by_supplier,
  };
}
