import { useEffect, useMemo, useState } from 'react';
import type { Product } from '../firebase/db';
import {
  COLOMBIAN_BASKET_BUNDLES,
  COLOMBIAN_PRODUCT_CATALOG,
  getColombianBasketCategories,
  type ColombianBasketBundle,
} from '../data/colombianCatalog';
import { bulkImportProducts } from '../services/productService';
import { formatCentsCOP } from '../utils/currency';
import {
  applyBatchPriceAdjustmentCents,
  normalizeCatalogKey,
  type CatalogBulkImportResult,
  type CatalogImportRowInput,
} from '../utils/catalogImport';
import { Modal } from './ui/Modal';
import { ProductImage } from './ui/ProductImage';

export interface ColombianBasketWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingProducts: Product[];
  onCompleted?: (result: CatalogBulkImportResult) => void;
}

interface BasketDraftItem {
  selected: boolean;
  pricePesos: string;
  stock: string;
}

const STOCK_PRESETS = [10, 20, 30];
const PRICE_PRESETS = [
  { pct: 0, label: 'Sugerido' },
  { pct: 5, label: '+5%' },
  { pct: -5, label: '-5%' },
];

export function ColombianBasketWizardModal({
  isOpen,
  onClose,
  existingProducts,
  onCompleted,
}: ColombianBasketWizardModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [activeBundle, setActiveBundle] = useState<ColombianBasketBundle['id'] | 'custom'>('completa');
  const [defaultStock, setDefaultStock] = useState<number>(20);
  const [pricePct, setPricePct] = useState<number>(0);
  const [drafts, setDrafts] = useState<Record<string, BasketDraftItem>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CatalogBulkImportResult | null>(null);

  const existingBarcodeSet = useMemo(
    () => new Set(existingProducts.map((p) => String(p.barcode || '').trim()).filter(Boolean)),
    [existingProducts],
  );
  const existingNameSet = useMemo(
    () => new Set(existingProducts.map((p) => normalizeCatalogKey(p.name)).filter(Boolean)),
    [existingProducts],
  );

  const isAlreadyInCatalog = (barcode?: string, name?: string) => {
    if (barcode && existingBarcodeSet.has(barcode.trim())) return true;
    if (name && existingNameSet.has(normalizeCatalogKey(name))) return true;
    return false;
  };

  useEffect(() => {
    if (!isOpen) return;
    const initial: Record<string, BasketDraftItem> = {};
    for (const item of COLOMBIAN_PRODUCT_CATALOG) {
      const exists = isAlreadyInCatalog(item.barcode, item.name);
      initial[item.id] = {
        selected: !exists,
        pricePesos: String(Math.round(item.price_cents / 100)),
        stock: String(item.default_stock ?? 20),
      };
    }
    setDrafts(initial);
    setSelectedCategory('ALL');
    setActiveBundle('completa');
    setPricePct(0);
    setError(null);
    setResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const categories = useMemo(() => getColombianBasketCategories(), []);

  const visibleCatalogItems = useMemo(() => {
    if (selectedCategory === 'ALL') return COLOMBIAN_PRODUCT_CATALOG;
    return COLOMBIAN_PRODUCT_CATALOG.filter((item) => item.category === selectedCategory);
  }, [selectedCategory]);

  const applyBundle = (bundle: ColombianBasketBundle) => {
    setActiveBundle(bundle.id);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const item of COLOMBIAN_PRODUCT_CATALOG) {
        const inBundle =
          bundle.categories.length === 0 || bundle.categories.includes(item.category);
        const exists = isAlreadyInCatalog(item.barcode, item.name);
        const current = next[item.id] || {
          selected: false,
          pricePesos: String(Math.round(item.price_cents / 100)),
          stock: String(item.default_stock ?? defaultStock),
        };
        next[item.id] = {
          ...current,
          selected: inBundle && !exists,
        };
      }
      return next;
    });
  };

  const applyStockToAll = (qty: number) => {
    setDefaultStock(qty);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const item of COLOMBIAN_PRODUCT_CATALOG) {
        if (!next[item.id]) continue;
        next[item.id] = { ...next[item.id], stock: String(qty) };
      }
      return next;
    });
  };

  const applyPricePercentToAll = (pct: number) => {
    setPricePct(pct);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const item of COLOMBIAN_PRODUCT_CATALOG) {
        if (!next[item.id]) continue;
        const adjustedCents = applyBatchPriceAdjustmentCents(item.price_cents, pct);
        next[item.id] = {
          ...next[item.id],
          pricePesos: String(Math.round(adjustedCents / 100)),
        };
      }
      return next;
    });
  };

  const selectMissingOrClear = (selectMissing: boolean) => {
    setActiveBundle('custom');
    setDrafts((prev) => {
      const next = { ...prev };
      for (const item of COLOMBIAN_PRODUCT_CATALOG) {
        if (!next[item.id]) continue;
        const exists = isAlreadyInCatalog(item.barcode, item.name);
        next[item.id] = {
          ...next[item.id],
          selected: selectMissing ? !exists : false,
        };
      }
      return next;
    });
  };

  const selectedSummary = useMemo(() => {
    let count = 0;
    let totalInventoryValueCents = 0;
    for (const item of COLOMBIAN_PRODUCT_CATALOG) {
      const draft = drafts[item.id];
      if (!draft?.selected) continue;
      count++;
      const pesos = Number(draft.pricePesos) || 0;
      const qty = Number(draft.stock) || 0;
      totalInventoryValueCents += Math.round(pesos * 100 * qty);
    }
    return { count, totalInventoryValueCents };
  }, [drafts]);

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    onClose();
  };

  const handleConfirmImport = async () => {
    const itemsToLoad: CatalogImportRowInput[] = [];
    for (const item of COLOMBIAN_PRODUCT_CATALOG) {
      const draft = drafts[item.id];
      if (!draft?.selected) continue;
      const pricePesos = Number(draft.pricePesos);
      const stockNum = Number(draft.stock);
      itemsToLoad.push({
        name: item.name,
        category: item.category,
        price_pesos: Number.isFinite(pricePesos) && pricePesos > 0 ? pricePesos : Math.round(item.price_cents / 100),
        last_cost_cents: item.last_cost_cents,
        stock: Number.isFinite(stockNum) && stockNum >= 0 ? stockNum : (item.default_stock ?? defaultStock),
        min_stock: item.min_stock ?? 5,
        unit: item.unit,
        barcode: item.barcode,
        image_url: item.image_url,
        allow_fractional: Boolean(item.allow_fractional),
        en_oferta: Boolean(item.en_oferta),
        precio_oferta_cents: item.precio_oferta_cents ?? null,
        visible_kiosco: true,
        visible_tienda: true,
      });
    }

    if (itemsToLoad.length === 0) {
      setError('Selecciona al menos un producto de la canasta para cargarlo.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await bulkImportProducts({
        items: itemsToLoad,
        update_mode: 'upsert',
        stock_mode: 'replace',
        source: 'colombian_basket',
        reason: 'Asistente rápido Canasta Familiar Colombiana',
        skip_invalid: true,
      });
      setResult(res);
      onCompleted?.(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la canasta colombiana. Intenta nuevamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const footer = result ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={handleClose}
        className="btn-secondary min-h-[44px] px-4 text-sm font-semibold"
      >
        📦 Ver en Inventario
      </button>
      <button
        type="button"
        onClick={() => {
          handleClose();
          window.dispatchEvent(new CustomEvent('navigate', { detail: 'create-sale' }));
        }}
        className="btn-primary min-h-[44px] px-5 text-sm font-bold"
      >
        ⚡ Ir a Vender en POS
      </button>
    </div>
  ) : (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-xs text-slate-700 tabular-nums">
        <strong>{selectedSummary.count}</strong> productos seleccionados · Valor estimado en vitrina:{' '}
        <strong className="text-emerald-700">
          {formatCentsCOP(selectedSummary.totalInventoryValueCents)}
        </strong>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleClose}
          disabled={submitting}
          className="btn-secondary min-h-[44px] px-4 text-sm font-semibold"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => void handleConfirmImport()}
          disabled={submitting || selectedSummary.count === 0}
          className="btn-primary min-h-[44px] px-5 text-sm font-bold disabled:opacity-50"
        >
          {submitting
            ? 'Cargando catálogo...'
            : `🚀 Cargar ${selectedSummary.count} productos a mi catálogo`}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title="🇨🇴 Asistente Rápido · Canasta Familiar Colombiana"
      size="xl"
      dismissible={!submitting}
      footer={footer}
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <h3 className="text-base font-bold">🎉 ¡Tu catálogo está listo para vender!</h3>
            <p className="mt-1 text-sm text-emerald-800">
              Los productos seleccionados ya quedaron disponibles en tu Mostrador POS, Kiosco iPad y Tienda Vecinal.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">Creados</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">
                {result.created_count}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">Actualizados</p>
              <p className="mt-1 text-2xl font-bold text-sf-primary tabular-nums">
                {result.updated_count}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">Movimientos Kardex</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {result.kardex_entries_count}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Kits rápidos de arranque */}
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              1. Elige un kit inicial o arma tu propia selección
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {COLOMBIAN_BASKET_BUNDLES.map((bundle) => {
                const active = activeBundle === bundle.id;
                return (
                  <button
                    key={bundle.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyBundle(bundle)}
                    className={`min-h-[44px] rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-sf-primary bg-blue-50 text-sf-dark shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold">
                      {bundle.emoji} {bundle.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{bundle.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controles globales de stock inicial y margen rápido */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700">Stock inicial:</span>
              {STOCK_PRESETS.map((qty) => (
                <button
                  key={qty}
                  type="button"
                  aria-pressed={defaultStock === qty}
                  onClick={() => applyStockToAll(qty)}
                  className={`min-h-[44px] rounded-lg border px-2.5 text-xs font-bold tabular-nums ${
                    defaultStock === qty
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {qty} uds
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700">Precios:</span>
              {PRICE_PRESETS.map((preset) => (
                <button
                  key={preset.pct}
                  type="button"
                  aria-pressed={pricePct === preset.pct}
                  onClick={() => applyPricePercentToAll(preset.pct)}
                  className={`min-h-[44px] rounded-lg border px-2.5 text-xs font-bold ${
                    pricePct === preset.pct
                      ? 'border-sf-dark bg-sf-dark text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectMissingOrClear(true)}
                className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-sf-primary hover:bg-blue-50"
              >
                Seleccionar faltantes
              </button>
              <button
                type="button"
                onClick={() => selectMissingOrClear(false)}
                className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Limpiar selección
              </button>
            </div>
          </div>

          {/* Filtros por pasillo/categoría */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={selectedCategory === 'ALL'}
              onClick={() => setSelectedCategory('ALL')}
              className={`min-h-[44px] rounded-full border px-3 text-xs font-semibold ${
                selectedCategory === 'ALL'
                  ? 'border-sf-primary bg-sf-primary text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Todos ({COLOMBIAN_PRODUCT_CATALOG.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.category}
                type="button"
                aria-pressed={selectedCategory === cat.category}
                onClick={() => setSelectedCategory(cat.category)}
                className={`min-h-[44px] rounded-full border px-3 text-xs font-semibold ${
                  selectedCategory === cat.category
                    ? 'border-sf-primary bg-sf-primary text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat.emoji} {cat.category} ({cat.count})
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <span>❌ {error}</span>
              <button
                type="button"
                onClick={() => void handleConfirmImport()}
                className="min-h-[44px] rounded-lg border border-red-300 bg-white px-3 font-bold text-red-700 hover:bg-red-100"
              >
                Reintentar
              </button>
            </div>
          )}

          {/* Lista editable de productos de la canasta */}
          <div className="grid max-h-80 grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2">
            {visibleCatalogItems.map((item) => {
              const draft = drafts[item.id] || {
                selected: false,
                pricePesos: String(Math.round(item.price_cents / 100)),
                stock: String(item.default_stock ?? defaultStock),
              };
              const exists = isAlreadyInCatalog(item.barcode, item.name);

              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-2.5 rounded-xl border p-3 transition ${
                    draft.selected
                      ? 'border-sf-primary/60 bg-blue-50/40'
                      : 'border-slate-200 bg-white opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ProductImage
                        src={item.image_url}
                        alt={item.name}
                        productName={item.name}
                        showOfferBadge={false}
                        containerClassName="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-white p-1"
                        className="h-full w-full object-contain"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{item.name}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                            {item.unit}
                          </span>
                          {item.allow_fractional && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                              ⚖️ Granel
                            </span>
                          )}
                          {exists && (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                              Ya en tu catálogo
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-pressed={draft.selected}
                      aria-label={`Seleccionar ${item.name}`}
                      onClick={() => {
                        setActiveBundle('custom');
                        setDrafts((prev) => ({
                          ...prev,
                          [item.id]: { ...draft, selected: !draft.selected },
                        }));
                      }}
                      className={`min-h-[44px] min-w-[44px] shrink-0 rounded-lg border px-2.5 text-xs font-bold transition ${
                        draft.selected
                          ? 'border-sf-primary bg-sf-primary text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {draft.selected ? '✓ Incluido' : '+ Incluir'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor={`basket-price-${item.id}`}
                        className="mb-0.5 block text-[11px] font-semibold text-slate-600"
                      >
                        Precio Venta (COP)
                      </label>
                      <input
                        id={`basket-price-${item.id}`}
                        type="number"
                        min={100}
                        step={50}
                        value={draft.pricePesos}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, pricePesos: e.target.value },
                          }))
                        }
                        className="input min-h-[44px] w-full text-base font-bold tabular-nums sm:text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`basket-stock-${item.id}`}
                        className="mb-0.5 block text-[11px] font-semibold text-slate-600"
                      >
                        Stock Inicial ({item.unit})
                      </label>
                      <input
                        id={`basket-stock-${item.id}`}
                        type="number"
                        min={0}
                        step={item.allow_fractional ? '0.5' : '1'}
                        value={draft.stock}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, stock: e.target.value },
                          }))
                        }
                        className="input min-h-[44px] w-full text-base font-bold tabular-nums sm:text-sm"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
