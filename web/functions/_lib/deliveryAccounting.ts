export type DeliveryVehicleType = 'moto' | 'bicicleta' | 'pie' | 'carro';

export type DeliveryOrderStage = 'unassigned' | 'out_for_delivery' | 'delivered' | 'failed';

export type DeliverySettlementStatus = 'balanced' | 'surplus' | 'shortage';

export type DeliveryPayoutSource = 'cash_drawer' | 'transfer' | 'none';

export interface DeliveryVehicleMeta {
  id: DeliveryVehicleType;
  label: string;
  emoji: string;
}

export interface DeliveryDriver {
  id: string;
  negocio_id: string;
  name: string;
  phone?: string | null;
  vehicle_type: DeliveryVehicleType;
  plate_or_ref?: string | null;
  notes?: string | null;
  active: number;
  in_route_count?: number;
  unsettled_delivered_count?: number;
  unsettled_failed_count?: number;
  unsettled_cash_due_cents?: number;
  unsettled_float_cents?: number;
  created_at?: string;
  updated_at?: string;
}

export interface DeliverySettlement {
  id: string;
  negocio_id: string;
  settlement_number: number;
  driver_id: string;
  driver_name: string;
  orders_count: number;
  delivered_count: number;
  failed_count: number;
  order_ids_json: string;
  order_ids?: string[];
  total_orders_value_cents: number;
  cash_orders_total_cents: number;
  transfer_orders_total_cents: number;
  credit_orders_total_cents: number;
  delivery_fees_total_cents: number;
  change_float_given_cents: number;
  expected_cash_return_cents: number;
  driver_payout_cents: number;
  payout_source: DeliveryPayoutSource;
  expected_net_return_cents: number;
  received_cash_cents: number;
  difference_cents: number;
  status: DeliverySettlementStatus;
  notes?: string | null;
  settled_by_uid: string;
  settled_by_name?: string | null;
  settled_at: string;
  created_at?: string;
}

export interface DriverUnsettledSummary {
  in_route_count: number;
  delivered_count: number;
  failed_count: number;
  orders_count: number;
  liquidatable_order_ids: string[];
  total_orders_value_cents: number;
  cash_orders_total_cents: number;
  transfer_orders_total_cents: number;
  credit_orders_total_cents: number;
  delivery_fees_total_cents: number;
  change_float_given_cents: number;
  expected_gross_cash_cents: number;
}

export const DELIVERY_VEHICLES: readonly DeliveryVehicleMeta[] = [
  { id: 'moto', label: 'Moto', emoji: '🏍️' },
  { id: 'bicicleta', label: 'Bicicleta', emoji: '🚲' },
  { id: 'pie', label: 'A pie / Carreta', emoji: '🚶' },
  { id: 'carro', label: 'Carro', emoji: '🚗' },
];

export const QUICK_TENDERED_BILLS_COP = [10000, 20000, 50000, 100000] as const;

export const MAX_CHANGE_FLOAT_CENTS = 50000000; // $ 500.000 COP

function formatCentsAsCOP(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  const pesos = Math.round(safe / 100);
  const formatted = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(pesos);
  return formatted
    .replace(/\u00a0/g, ' ')
    .replace(/^COP\s?/, '$ ')
    .replace(/^\$(\S)/, '$ $1');
}

export function normalizeCents(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n);
}

export function getDeliveryVehicleMeta(type: string): DeliveryVehicleMeta {
  return DELIVERY_VEHICLES.find((item) => item.id === type) || DELIVERY_VEHICLES[0];
}

export function calculateChangeDueCents(totalCents: number, cashTenderedCents: number): number {
  const total = normalizeCents(totalCents);
  const tendered = normalizeCents(cashTenderedCents);
  if (tendered <= total) return 0;
  return tendered - total;
}

/**
 * Convierte un valor ingresado en pesos COP (ej. "50.000" o 50000) a centavos enteros (5000000).
 */
export function parseCashTenderedInputToCents(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.round(raw) * 100;
  }
  const clean = String(raw).replace(/[^0-9]/g, '');
  if (!clean) return 0;
  const pesos = parseInt(clean, 10);
  if (!Number.isFinite(pesos) || pesos <= 0) return 0;
  return pesos * 100;
}

