import { useCallback, useEffect, useState } from 'react';
import { getSalesSince, getSalesTotals } from '../services/saleService';
import { getSupplierPayablesSummary } from '../services/supplierPayablesService';
import { getDeliveryBoard } from '../services/deliveryService';
import { useHasRole } from '../auth/CurrentUserContext';
import { useProducts } from '../hooks/useProducts';
import { SupplierPayablesSummary } from '../types/supplierPayables';
import type { DeliveryBoardSummary } from '../types/delivery';
import { formatCentsCOP } from '../utils/currency';
import StockAlerts from './StockAlerts';
import SubscriptionBanner from './SubscriptionBanner';
import SarinBusinessCopilot from './SarinBusinessCopilot';
import CashClosingModal from './CashClosingModal';
import CashShiftModal from './CashShiftModal';
import PettyCashModal from './PettyCashModal';
import { CatalogBulkImportModal } from './CatalogBulkImportModal';
import { ColombianBasketWizardModal } from './ColombianBasketWizardModal';
import { Icon } from './ui/Icon';
import { PageHeader } from './ui/PageHeader';
import { isSaleVoided } from '../utils/saleAccounting';

interface DashboardMetrics {
  todayCents: number;
  weekCents: number;
  totalCents: number;
  totalCount: number;
  topProducts: string[];
}

const EMPTY_METRICS: DashboardMetrics = {
  todayCents: 0,
  weekCents: 0,
  totalCents: 0,
  totalCount: 0,
  topProducts: [],
};

function saleDate(value: any): Date {
  return value?.toDate ? value.toDate() : new Date(value);
}

