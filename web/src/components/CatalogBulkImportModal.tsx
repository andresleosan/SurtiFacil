import { useMemo, useRef, useState } from 'react';
import type { Product } from '../firebase/db';
import { bulkImportProducts } from '../services/productService';
import { formatCentsCOP } from '../utils/currency';
import { formatQuantityNumber } from '../utils/bulkWeight';
import {
  parseCatalogCsvText,
  validateAndPlanCatalogImport,
  type CatalogBulkImportResult,
  type CatalogImportStockMode,
  type CatalogImportUpdateMode,
} from '../utils/catalogImport';
import { downloadCatalogTemplateCSV, exportCatalogToCSV } from '../utils/csvExporter';
import { Modal } from './ui/Modal';

export interface CatalogBulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingProducts: Product[];
  onImported?: (result: CatalogBulkImportResult) => void;
}

type PreviewFilter = 'all' | 'create' | 'update' | 'error';

const UPDATE_MODE_OPTIONS: Array<{ id: CatalogImportUpdateMode; label: string; hint: string }> = [
  { id: 'upsert', label: 'Crear y actualizar', hint: 'Crea nuevos y actualiza existentes' },
  { id: 'prices_only', label: 'Solo actualizar precios', hint: 'Conserva tu stock actual' },
  { id: 'create_only', label: 'Solo productos nuevos', hint: 'Omite los que ya existen' },
];

const STOCK_MODE_OPTIONS: Array<{ id: CatalogImportStockMode; label: string }> = [
  { id: 'keep_existing', label: 'Conservar stock' },
  { id: 'replace', label: 'Reemplazar stock' },
  { id: 'add', label: 'Sumar al stock' },
];

const ADJUSTMENT_PRESETS = [0, 5, 10, -5];