export function validateDeliveryDriverInput(input: {
  name?: unknown;
  phone?: unknown;
  vehicle_type?: unknown;
  plate_or_ref?: unknown;
  notes?: unknown;
}):
  | {
      valid: true;
      name: string;
      phone: string | null;
      vehicle_type: DeliveryVehicleType;
      plate_or_ref: string | null;
      notes: string | null;
    }
  | { valid: false; error: string } {
  const rawName = typeof input.name === 'string' ? input.name.trim() : '';
  if (rawName.length < 2 || rawName.length > 120) {
    return {
      valid: false,
      error: 'El nombre del repartidor debe tener entre 2 y 120 caracteres.',
    };
  }

  const rawVehicle = typeof input.vehicle_type === 'string' ? input.vehicle_type.trim() : '';
  const vehicle_type =
    DELIVERY_VEHICLES.find((item) => item.id === rawVehicle)?.id || 'moto';

  const rawPhone = typeof input.phone === 'string' ? input.phone.trim() : '';
  const phone = rawPhone.length > 0 ? rawPhone.slice(0, 30) : null;

  const rawPlate = typeof input.plate_or_ref === 'string' ? input.plate_or_ref.trim() : '';
  const plate_or_ref = rawPlate.length > 0 ? rawPlate.slice(0, 40) : null;

  const rawNotes = typeof input.notes === 'string' ? input.notes.trim() : '';
  const notes = rawNotes.length > 0 ? rawNotes.slice(0, 300) : null;

  return {
    valid: true,
    name: rawName,
    phone,
    vehicle_type,
    plate_or_ref,
    notes,
  };
}

export function validateAssignDeliveryInput(input: {
  driver_id?: unknown;
  payment_method?: unknown;
  total_cents?: unknown;
  cash_tendered_cents?: unknown;
  change_float_cents?: unknown;
  delivery_notes?: unknown;
}):
  | {
      valid: true;
      driver_id: string;
      cash_tendered_cents: number;
      change_float_cents: number;
      delivery_notes: string | null;
    }
  | { valid: false; error: string } {
  const driver_id = typeof input.driver_id === 'string' ? input.driver_id.trim() : '';
  if (!driver_id) {
    return { valid: false, error: 'Selecciona un repartidor activo para despachar el domicilio.' };
  }

  const paymentMethod = typeof input.payment_method === 'string' ? input.payment_method : 'cash';
  const totalCents = normalizeCents(input.total_cents);
  const rawNotes = typeof input.delivery_notes === 'string' ? input.delivery_notes.trim() : '';
  const delivery_notes = rawNotes.length > 0 ? rawNotes.slice(0, 300) : null;

  if (paymentMethod !== 'cash') {
    return {
      valid: true,
      driver_id,
      cash_tendered_cents: 0,
      change_float_cents: 0,
      delivery_notes,
    };
  }

  const rawTendered = Number(input.cash_tendered_cents);
  if (input.cash_tendered_cents !== undefined && input.cash_tendered_cents !== null && (!Number.isFinite(rawTendered) || rawTendered < 0)) {
    return { valid: false, error: 'El billete con que paga el cliente no es válido.' };
  }

  const cash_tendered_cents = normalizeCents(input.cash_tendered_cents);
  if (cash_tendered_cents > 0 && cash_tendered_cents < totalCents) {
    return {
      valid: false,
      error: 'El billete con que paga el cliente no puede ser menor al total del pedido.',
    };
  }

  let change_float_cents: number;
  if (input.change_float_cents !== undefined && input.change_float_cents !== null) {
    const rawFloat = Number(input.change_float_cents);
    if (!Number.isFinite(rawFloat) || rawFloat < 0) {
      return { valid: false, error: 'El sencillo para vueltas debe ser mayor o igual a $ 0.' };
    }
    change_float_cents = Math.round(rawFloat);
  } else {
    change_float_cents = calculateChangeDueCents(totalCents, cash_tendered_cents);
  }

  if (change_float_cents > MAX_CHANGE_FLOAT_CENTS) {
    return {
      valid: false,
      error: 'El sencillo para vueltas no puede superar $ 500.000 COP.',
    };
  }

  return {
    valid: true,
    driver_id,
    cash_tendered_cents,
    change_float_cents,
    delivery_notes,
  };
}

export interface SummarizableDeliveryOrder {
  id: string;
  delivery_type?: string;
  delivery_status?: string | null;
  status?: string | null;
  payment_method?: string;
  total_cents?: number;
  delivery_fee_cents?: number;
  change_float_cents?: number;
  delivery_settlement_id?: string | null;
}

export function resolveOrderDeliveryStage(order: {
  delivery_status?: string | null;
  status?: string | null;
  driver_id?: string | null;
}): DeliveryOrderStage {
  const stage = order.delivery_status;
  if (stage === 'unassigned' || stage === 'out_for_delivery' || stage === 'delivered' || stage === 'failed') {
    return stage;
  }
  if (order.status === 'completed') return 'delivered';
  if (order.status === 'cancelled') return 'failed';
  if (order.driver_id || order.status === 'ready_or_on_way') return 'out_for_delivery';
  return 'unassigned';
}

