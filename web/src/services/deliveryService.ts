import { apiClient, ApiError, emitDataChange, hasAuthSession } from './apiClient';
import type { CustomerOrder } from '../types/customerOrder';
import type {
  AssignDeliveryInput,
  CreateDeliveryDriverInput,
  CreateDriverSettlementInput,
  DeliveryBoardData,
  DeliveryBoardSummary,
  DeliveryDriver,
  DeliveryOrderStage,
  DeliverySettlement,
  DriverSettlementPreview,
  UpdateDeliveryDriverInput,
} from '../types/delivery';
import {
  calculateDriverSettlement,
  normalizeCents,
  resolveOrderDeliveryStage,
  summarizeDriverUnsettledOrders,
  validateAssignDeliveryInput,
  validateDeliveryDriverInput,
} from '../utils/deliveryAccounting';
import {
  getMockDeliveryOrdersFromCustomerOrders,
  updateMockCustomerOrderFromDelivery,
} from './customerOrderService';

function isMockMode(): boolean {
  return import.meta.env.VITE_USE_MOCK_DATA === 'true';
}

function createSeedDrivers(): DeliveryDriver[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'drv-julian-moto',
      negocio_id: 'surtifacil',
      name: 'Julián Restrepo',
      phone: '3007778899',
      vehicle_type: 'moto',
      plate_or_ref: 'KLM-45E',
      notes: 'Domiciliario de confianza zona Centro y Laureles',
      active: 1,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'drv-stiven-bici',
      negocio_id: 'surtifacil',
      name: 'Stiven Arango',
      phone: '3145556677',
      vehicle_type: 'bicicleta',
      plate_or_ref: 'Bici Azul #2',
      notes: 'Entregas rápidas a la redonda',
      active: 1,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'drv-camilo-pie',
      negocio_id: 'surtifacil',
      name: 'Camilo Ospina',
      phone: '3102223344',
      vehicle_type: 'pie',
      plate_or_ref: 'Edificios vecinos',
      notes: 'Mensajero cuadra del parque',
      active: 1,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];
}

