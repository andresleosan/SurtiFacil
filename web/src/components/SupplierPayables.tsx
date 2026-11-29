import { useCallback, useEffect, useMemo, useState } from 'react';
import { Supplier } from '../firebase/db';
import { useIsMobile } from '../hooks/useMediaQuery';
import { onDataChange } from '../services/apiClient';
import { getSuppliers } from '../services/supplierService';
import {
  cancelSupplierPayable,
  createSupplierPayable,
  deleteSupplierPayablePayment,
  getSupplierPayableDetail,
  getSupplierPayables,
  getSupplierPayablesSummary,
  recordSupplierPayablePayment,
} from '../services/supplierPayablesService';
import {
  CREDIT_TERM_PRESETS,
  PAYABLE_PAYMENT_METHODS,
  PayableDueState,
  PayablePaymentMethod,
  QUICK_INVOICE_PRESETS,
  QUICK_PAYABLE_PAYMENT_PRESETS,
  SupplierPayable,
  SupplierPayablesSummary,
} from '../types/supplierPayables';
import {
  addDaysToIsoDate,
  getLocalTodayIso,
  getPayablePaymentMethodMeta,
  summarizeSupplierPayables,
} from '../utils/supplierPayablesAccounting';
import { formatCentsCOP, formatCOP, parseCOP } from '../utils/currency';
import { exportSupplierPayablesToCSV } from '../utils/csvExporter';
import { Icon } from './ui/Icon';
import { Modal } from './ui/Modal';
import { PageHeader } from './ui/PageHeader';

type ActiveTab = 'invoices' | 'by_supplier';
type FilterChip = 'all' | 'overdue' | 'due_soon_or_today' | 'pending_only' | 'paid';

function getDueBadge(payable: SupplierPayable): { label: string; className: string } {
  const days = payable.days_until_due ?? 0;
  switch (payable.due_state) {
    case 'overdue':
      return {
        label: `🔴 Vencida hace ${Math.abs(days)}d`,
        className: 'bg-red-100 text-red-800 border border-red-200',
      };
    case 'due_today':
      return {
        label: '🟠 Vence hoy',
        className: 'bg-orange-100 text-orange-800 border border-orange-200',
      };
    case 'due_soon':
      return {
        label: `🟠 Vence en ${days}d`,
        className: 'bg-amber-100 text-amber-900 border border-amber-200',
      };
    case 'paid':
      return {
        label: '✅ Saldada',
        className: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      };
    case 'cancelled':
      return {
        label: '⛔ Anulada',
        className: 'bg-slate-100 text-slate-600 border border-slate-200',
      };
    default:
      return {
        label: `🟢 En ${days}d`,
        className: 'bg-sky-50 text-sky-800 border border-sky-200',
      };
  }
}

function getStatusChip(payable: SupplierPayable): { label: string; className: string } {
  switch (payable.status) {
    case 'paid':
      return { label: 'Pagada', className: 'bg-emerald-100 text-emerald-800' };
    case 'partial':
      return { label: 'Parcial', className: 'bg-amber-100 text-amber-800' };
    case 'cancelled':
      return { label: 'Anulada', className: 'bg-slate-200 text-slate-600' };
    default:
      return { label: 'Pendiente', className: 'bg-rose-100 text-rose-800' };
  }
}

function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  try {
    return new Date(iso).toLocaleDateString('es-CO');
  } catch {
    return iso;
  }
}

