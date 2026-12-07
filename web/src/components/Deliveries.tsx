import { useCallback, useEffect, useMemo, useState } from 'react';
import { useHasRole } from '../auth/CurrentUserContext';
import { onDataChange } from '../services/apiClient';
import {
  assignDeliveryDriver,
  createDeliveryDriver,
  createDeliverySettlement,
  deleteDeliverySettlement,
  getDeliveryBoard,
  getDriverSettlementPreview,
  updateDeliveryDriver,
  updateDeliveryOrderStatus,
} from '../services/deliveryService';
import { getStoreSettings } from '../services/settingsService';
import type { CustomerOrder } from '../types/customerOrder';
import type {
  DeliveryDriver,
  DeliveryPayoutSource,
  DeliverySettlement,
  DeliveryVehicleType,
  DriverSettlementPreview,
} from '../types/delivery';
import type { StoreSettings } from '../types/storeSettings';
import { formatCentsCOP, parseCOP } from '../utils/currency';
import { exportDeliverySettlementsToCSV } from '../utils/csvExporter';
import {
  buildDriverDispatchWhatsAppText,
  buildDriverSettlementWhatsAppText,
  calculateChangeDueCents,
  calculateDriverSettlement,
  DELIVERY_VEHICLES,
  getDeliveryVehicleMeta,
  normalizeCents,
  QUICK_TENDERED_BILLS_COP,
  resolveOrderDeliveryStage,
} from '../utils/deliveryAccounting';
import { Icon } from './ui/Icon';
import { Modal } from './ui/Modal';
import { PageHeader } from './ui/PageHeader';

type ActiveTab = 'dispatch' | 'settlements' | 'drivers';
type DispatchFilter = 'all' | 'unassigned' | 'out_for_delivery' | 'unsettled' | 'settled';

function formatShortTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('es-CO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function toWhatsAppUrl(phone: string | null | undefined, text: string): string {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  const normalized = digits.length === 10 ? `57${digits}` : digits;
  const encoded = encodeURIComponent(text);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

function getStageBadge(order: CustomerOrder): { label: string; className: string } {
  if (order.delivery_settlement_id) {
    return {
      label: '💼 Liquidado',
      className: 'bg-slate-100 text-slate-700 border border-slate-300',
    };
  }
  const stage = resolveOrderDeliveryStage(order);
  switch (stage) {
    case 'out_for_delivery':
      return {
        label: '🏍️ En Camino',
        className: 'bg-sky-100 text-sky-900 border border-sky-200',
      };
    case 'delivered':
      return {
        label: '✅ Entregado (Sin liquidar)',
        className: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
      };
    case 'failed':
      return {
        label: '⚠️ No Entregado',
        className: 'bg-rose-100 text-rose-900 border border-rose-200',
      };
    default:
      return {
        label: '🟡 Por Asignar',
        className: 'bg-amber-100 text-amber-900 border border-amber-200',
      };
  }
}

function getSettlementStatusBadge(status: DeliverySettlement['status']): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'balanced':
      return { label: '✅ Cuadrado', className: 'bg-emerald-100 text-emerald-900 border border-emerald-200' };
    case 'surplus':
      return { label: '🔵 Sobrante', className: 'bg-blue-100 text-blue-900 border border-blue-200' };
    default:
      return { label: '⚠️ Faltante', className: 'bg-rose-100 text-rose-900 border border-rose-200' };
  }
}

