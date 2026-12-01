import { isFractionalProduct, isWeighableUnit, roundQuantity } from './bulkWeight';

export const MAX_CATALOG_IMPORT_ROWS = 200;

export type CatalogImportUpdateMode = 'upsert' | 'create_only' | 'prices_only';
export type CatalogImportStockMode = 'keep_existing' | 'replace' | 'add';
export type CatalogImportSource = 'csv' | 'colombian_basket';

export interface CatalogImportRowInput {
  rowNumber?: number;
  name?: string;
  category?: string;
  price_pesos?: number | string | null;
  price_cents?: number | null;
  cost_pesos?: number | string | null;
  last_cost_cents?: number | null;
  stock?: number | string | null;
  min_stock?: number | string | null;
  unit?: string | null;
  barcode?: string | null;
  image_url?: string | null;
  allow_fractional?: boolean | number | string | null;
  en_oferta?: boolean | number | string | null;
  offer_price_pesos?: number | string | null;
  precio_oferta_cents?: number | null;
  visible_kiosco?: boolean | number | string | null;
  visible_tienda?: boolean | number | string | null;
  expiration_date?: string | null;
}

export interface CatalogImportExistingProduct {
  id: string;
  name: string;
  price_cents: number;
  stock: number;
  min_stock?: number | null;
  unit?: string | null;
  category?: string | null;
  barcode?: string | null;
  image_url?: string | null;
  last_cost_cents?: number | null;
  allow_fractional?: boolean | number | null;
  en_oferta?: boolean | number | null;
  precio_oferta_cents?: number | null;
  visible_kiosco?: boolean | number | null;
  visible_tienda?: boolean | number | null;
  expiration_date?: string | null;
}

export interface CatalogImportNormalizedItem {
  name: string;
  category: string;
  price_cents: number;
  last_cost_cents: number | null;
  stock: number;
  min_stock: number;
  unit: string;
  barcode: string | null;
  image_url: string | null;
  allow_fractional: boolean;
  en_oferta: boolean;
  precio_oferta_cents: number | null;
  visible_kiosco: boolean;
  visible_tienda: boolean;
  expiration_date: string | null;
}

export interface CatalogImportPreviewRow {
  rowNumber: number;
  action: 'create' | 'update' | 'skip' | 'error';
  matchBy?: 'barcode' | 'name' | null;
  existingProductId?: string;
  existingProductName?: string;
  old_price_cents?: number;
  new_price_cents?: number;
  price_delta_cents?: number;
  old_stock?: number;
  new_stock?: number;
  stock_delta?: number;
  normalized?: CatalogImportNormalizedItem;
  errors: string[];
  warnings: string[];
  skipReason?: string;
  rawName: string;
  rawBarcode?: string;
}

export interface CatalogImportPreviewSummary {
  totalRows: number;
  createCount: number;
  updateCount: number;
  skipCount: number;
  errorCount: number;
  warningCount: number;
  priceIncreaseCount: number;
  priceDecreaseCount: number;
  actionableCount: number;
}

export interface CatalogImportPlan {
  rows: CatalogImportPreviewRow[];
  summary: CatalogImportPreviewSummary;
}

export interface CatalogBulkImportPayload {
  items: CatalogImportRowInput[];
  update_mode?: CatalogImportUpdateMode;
  stock_mode?: CatalogImportStockMode;
  price_adjustment_percent?: number;
  source?: CatalogImportSource;
  reason?: string;
  skip_invalid?: boolean;
}

export interface CatalogBulkImportResult {
  created_count: number;
  updated_count: number;
  skipped_count: number;
  error_count: number;
  price_changes_count: number;
  kardex_entries_count: number;
  created_ids: string[];
  updated_ids: string[];
  errors: Array<{ rowNumber: number; name: string; errors: string[] }>;
}

export interface ParsedCatalogCsvResult {
  rows: CatalogImportRowInput[];
  delimiter: ',' | ';' | '\t';
  detectedHeaders: string[];
  error?: string;
}

