import type {
  PayablePaymentMethod,
} from '../utils/supplierPayablesAccounting';

export {
  PAYABLE_PAYMENT_METHODS,
  CREDIT_TERM_PRESETS,
  QUICK_INVOICE_PRESETS,
  QUICK_PAYABLE_PAYMENT_PRESETS,
  type PayableStatus,
  type PayableDueState,
  type PayablePaymentMethod,
  type PayablePaymentMethodMeta,
  type SupplierPayable,
  type SupplierPayablePayment,
  type SupplierPayableBySupplierSummary,
  type SupplierPayablesSummary,
} from '../utils/supplierPayablesAccounting';

export interface CreateSupplierPayableInput {
  supplier_id: string;
  invoice_number: string;
  total_cents: number;
  issue_date?: string;
  due_date: string;
  initial_paid_cents?: number;
  initial_payment_method?: PayablePaymentMethod;
  initial_payment_reference?: string;
  purchase_order_id?: string;
  notes?: string;
}

export interface RecordPayablePaymentInput {
  amount_cents: number;
  payment_method: PayablePaymentMethod;
  reference?: string;
  notes?: string;
}