const SupplierPayables = () => {
  const isMobile = useIsMobile();

  const [payables, setPayables] = useState<SupplierPayable[]>([]);
  const [summary, setSummary] = useState<SupplierPayablesSummary>(() =>
    summarizeSupplierPayables([])
  );
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('invoices');
  const [filterChip, setFilterChip] = useState<FilterChip>('all');
  const [filterSupplierId, setFilterSupplierId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal: Nueva Factura a Crédito
  const [createOpen, setCreateOpen] = useState(false);
  const [createSupplierId, setCreateSupplierId] = useState('');
  const [createInvoiceNumber, setCreateInvoiceNumber] = useState('');
  const [createTotalPesos, setCreateTotalPesos] = useState('');
  const [createIssueDate, setCreateIssueDate] = useState(() => getLocalTodayIso());
  const [createDueDate, setCreateDueDate] = useState(() =>
    addDaysToIsoDate(getLocalTodayIso(), 15)
  );
  const [createTermDays, setCreateTermDays] = useState<number | null>(15);
  const [createInitialPaidPesos, setCreateInitialPaidPesos] = useState('');
  const [createInitialMethod, setCreateInitialMethod] =
    useState<PayablePaymentMethod>('cash');
  const [createInitialRef, setCreateInitialRef] = useState('');
  const [createNotes, setCreateNotes] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Modal: Registrar Abono
  const [payingTarget, setPayingTarget] = useState<SupplierPayable | null>(null);
  const [payAmountPesos, setPayAmountPesos] = useState('');
  const [payMethod, setPayMethod] = useState<PayablePaymentMethod>('cash');
  const [payReference, setPayReference] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState('');
  const [paying, setPaying] = useState(false);

  // Modal: Detalle de Factura e Historial de Abonos
  const [detailPayable, setDetailPayable] = useState<SupplierPayable | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [confirmRevertPaymentId, setConfirmRevertPaymentId] = useState<string | null>(null);
  const [revertingPaymentId, setRevertingPaymentId] = useState<string | null>(null);
  const [confirmCancelInvoice, setConfirmCancelInvoice] = useState(false);
  const [cancellingInvoice, setCancellingInvoice] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [payablesData, summaryData, suppliersData] = await Promise.all([
        getSupplierPayables(),
        getSupplierPayablesSummary(),
        getSuppliers(),
      ]);
      setPayables(payablesData);
      setSummary(summaryData);
      setSuppliers(suppliersData);
    } catch (err) {
      console.error('Error loading supplier payables:', err);
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'No se pudo cargar la cartera de Cuentas por Pagar.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    const unsub = onDataChange('supplier-payables', () => {
      void loadData();
    });
    return unsub;
  }, [loadData]);

  const activeSuppliers = useMemo(
    () => suppliers.filter((s) => s.active),
    [suppliers]
  );

  const filteredPayables = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return payables.filter((item) => {
      if (filterSupplierId !== 'all' && item.supplier_id !== filterSupplierId) {
        return false;
      }
      if (filterChip === 'overdue' && item.due_state !== 'overdue') {
        return false;
      }
      if (
        filterChip === 'due_soon_or_today' &&
        item.due_state !== 'due_soon' &&
        item.due_state !== 'due_today'
      ) {
        return false;
      }
      if (
        filterChip === 'pending_only' &&
        (item.status === 'paid' || item.status === 'cancelled')
      ) {
        return false;
      }
      if (filterChip === 'paid' && item.status !== 'paid') {
        return false;
      }
      if (term) {
        const matchInvoice = item.invoice_number.toLowerCase().includes(term);
        const matchSupplier = item.supplier_name.toLowerCase().includes(term);
        const matchNotes = (item.notes || '').toLowerCase().includes(term);
        if (!matchInvoice && !matchSupplier && !matchNotes) return false;
      }
      return true;
    });
  }, [payables, filterSupplierId, filterChip, searchTerm]);

  const openCreateModal = () => {
    const today = getLocalTodayIso();
    setCreateSupplierId(activeSuppliers[0]?.id || suppliers[0]?.id || '');
    setCreateInvoiceNumber('');
    setCreateTotalPesos('');
    setCreateIssueDate(today);
    setCreateDueDate(addDaysToIsoDate(today, 15));
    setCreateTermDays(15);
    setCreateInitialPaidPesos('');
    setCreateInitialMethod('cash');
    setCreateInitialRef('');
    setCreateNotes('');
    setCreateError('');
    setCreateOpen(true);
  };

  const handleApplyTermPreset = (days: number) => {
    setCreateTermDays(days);
    setCreateDueDate(addDaysToIsoDate(createIssueDate || getLocalTodayIso(), days));
  };

  const handleIssueDateChange = (nextIssue: string) => {
    setCreateIssueDate(nextIssue);
    if (createTermDays !== null && nextIssue) {
      setCreateDueDate(addDaysToIsoDate(nextIssue, createTermDays));
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');

    const totalPesos = parseCOP(createTotalPesos);
    const totalCents = totalPesos * 100;
    const initialPaidPesos = createInitialPaidPesos.trim() ? parseCOP(createInitialPaidPesos) : 0;
    const initialPaidCents = initialPaidPesos * 100;

    setCreating(true);
    try {
      const created = await createSupplierPayable({
        supplier_id: createSupplierId,
        invoice_number: createInvoiceNumber.trim(),
        total_cents: totalCents,
        issue_date: createIssueDate,
        due_date: createDueDate,
        initial_paid_cents: initialPaidCents,
        initial_payment_method: createInitialMethod,
        initial_payment_reference: createInitialRef.trim() || undefined,
        notes: createNotes.trim() || undefined,
      });
      setCreateOpen(false);
      setStatusMessage(
        `Factura ${created.invoice_number} de ${created.supplier_name} registrada por ${formatCentsCOP(created.total_cents)}.`
      );
      await loadData();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'No se pudo registrar la factura a crédito.'
      );
    } finally {
      setCreating(false);
    }
  };

  const openPayModal = (payable: SupplierPayable) => {
    setPayingTarget(payable);
    setPayAmountPesos(String(Math.round(payable.balance_cents / 100)));
    setPayMethod('cash');
    setPayReference('');
    setPayNotes('');
    setPayError('');
  };

  const payAmountCentsPreview = useMemo(() => {
    return parseCOP(payAmountPesos) * 100;
  }, [payAmountPesos]);

  const payRemainingPreviewCents = useMemo(() => {
    if (!payingTarget) return 0;
    return payingTarget.balance_cents - payAmountCentsPreview;
  }, [payingTarget, payAmountCentsPreview]);

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingTarget) return;
    setPayError('');

    const amountCents = parseCOP(payAmountPesos) * 100;
    if (amountCents <= 0) {
      setPayError('El valor del abono debe ser mayor a $ 0 COP.');
      return;
    }
    if (amountCents > payingTarget.balance_cents) {
      setPayError('El abono no puede superar el saldo pendiente de la factura.');
      return;
    }

    setPaying(true);
    try {
      const result = await recordSupplierPayablePayment(payingTarget.id, {
        amount_cents: amountCents,
        payment_method: payMethod,
        reference: payReference.trim() || undefined,
        notes: payNotes.trim() || undefined,
      });
      const updated = result.payable;
      setPayingTarget(null);
      setStatusMessage(
        updated.balance_cents === 0
          ? `Factura ${updated.invoice_number} saldada por completo (${formatCentsCOP(amountCents)}).`
          : `Abono de ${formatCentsCOP(amountCents)} registrado en ${updated.invoice_number}. Nuevo saldo: ${formatCentsCOP(updated.balance_cents)}.`
      );
      if (detailPayable && detailPayable.id === updated.id) {
        setDetailPayable(updated);
      }
      await loadData();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'No se pudo registrar el abono.');
    } finally {
      setPaying(false);
    }
  };

  const openDetailModal = async (payable: SupplierPayable) => {
    setDetailPayable(payable);
    setDetailError('');
    setConfirmRevertPaymentId(null);
    setConfirmCancelInvoice(false);
    setDetailLoading(true);
    try {
      const full = await getSupplierPayableDetail(payable.id);
      setDetailPayable(full);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'No se pudo cargar el historial de abonos.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRevertPayment = async (payableId: string, paymentId: string) => {
    setRevertingPaymentId(paymentId);
    setDetailError('');
    try {
      const updated = await deleteSupplierPayablePayment(payableId, paymentId);
      setDetailPayable(updated);
      setConfirmRevertPaymentId(null);
      setStatusMessage(
        `Abono revertido en ${updated.invoice_number}. Saldo actualizado: ${formatCentsCOP(updated.balance_cents)}.`
      );
      await loadData();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'No se pudo revertir el abono.'
      );
    } finally {
      setRevertingPaymentId(null);
    }
  };

  const handleCancelInvoice = async (payableId: string) => {
    setCancellingInvoice(true);
    setDetailError('');
    try {
      const updated = await cancelSupplierPayable(payableId);
      setDetailPayable(updated);
      setConfirmCancelInvoice(false);
      setStatusMessage(`Factura ${updated.invoice_number} anulada.`);
      await loadData();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'No se pudo anular la factura.'
      );
    } finally {
      setCancellingInvoice(false);
    }
  };

  const handleExportCSV = () => {
    exportSupplierPayablesToCSV(filteredPayables);
  };

  const buildSupplierWhatsAppUrl = (supplierId: string, supplierName: string, balanceCents: number) => {
    const sup = suppliers.find((s) => s.id === supplierId);
    const digits = (sup?.phone || '').replace(/\D/g, '');
    if (!digits) return null;
    const phone = digits.length === 10 ? `57${digits}` : digits;
    const msg = `Hola ${supplierName}, te escribimos desde la tienda sobre nuestro saldo pendiente por pagar de ${formatCentsCOP(balanceCents)}.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  const header = (
    <PageHeader
      title="Cuentas por Pagar"
      description="Control de facturas a crédito de distribuidoras, vencimientos y abonos desde caja"
      badge={
        summary.overdue_count > 0 ? (
          <span className="chip bg-red-600 text-white tabular-nums">
            {summary.overdue_count} vencida{summary.overdue_count === 1 ? '' : 's'}
          </span>
        ) : null
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredPayables.length === 0}
            className="btn-secondary min-h-[44px]"
          >
            <Icon name="download" size={18} />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-primary min-h-[44px]"
          >
            <Icon name="plus" size={18} />
            <span>Nueva Factura a Crédito</span>
          </button>
        </div>
      }
    />
  );

  if (loading && payables.length === 0) {
    return (
      <section className="space-y-4">
        {header}
        <div className="card py-12 text-center text-gray-500" role="status">
          Cargando cuentas por pagar a proveedores...
        </div>
      </section>
    );
  }

  if (error && payables.length === 0) {
    return (
      <section className="space-y-4">
        {header}
        <div
          role="alert"
          className="card flex flex-col items-start justify-between gap-3 border-red-200 bg-red-50 p-4 text-red-800 sm:flex-row sm:items-center"
        >
          <div>
            <p className="font-semibold">Error cargando Cuentas por Pagar</p>
            <p className="text-sm">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="btn-secondary min-h-[44px] border-red-300 text-red-800 hover:bg-red-100"
          >
            <Icon name="refresh" size={16} />
            <span>Reintentar</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {header}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="btn-secondary min-h-[44px] px-3 text-xs"
          >
            Reintentar
          </button>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <span>✅ {statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Cerrar notificación"
            className="icon-btn min-h-[44px] min-w-[44px] text-emerald-700 hover:bg-emerald-100"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      {/* 4 Tarjetas KPI Consolidadas */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="card p-4">
          <p className="text-xs font-medium text-slate-500">Cartera Total por Pagar</p>
          <p className="mt-1 text-xl font-black text-sf-primary tabular-nums sm:text-2xl">
            {formatCentsCOP(summary.total_balance_cents)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {summary.total_payables_count} factura{summary.total_payables_count === 1 ? '' : 's'} registrada{summary.total_payables_count === 1 ? '' : 's'}
          </p>
        </article>

        <article
          className={`card p-4 ${
            summary.overdue_count > 0 ? 'border-red-300 bg-red-50/70' : ''
          }`}
        >
          <p className="text-xs font-medium text-red-700">Facturas Vencidas</p>
          <p className="mt-1 text-xl font-black text-red-700 tabular-nums sm:text-2xl">
            {formatCentsCOP(summary.overdue_balance_cents)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-red-600 tabular-nums">
            {summary.overdue_count} factura{summary.overdue_count === 1 ? '' : 's'} vencida{summary.overdue_count === 1 ? '' : 's'}
          </p>
        </article>

        <article
          className={`card p-4 ${
            summary.due_soon_count > 0 ? 'border-amber-300 bg-amber-50/70' : ''
          }`}
        >
          <p className="text-xs font-medium text-amber-800">Vencen ≤ 7 Días</p>
          <p className="mt-1 text-xl font-black text-amber-800 tabular-nums sm:text-2xl">
            {formatCentsCOP(summary.due_soon_balance_cents)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-amber-700 tabular-nums">
            {summary.due_soon_count} por atender pronto
          </p>
        </article>

        <article className="card border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-xs font-medium text-emerald-800">Total Abonado / Pagado</p>
          <p className="mt-1 text-xl font-black text-emerald-700 tabular-nums sm:text-2xl">
            {formatCentsCOP(summary.total_paid_cents)}
          </p>
          <p className="mt-0.5 text-xs text-emerald-700 tabular-nums">
            {summary.paid_count} factura{summary.paid_count === 1 ? '' : 's'} saldada{summary.paid_count === 1 ? '' : 's'}
          </p>
        </article>
      </div>

      {/* Pestañas Principales */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Vistas de cuentas por pagar">
        <button
          type="button"
          onClick={() => setActiveTab('invoices')}
          aria-pressed={activeTab === 'invoices'}
          className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold transition ${
            activeTab === 'invoices'
              ? 'bg-sf-primary text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          📄 Facturas por Pagar
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('by_supplier')}
          aria-pressed={activeTab === 'by_supplier'}
          className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold transition ${
            activeTab === 'by_supplier'
              ? 'bg-sf-primary text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          🏭 Cartera por Proveedor ({summary.by_supplier.length})
        </button>
      </div>

      {activeTab === 'invoices' ? (
        <div className="space-y-4">
          {/* Filtros Rápidos y Búsqueda */}
          <div className="card space-y-3 p-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'overdue', label: '🔴 Vencidas' },
                  { id: 'due_soon_or_today', label: '🟠 Vencen ≤ 7d' },
                  { id: 'pending_only', label: '🟡 Pendientes' },
                  { id: 'paid', label: '✅ Pagadas' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilterChip(chip.id)}
                  aria-pressed={filterChip === chip.id}
                  className={`min-h-[44px] rounded-full px-3.5 text-xs font-semibold transition ${
                    filterChip === chip.id
                      ? 'bg-sf-dark text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative">
                <Icon
                  name="search"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={18}
                />
                <label htmlFor="payables-search" className="sr-only">
                  Buscar por factura o distribuidora
                </label>
                <input
                  id="payables-search"
                  type="search"
                  inputMode="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por # factura, proveedor o nota..."
                  className="input min-h-[44px] pl-10 text-base sm:text-sm"
                />
              </div>
              <div>
                <label htmlFor="payables-filter-supplier" className="sr-only">
                  Filtrar por proveedor
                </label>
                <select
                  id="payables-filter-supplier"
                  value={filterSupplierId}
                  onChange={(e) => setFilterSupplierId(e.target.value)}
                  className="input min-h-[44px] text-base sm:text-sm"
                >
                  <option value="all">Todas las distribuidoras</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {filteredPayables.length === 0 ? (
            <div className="card py-10 text-center text-slate-500">
              <p className="font-medium">No hay facturas que coincidan con el filtro actual.</p>
              <button
                type="button"
                onClick={() => {
                  setFilterChip('all');
                  setFilterSupplierId('all');
                  setSearchTerm('');
                }}
                className="btn-secondary mt-3 min-h-[44px]"
              >
                Limpiar filtros
              </button>
            </div>
          ) : isMobile ? (
            <ul className="space-y-3" aria-label="Facturas por pagar">
              {filteredPayables.map((item) => {
                const dueBadge = getDueBadge(item);
                const statusChip = getStatusChip(item);
                const canPay = item.balance_cents > 0 && item.status !== 'cancelled';
                return (
                  <li key={item.id} className="card space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-sm font-bold text-sf-text">
                          {item.invoice_number}
                        </p>
                        <p className="truncate text-sm font-semibold text-slate-700">
                          {item.supplier_name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Emisión: {formatShortDate(item.issue_date)} · Vence: {formatShortDate(item.due_date)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className={`chip ${dueBadge.className}`}>{dueBadge.label}</span>
                        <span className={`chip ${statusChip.className}`}>{statusChip.label}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs tabular-nums">
                      <div>
                        <span className="block text-slate-500">Total</span>
                        <span className="font-semibold text-slate-800">
                          {formatCentsCOP(item.total_cents)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-500">Abonado</span>
                        <span className="font-semibold text-emerald-700">
                          {formatCentsCOP(item.paid_cents)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-500">Saldo</span>
                        <span className="font-black text-sf-primary">
                          {formatCentsCOP(item.balance_cents)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {canPay && (
                        <button
                          type="button"
                          onClick={() => openPayModal(item)}
                          aria-label={`Abonar factura ${item.invoice_number}`}
                          className="btn-success min-h-[44px] flex-1"
                        >
                          💵 Abonar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void openDetailModal(item)}
                        aria-label={`Ver detalle de factura ${item.invoice_number}`}
                        className="btn-secondary min-h-[44px] flex-1"
                      >
                        📋 Detalle
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="card overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-sf-primary text-white">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">
                      Factura
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">
                      Distribuidora
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">
                      Emisión / Vence
                    </th>
                    <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide">
                      Vigencia
                    </th>
                    <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Total
                    </th>
                    <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Abonado
                    </th>
                    <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Saldo Pendiente
                    </th>
                    <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredPayables.map((item) => {
                    const dueBadge = getDueBadge(item);
                    const statusChip = getStatusChip(item);
                    const canPay = item.balance_cents > 0 && item.status !== 'cancelled';
                    return (
                      <tr key={item.id} className="transition hover:bg-sf-light">
                        <td className="px-4 py-3">
                          <div className="font-mono text-sm font-bold text-sf-text">
                            {item.invoice_number}
                          </div>
                          <span className={`chip mt-1 ${statusChip.className}`}>
                            {statusChip.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-slate-800">
                          {item.supplier_name}
                          {item.notes && (
                            <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                              {item.notes}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                          <div>Emisión: {formatShortDate(item.issue_date)}</div>
                          <div className="font-semibold text-slate-800">
                            Vence: {formatShortDate(item.due_date)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`chip ${dueBadge.className}`}>{dueBadge.label}</span>
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-medium text-slate-700 tabular-nums">
                          {formatCentsCOP(item.total_cents)}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-emerald-700 tabular-nums">
                          {formatCentsCOP(item.paid_cents)}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-black text-sf-primary tabular-nums">
                          {formatCentsCOP(item.balance_cents)}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {canPay && (
                              <button
                                type="button"
                                onClick={() => openPayModal(item)}
                                aria-label={`Abonar factura ${item.invoice_number}`}
                                className="btn-success min-h-[44px] px-3 text-xs font-bold"
                              >
                                💵 Abonar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void openDetailModal(item)}
                              aria-label={`Ver detalle de factura ${item.invoice_number}`}
                              className="btn-secondary min-h-[44px] px-3 text-xs font-semibold"
                            >
                              📋 Detalle
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Pestaña Consolidada: Cartera por Proveedor */
        <div className="space-y-3">
          {summary.by_supplier.length === 0 ? (
            <div className="card py-10 text-center text-slate-500">
              Aún no hay distribuidoras con facturas registradas.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {summary.by_supplier.map((supSummary) => {
                const whatsappUrl = buildSupplierWhatsAppUrl(
                  supSummary.supplier_id,
                  supSummary.supplier_name,
                  supSummary.balance_cents
                );
                return (
                  <article key={supSummary.supplier_id} className="card space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-sf-text">
                          {supSummary.supplier_name}
                        </h3>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {supSummary.open_invoices_count} factura{supSummary.open_invoices_count === 1 ? '' : 's'} abierta{supSummary.open_invoices_count === 1 ? '' : 's'}
                          {supSummary.nearest_due_date
                            ? ` · Próximo vencimiento: ${formatShortDate(supSummary.nearest_due_date)}`
                            : ' · Sin saldo pendiente'}
                        </p>
                      </div>
                      {supSummary.overdue_count > 0 && (
                        <span className="chip bg-red-100 text-red-800 border border-red-200">
                          🔴 {supSummary.overdue_count} vencida{supSummary.overdue_count === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs tabular-nums">
                      <div>
                        <span className="block text-slate-500">Facturado</span>
                        <span className="font-semibold text-slate-800">
                          {formatCentsCOP(supSummary.total_cents)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-500">Abonado</span>
                        <span className="font-semibold text-emerald-700">
                          {formatCentsCOP(supSummary.paid_cents)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-500">Saldo por Pagar</span>
                        <span className="text-sm font-black text-sf-primary">
                          {formatCentsCOP(supSummary.balance_cents)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFilterSupplierId(supSummary.supplier_id);
                          setFilterChip('all');
                          setActiveTab('invoices');
                        }}
                        className="btn-primary min-h-[44px] flex-1 text-xs"
                      >
                        Ver facturas ({supSummary.supplier_name})
                      </button>
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary min-h-[44px] px-3 text-xs text-emerald-700"
                        >
                          📲 WhatsApp
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          Modal 1: Registrar Nueva Factura a Crédito
         ========================================================================= */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Registrar Factura a Crédito de Proveedor"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="btn-secondary min-h-[44px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="create-payable-form"
              disabled={creating}
              className="btn-primary min-h-[44px]"
            >
              {creating ? 'Guardando...' : '💾 Guardar Factura'}
            </button>
          </>
        }
      >
        <form id="create-payable-form" onSubmit={handleCreateSubmit} className="space-y-4">
          {createError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {createError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="payable-supplier" className="mb-1 block text-sm font-medium text-slate-700">
                Proveedor / Distribuidora *
              </label>
              <select
                id="payable-supplier"
                value={createSupplierId}
                onChange={(e) => setCreateSupplierId(e.target.value)}
                className="input min-h-[44px] text-base sm:text-sm"
                required
              >
                <option value="">Selecciona distribuidora...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="payable-invoice-number" className="mb-1 block text-sm font-medium text-slate-700">
                # Factura o Remisión *
              </label>
              <input
                id="payable-invoice-number"
                type="text"
                value={createInvoiceNumber}
                onChange={(e) => setCreateInvoiceNumber(e.target.value)}
                placeholder="Ej: FAC-BAV-9012"
                className="input min-h-[44px] text-base sm:text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="payable-total-cop" className="mb-1 block text-sm font-medium text-slate-700">
              Valor Total de la Factura (COP) *
            </label>
            <input
              id="payable-total-cop"
              type="text"
              inputMode="numeric"
              value={createTotalPesos}
              onChange={(e) => setCreateTotalPesos(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Ej: 450000"
              className="input min-h-[44px] text-base font-bold text-sf-primary sm:text-sm"
              required
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_INVOICE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCreateTotalPesos(String(preset))}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {formatCOP(preset)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">
              Plazo de Crédito Rápido
            </span>
            <div className="flex flex-wrap gap-2">
              {CREDIT_TERM_PRESETS.map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => handleApplyTermPreset(days)}
                  aria-pressed={createTermDays === days}
                  className={`min-h-[44px] rounded-xl px-3.5 text-xs font-bold transition ${
                    createTermDays === days
                      ? 'bg-sf-primary text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  +{days} días
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div>
                <label htmlFor="payable-issue-date" className="mb-1 block text-xs font-medium text-slate-700">
                  Fecha de Emisión *
                </label>
                <input
                  id="payable-issue-date"
                  type="date"
                  value={createIssueDate}
                  onChange={(e) => handleIssueDateChange(e.target.value)}
                  className="input min-h-[44px] text-base sm:text-sm"
                  required
                />
              </div>
              <div>
                <label htmlFor="payable-due-date" className="mb-1 block text-xs font-medium text-slate-700">
                  Fecha de Vencimiento *
                </label>
                <input
                  id="payable-due-date"
                  type="date"
                  min={createIssueDate}
                  value={createDueDate}
                  onChange={(e) => {
                    setCreateTermDays(null);
                    setCreateDueDate(e.target.value);
                  }}
                  className="input min-h-[44px] text-base sm:text-sm"
                  required
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <label htmlFor="payable-initial-paid" className="mb-1 block text-sm font-medium text-slate-700">
                Abono Inicial en la Entrega (Opcional, COP)
              </label>
              <input
                id="payable-initial-paid"
                type="text"
                inputMode="numeric"
                value={createInitialPaidPesos}
                onChange={(e) =>
                  setCreateInitialPaidPesos(e.target.value.replace(/[^\d]/g, ''))
                }
                placeholder="0 si queda 100% a crédito"
                className="input min-h-[44px] text-base sm:text-sm"
              />
            </div>

            {parseCOP(createInitialPaidPesos) > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="payable-initial-method" className="mb-1 block text-xs font-medium text-slate-700">
                    Origen del Abono Inicial
                  </label>
                  <select
                    id="payable-initial-method"
                    value={createInitialMethod}
                    onChange={(e) =>
                      setCreateInitialMethod(e.target.value as PayablePaymentMethod)
                    }
                    className="input min-h-[44px] text-base sm:text-sm"
                  >
                    {PAYABLE_PAYMENT_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.emoji} {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="payable-initial-ref" className="mb-1 block text-xs font-medium text-slate-700">
                    Referencia / Recibo
                  </label>
                  <input
                    id="payable-initial-ref"
                    type="text"
                    value={createInitialRef}
                    onChange={(e) => setCreateInitialRef(e.target.value)}
                    placeholder="Ej: Recibo #104 o Nequi"
                    className="input min-h-[44px] text-base sm:text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="payable-notes" className="mb-1 block text-sm font-medium text-slate-700">
              Notas de la Factura
            </label>
            <input
              id="payable-notes"
              type="text"
              value={createNotes}
              onChange={(e) => setCreateNotes(e.target.value)}
              placeholder="Ej: Pedido de gaseosas y cervezas fin de semana"
              className="input min-h-[44px] text-base sm:text-sm"
            />
          </div>
        </form>
      </Modal>

      {/* =========================================================================
          Modal 2: Registrar Abono a Proveedor
         ========================================================================= */}
      <Modal
        open={Boolean(payingTarget)}
        onClose={() => setPayingTarget(null)}
        title={
          payingTarget
            ? `Registrar Abono · ${payingTarget.invoice_number}`
            : 'Registrar Abono'
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPayingTarget(null)}
              className="btn-secondary min-h-[44px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="record-payable-payment-form"
              disabled={
                paying ||
                !payingTarget ||
                payAmountCentsPreview <= 0 ||
                payAmountCentsPreview > payingTarget.balance_cents
              }
              className="btn-success min-h-[44px]"
            >
              {paying ? 'Registrando...' : '✅ Confirmar Abono'}
            </button>
          </>
        }
      >
        {payingTarget && (
          <form
            id="record-payable-payment-form"
            onSubmit={handlePaySubmit}
            className="space-y-4"
          >
            {payError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {payError}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-500">
                {payingTarget.supplier_name} · Vence {formatShortDate(payingTarget.due_date)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Saldo Actual Pendiente</p>
              <p className="text-2xl font-black text-sf-primary tabular-nums">
                {formatCentsCOP(payingTarget.balance_cents)}
              </p>
            </div>

            <div>
              <label htmlFor="pay-amount-cop" className="mb-1 block text-sm font-medium text-slate-700">
                Valor del Abono (COP) *
              </label>
              <input
                id="pay-amount-cop"
                type="text"
                inputMode="numeric"
                value={payAmountPesos}
                onChange={(e) => setPayAmountPesos(e.target.value.replace(/[^\d]/g, ''))}
                className="input min-h-[44px] text-lg font-black text-emerald-700"
                required
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPayAmountPesos(
                      String(Math.max(1, Math.round(payingTarget.balance_cents / 200)))
                    )
                  }
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  50%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPayAmountPesos(String(Math.round(payingTarget.balance_cents / 100)))
                  }
                  className="min-h-[44px] rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  ⚡ Saldar 100%
                </button>
                {QUICK_PAYABLE_PAYMENT_PRESETS.filter(
                  (preset) => preset * 100 <= payingTarget.balance_cents
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPayAmountPesos(String(preset))}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {formatCOP(preset)}
                  </button>
                ))}
              </div>
              {payAmountCentsPreview > payingTarget.balance_cents && (
                <p className="mt-1.5 text-xs font-semibold text-red-600" role="alert">
                  El abono supera el saldo pendiente ({formatCentsCOP(payingTarget.balance_cents)}).
                </p>
              )}
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-slate-700">
                Origen del Dinero *
              </span>
              <div className="grid grid-cols-1 gap-2">
                {PAYABLE_PAYMENT_METHODS.map((methodMeta) => {
                  const selected = payMethod === methodMeta.id;
                  return (
                    <button
                      key={methodMeta.id}
                      type="button"
                      onClick={() => setPayMethod(methodMeta.id)}
                      aria-pressed={selected}
                      className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-left transition ${
                        selected
                          ? 'border-sf-primary bg-sf-primary/10 text-sf-dark ring-1 ring-sf-primary'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-sm font-bold">
                        {methodMeta.emoji} {methodMeta.label}
                      </span>
                      <span className="text-[11px] text-slate-500">{methodMeta.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pay-reference" className="mb-1 block text-xs font-medium text-slate-700">
                  Comprobante / Referencia
                </label>
                <input
                  id="pay-reference"
                  type="text"
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  placeholder="Ej: Recibo caja o Nequi #88"
                  className="input min-h-[44px] text-base sm:text-sm"
                />
              </div>
              <div>
                <label htmlFor="pay-notes" className="mb-1 block text-xs font-medium text-slate-700">
                  Observación
                </label>
                <input
                  id="pay-notes"
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Ej: Pagado al conductor"
                  className="input min-h-[44px] text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <span className="font-medium text-slate-600">Nuevo Saldo Pendiente:</span>
              <span
                className={`text-lg font-black tabular-nums ${
                  payRemainingPreviewCents <= 0 && payAmountCentsPreview <= payingTarget.balance_cents
                    ? 'text-emerald-700'
                    : 'text-sf-primary'
                }`}
              >
                {payAmountCentsPreview > payingTarget.balance_cents
                  ? 'Excede saldo'
                  : formatCentsCOP(Math.max(0, payRemainingPreviewCents))}
              </span>
            </div>
          </form>
        )}
      </Modal>

      {/* =========================================================================
          Modal 3: Detalle de Factura e Historial de Abonos
         ========================================================================= */}
      <Modal
        open={Boolean(detailPayable)}
        onClose={() => setDetailPayable(null)}
        title={
          detailPayable
            ? `Factura ${detailPayable.invoice_number} · ${detailPayable.supplier_name}`
            : 'Detalle de Factura'
        }
        size="lg"
        footer={
          detailPayable ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div>
                {detailPayable.paid_cents === 0 && detailPayable.status !== 'cancelled' && (
                  confirmCancelInvoice ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCancelInvoice(detailPayable.id)}
                        disabled={cancellingInvoice}
                        className="btn-danger min-h-[44px] px-3 text-xs font-bold"
                      >
                        {cancellingInvoice ? 'Anulando...' : 'Confirmar anulación de factura'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancelInvoice(false)}
                        className="btn-secondary min-h-[44px] px-3 text-xs"
                      >
                        Volver
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelInvoice(true)}
                      className="btn-secondary min-h-[44px] text-xs text-red-700 hover:bg-red-50"
                    >
                      Anular factura
                    </button>
                  )
                )}
              </div>
              <div className="flex items-center gap-2">
                {detailPayable.balance_cents > 0 && detailPayable.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => openPayModal(detailPayable)}
                    className="btn-success min-h-[44px]"
                  >
                    💵 Registrar Abono
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailPayable(null)}
                  className="btn-secondary min-h-[44px]"
                >
                  Cerrar
                </button>
              </div>
            </div>
          ) : null
        }
      >
        {detailPayable && (
          <div className="space-y-4">
            {detailError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {detailError}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div className="card p-3">
                <p className="text-xs text-slate-500">Total Factura</p>
                <p className="text-lg font-bold text-slate-800 tabular-nums">
                  {formatCentsCOP(detailPayable.total_cents)}
                </p>
              </div>
              <div className="card p-3">
                <p className="text-xs text-slate-500">Total Abonado</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums">
                  {formatCentsCOP(detailPayable.paid_cents)}
                </p>
              </div>
              <div className="card p-3">
                <p className="text-xs text-slate-500">Saldo Pendiente</p>
                <p className="text-lg font-black text-sf-primary tabular-nums">
                  {formatCentsCOP(detailPayable.balance_cents)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Emisión:</strong> {formatShortDate(detailPayable.issue_date)} ·{' '}
                  <strong>Vencimiento:</strong> {formatShortDate(detailPayable.due_date)}
                </span>
                <span className={`chip ${getDueBadge(detailPayable).className}`}>
                  {getDueBadge(detailPayable).label}
                </span>
              </div>
              {detailPayable.total_cents > 0 && (
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((detailPayable.paid_cents / detailPayable.total_cents) * 100)
                      )}%`,
                    }}
                  />
                </div>
              )}
              {detailPayable.notes && (
                <p className="pt-1 text-slate-600">
                  <strong>Notas:</strong> {detailPayable.notes}
                </p>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-sm font-bold text-slate-800">
                Historial de Abonos ({(detailPayable.payments || []).length})
              </h4>

              {detailLoading ? (
                <p className="py-4 text-center text-sm text-slate-500">Cargando abonos...</p>
              ) : (detailPayable.payments || []).length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                  No se han registrado abonos para esta factura todavía.
                </p>
              ) : (
                <ul className="space-y-2" aria-label="Historial de abonos">
                  {(detailPayable.payments || []).map((payment) => {
                    const methodMeta = getPayablePaymentMethodMeta(payment.payment_method);
                    const isConfirming = confirmRevertPaymentId === payment.id;
                    const isReverting = revertingPaymentId === payment.id;
                    return (
                      <li
                        key={payment.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-black text-emerald-700 tabular-nums">
                              {formatCentsCOP(payment.amount_cents)}
                            </span>
                            <span className="chip bg-slate-100 text-slate-700">
                              {methodMeta.emoji} {methodMeta.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {new Date(payment.paid_at).toLocaleString('es-CO', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {payment.reference ? ` · Ref: ${payment.reference}` : ''}
                            {payment.created_by_name ? ` · Por: ${payment.created_by_name}` : ''}
                          </p>
                          {payment.notes && (
                            <p className="text-xs text-slate-600">{payment.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleRevertPayment(detailPayable.id, payment.id)}
                                disabled={isReverting}
                                className="btn-danger min-h-[44px] px-3 text-xs font-bold"
                              >
                                {isReverting ? 'Revirtiendo...' : 'Confirmar anulación'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRevertPaymentId(null)}
                                className="btn-secondary min-h-[44px] px-3 text-xs"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRevertPaymentId(payment.id)}
                              aria-label={`Anular abono de ${formatCentsCOP(payment.amount_cents)}`}
                              className="btn-secondary min-h-[44px] px-3 text-xs text-red-700 hover:bg-red-50"
                            >
                              Anular
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
};

export default SupplierPayables;
