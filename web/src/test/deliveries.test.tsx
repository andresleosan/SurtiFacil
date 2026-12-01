import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  buildDriverDispatchWhatsAppText,
  buildDriverSettlementWhatsAppText,
  calculateChangeDueCents,
  calculateDriverSettlement,
  parseCashTenderedInputToCents,
  summarizeDriverUnsettledOrders,
  validateAssignDeliveryInput,
  validateDeliveryDriverInput,
} from '../utils/deliveryAccounting';
import { clearMockDeliveries } from '../services/deliveryService';
import Deliveries from '../components/Deliveries';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import type { User } from '../firebase/db';

const ADMIN_USER: User = {
  id: 'admin-1',
  email: 'admin@surtifacil.com',
  displayName: 'Don Carlos (Admin)',
  role: 'admin',
  active: true,
};

const CASHIER_USER: User = {
  id: 'cashier-1',
  email: 'cajero@surtifacil.com',
  displayName: 'Mateo (Cajero)',
  role: 'cashier',
  active: true,
};

describe('Motor Contable de Domicilios y Repartidores (deliveryAccounting)', () => {
  it('calcula vueltas contraentrega y parsea entradas COP', () => {
    expect(parseCashTenderedInputToCents('50.000')).toBe(5000000);
    expect(parseCashTenderedInputToCents('$ 20.000')).toBe(2000000);
    expect(parseCashTenderedInputToCents(100000)).toBe(10000000);

    expect(calculateChangeDueCents(2450000, 5000000)).toBe(2550000);
    expect(calculateChangeDueCents(2450000, 2450000)).toBe(0);
    expect(calculateChangeDueCents(2450000, 2000000)).toBe(0);
  });

  it('valida asignación de domicilio, rechaza billete insuficiente y limpia vueltas en transferencia', () => {
    const invalidBill = validateAssignDeliveryInput({
      driver_id: 'drv-1',
      payment_method: 'cash',
      total_cents: 2450000,
      cash_tendered_cents: 2000000,
    });
    expect(invalidBill.valid).toBe(false);

    const validCash = validateAssignDeliveryInput({
      driver_id: 'drv-1',
      payment_method: 'cash',
      total_cents: 2450000,
      cash_tendered_cents: 5000000,
    });
    expect(validCash.valid).toBe(true);
    if (validCash.valid) {
      expect(validCash.change_float_cents).toBe(2550000);
    }

    const validTransfer = validateAssignDeliveryInput({
      driver_id: 'drv-1',
      payment_method: 'transfer',
      total_cents: 1850000,
      cash_tendered_cents: 5000000,
      change_float_cents: 1000000,
    });
    expect(validTransfer.valid).toBe(true);
    if (validTransfer.valid) {
      expect(validTransfer.cash_tendered_cents).toBe(0);
      expect(validTransfer.change_float_cents).toBe(0);
    }
  });

  it('valida creación de repartidor', () => {
    expect(validateDeliveryDriverInput({ name: 'A' }).valid).toBe(false);
    const ok = validateDeliveryDriverInput({
      name: 'Julián Restrepo',
      phone: '3007778899',
      vehicle_type: 'moto',
      plate_or_ref: 'KLM-45E',
    });
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.vehicle_type).toBe('moto');
    }
  });

  it('resume entregas y fallidos conservando la devolución del sencillo de vueltas', () => {
    const summary = summarizeDriverUnsettledOrders([
      {
        id: 'o1',
        delivery_status: 'delivered',
        payment_method: 'cash',
        total_cents: 2450000,
        delivery_fee_cents: 350000,
        change_float_cents: 2550000,
      },
      {
        id: 'o2',
        delivery_status: 'failed',
        payment_method: 'cash',
        total_cents: 1500000,
        delivery_fee_cents: 350000,
        change_float_cents: 500000,
      },
      {
        id: 'o3',
        delivery_status: 'delivered',
        payment_method: 'transfer',
        total_cents: 1850000,
        delivery_fee_cents: 350000,
        change_float_cents: 0,
      },
      {
        id: 'o4',
        delivery_status: 'out_for_delivery',
        payment_method: 'cash',
        total_cents: 1000000,
        delivery_fee_cents: 350000,
        change_float_cents: 1000000,
      },
    ]);

    expect(summary.in_route_count).toBe(1);
    expect(summary.delivered_count).toBe(2);
    expect(summary.failed_count).toBe(1);
    expect(summary.orders_count).toBe(3);
    expect(summary.cash_orders_total_cents).toBe(2450000);
    expect(summary.transfer_orders_total_cents).toBe(1850000);
    // Sencillo dado en o1 (25.500) + o2 fallido (5.000) = 30.500
    expect(summary.change_float_given_cents).toBe(3050000);
    expect(summary.expected_gross_cash_cents).toBe(5500000);
    expect(summary.delivery_fees_total_cents).toBe(700000);
  });

  it('calcula liquidación cuadrada, sobrante, faltante y descuento desde caja', () => {
    const cashDrawerPay = calculateDriverSettlement({
      cash_orders_total_cents: 2450000,
      change_float_given_cents: 2550000,
      driver_payout_cents: 350000,
      payout_source: 'cash_drawer',
      received_cash_cents: 4650000,
    });
    expect(cashDrawerPay.valid).toBe(true);
    if (cashDrawerPay.valid) {
      expect(cashDrawerPay.expected_cash_return_cents).toBe(5000000);
      expect(cashDrawerPay.expected_net_return_cents).toBe(4650000);
      expect(cashDrawerPay.status).toBe('balanced');
      expect(cashDrawerPay.difference_cents).toBe(0);
    }

    const transferPayShortage = calculateDriverSettlement({
      cash_orders_total_cents: 2450000,
      change_float_given_cents: 2550000,
      driver_payout_cents: 350000,
      payout_source: 'transfer',
      received_cash_cents: 4800000,
    });
    expect(transferPayShortage.valid).toBe(true);
    if (transferPayShortage.valid) {
      expect(transferPayShortage.expected_net_return_cents).toBe(5000000);
      expect(transferPayShortage.status).toBe('shortage');
      expect(transferPayShortage.difference_cents).toBe(-200000);
    }
  });

  it('genera textos de despacho y liquidación WhatsApp en COP sin decimales', () => {
    const dispatchMsg = buildDriverDispatchWhatsAppText(
      {
        order_code: '#W-90',
        customer_name: 'Doña Gloria',
        delivery_address: 'Calle 52 # 48-15',
        payment_method: 'cash',
        total_cents: 2450000,
        cash_tendered_cents: 5000000,
        change_float_cents: 2550000,
      },
      { name: 'Julián Restrepo' },
      'SurtiFácil'
    );
    expect(dispatchMsg).toContain('#W-90');
    expect(dispatchMsg).toContain('$ 24.500');
    expect(dispatchMsg).toContain('$ 25.500');
    expect(dispatchMsg).toContain('$ 50.000');

    const settleMsg = buildDriverSettlementWhatsAppText(
      {
        id: 'dset-1',
        negocio_id: 'surtifacil',
        settlement_number: 1,
        driver_id: 'drv-1',
        driver_name: 'Julián Restrepo',
        orders_count: 1,
        delivered_count: 1,
        failed_count: 0,
        order_ids_json: '["o1"]',
        total_orders_value_cents: 2450000,
        cash_orders_total_cents: 2450000,
        transfer_orders_total_cents: 0,
        credit_orders_total_cents: 0,
        delivery_fees_total_cents: 350000,
        change_float_given_cents: 2550000,
        expected_cash_return_cents: 5000000,
        driver_payout_cents: 350000,
        payout_source: 'cash_drawer',
        expected_net_return_cents: 4650000,
        received_cash_cents: 4650000,
        difference_cents: 0,
        status: 'balanced',
        settled_by_uid: 'admin-1',
        settled_at: new Date().toISOString(),
      },
      'SurtiFácil'
    );
    expect(settleMsg).toContain('CUADRADO ($ 0)');
    expect(settleMsg).toContain('$ 46.500');
  });
});