function createSeedDeliveryOrders(): CustomerOrder[] {
  const nowIso = new Date().toISOString();
  const items1 = [
    {
      product_id: 'prod-leche-alqueria-1l',
      product_name: 'Leche Entera Alquería 1L',
      quantity: 2,
      unit_price_cents: 450000,
      subtotal_cents: 900000,
      unit: 'litro',
    },
    {
      product_id: 'prod-arroz-diana-1lb',
      product_name: 'Arroz Diana 500g',
      quantity: 3,
      unit_price_cents: 400000,
      subtotal_cents: 1200000,
      unit: 'libra',
    },
  ];
  const items2 = [
    {
      product_id: 'prod-quesito-antioqueno-400g',
      product_name: 'Quesito Antioqueño Colanta 400g',
      quantity: 1,
      unit_price_cents: 980000,
      subtotal_cents: 980000,
      unit: 'unidad',
    },
    {
      product_id: 'prod-arepas-antioquenas-x10',
      product_name: 'Arepas Antioqueñas de Maíz x10',
      quantity: 1,
      unit_price_cents: 520000,
      subtotal_cents: 520000,
      unit: 'paquete',
    },
  ];

  return [
    {
      id: 'ord-seed-dom-01',
      negocio_id: 'surtifacil',
      order_code: '#W-90',
      source: 'web',
      customer_name: 'Doña Gloria Hernández',
      customer_phone: '3001112233',
      delivery_type: 'delivery',
      delivery_address: 'Calle 52 # 48-15 Apto 402',
      delivery_neighborhood: 'La Candelaria / Centro',
      payment_method: 'cash',
      items_json: JSON.stringify(items1),
      items: items1,
      subtotal_cents: 2100000,
      delivery_fee_cents: 350000,
      cash_tendered_cents: 5000000,
      change_float_cents: 2550000,
      driver_id: null,
      driver_name: null,
      delivery_status: 'unassigned',
      delivery_notes: 'Timbrar en portería blanca',
      total_cents: 2450000,
      status: 'preparing',
      tracking_token: 'tk_seed_dom_90',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'ord-seed-dom-02',
      negocio_id: 'surtifacil',
      order_code: '#WA-91',
      source: 'whatsapp',
      customer_name: 'Carlos Montoya',
      customer_phone: '3124567890',
      delivery_type: 'delivery',
      delivery_address: 'Carrera 49 # 51-30 Local 2',
      delivery_neighborhood: 'La Candelaria / Centro',
      payment_method: 'transfer',
      items_json: JSON.stringify(items2),
      items: items2,
      subtotal_cents: 1500000,
      delivery_fee_cents: 350000,
      cash_tendered_cents: 0,
      change_float_cents: 0,
      driver_id: 'drv-stiven-bici',
      driver_name: 'Stiven Arango',
      delivery_status: 'out_for_delivery',
      delivery_notes: 'Ya envió comprobante Nequi',
      dispatched_at: nowIso,
      total_cents: 1850000,
      status: 'ready_or_on_way',
      tracking_token: 'tk_seed_dom_91',
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];
}

let mockDriversStorage: DeliveryDriver[] = createSeedDrivers();
let mockDeliveryOrdersStorage: CustomerOrder[] = createSeedDeliveryOrders();
let mockSettlementsStorage: DeliverySettlement[] = [];

export function clearMockDeliveries(emptyOrders = false): void {
  mockDriversStorage = createSeedDrivers();
  mockDeliveryOrdersStorage = emptyOrders ? [] : createSeedDeliveryOrders();
  mockSettlementsStorage = [];
}

function getAllMockDeliveryOrders(): CustomerOrder[] {
  const fromCustomer = getMockDeliveryOrdersFromCustomerOrders();
  const map = new Map<string, CustomerOrder>();
  for (const o of mockDeliveryOrdersStorage) {
    map.set(o.id, o);
  }
  for (const o of fromCustomer) {
    map.set(o.id, o);
  }
  return Array.from(map.values()).sort((a, b) =>
    String(b.created_at || '').localeCompare(String(a.created_at || ''))
  );
}

function buildMockBoardData(): DeliveryBoardData {
  const orders = getAllMockDeliveryOrders().map((o) => ({
    ...o,
    delivery_status: resolveOrderDeliveryStage(o),
    cash_tendered_cents: normalizeCents(o.cash_tendered_cents),
    change_float_cents: normalizeCents(o.change_float_cents),
    delivery_fee_cents: normalizeCents(o.delivery_fee_cents),
  }));

  const ordersByDriver = new Map<string, CustomerOrder[]>();
  let unassigned_count = 0;
  let out_for_delivery_count = 0;
  let delivered_unsettled_count = 0;
  let failed_unsettled_count = 0;
  let settled_count = 0;
  let cashStreet = 0;
  let float_in_street_cents = 0;
  let total_unsettled_cash_cents = 0;

  for (const o of orders) {
    if (o.driver_id && !o.delivery_settlement_id) {
      const list = ordersByDriver.get(o.driver_id) || [];
      list.push(o);
      ordersByDriver.set(o.driver_id, list);
    }

    if (o.delivery_settlement_id) {
      settled_count += 1;
      continue;
    }

    if (o.delivery_status === 'unassigned') {
      if (o.status !== 'cancelled') unassigned_count += 1;
    } else if (o.delivery_status === 'out_for_delivery') {
      out_for_delivery_count += 1;
      if (o.payment_method === 'cash') {
        cashStreet += normalizeCents(o.total_cents);
        float_in_street_cents += normalizeCents(o.change_float_cents);
      }
    } else if (o.delivery_status === 'delivered') {
      delivered_unsettled_count += 1;
      if (o.payment_method === 'cash') {
        total_unsettled_cash_cents +=
          normalizeCents(o.total_cents) + normalizeCents(o.change_float_cents);
      }
    } else if (o.delivery_status === 'failed') {
      failed_unsettled_count += 1;
      total_unsettled_cash_cents += normalizeCents(o.change_float_cents);
    }
  }

  const drivers: DeliveryDriver[] = mockDriversStorage.map((d) => {
    const stats = summarizeDriverUnsettledOrders(ordersByDriver.get(d.id) || []);
    return {
      ...d,
      in_route_count: stats.in_route_count,
      unsettled_delivered_count: stats.delivered_count,
      unsettled_failed_count: stats.failed_count,
      unsettled_cash_due_cents: stats.expected_gross_cash_cents,
      unsettled_float_cents: stats.change_float_given_cents,
    };
  });

  const summary: DeliveryBoardSummary = {
    unassigned_count,
    out_for_delivery_count,
    delivered_unsettled_count,
    failed_unsettled_count,
    settled_count,
    cash_in_street_cents: cashStreet + float_in_street_cents,
    float_in_street_cents,
    total_unsettled_cash_cents,
    drivers_active_count: drivers.filter((d) => d.active === 1).length,
  };

  return {
    orders,
    drivers,
    settlements: [...mockSettlementsStorage],
    summary,
  };
}

export function getMockShiftDeliveryCashPayouts(openedAtIso: string): {
  count: number;
  total_cents: number;
} {
  const threshold = new Date(openedAtIso).getTime();
  let count = 0;
  let total_cents = 0;
  for (const s of mockSettlementsStorage) {
    if (s.payout_source !== 'cash_drawer' || (s.driver_payout_cents || 0) <= 0) continue;
    const t = new Date(s.settled_at || s.created_at || 0).getTime();
    if (t >= threshold) {
      count += 1;
      total_cents += s.driver_payout_cents;
    }
  }
  return { count, total_cents };
}

export async function getDeliveryBoard(): Promise<DeliveryBoardData> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      return await apiClient.get<DeliveryBoardData>('/deliveries');
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error cargando tablero de domicilios desde D1, usando mock fallback:', err);
    }
  }
  return buildMockBoardData();
}

