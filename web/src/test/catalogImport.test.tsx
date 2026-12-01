import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../firebase/db';
import {
  applyBatchPriceAdjustmentCents,
  parseCatalogCsvText,
  parseCopPesosInput,
  validateAndPlanCatalogImport,
} from '../utils/catalogImport';
import { buildCatalogCsvContent } from '../utils/csvExporter';
import { COLOMBIAN_PRODUCT_CATALOG } from '../data/colombianCatalog';

const productServiceMock = vi.hoisted(() => ({
  bulkImportProducts: vi.fn(),
}));

vi.mock('../services/productService', () => ({
  bulkImportProducts: productServiceMock.bulkImportProducts,
}));

import { CatalogBulkImportModal } from '../components/CatalogBulkImportModal';
import { ColombianBasketWizardModal } from '../components/ColombianBasketWizardModal';

const EXISTING_PRODUCTS: Product[] = [
  {
    id: 'p-leche',
    name: 'Leche Entera Alquería 1L',
    price_cents: 450000,
    last_cost_cents: 340000,
    stock: 15,
    min_stock: 5,
    unit: 'litro',
    category: 'Lácteos y Huevos',
    barcode: '7702177001234',
    visible_kiosco: true,
    visible_tienda: true,
  },
  {
    id: 'p-arroz',
    name: 'Arroz Diana 500g (1 Libra)',
    price_cents: 280000,
    last_cost_cents: 210000,
    stock: 20,
    min_stock: 6,
    unit: 'libra',
    category: 'Granos y Abarrotes',
    barcode: '7702001012345',
    visible_kiosco: true,
    visible_tienda: true,
  },
];

describe('catalogImport engine & CSV utilities', () => {
  it('parsea formatos de pesos COP colombianos y elimina prefijos de fórmula', () => {
    expect(parseCopPesosInput('4500')).toBe(4500);
    expect(parseCopPesosInput('$ 4.500')).toBe(4500);
    expect(parseCopPesosInput('COP 18.500')).toBe(18500);
    expect(parseCopPesosInput("'+4,500")).toBe(4500);
    expect(parseCopPesosInput('-500')).toBeNull();
    expect(parseCopPesosInput('abc')).toBeNull();
  });

  it('parsea CSV con punto y coma, BOM UTF-8, comillas y alias en español', () => {
    const csv = `\uFEFFNombre;Pasillo;Precio (COP);Costo;Cantidad;Unidad;EAN;Granel;En Oferta;Precio Oferta
"Leche Entera Alquería 1L";Lácteos y Huevos;$ 4.800;3.500;10;lt;7702177001234;NO;SI;4.500
Papa Capira Lavada 1kg;Frutas y Verduras;3200;2100;12.5;kg;7702010006019;SI;NO;`;

    const parsed = parseCatalogCsvText(csv);
    expect(parsed.error).toBeUndefined();
    expect(parsed.delimiter).toBe(';');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].name).toBe('Leche Entera Alquería 1L');
    expect(parsed.rows[0].price_pesos).toBe('$ 4.800');
    expect(parsed.rows[1].allow_fractional).toBe('SI');
    expect(parsed.rows[1].stock).toBe('12.5');
  });

  it('soporta round-trip de exportCatalogToCSV -> parseCatalogCsvText -> validateAndPlanCatalogImport', () => {
    const csv = buildCatalogCsvContent(EXISTING_PRODUCTS);
    const parsed = parseCatalogCsvText(csv);
    expect(parsed.error).toBeUndefined();
    expect(parsed.rows).toHaveLength(2);

    const plan = validateAndPlanCatalogImport(parsed.rows, EXISTING_PRODUCTS, {
      updateMode: 'prices_only',
      priceAdjustmentPercent: 10,
    });
    expect(plan.summary.updateCount).toBe(2);
    expect(plan.summary.errorCount).toBe(0);
    // $4.500 + 10% = $4.950
    expect(plan.rows[0].new_price_cents).toBe(495000);
    expect(plan.rows[0].old_stock).toBe(15);
    expect(plan.rows[0].new_stock).toBe(15);
  });

  it('detecta duplicados, errores de validación y aplica modos create_only / upsert / add stock', () => {
    const rows = [
      { rowNumber: 2, name: 'Arroz Diana 500g (1 Libra)', price_pesos: '3000', stock: '5', barcode: '7702001012345' },
      { rowNumber: 3, name: 'Arroz Diana 500g (1 Libra)', price_pesos: '3100', stock: '2', barcode: '7702001012345' },
      { rowNumber: 4, name: 'Yuca Fresca', price_pesos: '0', stock: '10', unit: 'kilo' },
      { rowNumber: 5, name: 'Café Sello Rojo 500g', price_pesos: '14800', stock: '12', unit: 'libra' },
    ];

    const upsertPlan = validateAndPlanCatalogImport(rows, EXISTING_PRODUCTS, {
      updateMode: 'upsert',
      stockMode: 'add',
    });
    expect(upsertPlan.summary.updateCount).toBe(1);
    expect(upsertPlan.summary.createCount).toBe(1);
    expect(upsertPlan.summary.errorCount).toBe(2);
    expect(upsertPlan.rows[0].new_stock).toBe(25);

    const createOnlyPlan = validateAndPlanCatalogImport([rows[0], rows[3]], EXISTING_PRODUCTS, {
      updateMode: 'create_only',
    });
    expect(createOnlyPlan.summary.skipCount).toBe(1);
    expect(createOnlyPlan.summary.createCount).toBe(1);
  });

  it('redondea ajustes de precio en lote al múltiplo de $50 COP', () => {
    expect(applyBatchPriceAdjustmentCents(420000, 5)).toBe(440000);
    expect(applyBatchPriceAdjustmentCents(450000, -5)).toBe(430000);
  });
});