export function summarizeDriverUnsettledOrders(
  orders: readonly SummarizableDeliveryOrder[]
): DriverUnsettledSummary {
  let in_route_count = 0;
  let delivered_count = 0;
  let failed_count = 0;
  let total_orders_value_cents = 0;
  let cash_orders_total_cents = 0;
  let transfer_orders_total_cents = 0;
  let credit_orders_total_cents = 0;
  let delivery_fees_total_cents = 0;
  let change_float_given_cents = 0;
  const liquidatable_order_ids: string[] = [];

  for (const order of orders) {
    if (order.delivery_settlement_id) continue;
    const stage = resolveOrderDeliveryStage(order);

    if (stage === 'out_for_delivery') {
      in_route_count += 1;
      continue;
    }

    if (stage !== 'delivered' && stage !== 'failed') {
      continue;
    }

    liquidatable_order_ids.push(order.id);
    const floatCents = normalizeCents(order.change_float_cents);
    change_float_given_cents += floatCents;

    if (stage === 'failed') {
      failed_count += 1;
      continue;
    }

    // stage === 'delivered'
    delivered_count += 1;
    const totalCents = normalizeCents(order.total_cents);
    const feeCents = normalizeCents(order.delivery_fee_cents);
    total_orders_value_cents += totalCents;
    delivery_fees_total_cents += feeCents;

    if (order.payment_method === 'cash') {
      cash_orders_total_cents += totalCents;
    } else if (order.payment_method === 'transfer') {
      transfer_orders_total_cents += totalCents;
    } else if (order.payment_method === 'credit') {
      credit_orders_total_cents += totalCents;
    }
  }

  return {
    in_route_count,
    delivered_count,
    failed_count,
    orders_count: delivered_count + failed_count,
    liquidatable_order_ids,
    total_orders_value_cents,
    cash_orders_total_cents,
    transfer_orders_total_cents,
    credit_orders_total_cents,
    delivery_fees_total_cents,
    change_float_given_cents,
    expected_gross_cash_cents: cash_orders_total_cents + change_float_given_cents,
  };
}

export function calculateDriverSettlement(input: {
  cash_orders_total_cents: number;
  change_float_given_cents: number;
  driver_payout_cents?: number;
  payout_source?: DeliveryPayoutSource;
  received_cash_cents: number;
}):
  | {
      valid: true;
      expected_cash_return_cents: number;
      driver_payout_cents: number;
      payout_source: DeliveryPayoutSource;
      drawer_deduction_cents: number;
      expected_net_return_cents: number;
      received_cash_cents: number;
      difference_cents: number;
      status: DeliverySettlementStatus;
    }
  | { valid: false; error: string } {
  const cashOrders = normalizeCents(input.cash_orders_total_cents);
  const floatGiven = normalizeCents(input.change_float_given_cents);
  const rawPayout = Number(input.driver_payout_cents ?? 0);
  const rawReceived = Number(input.received_cash_cents);

  if (!Number.isFinite(rawPayout) || rawPayout < 0) {
    return { valid: false, error: 'El pago o comisión al domiciliario debe ser igual o mayor a $ 0.' };
  }
  if (!Number.isFinite(rawReceived) || rawReceived < 0) {
    return { valid: false, error: 'El efectivo físico recibido debe ser igual o mayor a $ 0.' };
  }

  const driver_payout_cents = Math.round(rawPayout);
  const received_cash_cents = Math.round(rawReceived);

  const requestedSource = input.payout_source || 'none';
  const payout_source: DeliveryPayoutSource =
    driver_payout_cents > 0
      ? requestedSource === 'none'
        ? 'cash_drawer'
        : requestedSource
      : 'none';

  const expected_cash_return_cents = cashOrders + floatGiven;
  const drawer_deduction_cents = payout_source === 'cash_drawer' ? driver_payout_cents : 0;
  const expected_net_return_cents = Math.max(0, expected_cash_return_cents - drawer_deduction_cents);
  const difference_cents = received_cash_cents - expected_net_return_cents;

  const status: DeliverySettlementStatus =
    difference_cents === 0 ? 'balanced' : difference_cents > 0 ? 'surplus' : 'shortage';

  return {
    valid: true,
    expected_cash_return_cents,
    driver_payout_cents,
    payout_source,
    drawer_deduction_cents,
    expected_net_return_cents,
    received_cash_cents,
    difference_cents,
    status,
  };
}

