import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDaysToIsoDate,
  computePayableDueState,
  getLocalTodayIso,
  resolvePayableStatus,
  summarizeSupplierPayables,
  validateCreatePayableInput,
  validatePayablePaymentInput,
} from '../utils/supplierPayablesAccounting';
import { calculateExpectedDrawerCashCents } from '../../functions/_lib/cashShiftAccounting';
import {
  clearMockSupplierPayables,
  getMockShiftSupplierCashPayments,
} from '../services/supplierPayablesService';
import SupplierPayables from '../components/SupplierPayables';

vi.mock('../hooks/useMediaQuery', () => ({
  useIsMobile: () => false,
}));

describe('Motor Contable de Cuentas por Pagar a Proveedores', () => {
  it('clasifica correctamente vencimientos (vencida, vence hoy, próxima, al día, pagada, anulada)', () => {
    const ref = new Date(2026, 10, 15, 10, 0, 0); // 2026-11-15
    expect(
      computePayableDueState(
        { status: 'pending', due_date: '2026-11-13', balance_cents: 500000 },
        ref
      )
    ).toEqual({ due_state: 'overdue', days_until_due: -2 });

    expect(
      computePayableDueState(
        { status: 'partial', due_date: '2026-11-15', balance_cents: 100000 },
        ref
      )
    ).toEqual({ due_state: 'due_today', days_until_due: 0 });

    expect(
      computePayableDueState(
        { status: 'pending', due_date: '2026-11-20', balance_cents: 250000 },
        ref
      )
    ).toEqual({ due_state: 'due_soon', days_until_due: 5 });

    expect(
      computePayableDueState(
        { status: 'pending', due_date: '2026-11-30', balance_cents: 250000 },
        ref
      )
    ).toEqual({ due_state: 'upcoming', days_until_due: 15 });

    expect(
      computePayableDueState(
        { status: 'paid', due_date: '2026-11-01', balance_cents: 0 },
        ref
      )
    ).toEqual({ due_state: 'paid', days_until_due: -14 });

    expect(
      computePayableDueState(
        { status: 'cancelled', due_date: '2026-11-01', balance_cents: 0 },
        ref
      )
    ).toEqual({ due_state: 'cancelled', days_until_due: -14 });
  });

  it('valida facturas y abonos impidiendo montos <= 0, fechas inválidas y sobre-abonos', () => {
    expect(
      validateCreatePayableInput({
        supplier_id: 'sup-1',
        invoice_number: 'FAC-100',
        total_cents: 0,
        issue_date: '2026-11-15',
        due_date: '2026-11-30',
      }).valid
    ).toBe(false);

    expect(
      validateCreatePayableInput({
        supplier_id: 'sup-1',
        invoice_number: 'FAC-100',
        total_cents: 10000000,
        issue_date: '2026-11-15',
        due_date: '2026-11-10',
      }).valid
    ).toBe(false);

    const validCreate = validateCreatePayableInput({
      supplier_id: 'sup-1',
      invoice_number: 'FAC-100',
      total_cents: 10000000,
      issue_date: '2026-11-15',
      due_date: '2026-11-30',
      initial_paid_cents: 2000000,
      initial_payment_method: 'transfer',
    });
    expect(validCreate.valid).toBe(true);

    expect(validatePayablePaymentInput({ amount_cents: 0, payment_method: 'cash' }, 5000000).valid).toBe(
      false
    );
    expect(
      validatePayablePaymentInput({ amount_cents: 6000000, payment_method: 'cash' }, 5000000).valid
    ).toBe(false);
    expect(
      validatePayablePaymentInput({ amount_cents: 5000000, payment_method: 'cash' }, 5000000).valid
    ).toBe(true);

    expect(resolvePayableStatus(100000, 0)).toBe('pending');
    expect(resolvePayableStatus(100000, 40000)).toBe('partial');
    expect(resolvePayableStatus(100000, 100000)).toBe('paid');
  });

  it('consolida resumen por vencimientos y por proveedor e integra abonos en efectivo al arqueo', () => {
    const ref = new Date(2026, 10, 15, 10, 0, 0);
    const summary = summarizeSupplierPayables(
      [
        {
          supplier_id: 'sup-1',
          supplier_name: 'Bavaria',
          due_date: '2026-11-12',
          total_cents: 50000000,
          paid_cents: 10000000,
          balance_cents: 40000000,
          status: 'partial',
        },
        {
          supplier_id: 'sup-2',
          supplier_name: 'Colanta',
          due_date: '2026-11-18',
          total_cents: 30000000,
          paid_cents: 0,
          balance_cents: 30000000,
          status: 'pending',
        },
        {
          supplier_id: 'sup-2',
          supplier_name: 'Colanta',
          due_date: '2026-11-05',
          total_cents: 20000000,
          paid_cents: 20000000,
          balance_cents: 0,
          status: 'paid',
        },
      ],
      ref
    );

    expect(summary.total_payables_count).toBe(3);
    expect(summary.total_balance_cents).toBe(70000000);
    expect(summary.overdue_count).toBe(1);
    expect(summary.overdue_balance_cents).toBe(40000000);
    expect(summary.due_soon_count).toBe(1);
    expect(summary.due_soon_balance_cents).toBe(30000000);
    expect(summary.paid_count).toBe(1);
    expect(summary.total_paid_cents).toBe(30000000);
    expect(summary.by_supplier[0].supplier_name).toBe('Bavaria');
    expect(summary.by_supplier[1].open_invoices_count).toBe(1);

    expect(
      calculateExpectedDrawerCashCents({
        initial_cash_cents: 10000000,
        sales_cash_cents: 25000000,
        credit_payments_cash_cents: 5000000,
        expenses_cash_cents: 2000000,
        withdrawals_cash_cents: 5000000,
        supplier_payments_cash_cents: 8000000,
      })
    ).toBe(25000000);
  });
});