describe('CatalogBulkImportModal & ColombianBasketWizardModal', () => {
  beforeEach(() => {
    productServiceMock.bulkImportProducts.mockReset().mockResolvedValue({
      created_count: 1,
      updated_count: 1,
      skipped_count: 0,
      error_count: 0,
      price_changes_count: 1,
      kardex_entries_count: 1,
      created_ids: ['prod-new-1'],
      updated_ids: ['p-leche'],
      errors: [],
    });
  });

  it('muestra vista previa de diferencias de precio y envía el lote en CatalogBulkImportModal', async () => {
    const user = userEvent.setup();
    render(
      <CatalogBulkImportModal
        isOpen={true}
        onClose={vi.fn()}
        existingProducts={EXISTING_PRODUCTS}
      />,
    );

    const textarea = screen.getByLabelText(/Pega aquí tu tabla desde Excel/i);
    await user.type(
      textarea,
      'Nombre;Precio;Stock;Unidad\nLeche Entera Alquería 1L;4900;10;litro\nTomate Chonto;2500;15;libra',
    );

    expect(screen.getByText('Total: 2')).toBeInTheDocument();
    expect(screen.getByText('Nuevos: 1')).toBeInTheDocument();
    expect(screen.getByText('Actualizaciones: 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Importar 2 producto\(s\)/i }));

    await waitFor(() => {
      expect(productServiceMock.bulkImportProducts).toHaveBeenCalledTimes(1);
    });
    expect(productServiceMock.bulkImportProducts.mock.calls[0][0].items).toHaveLength(2);
    expect(await screen.findByText(/Lote procesado con éxito/i)).toBeInTheDocument();
  });

  it('marca productos existentes en el asistente de Canasta Colombiana y carga los seleccionados', async () => {
    const user = userEvent.setup();
    render(
      <ColombianBasketWizardModal
        isOpen={true}
        onClose={vi.fn()}
        existingProducts={EXISTING_PRODUCTS}
      />,
    );

    const alreadyBadges = screen.getAllByText('Ya en tu catálogo');
    expect(alreadyBadges.length).toBeGreaterThanOrEqual(2);

    const expectedMissing = COLOMBIAN_PRODUCT_CATALOG.length - 2;
    const submitBtn = screen.getByRole('button', {
      name: new RegExp(`Cargar ${expectedMissing} productos`, 'i'),
    });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(productServiceMock.bulkImportProducts).toHaveBeenCalledTimes(1);
    });
    const callArg = productServiceMock.bulkImportProducts.mock.calls[0][0];
    expect(callArg.source).toBe('colombian_basket');
    expect(callArg.items).toHaveLength(expectedMissing);
    expect(await screen.findByText(/Tu catálogo está listo para vender/i)).toBeInTheDocument();
  });
});