export function buildDriverDispatchWhatsAppText(
  order: {
    order_code: string;
    customer_name: string;
    customer_phone?: string | null;
    delivery_address?: string | null;
    delivery_neighborhood?: string | null;
    payment_method: string;
    total_cents: number;
    cash_tendered_cents?: number;
    change_float_cents?: number;
    delivery_notes?: string | null;
    items?: Array<{ product_name: string; quantity: number; unit?: string }>;
  },
  driver: { name: string },
  storeName: string
): string {
  const paymentLabel =
    order.payment_method === 'cash'
      ? 'Efectivo contraentrega'
      : order.payment_method === 'transfer'
        ? 'Transferencia Nequi / Bancolombia (confirmada)'
        : 'Fiado autorizado';

  const lines: string[] = [
    `🛵 *NUEVO DOMICILIO — ${storeName}*`,
    `👋 Hola *${driver.name}*, tienes asignado el pedido *${order.order_code}*`,
    ``,
    `👤 *Cliente:* ${order.customer_name}`,
    order.customer_phone ? `📞 *Celular:* ${order.customer_phone}` : '',
    order.delivery_address ? `📍 *Dirección:* ${order.delivery_address}` : '',
    order.delivery_neighborhood ? `🏘️ *Barrio:* ${order.delivery_neighborhood}` : '',
    ``,
    `💰 *Total del pedido:* ${formatCentsAsCOP(order.total_cents)}`,
    `💳 *Cobro:* ${paymentLabel}`,
  ].filter(Boolean);

  if (order.payment_method === 'cash') {
    const tendered = normalizeCents(order.cash_tendered_cents);
    const floatCents = normalizeCents(order.change_float_cents);
    if (tendered > 0) {
      lines.push(`💵 *Paga con billete de:* ${formatCentsAsCOP(tendered)}`);
    }
    if (floatCents > 0) {
      lines.push(`🪙 *Vueltas que llevas de caja:* ${formatCentsAsCOP(floatCents)}`);
      lines.push(
        `📦 *Efectivo con el que debes volver:* ${formatCentsAsCOP(
          normalizeCents(order.total_cents) + floatCents
        )}`
      );
    }
  }

  if (order.delivery_notes) {
    lines.push(`📝 *Nota:* ${order.delivery_notes}`);
  }

  if (Array.isArray(order.items) && order.items.length > 0) {
    lines.push('', `🛒 *Productos (${order.items.length}):*`);
    for (const item of order.items.slice(0, 12)) {
      lines.push(`• ${item.quantity}x ${item.product_name}`);
    }
  }

  return lines.join('\n');
}

export function buildDriverSettlementWhatsAppText(
  settlement: DeliverySettlement,
  storeName: string
): string {
  const statusLabel =
    settlement.status === 'balanced'
      ? 'CUADRADO ($ 0)'
      : settlement.status === 'surplus'
        ? `SOBRANTE (+${formatCentsAsCOP(settlement.difference_cents)})`
        : `FALTANTE (-${formatCentsAsCOP(Math.abs(settlement.difference_cents))})`;

  const lines: string[] = [
    `✅ *LIQUIDACIÓN DE DOMICILIOS #${settlement.settlement_number} — ${storeName}*`,
    `🏍️ *Repartidor:* ${settlement.driver_name}`,
    `📦 *Pedidos liquidados:* ${settlement.orders_count} (${settlement.delivered_count} entregados, ${settlement.failed_count} no entregados)`,
    ``,
    `💵 *Cobros en efectivo:* ${formatCentsAsCOP(settlement.cash_orders_total_cents)}`,
    `🪙 *Sencillo / Vueltas llevadas:* ${formatCentsAsCOP(settlement.change_float_given_cents)}`,
    `💰 *Efectivo bruto esperado:* ${formatCentsAsCOP(settlement.expected_cash_return_cents)}`,
  ];

  if (settlement.driver_payout_cents > 0) {
    const sourceText =
      settlement.payout_source === 'cash_drawer' ? 'descontado de efectivo' : 'transferencia aparte';
    lines.push(
      `💸 *Pago domiciliario (${sourceText}):* ${formatCentsAsCOP(settlement.driver_payout_cents)}`
    );
  }

  lines.push(
    `🧾 *Neto esperado en tienda:* ${formatCentsAsCOP(settlement.expected_net_return_cents)}`,
    `✋ *Efectivo entregado:* ${formatCentsAsCOP(settlement.received_cash_cents)}`,
    `📊 *Estado:* ${statusLabel}`
  );

  if (settlement.transfer_orders_total_cents > 0) {
    lines.push(`📲 *Pedidos pagados por transferencia:* ${formatCentsAsCOP(settlement.transfer_orders_total_cents)}`);
  }
  if (settlement.credit_orders_total_cents > 0) {
    lines.push(`📒 *Pedidos fiados:* ${formatCentsAsCOP(settlement.credit_orders_total_cents)}`);
  }
  if (settlement.notes) {
    lines.push(`📝 *Observaciones:* ${settlement.notes}`);
  }

  return lines.join('\n');
}