describe('Vista SupplierPayables (UI Táctil y Flujos Completos)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_DATA', 'true');
    clearMockSupplierPayables();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('muestra KPIs iniciales en COP, registra nueva factura con +15d, registra abono en efectivo y revierte abono en 2 toques', async () => {
    const user = userEvent.setup();
    render(<SupplierPayables />);

    expect(await screen.findByText('FAC-BAV-4410')).toBeInTheDocument();
    expect(screen.getByText('FAC-COL-8821')).toBeInTheDocument();
    expect(screen.getByText('$ 980.000')).toBeInTheDocument();

    // 1. Crear nueva factura a crédito
    await user.click(screen.getByRole('button', { name: /Nueva Factura a Crédito/i }));
    const createDialog = await screen.findByRole('dialog', {
      name: /Registrar Factura a Crédito de Proveedor/i,
    });

    await user.type(within(createDialog).getByLabelText(/# Factura o Remisión/i), 'FAC-TEST-777');
    await user.click(within(createDialog).getByRole('button', { name: '$ 250.000' }));
    await user.click(within(createDialog).getByRole('button', { name: '+15 días' }));
    const expectedDue = addDaysToIsoDate(getLocalTodayIso(), 15);
    expect(within(createDialog).getByLabelText(/Fecha de Vencimiento/i)).toHaveValue(expectedDue);

    await user.click(within(createDialog).getByRole('button', { name: /Guardar Factura/i }));

    expect(await screen.findByText('FAC-TEST-777')).toBeInTheDocument();
    expect(screen.getByText('$ 1.230.000')).toBeInTheDocument();

    // 2. Registrar abono parcial en efectivo de caja ($ 100.000) sobre FAC-TEST-777
    await user.click(screen.getByRole('button', { name: 'Abonar factura FAC-TEST-777' }));
    const payDialog = await screen.findByRole('dialog', {
      name: /Registrar Abono · FAC-TEST-777/i,
    });

    await user.click(within(payDialog).getByRole('button', { name: '$ 100.000' }));
    expect(within(payDialog).getByText('$ 150.000')).toBeInTheDocument();

    await user.click(within(payDialog).getByRole('button', { name: /Confirmar Abono/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Nuevo saldo: $ 150.000');
    });

    const cashToday = getMockShiftSupplierCashPayments(
      new Date(new Date().setHours(0, 0, 0, 0)).toISOString()
    );
    expect(cashToday.count).toBe(1);
    expect(cashToday.total_cents).toBe(10000000);

    // 3. Ver pestaña Cartera por Proveedor
    await user.click(screen.getByRole('button', { name: /Cartera por Proveedor/i }));
    expect(await screen.findByText(/Ver facturas \(Distribuidora Central\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Facturas por Pagar/i }));

    // 4. Abrir detalle y revertir el abono en 2 toques
    await user.click(screen.getByRole('button', { name: 'Ver detalle de factura FAC-TEST-777' }));
    const detailDialog = await screen.findByRole('dialog', {
      name: /Factura FAC-TEST-777/i,
    });

    await user.click(
      within(detailDialog).getByRole('button', { name: 'Anular abono de $ 100.000' })
    );
    await user.click(within(detailDialog).getByRole('button', { name: 'Confirmar anulación' }));

    await waitFor(() => {
      expect(
        within(detailDialog).getByText(/No se han registrado abonos para esta factura todavía/i)
      ).toBeInTheDocument();
    });
  });
});