describe('Vista Deliveries (Despacho, Vueltas, Liquidación y RBAC)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_DATA', 'true');
    clearMockDeliveries(false);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('permite asignar repartidor con billete de $ 50.000, marcar entregado y liquidar cuadrado', async () => {
    render(
      <CurrentUserProvider value={ADMIN_USER}>
        <Deliveries />
      </CurrentUserProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('#W-90')).toBeInTheDocument();
    });

    // Asignar pedido #W-90 a Julián Restrepo
    fireEvent.click(screen.getByRole('button', { name: /Asignar y Despachar/i }));
    const assignDialog = await screen.findByRole('dialog', { name: /Asignar Domicilio #W-90/i });

    fireEvent.change(within(assignDialog).getByLabelText(/Repartidor del Barrio/i), {
      target: { value: 'drv-julian-moto' },
    });
    fireEvent.click(within(assignDialog).getByRole('button', { name: '$ 50.000' }));
    expect(within(assignDialog).getByText('$ 25.500')).toBeInTheDocument();
    expect(within(assignDialog).getByText('$ 50.000', { selector: 'strong' })).toBeInTheDocument();

    fireEvent.click(within(assignDialog).getByRole('button', { name: /Confirmar Despacho/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('#W-90 despachado con Julián Restrepo');
    });

    // Marcar entregado
    const deliverButtons = screen.getAllByRole('button', { name: /Marcar Entregado/i });
    fireEvent.click(deliverButtons[0]);
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('#W-90 entregado y facturado');
    });

    // Ir a liquidar desde la tarjeta o pestaña
    fireEvent.click(screen.getByRole('button', { name: /Ir a Liquidar \(Julián Restrepo\)/i }));
    const settleDialog = await screen.findByRole('dialog', {
      name: /Liquidar Repartidor · Julián Restrepo/i,
    });

    fireEvent.click(
      within(settleDialog).getByRole('button', { name: /Usar valor domicilios \(\$ 3\.500\)/i })
    );
    expect(within(settleDialog).getByText(/Cuadrado \(\$ 0\)/i)).toBeInTheDocument();

    fireEvent.click(within(settleDialog).getByRole('button', { name: /Confirmar Liquidación/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Liquidación #1 de Julián Restrepo');
    });
    expect(screen.getByText(/Liquidación #1 · Julián Restrepo/i)).toBeInTheDocument();
  });

  it('oculta alta/edición de repartidores y reversión para rol Cajero (RBAC)', async () => {
    render(
      <CurrentUserProvider value={CASHIER_USER}>
        <Deliveries />
      </CurrentUserProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('#W-90')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /Nuevo Repartidor/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Repartidores/i }));
    expect(screen.getByText(/Estás en modo consulta \(Cajero\)/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Editar$/i })).not.toBeInTheDocument();
  });
});