export interface CatalogImportPlanOptions {
  updateMode?: CatalogImportUpdateMode;
  stockMode?: CatalogImportStockMode;
  priceAdjustmentPercent?: number;
}

const VALID_UNITS = new Set([
  'unidad',
  'libra',
  'kilo',
  'gramo',
  'litro',
  'paquete',
  'cubeta',
  'bolsa',
  'botella',
  'caja',
  'atado',
]);

const HEADER_ALIASES: Record<string, keyof CatalogImportRowInput> = {
  nombre: 'name',
  producto: 'name',
  articulo: 'name',
  descripcion: 'name',
  name: 'name',
  product: 'name',
  categoria: 'category',
  pasillo: 'category',
  departamento: 'category',
  category: 'category',
  precio: 'price_pesos',
  precio_cop: 'price_pesos',
  precio_venta: 'price_pesos',
  precio_venta_cop: 'price_pesos',
  pvp: 'price_pesos',
  price: 'price_pesos',
  price_pesos: 'price_pesos',
  costo: 'cost_pesos',
  costo_cop: 'cost_pesos',
  ultimo_costo: 'cost_pesos',
  cost: 'cost_pesos',
  cost_pesos: 'cost_pesos',
  last_cost: 'cost_pesos',
  stock: 'stock',
  cantidad: 'stock',
  existencias: 'stock',
  inventario: 'stock',
  stock_actual: 'stock',
  stock_minimo: 'min_stock',
  min_stock: 'min_stock',
  minimo: 'min_stock',
  unidad: 'unit',
  unit: 'unit',
  presentacion: 'unit',
  medida: 'unit',
  codigo_barras: 'barcode',
  codigo_de_barras: 'barcode',
  codigo: 'barcode',
  barcode: 'barcode',
  ean: 'barcode',
  ean13: 'barcode',
  sku: 'barcode',
  granel: 'allow_fractional',
  venta_granel: 'allow_fractional',
  fraccionado: 'allow_fractional',
  allow_fractional: 'allow_fractional',
  en_oferta: 'en_oferta',
  oferta: 'en_oferta',
  precio_oferta: 'offer_price_pesos',
  precio_oferta_cop: 'offer_price_pesos',
  offer_price: 'offer_price_pesos',
  visible_kiosco: 'visible_kiosco',
  kiosco: 'visible_kiosco',
  visible_tienda: 'visible_tienda',
  tienda: 'visible_tienda',
  web: 'visible_tienda',
  vencimiento: 'expiration_date',
  fecha_vencimiento: 'expiration_date',
  expiration_date: 'expiration_date',
  imagen: 'image_url',
  image_url: 'image_url',
};

/**
 * Normaliza un texto para comparación tolerante a tildes, mayúsculas y espacios repetidos.
 */
export function normalizeCatalogKey(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function stripFormulaPrefix(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("'") && trimmed.length > 1) {
    const next = trimmed.slice(1);
    if (['=', '+', '-', '@'].some((ch) => next.startsWith(ch))) {
      return next.trim();
    }
    return next.trim();
  }
  return trimmed;
}

/**
 * Parsea montos en pesos colombianos desde formatos como "4.500", "$ 18.500", "4,500", "'4500" o 4500.
 */
export function parseCopPesosInput(raw: unknown): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > 500_000_000) return null;
    return Math.round(raw);
  }

  let text = stripFormulaPrefix(String(raw));
  if (!text) return null;
  text = text.replace(/cop/gi, '').replace(/\$/g, '').replace(/\s+/g, '');
  if (!text || text.startsWith('-')) return null;
  if (text.startsWith('+')) text = text.slice(1);
  if (!text) return null;

  // Formato colombiano con separadores de miles por punto (ej: 4.500 o 1.250.000)
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    const parsed = Number(text.replace(/\./g, ''));
    return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 500_000_000 ? parsed : null;
  }

  // Formato US con separadores de miles por coma (ej: 4,500 o 1,250,000)
  if (/^\d{1,3}(,\d{3})+$/.test(text)) {
    const parsed = Number(text.replace(/,/g, ''));
    return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 500_000_000 ? parsed : null;
  }

  // Formato mixto con miles y decimales (ej: 4.500,00 o 4,500.00)
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text)) {
    const normalized = text.replace(/\./g, '').replace(',', '.');
    const parsed = Math.round(Number(normalized));
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 500_000_000 ? parsed : null;
  }
  if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(text)) {
    const normalized = text.replace(/,/g, '');
    const parsed = Math.round(Number(normalized));
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 500_000_000 ? parsed : null;
  }

  // Entero o decimal simple
  const simple = text.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(simple)) return null;
  const parsed = Math.round(Number(simple));
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500_000_000) return null;
  return parsed;
}