export function CatalogBulkImportModal({
  isOpen,
  onClose,
  existingProducts,
  onImported,
}: CatalogBulkImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [updateMode, setUpdateMode] = useState<CatalogImportUpdateMode>('upsert');
  const [stockMode, setStockMode] = useState<CatalogImportStockMode>('keep_existing');
  const [priceAdjustment, setPriceAdjustment] = useState<number>(0);
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('all');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<CatalogBulkImportResult | null>(null);

  const parsedCsv = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseCatalogCsvText(csvText);
  }, [csvText]);

  const plan = useMemo(() => {
    if (!parsedCsv || parsedCsv.rows.length === 0) return null;
    return validateAndPlanCatalogImport(parsedCsv.rows, existingProducts, {
      updateMode,
      stockMode,
      priceAdjustmentPercent: priceAdjustment,
    });
  }, [parsedCsv, existingProducts, updateMode, stockMode, priceAdjustment]);

  const filteredPreviewRows = useMemo(() => {
    if (!plan) return [];
    if (previewFilter === 'all') return plan.rows;
    return plan.rows.filter((r) => r.action === previewFilter);
  }, [plan, previewFilter]);

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setSubmitError(null);
    try {
      const content = await file.text();
      setCsvText(content);
    } catch {
      setSubmitError('No se pudo leer el archivo seleccionado. Verifica que sea un CSV o texto válido.');
    } finally {
      event.target.value = '';
    }
  };

  const resetAll = () => {
    setCsvText('');
    setFileName('');
    setPreviewFilter('all');
    setSubmitError(null);
    setResult(null);
  };

  const handleClose = () => {
    if (submitting) return;
    setSubmitError(null);
    setResult(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!parsedCsv || parsedCsv.rows.length === 0 || !plan || plan.summary.actionableCount === 0) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);

    try {
      const importResult = await bulkImportProducts({
        items: parsedCsv.rows,
        update_mode: updateMode,
        stock_mode: stockMode,
        price_adjustment_percent: priceAdjustment,
        source: 'csv',
        reason: fileName
          ? `Importación CSV (${fileName})`
          : 'Importación masiva / actualización de precios CSV',
        skip_invalid: true,
      });
      setResult(importResult);
      onImported?.(importResult);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Error al importar el catálogo. Intenta nuevamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const footer = result ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={resetAll}
        className="btn-secondary min-h-[44px] px-4 text-sm font-semibold"
      >
        📥 Importar otro lote
      </button>
      <button
        type="button"
        onClick={handleClose}
        className="btn-primary min-h-[44px] px-5 text-sm font-semibold"
      >
        Listo, volver al catálogo
      </button>
    </div>
  ) : (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-600 tabular-nums">
        {plan
          ? `${plan.summary.actionableCount} producto(s) listos para aplicar (${plan.summary.createCount} nuevos, ${plan.summary.updateCount} actualizaciones).`
          : 'Carga un archivo CSV o pega filas desde Excel para ver la vista previa.'}
      </p>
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
          onClick={() => void handleSubmit()}
          disabled={submitting || !plan || plan.summary.actionableCount === 0}
          className="btn-primary min-h-[44px] px-5 text-sm font-bold disabled:opacity-50"
        >
          {submitting
            ? 'Aplicando cambios...'
            : `🚀 Importar ${plan?.summary.actionableCount || 0} producto(s)`}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title="📥 Importar Catálogo y Actualizar Precios (CSV / Excel)"
      size="xl"
      dismissible={!submitting}
      footer={footer}
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <h3 className="text-base font-bold">✅ Lote procesado con éxito</h3>
            <p className="mt-1 text-sm text-emerald-800">
              Tu catálogo y el Kardex trazable quedaron actualizados en el servidor.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">Productos Creados</p>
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
              <p className="text-xs text-slate-500">Cambios de Precio</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {result.price_changes_count}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">Registros Kardex</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {result.kardex_entries_count}
              </p>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-bold">
                Se omitieron {result.errors.length} fila(s) con errores de validación:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {result.errors.slice(0, 6).map((err) => (
                  <li key={err.rowNumber}>
                    Fila {err.rowNumber} ({err.name}): {err.errors.join(' ')}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Acciones rápidas de plantilla y exportación */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <button
              type="button"
              onClick={() => downloadCatalogTemplateCSV()}
              className="btn-secondary min-h-[44px] bg-white px-3 text-xs font-semibold"
            >
              📄 Descargar Plantilla CSV/Excel
            </button>
            <button
              type="button"
              onClick={() => exportCatalogToCSV(existingProducts)}
              disabled={existingProducts.length === 0}
              className="btn-secondary min-h-[44px] bg-white px-3 text-xs font-semibold disabled:opacity-50"
            >
              📤 Exportar mi Catálogo Actual ({existingProducts.length})
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary min-h-[44px] border-sf-primary/40 bg-blue-50 px-3 text-xs font-bold text-sf-primary hover:bg-blue-100"
            >
              📂 Subir Archivo CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
              aria-label="Seleccionar archivo CSV o TSV"
            />
            {csvText.trim() && (
              <button
                type="button"
                onClick={resetAll}
                className="btn-secondary ml-auto min-h-[44px] px-3 text-xs font-semibold text-slate-600"
              >
                🧹 Limpiar
              </button>
            )}
          </div>

          {fileName && (
            <p className="text-xs font-medium text-slate-600">
              Archivo cargado: <strong className="text-slate-900">{fileName}</strong>
            </p>
          )}

          {/* Área de pegado directo desde Excel o Google Sheets */}
          <div>
            <label
              htmlFor="bulk-csv-textarea"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Pega aquí tu tabla desde Excel / Google Sheets o edita el CSV directamente
            </label>
            <textarea
              id="bulk-csv-textarea"
              rows={5}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setSubmitError(null);
              }}
              placeholder={
                'Nombre;Categoria;Precio (COP);Costo (COP);Stock;Unidad;Codigo de Barras\nArroz Diana 1kg;Granos y Despensa;4800;3600;30;kilo;7702001051001'
              }
              className="input w-full font-mono text-base sm:text-xs"
            />
          </div>

          {/* Reglas del lote */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3 lg:grid-cols-3">
            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-700">1. Modo de importación</p>
              <div className="flex flex-wrap gap-1.5">
                {UPDATE_MODE_OPTIONS.map((opt) => {
                  const active = updateMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setUpdateMode(opt.id)}
                      className={`min-h-[44px] rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                        active
                          ? 'border-sf-primary bg-sf-primary text-white shadow-sm'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-700">2. Stock en productos existentes</p>
              <div className="flex flex-wrap gap-1.5">
                {STOCK_MODE_OPTIONS.map((opt) => {
                  const active = stockMode === opt.id;
                  const disabled = updateMode === 'prices_only' || updateMode === 'create_only';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active && !disabled}
                      onClick={() => setStockMode(opt.id)}
                      className={`min-h-[44px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                        active && !disabled
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="bulk-price-adjustment"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                3. Ajuste masivo de precio (%)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {ADJUSTMENT_PRESETS.map((pct) => {
                  const active = priceAdjustment === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPriceAdjustment(pct)}
                      className={`min-h-[44px] rounded-lg border px-2.5 text-xs font-bold tabular-nums transition ${
                        active
                          ? 'border-sf-dark bg-sf-dark text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </button>
                  );
                })}
                <input
                  id="bulk-price-adjustment"
                  type="number"
                  min={-50}
                  max={200}
                  step={1}
                  value={priceAdjustment}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPriceAdjustment(Number.isFinite(val) ? val : 0);
                  }}
                  aria-label="Porcentaje personalizado de ajuste"
                  className="input h-11 w-20 text-center text-base font-bold tabular-nums sm:text-sm"
                />
              </div>
            </div>
          </div>

          {/* Error de parseo */}
          {parsedCsv?.error && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
            >
              ⚠️ {parsedCsv.error}
            </div>
          )}

          {/* Error de API con Reintentar */}
          {submitError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <span>❌ {submitError}</span>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                className="min-h-[44px] rounded-lg border border-red-300 bg-white px-3 font-bold text-red-700 hover:bg-red-100"
              >
                Reintentar
              </button>
            </div>
          )}

          {/* Vista previa de cambios */}
          {plan && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold text-slate-800">
                    Total: {plan.summary.totalRows}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                    Nuevos: {plan.summary.createCount}
                  </span>
                  <span className="rounded-full bg-blue-100 px-2.5 py-1 font-bold text-blue-800">
                    Actualizaciones: {plan.summary.updateCount}
                  </span>
                  {plan.summary.skipCount > 0 && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
                      Omitidos: {plan.summary.skipCount}
                    </span>
                  )}
                  {plan.summary.errorCount > 0 && (
                    <span className="rounded-full bg-red-100 px-2.5 py-1 font-bold text-red-800">
                      Errores: {plan.summary.errorCount}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Todos' },
                      { id: 'create', label: 'Nuevos' },
                      { id: 'update', label: 'Actualizaciones' },
                      { id: 'error', label: 'Errores' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={previewFilter === f.id}
                      onClick={() => setPreviewFilter(f.id)}
                      className={`min-h-[44px] rounded-lg border px-2.5 text-xs font-semibold transition ${
                        previewFilter === f.id
                          ? 'border-sf-primary bg-sf-primary/10 text-sf-primary'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-left font-bold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Fila</th>
                      <th className="px-3 py-2">Acción</th>
                      <th className="px-3 py-2">Producto</th>
                      <th className="px-3 py-2">Precio COP</th>
                      <th className="px-3 py-2">Stock</th>
                      <th className="px-3 py-2">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredPreviewRows.map((row) => {
                      const badge =
                        row.action === 'create'
                          ? { text: 'Nuevo', cls: 'bg-emerald-100 text-emerald-800' }
                          : row.action === 'update'
                            ? { text: 'Actualizar', cls: 'bg-blue-100 text-blue-800' }
                            : row.action === 'skip'
                              ? { text: 'Omitido', cls: 'bg-slate-100 text-slate-600' }
                              : { text: 'Error', cls: 'bg-red-100 text-red-800' };

                      const delta = row.price_delta_cents || 0;
                      return (
                        <tr key={`${row.rowNumber}-${row.rawName}`}>
                          <td className="px-3 py-2 font-mono text-slate-500">#{row.rowNumber}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}
                            >
                              {badge.text}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-slate-900">
                              {row.normalized?.name || row.rawName || 'Sin nombre'}
                            </p>
                            {row.matchBy && (
                              <p className="text-[11px] text-slate-500">
                                Coincide por {row.matchBy === 'barcode' ? 'código' : 'nombre'}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2 tabular-nums">
                            {row.action === 'update' &&
                            row.old_price_cents !== undefined &&
                            row.new_price_cents !== undefined ? (
                              <div>
                                {delta !== 0 ? (
                                  <>
                                    <span className="text-slate-400 line-through">
                                      {formatCentsCOP(row.old_price_cents)}
                                    </span>{' '}
                                    →{' '}
                                    <span className="font-bold text-slate-900">
                                      {formatCentsCOP(row.new_price_cents)}
                                    </span>
                                    <span
                                      className={`ml-1 font-bold ${
                                        delta > 0 ? 'text-amber-700' : 'text-emerald-700'
                                      }`}
                                    >
                                      ({delta > 0 ? '+' : ''}
                                      {formatCentsCOP(delta)})
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-semibold text-slate-700">
                                    {formatCentsCOP(row.new_price_cents)}
                                  </span>
                                )}
                              </div>
                            ) : row.new_price_cents ? (
                              <span className="font-bold text-slate-900">
                                {formatCentsCOP(row.new_price_cents)}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2 tabular-nums">
                            {row.action === 'update' &&
                            row.old_stock !== undefined &&
                            row.new_stock !== undefined ? (
                              row.stock_delta && Math.abs(row.stock_delta) >= 1e-6 ? (
                                <span>
                                  {formatQuantityNumber(row.old_stock)} →{' '}
                                  <strong>{formatQuantityNumber(row.new_stock)}</strong>
                                </span>
                              ) : (
                                <span>{formatQuantityNumber(row.new_stock)}</span>
                              )
                            ) : row.normalized ? (
                              <span>{formatQuantityNumber(row.normalized.stock)}</span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {row.errors.length > 0 && (
                              <span className="font-semibold text-red-700">
                                {row.errors.join(' ')}
                              </span>
                            )}
                            {row.errors.length === 0 && row.skipReason && (
                              <span className="text-slate-500">{row.skipReason}</span>
                            )}
                            {row.errors.length === 0 && row.warnings.length > 0 && (
                              <span className="text-amber-700">⚠️ {row.warnings.join(' ')}</span>
                            )}
                            {row.errors.length === 0 &&
                              !row.skipReason &&
                              row.warnings.length === 0 && (
                                <span className="text-emerald-700">Listo</span>
                              )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