const Dashboard = () => {
  const canManagePayables = useHasRole(['admin', 'manager']);
  const { products, loading: productsLoading } = useProducts();
  const [metrics, setMetrics] = useState<DashboardMetrics>(EMPTY_METRICS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [closingModalOpen, setClosingModalOpen] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [pettyCashModalOpen, setPettyCashModalOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [basketWizardOpen, setBasketWizardOpen] = useState(false);
  const [payableSummary, setPayableSummary] = useState<SupplierPayablesSummary | null>(null);
  const [deliverySummary, setDeliverySummary] = useState<DeliveryBoardSummary | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());

      // Solo se descargan las ventas de la semana; el histórico llega agregado desde el servidor.
      const [rawWeekSales, totals] = await Promise.all([getSalesSince(startOfWeek), getSalesTotals()]);
      const weekSales = rawWeekSales.filter((sale) => !isSaleVoided(sale));

      const todayCents = weekSales
        .filter((sale) => saleDate(sale.date) >= startOfToday)
        .reduce((sum, sale) => sum + sale.total, 0);
      const weekCents = weekSales.reduce((sum, sale) => sum + sale.total, 0);

      const productCounts = new Map<string, number>();
      weekSales.forEach((sale) => {
        sale.items?.forEach((item) => {
          productCounts.set(item.product_name, (productCounts.get(item.product_name) || 0) + item.quantity);
        });
      });
      const topProducts = [...productCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name]) => name);

      setMetrics({
        todayCents,
        weekCents,
        totalCents: totals.totalCents,
        totalCount: totals.count,
        topProducts,
      });

      if (canManagePayables) {
        void getSupplierPayablesSummary()
          .then(setPayableSummary)
          .catch(() => setPayableSummary(null));
      }
      void getDeliveryBoard()
        .then((board) => setDeliverySummary(board.summary))
        .catch(() => setDeliverySummary(null));
    } catch {
      console.error('Error loading dashboard.');
      setError('No se pudieron cargar los datos del panel.');
    } finally {
      setLoading(false);
    }
  }, [canManagePayables]);

  useEffect(() => {
    void loadDashboardData();
    // Refresca al volver a la pestaña o a la app instalada, sin sondeo continuo.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void loadDashboardData();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [loadDashboardData]);

  const formatCents = (cents: number) => `$${(cents / 100).toLocaleString()}`;

  const stats = [
    { title: 'Ventas hoy', value: formatCents(metrics.todayCents) },
    { title: 'Ventas semana', value: formatCents(metrics.weekCents) },
    { title: 'Más vendidos (semana)', value: metrics.topProducts.length > 0 ? metrics.topProducts.join(', ') : 'Sin datos' },
    { title: 'Ingresos totales', value: formatCents(metrics.totalCents) },
  ];

  const header = (
    <PageHeader
      title="Panel de Control"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShiftModalOpen(true)}
            className="btn-secondary min-h-[44px] px-3 text-xs font-semibold text-slate-800"
          >
            <span>🔓 Turno / Sangrías</span>
          </button>
          <button
            type="button"
            onClick={() => setPettyCashModalOpen(true)}
            className="btn-secondary min-h-[44px] px-3 text-xs font-semibold text-slate-800"
          >
            <span>💸 Caja Menor</span>
          </button>
          <button
            type="button"
            onClick={() => setClosingModalOpen(true)}
            className="btn-secondary min-h-[44px] px-3 text-xs font-semibold text-slate-800"
          >
            <span>🔒 Arqueo / Cierre COP</span>
          </button>
          <button type="button" onClick={() => void loadDashboardData()} disabled={loading} className="btn-secondary min-h-[44px] px-3 text-xs font-semibold text-slate-800">
            <Icon name="refresh" size={16} />
            <span>Actualizar</span>
          </button>
        </div>
      }
    />
  );

  if (error) {
    return (
      <section className="space-y-4">
        {header}
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700">
          {error}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {header}
      <SubscriptionBanner />

      {/* Widget Copiloto Gerencial Sarin */}
      <div className="card p-4 bg-gradient-to-r from-slate-900 to-sf-dark text-white border-none shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sf-primary text-2xl shadow-inner">
              🤖
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">Sarin Copiloto Gerencial</h3>
                <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  En Línea
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Pregúntale por voz o chat: <em>"¿Cuánto vendimos hoy y cuál es la ganancia?"</em> o <em>"¿Quiénes son los clientes que más deben?"</em>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCopilotOpen(true)}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sf-primary px-4 text-sm font-bold text-white hover:bg-sf-primary/90 transition shadow-sm shrink-0 active:scale-95"
          >
            <span>🎙️ Consultar con Sarin</span>
          </button>
        </div>
      </div>

      {loading && (
        <p className="text-sm text-gray-500" role="status">Cargando datos...</p>
      )}
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {stats.map((card) => (
          <article key={card.title} className="card p-3 transition hover:shadow-md md:p-4">
            <h3 className="text-xs text-gray-600 md:text-sm">{card.title}</h3>
            <p className="mt-1 break-words text-lg font-semibold text-sf-primary md:mt-2 md:text-xl">{card.value}</p>
          </article>
        ))}
      </div>
      <div className="card p-4">
        <h3 className="mb-2 font-semibold text-sf-text">Resumen del negocio</h3>
        <p className="mb-3 text-sm text-gray-600">
          {metrics.totalCount} ventas registradas en total
        </p>
        <a
          href="#/reports"
          onClick={(event) => {
            event.preventDefault();
            window.dispatchEvent(new CustomEvent('navigate', { detail: 'reports' }));
          }}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-sf-primary hover:text-sf-dark"
        >
          📊 Ver reportes completos →
        </a>
      </div>

      {canManagePayables &&
        payableSummary &&
        (payableSummary.overdue_count > 0 || payableSummary.due_soon_count > 0) && (
          <div className="card border-amber-300 bg-amber-50/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-amber-950">
                  💳 Alertas de Cuentas por Pagar a Proveedores
                </h3>
                <p className="text-xs text-amber-900 tabular-nums">
                  {payableSummary.overdue_count > 0
                    ? `🔴 ${payableSummary.overdue_count} factura(s) vencida(s) (${formatCentsCOP(payableSummary.overdue_balance_cents)})`
                    : ''}
                  {payableSummary.overdue_count > 0 && payableSummary.due_soon_count > 0 ? ' · ' : ''}
                  {payableSummary.due_soon_count > 0
                    ? `🟠 ${payableSummary.due_soon_count} por vencer ≤ 7 días (${formatCentsCOP(payableSummary.due_soon_balance_cents)})`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate', { detail: 'payables' }))}
                className="btn-secondary min-h-[44px] shrink-0 border-amber-300 bg-white px-3 text-xs font-bold text-amber-950 hover:bg-amber-100"
              >
                Gestionar Cuentas por Pagar →
              </button>
            </div>
          </div>
        )}

      {deliverySummary &&
        (deliverySummary.unassigned_count > 0 || deliverySummary.out_for_delivery_count > 0) && (
          <div className="card border-sky-300 bg-sky-50/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-sky-950">
                  🛵 Domicilios Activos del Barrio
                </h3>
                <p className="text-xs text-sky-900 tabular-nums">
                  {deliverySummary.unassigned_count > 0
                    ? `🟡 ${deliverySummary.unassigned_count} por despachar`
                    : ''}
                  {deliverySummary.unassigned_count > 0 && deliverySummary.out_for_delivery_count > 0
                    ? ' · '
                    : ''}
                  {deliverySummary.out_for_delivery_count > 0
                    ? `🏍️ ${deliverySummary.out_for_delivery_count} en camino (${formatCentsCOP(deliverySummary.cash_in_street_cents)} en calle)`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate', { detail: 'deliveries' }))}
                className="btn-secondary min-h-[44px] shrink-0 border-sky-300 bg-white px-3 text-xs font-bold text-sky-950 hover:bg-sky-100"
              >
                Gestionar Domicilios →
              </button>
            </div>
          </div>
        )}

      <StockAlerts />

      {canManagePayables && !productsLoading && products.length <= 6 && (
        <div className="card border-emerald-200 bg-gradient-to-r from-emerald-50 to-blue-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-slate-900">
                🚀 Completa tu Catálogo Inicial ({products.length} producto{products.length === 1 ? '' : 's'})
              </h3>
              <p className="text-xs text-slate-600">
                Carga los productos básicos de la Canasta Colombiana o importa tu lista de precios desde Excel/CSV.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBasketWizardOpen(true)}
                className="btn-primary min-h-[44px] px-3 text-xs font-bold"
              >
                🇨🇴 Cargar Canasta Colombiana
              </button>
              <button
                type="button"
                onClick={() => setBulkImportOpen(true)}
                className="btn-secondary min-h-[44px] bg-white px-3 text-xs font-semibold"
              >
                📥 Importar Excel / CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Asesor Sarin Copiloto */}
      <SarinBusinessCopilot isOpen={copilotOpen} onClose={() => setCopilotOpen(false)} />

      {/* Modal Arqueo y Cierre de Caja COP */}
      <CashClosingModal
        isOpen={closingModalOpen}
        onClose={() => setClosingModalOpen(false)}
        onClosedSuccess={() => void loadDashboardData()}
      />

      {/* Modal Turnos de Caja y Sangrías COP */}
      <CashShiftModal
        isOpen={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        onRequestCloseShift={() => setClosingModalOpen(true)}
      />

      {/* Modal Caja Menor y Gastos del Turno */}
      <PettyCashModal
        isOpen={pettyCashModalOpen}
        onClose={() => setPettyCashModalOpen(false)}
      />

      {/* Modales de Onboarding e Importación Masiva de Catálogo */}
      <CatalogBulkImportModal
        isOpen={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        existingProducts={products}
      />
      <ColombianBasketWizardModal
        isOpen={basketWizardOpen}
        onClose={() => setBasketWizardOpen(false)}
        existingProducts={products}
      />
    </section>
  );
};

export default Dashboard;