/**
 * Interpreta booleanos escritos en español/inglés ("sí", "si", "true", "1", "x" vs "no", "false", "0").
 */
export function parseFlexibleBoolean(raw: unknown, defaultValue: boolean): boolean {
  if (raw === undefined || raw === null) return defaultValue;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;

  const norm = normalizeCatalogKey(stripFormulaPrefix(String(raw)));
  if (!norm) return defaultValue;
  if (['1', 'si', 's', 'yes', 'y', 'true', 'x', 'activo', 'habilitado'].includes(norm)) {
    return true;
  }
  if (['0', 'no', 'n', 'false', 'inactivo', 'deshabilitado'].includes(norm)) {
    return false;
  }
  return defaultValue;
}

/**
 * Normaliza variantes frecuentes de unidades de medida colombianas.
 */
export function normalizeImportUnit(raw: unknown): string {
  const norm = normalizeCatalogKey(String(raw || ''));
  if (!norm) return 'unidad';
  if (['lb', 'lbs', 'libra', 'libras'].includes(norm)) return 'libra';
  if (['kg', 'kgs', 'kilo', 'kilos', 'kilogramo', 'kilogramos'].includes(norm)) return 'kilo';
  if (['g', 'gr', 'grs', 'gramo', 'gramos'].includes(norm)) return 'gramo';
  if (['l', 'lt', 'lts', 'litro', 'litros'].includes(norm)) return 'litro';
  if (['paq', 'paquete', 'paquetes', 'pqt'].includes(norm)) return 'paquete';
  if (['cubeta', 'cubetas', 'carton'].includes(norm)) return 'cubeta';
  if (['bolsa', 'bolsas'].includes(norm)) return 'bolsa';
  if (['botella', 'botellas'].includes(norm)) return 'botella';
  if (['caja', 'cajas'].includes(norm)) return 'caja';
  if (['atado', 'atados', 'manojo'].includes(norm)) return 'atado';
  if (['ud', 'uds', 'und', 'unds', 'unidad', 'unidades', 'pza', 'pieza'].includes(norm)) {
    return 'unidad';
  }
  return VALID_UNITS.has(norm) ? norm : 'unidad';
}

/**
 * Valida fechas de vencimiento en formato YYYY-MM-DD (o vacío -> null).
 */
export function normalizeImportExpirationDate(raw: unknown): string | null | 'INVALID' {
  if (raw === undefined || raw === null) return null;
  const text = stripFormulaPrefix(String(raw));
  if (!text) return null;
  const isoDay = text.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) return 'INVALID';
  const [year, month, day] = isoDay.split('-').map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return 'INVALID';
  }
  return isoDay;
}

/**
 * Aplica un ajuste porcentual de precio en lote redondeando al múltiplo COP más cercano ($50 por defecto).
 */
export function applyBatchPriceAdjustmentCents(
  priceCents: number,
  percent: number,
  roundStepPesos = 50,
): number {
  const safeCents = Math.max(0, Math.round(Number(priceCents) || 0));
  const safePercent = Number(percent);
  if (!Number.isFinite(safePercent) || Math.abs(safePercent) < 1e-6) {
    return safeCents;
  }
  const stepPesos = Math.max(1, Math.round(roundStepPesos));
  const pesos = safeCents / 100;
  const adjustedPesos = pesos * (1 + safePercent / 100);
  const roundedPesos = Math.max(100, Math.round(adjustedPesos / stepPesos) * stepPesos);
  return roundedPesos * 100;
}