export async function getDeliveryDrivers(): Promise<DeliveryDriver[]> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      return await apiClient.get<DeliveryDriver[]>('/delivery-drivers');
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error cargando repartidores desde D1, usando mock fallback:', err);
    }
  }
  return buildMockBoardData().drivers;
}

export async function createDeliveryDriver(
  input: CreateDeliveryDriverInput
): Promise<DeliveryDriver> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      const created = await apiClient.post<DeliveryDriver>('/delivery-drivers', input);
      emitDataChange('deliveries');
      return created;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error creando repartidor en D1, usando mock fallback:', err);
    }
  }

  const validated = validateDeliveryDriverInput(input);
  if (!validated.valid) {
    throw new Error(validated.error);
  }
  const nowIso = new Date().toISOString();
  const created: DeliveryDriver = {
    id: `drv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    negocio_id: 'surtifacil',
    name: validated.name,
    phone: validated.phone,
    vehicle_type: validated.vehicle_type,
    plate_or_ref: validated.plate_or_ref,
    notes: validated.notes,
    active: 1,
    in_route_count: 0,
    unsettled_delivered_count: 0,
    unsettled_failed_count: 0,
    unsettled_cash_due_cents: 0,
    unsettled_float_cents: 0,
    created_at: nowIso,
    updated_at: nowIso,
  };
  mockDriversStorage = [created, ...mockDriversStorage];
  emitDataChange('deliveries');
  return created;
}

export async function updateDeliveryDriver(
  driverId: string,
  input: UpdateDeliveryDriverInput
): Promise<DeliveryDriver> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      const updated = await apiClient.put<DeliveryDriver>(
        `/delivery-drivers/${encodeURIComponent(driverId)}`,
        input
      );
      emitDataChange('deliveries');
      return updated;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error actualizando repartidor en D1, usando mock fallback:', err);
    }
  }

  const idx = mockDriversStorage.findIndex((d) => d.id === driverId);
  if (idx < 0) throw new Error('Repartidor no encontrado.');

  const existing = mockDriversStorage[idx];
  const nextActive = input.active === undefined ? existing.active : input.active ? 1 : 0;
  if (nextActive === 0) {
    const inRoute = getAllMockDeliveryOrders().some(
      (o) => o.driver_id === driverId && resolveOrderDeliveryStage(o) === 'out_for_delivery'
    );
    if (inRoute) {
      throw new Error('No puedes desactivar un repartidor con domicilios actualmente en camino.');
    }
  }

  const validated = validateDeliveryDriverInput({
    name: input.name !== undefined ? input.name : existing.name,
    phone: input.phone !== undefined ? input.phone : existing.phone,
    vehicle_type: input.vehicle_type !== undefined ? input.vehicle_type : existing.vehicle_type,
    plate_or_ref: input.plate_or_ref !== undefined ? input.plate_or_ref : existing.plate_or_ref,
    notes: input.notes !== undefined ? input.notes : existing.notes,
  });
  if (!validated.valid) throw new Error(validated.error);

  const updated: DeliveryDriver = {
    ...existing,
    name: validated.name,
    phone: validated.phone,
    vehicle_type: validated.vehicle_type,
    plate_or_ref: validated.plate_or_ref,
    notes: validated.notes,
    active: nextActive,
    updated_at: new Date().toISOString(),
  };
  mockDriversStorage[idx] = updated;
  emitDataChange('deliveries');
  return updated;
}

export async function assignDeliveryDriver(
  orderId: string,
  input: AssignDeliveryInput
): Promise<CustomerOrder> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      const updated = await apiClient.post<CustomerOrder>(
        `/deliveries/${encodeURIComponent(orderId)}/assign`,
        input
      );
      emitDataChange('deliveries');
      emitDataChange('sales');
      return updated;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error asignando domicilio en D1, usando mock fallback:', err);
    }
  }

  const order = getAllMockDeliveryOrders().find((o) => o.id === orderId);
  if (!order) throw new Error('Pedido de domicilio no encontrado.');
  if (order.delivery_settlement_id) throw new Error('Este pedido ya fue liquidado.');

  const driver = mockDriversStorage.find((d) => d.id === input.driver_id);
  if (!driver) throw new Error('Repartidor no encontrado.');
  if (driver.active !== 1) throw new Error('El repartidor seleccionado se encuentra inactivo.');

  const validated = validateAssignDeliveryInput({
    driver_id: input.driver_id,
    payment_method: order.payment_method,
    total_cents: order.total_cents,
    cash_tendered_cents:
      input.cash_tendered_cents !== undefined
        ? input.cash_tendered_cents
        : order.cash_tendered_cents,
    change_float_cents: input.change_float_cents,
    delivery_notes:
      input.delivery_notes !== undefined ? input.delivery_notes : order.delivery_notes,
  });
  if (!validated.valid) throw new Error(validated.error);

  const nowIso = new Date().toISOString();
  const patch: Partial<CustomerOrder> = {
    driver_id: driver.id,
    driver_name: driver.name,
    cash_tendered_cents: validated.cash_tendered_cents,
    change_float_cents: validated.change_float_cents,
    delivery_status: 'out_for_delivery',
    delivery_notes: validated.delivery_notes,
    dispatched_at: order.dispatched_at || nowIso,
    status:
      order.status === 'pending' || order.status === 'preparing'
        ? 'ready_or_on_way'
        : order.status,
    updated_at: nowIso,
  };

  let updatedOrder: CustomerOrder | null = null;
  mockDeliveryOrdersStorage = mockDeliveryOrdersStorage.map((o) => {
    if (o.id === orderId) {
      updatedOrder = { ...o, ...patch };
      return updatedOrder;
    }
    return o;
  });
  if (!updatedOrder) {
    updatedOrder = updateMockCustomerOrderFromDelivery(orderId, patch);
  }
  if (!updatedOrder) throw new Error('No se pudo actualizar el domicilio.');

  emitDataChange('deliveries');
  emitDataChange('sales');
  return updatedOrder;
}

export async function updateDeliveryOrderStatus(
  orderId: string,
  deliveryStatus: DeliveryOrderStage,
  deliveryNotes?: string
): Promise<CustomerOrder> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      const updated = await apiClient.put<CustomerOrder>(
        `/deliveries/${encodeURIComponent(orderId)}/status`,
        {
          delivery_status: deliveryStatus,
          delivery_notes: deliveryNotes,
        }
      );
      emitDataChange('deliveries');
      emitDataChange('sales');
      emitDataChange('products');
      emitDataChange('loyalty');
      return updated;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error actualizando estado de domicilio en D1, usando mock fallback:', err);
    }
  }

  const order = getAllMockDeliveryOrders().find((o) => o.id === orderId);
  if (!order) throw new Error('Pedido de domicilio no encontrado.');
  if (order.delivery_settlement_id) {
    throw new Error('Este domicilio ya fue liquidado.');
  }

  const nowIso = new Date().toISOString();
  let patch: Partial<CustomerOrder>;
  if (deliveryStatus === 'delivered') {
    patch = {
      delivery_status: 'delivered',
      status: 'completed',
      sale_id: order.sale_id || `sale-dom-${Date.now()}`,
      delivered_at: order.delivered_at || nowIso,
      delivery_notes: deliveryNotes?.trim() || order.delivery_notes,
      loyalty_settled: 1,
      updated_at: nowIso,
    };
  } else if (deliveryStatus === 'failed') {
    patch = {
      delivery_status: 'failed',
      status: 'cancelled',
      delivery_notes: deliveryNotes?.trim() || order.delivery_notes,
      updated_at: nowIso,
    };
  } else if (deliveryStatus === 'unassigned') {
    patch = {
      driver_id: null,
      driver_name: null,
      dispatched_at: null,
      delivery_status: 'unassigned',
      status: 'preparing',
      delivery_notes: deliveryNotes?.trim() || order.delivery_notes,
      updated_at: nowIso,
    };
  } else {
    patch = {
      delivery_status: 'out_for_delivery',
      status: 'ready_or_on_way',
      delivery_notes: deliveryNotes?.trim() || order.delivery_notes,
      updated_at: nowIso,
    };
  }

  let updatedOrder: CustomerOrder | null = null;
  mockDeliveryOrdersStorage = mockDeliveryOrdersStorage.map((o) => {
    if (o.id === orderId) {
      updatedOrder = { ...o, ...patch };
      return updatedOrder;
    }
    return o;
  });
  if (!updatedOrder) {
    updatedOrder = updateMockCustomerOrderFromDelivery(orderId, patch);
  }
  if (!updatedOrder) throw new Error('No se pudo actualizar el pedido.');

  emitDataChange('deliveries');
  emitDataChange('sales');
  return updatedOrder;
}

export async function getDriverSettlementPreview(
  driverId: string
): Promise<DriverSettlementPreview> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      return await apiClient.get<DriverSettlementPreview>(
        `/delivery-settlements/preview?driver_id=${encodeURIComponent(driverId)}`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error cargando vista previa de liquidación desde D1:', err);
    }
  }

  const driver = mockDriversStorage.find((d) => d.id === driverId);
  if (!driver) throw new Error('Repartidor no encontrado.');
  const drvOrders = getAllMockDeliveryOrders().filter(
    (o) => o.driver_id === driverId && !o.delivery_settlement_id
  );
  const summary = summarizeDriverUnsettledOrders(drvOrders);
  const orders = drvOrders.filter((o) => summary.liquidatable_order_ids.includes(o.id));
  return { driver, summary, orders };
}

export async function getDeliverySettlements(): Promise<DeliverySettlement[]> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      return await apiClient.get<DeliverySettlement[]>('/delivery-settlements');
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error cargando liquidaciones desde D1:', err);
    }
  }
  return [...mockSettlementsStorage];
}

export async function createDeliverySettlement(
  input: CreateDriverSettlementInput
): Promise<DeliverySettlement> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      const created = await apiClient.post<DeliverySettlement>('/delivery-settlements', input);
      emitDataChange('deliveries');
      emitDataChange('cash-closings');
      return created;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error registrando liquidación en D1, usando mock fallback:', err);
    }
  }

  const driver = mockDriversStorage.find((d) => d.id === input.driver_id);
  if (!driver) throw new Error('Repartidor no encontrado.');

  const eligible = getAllMockDeliveryOrders().filter((o) => {
    if (o.driver_id !== input.driver_id || o.delivery_settlement_id) return false;
    const st = resolveOrderDeliveryStage(o);
    return st === 'delivered' || st === 'failed';
  });

  const selected =
    Array.isArray(input.order_ids) && input.order_ids.length > 0
      ? eligible.filter((o) => input.order_ids!.includes(o.id))
      : eligible;
  if (selected.length === 0) {
    throw new Error('Este repartidor no tiene pedidos pendientes por liquidar.');
  }

  const summary = summarizeDriverUnsettledOrders(selected);
  const calc = calculateDriverSettlement({
    cash_orders_total_cents: summary.cash_orders_total_cents,
    change_float_given_cents: summary.change_float_given_cents,
    driver_payout_cents: input.driver_payout_cents ?? 0,
    payout_source: input.payout_source || 'none',
    received_cash_cents: input.received_cash_cents,
  });
  if (!calc.valid) throw new Error(calc.error);

  const nowIso = new Date().toISOString();
  const settlementId = `dset-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const orderIds = selected.map((o) => o.id);

  const created: DeliverySettlement = {
    id: settlementId,
    negocio_id: 'surtifacil',
    settlement_number: mockSettlementsStorage.length + 1,
    driver_id: driver.id,
    driver_name: driver.name,
    orders_count: summary.orders_count,
    delivered_count: summary.delivered_count,
    failed_count: summary.failed_count,
    order_ids_json: JSON.stringify(orderIds),
    order_ids: orderIds,
    total_orders_value_cents: summary.total_orders_value_cents,
    cash_orders_total_cents: summary.cash_orders_total_cents,
    transfer_orders_total_cents: summary.transfer_orders_total_cents,
    credit_orders_total_cents: summary.credit_orders_total_cents,
    delivery_fees_total_cents: summary.delivery_fees_total_cents,
    change_float_given_cents: summary.change_float_given_cents,
    expected_cash_return_cents: calc.expected_cash_return_cents,
    driver_payout_cents: calc.driver_payout_cents,
    payout_source: calc.payout_source,
    expected_net_return_cents: calc.expected_net_return_cents,
    received_cash_cents: calc.received_cash_cents,
    difference_cents: calc.difference_cents,
    status: calc.status,
    notes: input.notes?.trim() || null,
    settled_by_uid: 'mock-uid',
    settled_by_name: 'Don Carlos (Administrador)',
    settled_at: nowIso,
    created_at: nowIso,
  };

  mockSettlementsStorage = [created, ...mockSettlementsStorage];
  const idSet = new Set(orderIds);
  mockDeliveryOrdersStorage = mockDeliveryOrdersStorage.map((o) =>
    idSet.has(o.id) ? { ...o, delivery_settlement_id: settlementId, settled_at: nowIso } : o
  );
  for (const id of orderIds) {
    updateMockCustomerOrderFromDelivery(id, {
      delivery_settlement_id: settlementId,
      settled_at: nowIso,
    });
  }

  emitDataChange('deliveries');
  emitDataChange('cash-closings');
  return created;
}

export async function deleteDeliverySettlement(settlementId: string): Promise<void> {
  if (!isMockMode() && hasAuthSession()) {
    try {
      await apiClient.delete(`/delivery-settlements/${encodeURIComponent(settlementId)}`);
      emitDataChange('deliveries');
      emitDataChange('cash-closings');
      return;
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      console.warn('Error revirtiendo liquidación en D1, usando mock fallback:', err);
    }
  }

  mockSettlementsStorage = mockSettlementsStorage.filter((s) => s.id !== settlementId);
  mockDeliveryOrdersStorage = mockDeliveryOrdersStorage.map((o) =>
    o.delivery_settlement_id === settlementId
      ? { ...o, delivery_settlement_id: null, settled_at: null }
      : o
  );
  for (const o of getMockDeliveryOrdersFromCustomerOrders()) {
    if (o.delivery_settlement_id === settlementId) {
      updateMockCustomerOrderFromDelivery(o.id, {
        delivery_settlement_id: null,
        settled_at: null,
      });
    }
  }
  emitDataChange('deliveries');
  emitDataChange('cash-closings');
}