const Deliveries = () => {
  const canManageDrivers = useHasRole(['admin', 'manager']);

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [drivers, setDrivers] = useState<DeliveryDriver[]>([]);
  const [settlements, setSettlements] = useState<DeliverySettlement[]>([]);
  const [storeSettings, setStoreSettings] = useState<Partial<StoreSettings>>({});
  const [summary, setSummary] = useState({
    unassigned_count: 0,
    out_for_delivery_count: 0,
    delivered_unsettled_count: 0,
    failed_unsettled_count: 0,
    settled_count: 0,
    cash_in_street_cents: 0,
    float_in_street_cents: 0,
    total_unsettled_cash_cents: 0,
    drivers_active_count: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dispatch');
  const [filter, setFilter] = useState<DispatchFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Inline 2-step confirmation states (zero window.confirm)
  const [confirmFailOrderId, setConfirmFailOrderId] = useState<string | null>(null);
  const [failReasonInput, setFailReasonInput] = useState('');
  const [confirmDeleteSettlementId, setConfirmDeleteSettlementId] = useState<string | null>(null);

  // Modal: Asignar Repartidor y Vueltas
  const [assignOrder, setAssignOrder] = useState<CustomerOrder | null>(null);
  const [assignDriverId, setAssignDriverId] = useState('');
  const [assignTenderedPesos, setAssignTenderedPesos] = useState('');
  const [assignFloatPesos, setAssignFloatPesos] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSaving, setAssignSaving] = useState(false);

  // Modal: Liquidar Repartidor
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [settlePreview, setSettlePreview] = useState<DriverSettlementPreview | null>(null);
  const [settleLoading, setSettleLoading] = useState(false);
  const [settlePayoutPesos, setSettlePayoutPesos] = useState('0');
  const [settlePayoutSource, setSettlePayoutSource] = useState<DeliveryPayoutSource>('cash_drawer');
  const [settleReceivedPesos, setSettleReceivedPesos] = useState('0');
  const [settleNotes, setSettleNotes] = useState('');
  const [settleError, setSettleError] = useState<string | null>(null);
  const [settleSaving, setSettleSaving] = useState(false);

  // Modal: Crear / Editar Repartidor
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<DeliveryDriver | null>(null);
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverVehicle, setDriverVehicle] = useState<DeliveryVehicleType>('moto');
  const [driverPlate, setDriverPlate] = useState('');
  const [driverNotes, setDriverNotes] = useState('');
  const [driverError, setDriverError] = useState<string | null>(null);
  const [driverSaving, setDriverSaving] = useState(false);

  const loadBoard = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      const [board, settings] = await Promise.all([
        getDeliveryBoard(),
        getStoreSettings().catch(() => ({} as Partial<StoreSettings>)),
      ]);
      setOrders(board.orders);
      setDrivers(board.drivers);
      setSettlements(board.settlements);
      setSummary(board.summary);
      setStoreSettings(settings);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la gestión de domicilios.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoard(false);
    const unsub = onDataChange('deliveries', () => {
      void loadBoard(true);
    });
    return unsub;
  }, [loadBoard]);

  const activeDrivers = useMemo(
    () => drivers.filter((d) => Number(d.active ?? 1) === 1),
    [drivers]
  );

  const driversPendingSettlement = useMemo(
    () =>
      drivers.filter(
        (d) =>
          (d.unsettled_delivered_count || 0) > 0 || (d.unsettled_failed_count || 0) > 0
      ),
    [drivers]
  );

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      const stage = resolveOrderDeliveryStage(order);
      if (filter === 'unassigned' && (stage !== 'unassigned' || order.status === 'cancelled')) {
        return false;
      }
      if (filter === 'out_for_delivery' && stage !== 'out_for_delivery') {
        return false;
      }
      if (
        filter === 'unsettled' &&
        (Boolean(order.delivery_settlement_id) || (stage !== 'delivered' && stage !== 'failed'))
      ) {
        return false;
      }
      if (filter === 'settled' && !order.delivery_settlement_id) {
        return false;
      }

      if (!q) return true;
      return (
        order.order_code.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        (order.delivery_address || '').toLowerCase().includes(q) ||
        (order.driver_name || '').toLowerCase().includes(q)
      );
    });
  }, [orders, filter, searchTerm]);

  const openAssignModal = (order: CustomerOrder) => {
    setAssignOrder(order);
    const preferredDriverId =
      order.driver_id && activeDrivers.some((d) => d.id === order.driver_id)
        ? order.driver_id
        : activeDrivers[0]?.id || '';
    setAssignDriverId(preferredDriverId);
    const initialTenderedCents = normalizeCents(order.cash_tendered_cents);
    const initialFloatCents =
      normalizeCents(order.change_float_cents) ||
      (initialTenderedCents >= order.total_cents
        ? calculateChangeDueCents(order.total_cents, initialTenderedCents)
        : 0);
    setAssignTenderedPesos(
      initialTenderedCents > 0 ? String(Math.round(initialTenderedCents / 100)) : ''
    );
    setAssignFloatPesos(
      initialFloatCents > 0 ? String(Math.round(initialFloatCents / 100)) : '0'
    );
    setAssignNotes(order.delivery_notes || '');
    setAssignError(null);
  };

  const handleTenderedPreset = (pesos: number) => {
    if (!assignOrder) return;
    setAssignTenderedPesos(String(pesos));
    const changeCents = calculateChangeDueCents(assignOrder.total_cents, pesos * 100);
    setAssignFloatPesos(String(Math.round(changeCents / 100)));
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrder) return;
    setAssignError(null);

    if (!assignDriverId) {
      setAssignError('Selecciona un repartidor activo para despachar el pedido.');
      return;
    }

    const isCash = assignOrder.payment_method === 'cash';
    const tenderedCents = isCash ? parseCOP(assignTenderedPesos) * 100 : 0;
    const floatCents = isCash ? parseCOP(assignFloatPesos) * 100 : 0;

    if (isCash && tenderedCents > 0 && tenderedCents < assignOrder.total_cents) {
      setAssignError('El billete con que paga el cliente no puede ser menor al total del pedido.');
      return;
    }

    setAssignSaving(true);
    try {
      const updated = await assignDeliveryDriver(assignOrder.id, {
        driver_id: assignDriverId,
        cash_tendered_cents: tenderedCents,
        change_float_cents: floatCents,
        delivery_notes: assignNotes.trim() || undefined,
      });
      setAssignOrder(null);
      setStatusMessage(
        `🛵 Pedido ${updated.order_code} despachado con ${updated.driver_name || 'repartidor'}.`
      );
      await loadBoard(true);
    } catch (err: unknown) {
      setAssignError(err instanceof Error ? err.message : 'No se pudo asignar el domicilio.');
    } finally {
      setAssignSaving(false);
    }
  };

  const handleMarkDelivered = async (order: CustomerOrder) => {
    setBusyOrderId(order.id);
    setError(null);
    try {
      await updateDeliveryOrderStatus(order.id, 'delivered');
      setStatusMessage(
        `✅ Domicilio ${order.order_code} entregado y facturado. Listo para liquidar con ${order.driver_name || 'el repartidor'}.`
      );
      await loadBoard(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al marcar entrega.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmFailed = async (order: CustomerOrder) => {
    setBusyOrderId(order.id);
    setError(null);
    try {
      await updateDeliveryOrderStatus(
        order.id,
        'failed',
        failReasonInput.trim() || 'Pedido no entregado en dirección'
      );
      setConfirmFailOrderId(null);
      setFailReasonInput('');
      setStatusMessage(
        `⚠️ Domicilio ${order.order_code} marcado como no entregado. Recuerda recibir el sencillo de vueltas al liquidar.`
      );
      await loadBoard(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al actualizar estado.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const openSettleModal = async (driverId: string) => {
    setSettleModalOpen(true);
    setSettleLoading(true);
    setSettlePreview(null);
    setSettleError(null);
    setSettleNotes('');
    try {
      const preview = await getDriverSettlementPreview(driverId);
      setSettlePreview(preview);
      setSettlePayoutPesos('0');
      setSettlePayoutSource('cash_drawer');
      setSettleReceivedPesos(
        String(Math.round(preview.summary.expected_gross_cash_cents / 100))
      );
    } catch (err: unknown) {
      setSettleError(
        err instanceof Error ? err.message : 'No se pudo cargar el detalle de liquidación.'
      );
    } finally {
      setSettleLoading(false);
    }
  };

  const liveSettlementCalc = useMemo(() => {
    if (!settlePreview) return null;
    const payoutCents = parseCOP(settlePayoutPesos) * 100;
    const receivedCents = parseCOP(settleReceivedPesos) * 100;
    return calculateDriverSettlement({
      cash_orders_total_cents: settlePreview.summary.cash_orders_total_cents,
      change_float_given_cents: settlePreview.summary.change_float_given_cents,
      driver_payout_cents: payoutCents,
      payout_source: payoutCents > 0 ? settlePayoutSource : 'none',
      received_cash_cents: receivedCents,
    });
  }, [settlePreview, settlePayoutPesos, settlePayoutSource, settleReceivedPesos]);

  const handleCreateSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlePreview) return;
    setSettleError(null);
    const payoutCents = parseCOP(settlePayoutPesos) * 100;
    const receivedCents = parseCOP(settleReceivedPesos) * 100;

    setSettleSaving(true);
    try {
      const created = await createDeliverySettlement({
        driver_id: settlePreview.driver.id,
        order_ids: settlePreview.summary.liquidatable_order_ids,
        driver_payout_cents: payoutCents,
        payout_source: payoutCents > 0 ? settlePayoutSource : 'none',
        received_cash_cents: receivedCents,
        notes: settleNotes.trim() || undefined,
      });
      setSettleModalOpen(false);
      setActiveTab('settlements');
      setStatusMessage(
        `💰 Liquidación #${created.settlement_number} de ${created.driver_name} registrada (${
          created.status === 'balanced'
            ? 'Cuadrado $ 0'
            : created.status === 'surplus'
              ? `Sobrante +${formatCentsCOP(created.difference_cents)}`
              : `Faltante -${formatCentsCOP(Math.abs(created.difference_cents))}`
        }).`
      );
      await loadBoard(true);
    } catch (err: unknown) {
      setSettleError(err instanceof Error ? err.message : 'Error al liquidar repartidor.');
    } finally {
      setSettleSaving(false);
    }
  };

  const handleRevertSettlement = async (settlementId: string) => {
    setError(null);
    try {
      await deleteDeliverySettlement(settlementId);
      setConfirmDeleteSettlementId(null);
      setStatusMessage('🔄 Liquidación revertida. Los pedidos volvieron a quedar pendientes por liquidar.');
      await loadBoard(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo revertir la liquidación.');
      setConfirmDeleteSettlementId(null);
    }
  };

  const openCreateDriverModal = () => {
    setEditingDriver(null);
    setDriverName('');
    setDriverPhone('');
    setDriverVehicle('moto');
    setDriverPlate('');
    setDriverNotes('');
    setDriverError(null);
    setDriverModalOpen(true);
  };

  const openEditDriverModal = (driver: DeliveryDriver) => {
    setEditingDriver(driver);
    setDriverName(driver.name);
    setDriverPhone(driver.phone || '');
    setDriverVehicle(driver.vehicle_type || 'moto');
    setDriverPlate(driver.plate_or_ref || '');
    setDriverNotes(driver.notes || '');
    setDriverError(null);
    setDriverModalOpen(true);
  };

  const handleSaveDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    setDriverError(null);
    setDriverSaving(true);
    try {
      if (editingDriver) {
        await updateDeliveryDriver(editingDriver.id, {
          name: driverName,
          phone: driverPhone || null,
          vehicle_type: driverVehicle,
          plate_or_ref: driverPlate || null,
          notes: driverNotes || null,
        });
        setStatusMessage(`✅ Repartidor ${driverName.trim()} actualizado.`);
      } else {
        const created = await createDeliveryDriver({
          name: driverName,
          phone: driverPhone || undefined,
          vehicle_type: driverVehicle,
          plate_or_ref: driverPlate || undefined,
          notes: driverNotes || undefined,
        });
        setStatusMessage(`🏍️ Repartidor ${created.name} agregado al equipo del barrio.`);
      }
      setDriverModalOpen(false);
      await loadBoard(true);
    } catch (err: unknown) {
      setDriverError(err instanceof Error ? err.message : 'No se pudo guardar el repartidor.');
    } finally {
      setDriverSaving(false);
    }
  };

  const handleToggleDriverActive = async (driver: DeliveryDriver) => {
    setError(null);
    try {
      const nextActive = driver.active === 1 ? 0 : 1;
      await updateDeliveryDriver(driver.id, { active: nextActive });
      setStatusMessage(
        nextActive === 1
          ? `✅ Repartidor ${driver.name} activado.`
          : `⏸️ Repartidor ${driver.name} pausado.`
      );
      await loadBoard(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado del repartidor.');
    }
  };

  const storeName = storeSettings.nombre || 'SurtiFácil Abastos';

  const assignTenderedCentsLive = parseCOP(assignTenderedPesos) * 100;
  const assignFloatCentsLive = parseCOP(assignFloatPesos) * 100;

  return (
    <section className="space-y-4">
      <PageHeader
        title="Gestión de Domicilios"
        description="Despacho a repartidores del barrio, control de vueltas contraentrega y liquidación diaria"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageDrivers && (
              <button
                type="button"
                onClick={openCreateDriverModal}
                className="btn-primary min-h-[44px] px-4 text-xs font-bold"
              >
                <Icon name="plus" size={16} />
                <span>Nuevo Repartidor</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => exportDeliverySettlementsToCSV(settlements)}
              disabled={settlements.length === 0}
              className="btn-secondary min-h-[44px] px-3 text-xs font-semibold disabled:opacity-50"
            >
              <span>📥 Exportar CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void loadBoard(false)}
              disabled={loading}
              className="btn-secondary min-h-[44px] px-3 text-xs font-semibold"
            >
              <Icon name="refresh" size={16} />
              <span>Actualizar</span>
            </button>
          </div>
        }
      />

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 flex items-center justify-between gap-2"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="min-h-[44px] min-w-[44px] px-3 text-xs font-bold text-emerald-700 hover:underline"
          >
            Ocultar
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadBoard(false)}
            className="btn-secondary min-h-[44px] px-3 text-xs font-bold"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* 4 KPIs Operativos */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="card p-3.5 border-amber-200/80 bg-amber-50/40">
          <p className="text-xs font-semibold text-slate-600">Por Despachar</p>
          <p className="mt-1 text-2xl font-black text-amber-700 tabular-nums">
            {summary.unassigned_count}
          </p>
          <p className="text-[11px] text-slate-500">Pedidos sin repartidor</p>
        </article>

        <article className="card p-3.5 border-sky-200/80 bg-sky-50/40">
          <p className="text-xs font-semibold text-slate-600">En Camino</p>
          <p className="mt-1 text-2xl font-black text-sky-700 tabular-nums">
            {summary.out_for_delivery_count}
          </p>
          <p className="text-[11px] text-slate-500">
            {summary.drivers_active_count} repartidores activos
          </p>
        </article>

        <article className="card p-3.5 border-indigo-200/80 bg-indigo-50/40">
          <p className="text-xs font-semibold text-slate-600">Efectivo en Calle</p>
          <p className="mt-1 text-xl sm:text-2xl font-black text-indigo-800 tabular-nums">
            {formatCentsCOP(summary.cash_in_street_cents)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Vueltas prestadas: {formatCentsCOP(summary.float_in_street_cents)}
          </p>
        </article>

        <article className="card p-3.5 border-emerald-200/80 bg-emerald-50/40">
          <p className="text-xs font-semibold text-slate-600">Por Liquidar en Caja</p>
          <p className="mt-1 text-xl sm:text-2xl font-black text-emerald-700 tabular-nums">
            {formatCentsCOP(summary.total_unsettled_cash_cents)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {summary.delivered_unsettled_count + summary.failed_unsettled_count} entregas cerradas
          </p>
        </article>
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={activeTab === 'dispatch'}
          onClick={() => setActiveTab('dispatch')}
          className={`min-h-[44px] rounded-xl px-4 text-xs font-bold transition border ${
            activeTab === 'dispatch'
              ? 'border-sf-primary bg-sf-primary text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          🛵 Despacho y Ruta ({orders.length})
        </button>
        <button
          type="button"
          aria-pressed={activeTab === 'settlements'}
          onClick={() => setActiveTab('settlements')}
          className={`min-h-[44px] rounded-xl px-4 text-xs font-bold transition border ${
            activeTab === 'settlements'
              ? 'border-sf-primary bg-sf-primary text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          💰 Liquidaciones ({driversPendingSettlement.length} por cuadrar)
        </button>
        <button
          type="button"
          aria-pressed={activeTab === 'drivers'}
          onClick={() => setActiveTab('drivers')}
          className={`min-h-[44px] rounded-xl px-4 text-xs font-bold transition border ${
            activeTab === 'drivers'
              ? 'border-sf-primary bg-sf-primary text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          🏍️ Repartidores ({drivers.length})
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500" role="status">
          Cargando domicilios y repartidores...
        </div>
      ) : activeTab === 'dispatch' ? (
        <div className="space-y-4">
          {/* Filtros y búsqueda */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'unassigned', label: 'Por Asignar' },
                  { id: 'out_for_delivery', label: 'En Camino' },
                  { id: 'unsettled', label: 'Sin Liquidar' },
                  { id: 'settled', label: 'Liquidados' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={filter === chip.id}
                  onClick={() => setFilter(chip.id)}
                  className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold border transition ${
                    filter === chip.id
                      ? 'border-sf-dark bg-sf-dark text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Icon name="search" size={16} />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar turno, vecino o dirección..."
                aria-label="Buscar domicilios"
                className="input pl-9 min-h-[44px] text-base sm:text-sm"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="card p-8 text-center text-slate-500 space-y-2">
              <span className="text-3xl block">🛵</span>
              <p className="text-sm font-bold text-slate-700">
                No hay pedidos a domicilio en esta vista
              </p>
              <p className="text-xs text-slate-500">
                Los pedidos con entrega a domicilio desde la Tienda Vecinal o WhatsApp Sarin aparecerán aquí automáticamente.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredOrders.map((order) => {
                const stage = resolveOrderDeliveryStage(order);
                const badge = getStageBadge(order);
                const driverObj = order.driver_id
                  ? drivers.find((d) => d.id === order.driver_id)
                  : undefined;
                const isBusy = busyOrderId === order.id;
                const isConfirmingFail = confirmFailOrderId === order.id;
                const floatCents = normalizeCents(order.change_float_cents);
                const tenderedCents = normalizeCents(order.cash_tendered_cents);

                return (
                  <article
                    key={order.id}
                    className="card p-4 space-y-3 border-slate-200 hover:border-sf-primary/50 transition flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-xl bg-sf-primary/10 border border-sf-primary/30 px-2.5 py-1 text-sm font-black text-sf-primary">
                            {order.order_code}
                          </span>
                          <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>
                        <span className="text-lg font-black text-slate-900 tabular-nums">
                          {formatCentsCOP(order.total_cents)}
                        </span>
                      </div>

                      <div className="text-xs space-y-1 text-slate-700">
                        <div className="font-bold text-sm text-slate-900">
                          {order.customer_name}
                          {order.customer_phone && (
                            <span className="ml-2 text-xs font-normal text-slate-500">
                              📞 {order.customer_phone}
                            </span>
                          )}
                        </div>
                        {order.delivery_address && (
                          <p className="text-slate-700">
                            📍 <strong>Dirección:</strong> {order.delivery_address}
                            {order.delivery_neighborhood ? ` (${order.delivery_neighborhood})` : ''}
                          </p>
                        )}
                        {order.delivery_notes && (
                          <p className="text-slate-600 italic">📝 {order.delivery_notes}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          {order.payment_method === 'cash'
                            ? '💵 Efectivo contraentrega'
                            : order.payment_method === 'transfer'
                              ? '📲 Transferencia'
                              : '📒 Fiado'}
                        </span>
                        {(order.delivery_fee_cents || 0) > 0 && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600 tabular-nums">
                            Envío: {formatCentsCOP(order.delivery_fee_cents || 0)}
                          </span>
                        )}
                        {order.driver_name && (
                          <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 font-bold text-sky-900">
                            {getDeliveryVehicleMeta(driverObj?.vehicle_type || 'moto').emoji}{' '}
                            {order.driver_name}
                          </span>
                        )}
                      </div>

                      {order.payment_method === 'cash' && (tenderedCents > 0 || floatCents > 0) && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950 space-y-0.5 tabular-nums">
                          {tenderedCents > 0 && (
                            <div className="flex justify-between">
                              <span>Paga con billete de:</span>
                              <strong>{formatCentsCOP(tenderedCents)}</strong>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span>🪙 Vueltas entregadas de caja:</span>
                            <strong className="text-emerald-800">{formatCentsCOP(floatCents)}</strong>
                          </div>
                          {stage === 'out_for_delivery' && (
                            <div className="flex justify-between border-t border-emerald-200/80 pt-1 font-bold">
                              <span>Debe regresar con:</span>
                              <span>{formatCentsCOP(order.total_cents + floatCents)}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {Array.isArray(order.items) && order.items.length > 0 && (
                        <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                          {order.items.slice(0, 3).map((it, idx) => (
                            <span key={idx}>
                              {idx > 0 ? ' · ' : ''}
                              {it.quantity}× {it.product_name}
                            </span>
                          ))}
                          {order.items.length > 3 && ` (+${order.items.length - 3} más)`}
                        </div>
                      )}
                    </div>

                    {/* Acciones por estado */}
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      {isConfirmingFail ? (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 space-y-2">
                          <label
                            htmlFor={`fail-reason-${order.id}`}
                            className="block text-xs font-bold text-rose-900"
                          >
                            Motivo de no entrega (el sencillo de vueltas seguirá pendiente en liquidación):
                          </label>
                          <input
                            id={`fail-reason-${order.id}`}
                            type="text"
                            value={failReasonInput}
                            onChange={(e) => setFailReasonInput(e.target.value)}
                            placeholder="Ej: Cliente no contestó en portería"
                            className="input min-h-[44px] text-base sm:text-xs bg-white"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleConfirmFailed(order)}
                              className="min-h-[44px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
                            >
                              Confirmar No Entregado
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmFailOrderId(null);
                                setFailReasonInput('');
                              }}
                              className="btn-secondary min-h-[44px] px-3 text-xs"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {stage === 'unassigned' && order.status !== 'cancelled' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openAssignModal(order)}
                              className="flex-1 min-h-[44px] rounded-xl bg-sf-primary px-3 text-xs font-bold text-white hover:bg-sf-primary/90 transition"
                            >
                              🛵 Asignar y Despachar
                            </button>
                          )}

                          {stage === 'out_for_delivery' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleMarkDelivered(order)}
                                className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 transition"
                              >
                                ✅ Marcar Entregado
                              </button>
                              <a
                                href={toWhatsAppUrl(
                                  driverObj?.phone,
                                  buildDriverDispatchWhatsAppText(
                                    order,
                                    { name: order.driver_name || 'Repartidor' },
                                    storeName
                                  )
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                              >
                                📲 Ruta WhatsApp
                              </a>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openAssignModal(order)}
                                className="btn-secondary min-h-[44px] px-3 text-xs font-semibold"
                              >
                                🔄 Reasignar
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmFailOrderId(order.id);
                                  setFailReasonInput('');
                                }}
                                className="min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-800 hover:bg-rose-100"
                              >
                                ⚠️ No Entregado
                              </button>
                            </>
                          )}

                          {(stage === 'delivered' || stage === 'failed') &&
                            !order.delivery_settlement_id &&
                            order.driver_id && (
                              <button
                                type="button"
                                onClick={() => void openSettleModal(order.driver_id!)}
                                className="flex-1 min-h-[44px] rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 transition"
                              >
                                💰 Ir a Liquidar ({order.driver_name || 'Repartidor'})
                              </button>
                            )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'settlements' ? (
        <div className="space-y-6">
          {/* Repartidores pendientes por liquidar */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-800">
              Repartidores con Entregas Pendientes por Liquidar
            </h3>
            {driversPendingSettlement.length === 0 ? (
              <div className="card p-5 text-center text-xs text-slate-500">
                No hay entregas pendientes por liquidar en este momento.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {driversPendingSettlement.map((driver) => {
                  const vehicle = getDeliveryVehicleMeta(driver.vehicle_type);
                  return (
                    <article key={driver.id} className="card p-4 space-y-3 border-indigo-200">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">
                            {vehicle.emoji} {driver.name}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {driver.unsettled_delivered_count || 0} entregados ·{' '}
                            {driver.unsettled_failed_count || 0} fallidos
                          </p>
                        </div>
                        <span className="text-base font-black text-indigo-800 tabular-nums">
                          {formatCentsCOP(driver.unsettled_cash_due_cents || 0)}
                        </span>
                      </div>

                      {(driver.in_route_count || 0) > 0 && (
                        <p className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                          ⏳ Tiene {driver.in_route_count} domicilio(s) aún en camino (no se incluirán en este corte).
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => void openSettleModal(driver.id)}
                        className="btn-primary w-full min-h-[44px] text-xs font-bold"
                      >
                        💰 Liquidar Repartidor
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Historial de liquidaciones */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-800">
              Historial de Liquidaciones ({settlements.length})
            </h3>
            {settlements.length === 0 ? (
              <div className="card p-6 text-center text-xs text-slate-500">
                Aún no se han registrado liquidaciones de domiciliarios.
              </div>
            ) : (
              <div className="space-y-3">
                {settlements.map((s) => {
                  const statusBadge = getSettlementStatusBadge(s.status);
                  const driverObj = drivers.find((d) => d.id === s.driver_id);
                  const isConfirmingDel = confirmDeleteSettlementId === s.id;

                  return (
                    <article key={s.id} className="card p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm text-slate-900">
                              Liquidación #{s.settlement_number} · {s.driver_name}
                            </span>
                            <span className={`rounded-lg px-2.5 py-0.5 text-xs font-bold ${statusBadge.className}`}>
                              {statusBadge.label}
                              {s.difference_cents !== 0 &&
                                ` (${s.difference_cents > 0 ? '+' : '-'}${formatCentsCOP(
                                  Math.abs(s.difference_cents)
                                )})`}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {formatShortTime(s.settled_at)} · {s.orders_count} pedido(s) ({s.delivered_count} entregados, {s.failed_count} no entregados)
                          </p>
                        </div>

                        <div className="text-right tabular-nums">
                          <p className="text-xs text-slate-500">Efectivo recibido</p>
                          <p className="text-lg font-black text-emerald-700">
                            {formatCentsCOP(s.received_cash_cents)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs bg-slate-50 rounded-xl p-2.5 tabular-nums">
                        <div>
                          <span className="text-slate-500 block">Cobros Efectivo</span>
                          <strong>{formatCentsCOP(s.cash_orders_total_cents)}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Vueltas Dadas</span>
                          <strong>{formatCentsCOP(s.change_float_given_cents)}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Pago Domiciliario</span>
                          <strong>
                            {formatCentsCOP(s.driver_payout_cents)}
                            {s.driver_payout_cents > 0 &&
                              ` (${s.payout_source === 'cash_drawer' ? 'Caja' : 'Transferencia'})`}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Neto Esperado</span>
                          <strong>{formatCentsCOP(s.expected_net_return_cents)}</strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <a
                          href={toWhatsAppUrl(
                            driverObj?.phone,
                            buildDriverSettlementWhatsAppText(s, storeName)
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary min-h-[44px] px-3 text-xs font-semibold bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100"
                        >
                          📲 Enviar Soporte WhatsApp
                        </a>

                        {canManageDrivers &&
                          (isConfirmingDel ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleRevertSettlement(s.id)}
                                className="min-h-[44px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
                              >
                                Confirmar Reversión
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSettlementId(null)}
                                className="btn-secondary min-h-[44px] px-3 text-xs"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSettlementId(s.id)}
                              className="min-h-[44px] rounded-xl border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              Revertir Liquidación
                            </button>
                          ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Tab 3: Repartidores */
        <div className="space-y-4">
          {!canManageDrivers && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              ℹ️ Estás en modo consulta (Cajero). Solo Administradores y Gerentes pueden crear, editar o pausar repartidores.
            </div>
          )}

          {drivers.length === 0 ? (
            <div className="card p-8 text-center text-sm text-slate-500">
              No hay repartidores registrados en este negocio.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {drivers.map((driver) => {
                const vehicle = getDeliveryVehicleMeta(driver.vehicle_type);
                const isActive = Number(driver.active ?? 1) === 1;
                return (
                  <article key={driver.id} className="card p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          {vehicle.emoji} {driver.name}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {vehicle.label}
                          {driver.plate_or_ref ? ` · ${driver.plate_or_ref}` : ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isActive ? 'Activo' : 'Pausado'}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1">
                      {driver.phone && <p>📞 {driver.phone}</p>}
                      {driver.notes && <p className="italic text-slate-500">📝 {driver.notes}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs tabular-nums">
                      <div>
                        <span className="text-slate-500 block">En Camino</span>
                        <strong>{driver.in_route_count || 0} pedido(s)</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Por Liquidar</span>
                        <strong className="text-indigo-700">
                          {formatCentsCOP(driver.unsettled_cash_due_cents || 0)}
                        </strong>
                      </div>
                    </div>

                    {canManageDrivers && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditDriverModal(driver)}
                          className="btn-secondary flex-1 min-h-[44px] px-3 text-xs font-semibold"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleDriverActive(driver)}
                          className="btn-secondary min-h-[44px] px-3 text-xs font-semibold"
                        >
                          {isActive ? 'Pausar' : 'Activar'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal 1: Asignar Repartidor y Control de Vueltas */}
      <Modal
        open={assignOrder !== null}
        onClose={() => setAssignOrder(null)}
        title={
          assignOrder
            ? `Asignar Domicilio ${assignOrder.order_code} · ${assignOrder.customer_name}`
            : 'Asignar Domicilio'
        }
        size="md"
      >
        {assignOrder && (
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            {assignError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {assignError}
              </div>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div className="flex justify-between font-bold text-slate-900">
                <span>Total del Pedido:</span>
                <span className="text-sm text-sf-primary tabular-nums">
                  {formatCentsCOP(assignOrder.total_cents)}
                </span>
              </div>
              {assignOrder.delivery_address && (
                <p className="text-slate-600">📍 {assignOrder.delivery_address}</p>
              )}
              <p className="text-slate-600">
                💳{' '}
                {assignOrder.payment_method === 'cash'
                  ? 'Efectivo contraentrega'
                  : assignOrder.payment_method === 'transfer'
                    ? 'Transferencia'
                    : 'Fiado'}
              </p>
            </div>

            <div>
              <label
                htmlFor="assign-driver-select"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Repartidor del Barrio *
              </label>
              {activeDrivers.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  No hay repartidores activos disponibles. Crea o activa uno primero.
                </p>
              ) : (
                <select
                  id="assign-driver-select"
                  value={assignDriverId}
                  onChange={(e) => setAssignDriverId(e.target.value)}
                  className="input min-h-[44px] text-base sm:text-sm"
                >
                  {activeDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {getDeliveryVehicleMeta(d.vehicle_type).emoji} {d.name}
                      {d.plate_or_ref ? ` (${d.plate_or_ref})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {assignOrder.payment_method === 'cash' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-3">
                <div>
                  <span className="block text-xs font-bold text-emerald-950 mb-1.5">
                    ¿Con qué billete paga el vecino? (Presión rápida COP)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleTenderedPreset(Math.round(assignOrder.total_cents / 100))
                      }
                      className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:border-sf-primary"
                    >
                      ⚡ Exacto
                    </button>
                    {QUICK_TENDERED_BILLS_COP.map((bill) => (
                      <button
                        key={bill}
                        type="button"
                        onClick={() => handleTenderedPreset(bill)}
                        className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:border-sf-primary tabular-nums"
                      >
                        $ {bill.toLocaleString('es-CO')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="assign-tendered-pesos"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Billete Cliente (COP)
                    </label>
                    <input
                      id="assign-tendered-pesos"
                      type="text"
                      inputMode="numeric"
                      value={assignTenderedPesos}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAssignTenderedPesos(val);
                        const cents = parseCOP(val) * 100;
                        const due = calculateChangeDueCents(assignOrder.total_cents, cents);
                        setAssignFloatPesos(String(Math.round(due / 100)));
                      }}
                      placeholder="Ej: 50000"
                      className="input min-h-[44px] text-base sm:text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="assign-float-pesos"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Sencillo / Vueltas de Caja (COP)
                    </label>
                    <input
                      id="assign-float-pesos"
                      type="text"
                      inputMode="numeric"
                      value={assignFloatPesos}
                      onChange={(e) => setAssignFloatPesos(e.target.value)}
                      className="input min-h-[44px] text-base sm:text-sm bg-white"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-white border border-emerald-200 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 tabular-nums">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-emerald-700 block">
                      Vueltas exactas para llevar:
                    </span>
                    <span className="text-2xl font-black text-emerald-700">
                      {formatCentsCOP(assignFloatCentsLive)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 sm:text-right">
                    <span className="block">Debe regresar con:</span>
                    <strong className="text-sm text-slate-900">
                      {formatCentsCOP(assignOrder.total_cents + assignFloatCentsLive)}
                    </strong>
                    {assignTenderedCentsLive > 0 && assignTenderedCentsLive < assignOrder.total_cents && (
                      <span className="block text-rose-600 font-semibold">
                        El billete es menor al total
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="assign-delivery-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Indicaciones para el domiciliario
              </label>
              <input
                id="assign-delivery-notes"
                type="text"
                value={assignNotes}
                onChange={(e) => setAssignNotes(e.target.value)}
                placeholder="Ej: Dejar en portería torre 2"
                className="input min-h-[44px] text-base sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignOrder(null)}
                className="btn-secondary min-h-[44px] px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={assignSaving || activeDrivers.length === 0}
                className="btn-primary min-h-[44px] px-5 text-xs font-bold"
              >
                {assignSaving ? 'Despachando...' : '🛵 Confirmar Despacho'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal 2: Liquidar Repartidor */}
      <Modal
        open={settleModalOpen}
        onClose={() => setSettleModalOpen(false)}
        title={
          settlePreview
            ? `Liquidar Repartidor · ${settlePreview.driver.name}`
            : 'Liquidar Repartidor'
        }
        size="lg"
      >
        {settleLoading ? (
          <div className="py-8 text-center text-sm text-slate-500" role="status">
            Calculando pedidos pendientes de liquidación...
          </div>
        ) : settlePreview ? (
          <form onSubmit={handleCreateSettlement} className="space-y-4">
            {settleError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {settleError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs tabular-nums">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-slate-500 block">Pedidos</span>
                <strong className="text-base text-slate-900">
                  {settlePreview.summary.orders_count}
                </strong>
                <span className="block text-[11px] text-slate-500">
                  {settlePreview.summary.delivered_count} OK · {settlePreview.summary.failed_count} no ent.
                </span>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <span className="text-emerald-800 block">Cobros Efectivo</span>
                <strong className="text-base text-emerald-900">
                  {formatCentsCOP(settlePreview.summary.cash_orders_total_cents)}
                </strong>
              </div>
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                <span className="text-sky-800 block">Vueltas Entregadas</span>
                <strong className="text-base text-sky-900">
                  {formatCentsCOP(settlePreview.summary.change_float_given_cents)}
                </strong>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3">
                <span className="text-indigo-800 block">Bruto a Entregar</span>
                <strong className="text-base text-indigo-900">
                  {formatCentsCOP(settlePreview.summary.expected_gross_cash_cents)}
                </strong>
              </div>
            </div>

            {(settlePreview.summary.transfer_orders_total_cents > 0 ||
              settlePreview.summary.credit_orders_total_cents > 0) && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 flex flex-wrap gap-4 tabular-nums">
                {settlePreview.summary.transfer_orders_total_cents > 0 && (
                  <span>
                    📲 Transferencias ya verificadas:{' '}
                    <strong>{formatCentsCOP(settlePreview.summary.transfer_orders_total_cents)}</strong>
                  </span>
                )}
                {settlePreview.summary.credit_orders_total_cents > 0 && (
                  <span>
                    📒 Pedidos fiados:{' '}
                    <strong>{formatCentsCOP(settlePreview.summary.credit_orders_total_cents)}</strong>
                  </span>
                )}
              </div>
            )}

            {/* Pago / Comisión al domiciliario */}
            <div className="rounded-xl border border-slate-200 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="settle-payout-pesos"
                  className="text-xs font-bold text-slate-800"
                >
                  Pago / Comisión al Domiciliario (COP)
                </label>
                {settlePreview.summary.delivery_fees_total_cents > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const feePesos = Math.round(
                        settlePreview.summary.delivery_fees_total_cents / 100
                      );
                      setSettlePayoutPesos(String(feePesos));
                      const nextNet = Math.max(
                        0,
                        settlePreview.summary.expected_gross_cash_cents -
                          (settlePayoutSource === 'cash_drawer'
                            ? settlePreview.summary.delivery_fees_total_cents
                            : 0)
                      );
                      setSettleReceivedPesos(String(Math.round(nextNet / 100)));
                    }}
                    className="min-h-[44px] rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-800 hover:bg-indigo-100 tabular-nums"
                  >
                    Usar valor domicilios ({formatCentsCOP(settlePreview.summary.delivery_fees_total_cents)})
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  id="settle-payout-pesos"
                  type="text"
                  inputMode="numeric"
                  value={settlePayoutPesos}
                  onChange={(e) => setSettlePayoutPesos(e.target.value)}
                  placeholder="0"
                  className="input min-h-[44px] text-base sm:text-sm"
                />
                <select
                  aria-label="Origen del pago al domiciliario"
                  value={settlePayoutSource}
                  onChange={(e) => setSettlePayoutSource(e.target.value as DeliveryPayoutSource)}
                  className="input min-h-[44px] text-base sm:text-sm"
                >
                  <option value="cash_drawer">💵 Descontar del Efectivo / Caja</option>
                  <option value="transfer">📲 Pagar aparte por Transferencia</option>
                  <option value="none">Sin pago adicional</option>
                </select>
              </div>
            </div>

            {/* Efectivo físico recibido */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="settle-received-pesos"
                  className="text-xs font-bold text-emerald-950"
                >
                  Efectivo Físico Entregado por el Repartidor (COP)
                </label>
                {liveSettlementCalc && liveSettlementCalc.valid && (
                  <button
                    type="button"
                    onClick={() =>
                      setSettleReceivedPesos(
                        String(Math.round(liveSettlementCalc.expected_net_return_cents / 100))
                      )
                    }
                    className="min-h-[44px] rounded-xl border border-emerald-300 bg-white px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100 tabular-nums"
                  >
                    ⚡ Monto Exacto ({formatCentsCOP(liveSettlementCalc.expected_net_return_cents)})
                  </button>
                )}
              </div>

              <input
                id="settle-received-pesos"
                type="text"
                inputMode="numeric"
                value={settleReceivedPesos}
                onChange={(e) => setSettleReceivedPesos(e.target.value)}
                className="input min-h-[44px] text-base sm:text-sm bg-white font-bold"
              />

              {liveSettlementCalc && liveSettlementCalc.valid && (
                <div
                  className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums ${
                    liveSettlementCalc.status === 'balanced'
                      ? 'border-emerald-300 bg-emerald-100/70 text-emerald-950'
                      : liveSettlementCalc.status === 'surplus'
                        ? 'border-blue-300 bg-blue-100/70 text-blue-950'
                        : 'border-rose-300 bg-rose-100/70 text-rose-950'
                  }`}
                >
                  <div>
                    <span className="block opacity-80">Neto Esperado en Tienda:</span>
                    <strong className="text-base">
                      {formatCentsCOP(liveSettlementCalc.expected_net_return_cents)}
                    </strong>
                  </div>
                  <div className="text-right font-black text-sm">
                    {liveSettlementCalc.status === 'balanced'
                      ? '✅ Cuadrado ($ 0)'
                      : liveSettlementCalc.status === 'surplus'
                        ? `🔵 Sobrante (+${formatCentsCOP(liveSettlementCalc.difference_cents)})`
                        : `⚠️ Faltante (-${formatCentsCOP(Math.abs(liveSettlementCalc.difference_cents))})`}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="settle-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Observaciones de cierre
              </label>
              <input
                id="settle-notes"
                type="text"
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                placeholder="Ej: Corte de turno tarde"
                className="input min-h-[44px] text-base sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettleModalOpen(false)}
                className="btn-secondary min-h-[44px] px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={settleSaving || settlePreview.summary.orders_count === 0}
                className="btn-success min-h-[44px] px-5 text-xs font-bold"
              >
                {settleSaving ? 'Guardando Liquidación...' : '💰 Confirmar Liquidación'}
              </button>
            </div>
          </form>
        ) : (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            {settleError || 'No se pudo cargar la liquidación.'}
          </div>
        )}
      </Modal>

      {/* Modal 3: Crear / Editar Repartidor */}
      <Modal
        open={driverModalOpen}
        onClose={() => setDriverModalOpen(false)}
        title={editingDriver ? `Editar Repartidor · ${editingDriver.name}` : 'Nuevo Repartidor del Barrio'}
        size="md"
      >
        <form onSubmit={handleSaveDriver} className="space-y-4">
          {driverError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {driverError}
            </div>
          )}

          <div>
            <label htmlFor="driver-name" className="block text-xs font-bold text-slate-700 mb-1">
              Nombre Completo *
            </label>
            <input
              id="driver-name"
              type="text"
              required
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              placeholder="Ej: Jhonatan Morales"
              className="input min-h-[44px] text-base sm:text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="driver-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp / Celular
              </label>
              <input
                id="driver-phone"
                type="tel"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="Ej: 3005556677"
                className="input min-h-[44px] text-base sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="driver-plate" className="block text-xs font-semibold text-slate-700 mb-1">
                Placa o Referencia
              </label>
              <input
                id="driver-plate"
                type="text"
                value={driverPlate}
                onChange={(e) => setDriverPlate(e.target.value)}
                placeholder="Ej: XYZ-12F o Bici Roja"
                className="input min-h-[44px] text-base sm:text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-700 mb-1.5">Medio de Transporte</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DELIVERY_VEHICLES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={driverVehicle === v.id}
                  onClick={() => setDriverVehicle(v.id)}
                  className={`min-h-[44px] rounded-xl border px-2 text-xs font-bold transition ${
                    driverVehicle === v.id
                      ? 'border-sf-primary bg-sf-primary/10 text-sf-primary'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {v.emoji} {v.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="driver-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Notas de zona o turno
            </label>
            <input
              id="driver-notes"
              type="text"
              value={driverNotes}
              onChange={(e) => setDriverNotes(e.target.value)}
              placeholder="Ej: Cubre Belén y Laureles en la tarde"
              className="input min-h-[44px] text-base sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDriverModalOpen(false)}
              className="btn-secondary min-h-[44px] px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={driverSaving}
              className="btn-primary min-h-[44px] px-5 text-xs font-bold"
            >
              {driverSaving ? 'Guardando...' : editingDriver ? 'Guardar Cambios' : 'Registrar Repartidor'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
};

export default Deliveries;