function detectCsvDelimiter(headerLine: string): ',' | ';' | '\t' {
  const counts: Record<',' | ';' | '\t', number> = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      if (inQuotes && headerLine[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && (ch === ',' || ch === ';' || ch === '\t')) {
      counts[ch]++;
    }
  }
  if (counts['\t'] > counts[';'] && counts['\t'] > counts[',']) return '\t';
  if (counts[';'] >= counts[','] && counts[';'] > 0) return ';';
  return ',';
}

function splitCsvLines(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    if (ch === delimiter) {
      currentRow.push(currentCell);
      currentCell = '';
      continue;
    }

    if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      continue;
    }

    if (ch === '\n') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      continue;
    }

    currentCell += ch;
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows;
}

function mapHeaderToField(header: string): keyof CatalogImportRowInput | null {
  const clean = normalizeCatalogKey(stripFormulaPrefix(header))
    .replace(/\([^)]*\)/g, '')
    .replace(/[\s-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  if (HEADER_ALIASES[clean]) return HEADER_ALIASES[clean];
  const noUnderscores = clean.replace(/_/g, '');
  for (const [alias, field] of Object.entries(HEADER_ALIASES)) {
    if (alias.replace(/_/g, '') === noUnderscores) {
      return field;
    }
  }
  return null;
}

/**
 * Parsea texto CSV/TSV (con soporte de BOM UTF-8, punto y coma de Excel en español, coma o tabulaciones)
 * a filas normalizadas listas para vista previa e importación.
 */
export function parseCatalogCsvText(rawText: string): ParsedCatalogCsvResult {
  const cleaned = String(rawText || '').replace(/^\uFEFF/, '');
  const trimmed = cleaned.trim();
  if (!trimmed) {
    return {
      rows: [],
      delimiter: ';',
      detectedHeaders: [],
      error: 'El archivo o texto está vacío. Pega filas desde Excel o carga un archivo CSV.',
    };
  }

  const firstLine = trimmed.split(/\r?\n/)[0] || '';
  const delimiter = detectCsvDelimiter(firstLine);
  const matrix = splitCsvLines(trimmed, delimiter).filter((cells) =>
    cells.some((c) => c.trim().length > 0),
  );

  if (matrix.length < 2) {
    return {
      rows: [],
      delimiter,
      detectedHeaders: matrix[0] || [],
      error: 'Se necesita una fila de encabezados y al menos una fila de producto.',
    };
  }

  const rawHeaders = matrix[0].map((h) => h.trim());
  const mappedFields = rawHeaders.map(mapHeaderToField);
  const detectedHeaders = mappedFields.filter((f): f is keyof CatalogImportRowInput => f !== null);

  if (!detectedHeaders.includes('name') && !detectedHeaders.includes('barcode')) {
    return {
      rows: [],
      delimiter,
      detectedHeaders: rawHeaders,
      error:
        'No se detectó columna de "Nombre" o "Código de Barras". Descarga la plantilla CSV para ver el formato.',
    };
  }

  const rows: CatalogImportRowInput[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    const rowObj: CatalogImportRowInput = {
      rowNumber: i + 1,
    };

    for (let col = 0; col < mappedFields.length; col++) {
      const field = mappedFields[col];
      if (!field) continue;
      const cellValue = stripFormulaPrefix(cells[col] ?? '');
      if (cellValue === '') continue;
      (rowObj as Record<string, unknown>)[field] = cellValue;
    }

    rows.push(rowObj);
  }

  return {
    rows,
    delimiter,
    detectedHeaders,
  };
}

function parseFlexibleNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const text = stripFormulaPrefix(String(raw)).replace(',', '.');
  if (!text) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function isEmptyValue(raw: unknown): boolean {
  if (raw === undefined || raw === null) return true;
  if (typeof raw === 'string' && raw.trim() === '') return true;
  return false;
}

/**
 * Valida, cruza contra el catálogo existente y construye el plan exacto de creación,
 * actualización, omisión o error antes de persistir en Cloudflare D1.
 */
export function validateAndPlanCatalogImport(
  rows: CatalogImportRowInput[],
  existingProducts: CatalogImportExistingProduct[],
  options: CatalogImportPlanOptions = {},
): CatalogImportPlan {
  const updateMode: CatalogImportUpdateMode = options.updateMode || 'upsert';
  const stockMode: CatalogImportStockMode = options.stockMode || 'keep_existing';
  const adjustmentPercent = Number(options.priceAdjustmentPercent || 0);

  const existingByBarcode = new Map<string, CatalogImportExistingProduct>();
  const existingByName = new Map<string, CatalogImportExistingProduct>();

  for (const prod of existingProducts) {
    const barcodeKey = String(prod.barcode || '').trim();
    if (barcodeKey && !existingByBarcode.has(barcodeKey)) {
      existingByBarcode.set(barcodeKey, prod);
    }
    const nameKey = normalizeCatalogKey(prod.name);
    if (nameKey && !existingByName.has(nameKey)) {
      existingByName.set(nameKey, prod);
    }
  }

  const seenBarcodes = new Set<string>();
  const seenNames = new Set<string>();
  const previewRows: CatalogImportPreviewRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    const rowNumber = raw.rowNumber ?? i + 1;
    const rawName = stripFormulaPrefix(String(raw.name || ''));
    const rawBarcode = stripFormulaPrefix(String(raw.barcode || ''));

    const errors: string[] = [];
    const warnings: string[] = [];

    if (i >= MAX_CATALOG_IMPORT_ROWS) {
      errors.push(`Supera el límite máximo de ${MAX_CATALOG_IMPORT_ROWS} filas por lote.`);
      previewRows.push({
        rowNumber,
        action: 'error',
        errors,
        warnings,
        rawName,
        rawBarcode: rawBarcode || undefined,
      });
      continue;
    }

    // Buscar coincidencia: primero por código de barras, luego por nombre normalizado
    let match: CatalogImportExistingProduct | undefined;
    let matchBy: 'barcode' | 'name' | null = null;
    if (rawBarcode && existingByBarcode.has(rawBarcode)) {
      match = existingByBarcode.get(rawBarcode);
      matchBy = 'barcode';
    } else if (rawName && existingByName.has(normalizeCatalogKey(rawName))) {
      match = existingByName.get(normalizeCatalogKey(rawName));
      matchBy = 'name';
    }

    const effectiveName = rawName || (updateMode === 'prices_only' && match ? match.name : '');
    if (!effectiveName) {
      errors.push('El nombre del producto es obligatorio.');
    }

    // Detección de duplicados dentro del mismo lote
    const nameKey = normalizeCatalogKey(effectiveName);
    if (rawBarcode) {
      if (seenBarcodes.has(rawBarcode)) {
        errors.push(`Fila duplicada en el archivo (código ${rawBarcode}).`);
      }
      seenBarcodes.add(rawBarcode);
    }
    if (nameKey) {
      if (seenNames.has(nameKey)) {
        errors.push(`Fila duplicada en el archivo (${effectiveName}).`);
      }
      seenNames.add(nameKey);
    }

    // Si el modo no permite continuar con este registro, resolver skip temprano cuando no hay error de formato
    if (errors.length === 0 && updateMode === 'create_only' && match) {
      previewRows.push({
        rowNumber,
        action: 'skip',
        matchBy,
        existingProductId: match.id,
        existingProductName: match.name,
        old_price_cents: match.price_cents,
        old_stock: roundQuantity(match.stock, true),
        errors: [],
        warnings: [],
        skipReason: 'Ya existe en tu catálogo',
        rawName: effectiveName,
        rawBarcode: rawBarcode || undefined,
      });
      continue;
    }

    if (errors.length === 0 && updateMode === 'prices_only' && !match) {
      previewRows.push({
        rowNumber,
        action: 'skip',
        matchBy: null,
        errors: [],
        warnings: [],
        skipReason: 'No existe en catálogo (modo solo precios)',
        rawName: effectiveName,
        rawBarcode: rawBarcode || undefined,
      });
      continue;
    }

    // Precio de venta (prioridad a price_cents si viene explícito desde UI/JSON; si no, price_pesos)
    let basePriceCents: number | null = null;
    if (typeof raw.price_cents === 'number' && Number.isFinite(raw.price_cents)) {
      basePriceCents = raw.price_cents > 0 ? Math.round(raw.price_cents) : null;
    } else if (!isEmptyValue(raw.price_pesos)) {
      const pesos = parseCopPesosInput(raw.price_pesos);
      basePriceCents = pesos !== null && pesos > 0 ? pesos * 100 : null;
    } else if (updateMode === 'prices_only' && match && Math.abs(adjustmentPercent) >= 1e-6) {
      // En modo solo precios, si no trae columna precio pero sí % de ajuste, se ajusta sobre el precio actual
      basePriceCents = match.price_cents;
    }

    if (basePriceCents === null || basePriceCents <= 0) {
      errors.push('El precio de venta en pesos COP debe ser mayor a $0.');
    }

    const finalPriceCents =
      basePriceCents !== null && basePriceCents > 0
        ? applyBatchPriceAdjustmentCents(basePriceCents, adjustmentPercent)
        : 0;

    // Costo (opcional)
    let resolvedCostCents: number | null = null;
    let hasExplicitCost = false;
    if (typeof raw.last_cost_cents === 'number' && Number.isFinite(raw.last_cost_cents)) {
      hasExplicitCost = true;
      if (raw.last_cost_cents < 0) {
        errors.push('El costo unitario no puede ser negativo.');
      } else {
        resolvedCostCents = Math.round(raw.last_cost_cents);
      }
    } else if (!isEmptyValue(raw.cost_pesos)) {
      hasExplicitCost = true;
      const costPesos = parseCopPesosInput(raw.cost_pesos);
      if (costPesos === null) {
        errors.push('Costo unitario COP inválido.');
      } else {
        resolvedCostCents = costPesos * 100;
      }
    }

    // Unidad y granel
    const resolvedUnit =
      updateMode === 'prices_only' && match
        ? match.unit || 'unidad'
        : normalizeImportUnit(raw.unit ?? match?.unit);

    const hasExplicitFractional = !isEmptyValue(raw.allow_fractional);
    const resolvedAllowFractional =
      updateMode === 'prices_only' && match
        ? isFractionalProduct({ allow_fractional: match.allow_fractional ?? undefined })
        : hasExplicitFractional
          ? parseFlexibleBoolean(raw.allow_fractional, false)
          : match
            ? isFractionalProduct({ allow_fractional: match.allow_fractional ?? undefined })
            : isWeighableUnit(resolvedUnit);

    // Stock
    const hasExplicitStock = !isEmptyValue(raw.stock);
    let parsedInputStock: number | null = null;
    if (hasExplicitStock && updateMode !== 'prices_only') {
      const numericStock = parseFlexibleNumber(raw.stock);
      if (numericStock === null || numericStock < 0 || numericStock > 100_000) {
        errors.push('El stock debe ser un número mayor o igual a 0.');
      } else if (!resolvedAllowFractional && Math.abs(numericStock - Math.round(numericStock)) >= 1e-6) {
        errors.push('Este producto no está marcado a granel; el stock debe ser entero.');
      } else {
        parsedInputStock = roundQuantity(numericStock, resolvedAllowFractional);
      }
    }

    // Stock mínimo
    let resolvedMinStock = match?.min_stock ?? 5;
    if (!isEmptyValue(raw.min_stock) && updateMode !== 'prices_only') {
      const parsedMin = parseFlexibleNumber(raw.min_stock);
      if (parsedMin === null || parsedMin < 0 || parsedMin > 10_000) {
        errors.push('El stock mínimo debe ser un número entre 0 y 10.000.');
      } else {
        resolvedMinStock = Math.round(parsedMin);
      }
    }

    // Oferta
    const hasOfferFlag = !isEmptyValue(raw.en_oferta);
    const hasOfferPrice =
      typeof raw.precio_oferta_cents === 'number' || !isEmptyValue(raw.offer_price_pesos);

    let resolvedOfferPriceCents: number | null = null;
    if (typeof raw.precio_oferta_cents === 'number' && Number.isFinite(raw.precio_oferta_cents)) {
      resolvedOfferPriceCents = Math.round(raw.precio_oferta_cents);
    } else if (!isEmptyValue(raw.offer_price_pesos)) {
      const offerPesos = parseCopPesosInput(raw.offer_price_pesos);
      if (offerPesos === null || offerPesos <= 0) {
        errors.push('El precio de oferta en COP es inválido.');
      } else {
        resolvedOfferPriceCents = offerPesos * 100;
      }
    }

    let resolvedEnOferta = match ? Boolean(match.en_oferta) : false;
    if (hasOfferFlag) {
      resolvedEnOferta = parseFlexibleBoolean(raw.en_oferta, false);
    } else if (resolvedOfferPriceCents !== null && resolvedOfferPriceCents > 0) {
      resolvedEnOferta = true;
    }

    if (!hasOfferPrice && match && resolvedEnOferta && finalPriceCents > 0) {
      // Conservar oferta existente si sigue siendo menor al precio nuevo; si no, desactivarla con advertencia
      if (match.precio_oferta_cents && match.precio_oferta_cents < finalPriceCents) {
        resolvedOfferPriceCents = match.precio_oferta_cents;
      } else {
        resolvedEnOferta = false;
        resolvedOfferPriceCents = null;
        if (match.en_oferta) {
          warnings.push('Se desactivó la oferta previa porque era mayor o igual al nuevo precio.');
        }
      }
    }

    if (resolvedEnOferta) {
      if (!resolvedOfferPriceCents || resolvedOfferPriceCents <= 0) {
        errors.push('Si el producto está en oferta, debes indicar un precio de oferta mayor a $0.');
      } else if (finalPriceCents > 0 && resolvedOfferPriceCents >= finalPriceCents) {
        errors.push('El precio de oferta debe ser menor al precio de venta regular.');
      }
    } else if (!hasOfferFlag && !hasOfferPrice && !match) {
      resolvedOfferPriceCents = null;
    } else if (hasOfferFlag && !resolvedEnOferta) {
      resolvedOfferPriceCents = null;
    }

    // Vencimiento
    let resolvedExpDate: string | null = match?.expiration_date ?? null;
    if (!isEmptyValue(raw.expiration_date) && updateMode !== 'prices_only') {
      const normalizedExp = normalizeImportExpirationDate(raw.expiration_date);
      if (normalizedExp === 'INVALID') {
        errors.push('Fecha de vencimiento inválida. Usa formato YYYY-MM-DD.');
      } else {
        resolvedExpDate = normalizedExp;
      }
    }

    if (errors.length > 0) {
      previewRows.push({
        rowNumber,
        action: 'error',
        matchBy,
        existingProductId: match?.id,
        existingProductName: match?.name,
        old_price_cents: match?.price_cents,
        new_price_cents: finalPriceCents > 0 ? finalPriceCents : undefined,
        errors,
        warnings,
        rawName: effectiveName,
        rawBarcode: rawBarcode || undefined,
      });
      continue;
    }

    // Advertencias de rentabilidad (no bloquean importación)
    const effectiveCostForMargin = hasExplicitCost
      ? resolvedCostCents
      : (match?.last_cost_cents ?? null);
    if (effectiveCostForMargin !== null && effectiveCostForMargin > 0) {
      if (effectiveCostForMargin >= finalPriceCents) {
        warnings.push('Costo mayor o igual al precio de venta.');
      } else if ((finalPriceCents - effectiveCostForMargin) / finalPriceCents < 0.1) {
        warnings.push('Margen estimado menor al 10%.');
      }
    }

    const oldStock = match ? roundQuantity(match.stock, true) : 0;
    let nextStock = 0;
    if (!match) {
      nextStock = parsedInputStock ?? 0;
    } else if (updateMode === 'prices_only' || stockMode === 'keep_existing') {
      nextStock = oldStock;
    } else if (stockMode === 'replace') {
      nextStock = parsedInputStock !== null ? parsedInputStock : oldStock;
    } else if (stockMode === 'add') {
      nextStock = roundQuantity(oldStock + (parsedInputStock ?? 0), resolvedAllowFractional);
    }

    const resolvedCategory =
      updateMode === 'prices_only' && match
        ? match.category || 'Granos y Despensa'
        : stripFormulaPrefix(String(raw.category || '')) || match?.category || 'Granos y Despensa';

    const resolvedImageUrl =
      stripFormulaPrefix(String(raw.image_url || '')) || match?.image_url || null;

    const resolvedVisibleKiosco =
      updateMode === 'prices_only' && match
        ? match.visible_kiosco !== undefined
          ? Boolean(match.visible_kiosco)
          : true
        : parseFlexibleBoolean(
            raw.visible_kiosco,
            match?.visible_kiosco !== undefined ? Boolean(match.visible_kiosco) : true,
          );

    const resolvedVisibleTienda =
      updateMode === 'prices_only' && match
        ? match.visible_tienda !== undefined
          ? Boolean(match.visible_tienda)
          : true
        : parseFlexibleBoolean(
            raw.visible_tienda,
            match?.visible_tienda !== undefined ? Boolean(match.visible_tienda) : true,
          );

    const normalized: CatalogImportNormalizedItem = {
      name: effectiveName,
      category: resolvedCategory,
      price_cents: finalPriceCents,
      last_cost_cents: hasExplicitCost ? resolvedCostCents : (match?.last_cost_cents ?? null),
      stock: nextStock,
      min_stock: resolvedMinStock,
      unit: resolvedUnit,
      barcode: rawBarcode || match?.barcode || null,
      image_url: resolvedImageUrl,
      allow_fractional: resolvedAllowFractional,
      en_oferta: resolvedEnOferta,
      precio_oferta_cents: resolvedEnOferta ? resolvedOfferPriceCents : null,
      visible_kiosco: resolvedVisibleKiosco,
      visible_tienda: resolvedVisibleTienda,
      expiration_date: resolvedExpDate,
    };

    const action: 'create' | 'update' = match ? 'update' : 'create';
    const priceDeltaCents = match ? finalPriceCents - match.price_cents : 0;
    const stockDelta = match ? roundQuantity(nextStock - oldStock, true) : nextStock;

    previewRows.push({
      rowNumber,
      action,
      matchBy,
      existingProductId: match?.id,
      existingProductName: match?.name,
      old_price_cents: match?.price_cents,
      new_price_cents: finalPriceCents,
      price_delta_cents: priceDeltaCents,
      old_stock: match ? oldStock : 0,
      new_stock: nextStock,
      stock_delta: stockDelta,
      normalized,
      errors: [],
      warnings,
      rawName: effectiveName,
      rawBarcode: normalized.barcode || undefined,
    });
  }

  let createCount = 0;
  let updateCount = 0;
  let skipCount = 0;
  let errorCount = 0;
  let warningCount = 0;
  let priceIncreaseCount = 0;
  let priceDecreaseCount = 0;

  for (const row of previewRows) {
    if (row.action === 'create') createCount++;
    else if (row.action === 'update') {
      updateCount++;
      if ((row.price_delta_cents || 0) > 0) priceIncreaseCount++;
      else if ((row.price_delta_cents || 0) < 0) priceDecreaseCount++;
    } else if (row.action === 'skip') skipCount++;
    else if (row.action === 'error') errorCount++;

    if (row.warnings.length > 0) warningCount++;
  }

  return {
    rows: previewRows,
    summary: {
      totalRows: previewRows.length,
      createCount,
      updateCount,
      skipCount,
      errorCount,
      warningCount,
      priceIncreaseCount,
      priceDecreaseCount,
      actionableCount: createCount + updateCount,
    },
  };
}
