import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  isCompactPhoneViewport,
  loginAsStaffAdmin,
  setupProductionE2EHarness,
} from './productionHarness';

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `No debe existir scroll horizontal (${overflow.scrollWidth} > ${overflow.innerWidth})`
  ).toBeLessThanOrEqual(overflow.innerWidth);
}

async function expectTapTarget(locator: Locator, minHeight = 44) {
  const box = await locator.boundingBox();
  expect(box, 'El control táctil debe estar visible en pantalla').not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(minHeight);
}

async function logoutCurrentUser(page: Page) {
  if (await isCompactPhoneViewport(page)) {
    await page
      .getByRole('navigation', { name: 'Navegación principal' })
      .getByRole('button', { name: 'Más' })
      .click();
    await page
      .getByRole('dialog', { name: 'Más opciones' })
      .getByRole('button', { name: 'Cerrar sesión' })
      .click();
  } else {
    await page
      .getByRole('complementary', { name: 'Menú principal' })
      .getByRole('button', { name: 'Cerrar sesión' })
      .click();
  }
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
}

async function loginAsCashier(page: Page) {
  await page.goto('/#/login');
  await page.getByRole('button', { name: /Entrar como Cajero/i }).click();
  await expect(page).toHaveURL(/#\/create-sale/);
  await expect(page.getByRole('heading', { name: 'Nueva venta', level: 2 })).toBeVisible();
}

async function openTurnoModalFromDashboardOrPos(page: Page) {
  const shiftBtn = page.getByRole('button', { name: /Turno \/ Sangrías|Turno #\d+/i }).first();
  await expectTapTarget(shiftBtn, 44);
  await shiftBtn.click();
  const dialog = page.getByRole('dialog', {
    name: /Turnos de Caja y Sangrías de Seguridad/i,
  });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('Certificación Multi-Dispositivo Fase 8 — Turnos/Sangrías, Cuentas por Pagar, Domicilios y Catálogo Masivo', () => {
  test('P8-1. Turnos de Caja, Sangrías de Seguridad, Arqueo COP con Tirilla Térmica, Bloqueo 409 y RBAC Cajero', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupProductionE2EHarness(page);

    // 1. Cajero abre Turno #1 (Turno Mañana, base $ 150.000) desde POS
    await loginAsCashier(page);
    await expectNoHorizontalOverflow(page);

    const shiftDialog = await openTurnoModalFromDashboardOrPos(page);
    await shiftDialog.getByRole('button', { name: /Turno Mañana/i }).click();
    await shiftDialog.getByRole('button', { name: '$ 150.000' }).click();
    const openShiftBtn = shiftDialog.getByRole('button', { name: /Abrir Turno de Caja/i });
    await expectTapTarget(openShiftBtn, 44);
    await openShiftBtn.click();

    await expect(shiftDialog.getByRole('status')).toContainText(
      'Turno #1 abierto con base de $ 150.000'
    );
    await expect(shiftDialog.getByText('🟢 Turno #1 Abierto')).toBeVisible();

    // 2. Verificar bloqueo HTTP 409 al intentar abrir un segundo turno simultáneo
    const secondShiftStatus = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const res = await fetch('/api/cash-shifts/open', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ initial_cash_cents: 10000000, shift_label: 'tarde' }),
      });
      return res.status;
    });
    expect(secondShiftStatus).toBe(409);

    // 3. Cajero registra Sangría de $ 50.000; NO ve botón anular y API DELETE devuelve 403
    await shiftDialog.getByRole('button', { name: /Sangrías/i }).click();
    await shiftDialog.getByRole('button', { name: /Caja Fuerte \/ Bodega/i }).click();
    await shiftDialog.getByRole('button', { name: '$ 50.000' }).click();
    await shiftDialog
      .getByLabel(/Motivo \/ Concepto/i)
      .fill('Resguardo preventivo billetes de 50 P8');
    await shiftDialog.getByLabel(/Recibido por \/ Custodia/i).fill('Caja fuerte principal');
    await shiftDialog.getByRole('button', { name: /Registrar Sangría de Seguridad/i }).click();

    await expect(shiftDialog.getByRole('status')).toContainText('Sangría registrada: $ 50.000');
    await expect(
      shiftDialog.getByRole('button', {
        name: /Anular sangría Resguardo preventivo billetes de 50 P8/i,
      })
    ).toHaveCount(0);
    await expect(shiftDialog.getByText(/Solo Admin o Gerente puede anular sangrías/i)).toBeVisible();

    const cashierDeleteWithdrawalStatus = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const listRes = await fetch('/api/cash-withdrawals', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = await listRes.json();
      const targetId = Array.isArray(list) && list[0]?.id ? list[0].id : 'none';
      const delRes = await fetch(`/api/cash-withdrawals/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      return delRes.status;
    });
    expect(cashierDeleteWithdrawalStatus).toBe(403);

    await shiftDialog.getByRole('button', { name: 'Listo' }).click();

    // 4. Admin inicia sesión, verifica botón de anular, pasa a Arqueo COP y cierra Cuadrado ($ 0)
    await logoutCurrentUser(page);
    await loginAsStaffAdmin(page);
    await page.goto('/#/create-sale');
    await expectNoHorizontalOverflow(page);

    const adminShiftDialog = await openTurnoModalFromDashboardOrPos(page);
    await adminShiftDialog.getByRole('button', { name: /Sangrías/i }).click();
    const deleteWithdrawalBtn = adminShiftDialog.getByRole('button', {
      name: /Anular sangría Resguardo preventivo billetes de 50 P8/i,
    });
    await expect(deleteWithdrawalBtn).toBeVisible();
    await expectTapTarget(deleteWithdrawalBtn, 44);

    await adminShiftDialog.getByRole('button', { name: /Arqueo y Cerrar Turno/i }).first().click();
    const closingDialog = page.getByRole('dialog', { name: /Arqueo y Cierre de Caja/i });
    await expect(closingDialog).toBeVisible();

    await expect(closingDialog.getByText(/Turno #1/i)).toBeVisible();
    await expect(closingDialog.getByText(/Sangrías Seguridad \(1\)/i)).toBeVisible();
    await expect(closingDialog.getByText('-$ 50.000')).toBeVisible();
    await expect(closingDialog.getByLabel(/Base de Apertura/i)).toHaveAttribute('readonly', '');

    // Esperado: Base $ 150.000 + Ventas $ 50.000 - Sangría $ 50.000 = $ 150.000
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 100.000' }).click();
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 50.000' }).click();
    await expect(closingDialog.getByText(/Cuadrado \(\$ 0\)/i)).toBeVisible();

    await closingDialog.getByRole('button', { name: /Cerrar Caja y Generar Acta/i }).click();
    const savedDialog = page.getByRole('dialog', { name: /Acta de Cierre/i });
    await expect(savedDialog.getByText(/Cierre de Caja Guardado con Éxito/i)).toBeVisible();
    await expect(savedDialog.getByText(/Sangrías de Seguridad retiradas durante el turno/i)).toBeVisible();

    // 5. Tirilla térmica incluye Apertura y Sangrías Caja (-)
    await savedDialog.getByRole('button', { name: /Imprimir Tirilla/i }).click();
    const thermalDialog = page
      .getByRole('dialog')
      .filter({ hasText: /ACTA DE ARQUEO Y CIERRE DE CAJA/i });
    await expect(thermalDialog.getByText(/Apertura:/i)).toBeVisible();
    await expect(thermalDialog.getByText(/Sangrías Caja \(-\):/i)).toBeVisible();
    await thermalDialog.getByRole('button', { name: /Cerrar/i }).first().click();
    await savedDialog.getByRole('button', { name: 'Listo' }).click();

    // 6. Historial muestra Turno #1 Cerrado Cuadrado y candado 409 tras cierre
    const reopenedDialog = await openTurnoModalFromDashboardOrPos(page);
    await reopenedDialog.getByRole('button', { name: /Historial/i }).click();
    await expect(reopenedDialog.getByText('Turno #1', { exact: true })).toBeVisible();
    await expect(reopenedDialog.getByText(/Cerrado Cuadrado/i)).toBeVisible();
    await expect(reopenedDialog.getByText(/Sangrías realizadas \(1\)/i)).toBeVisible();
    await reopenedDialog.getByRole('button', { name: 'Listo' }).click();

    const closedShiftWithdrawalStatus = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const listRes = await fetch('/api/cash-withdrawals', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = await listRes.json();
      const targetId = Array.isArray(list) && list[0]?.id ? list[0].id : 'none';
      const delRes = await fetch(`/api/cash-withdrawals/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      return delRes.status;
    });
    expect(closedShiftWithdrawalStatus).toBe(409);

    // 7. Verificar en #/reports que P&G NO descuenta sangrías como gasto operativo
    await page.goto('/#/reports');
    await expectNoHorizontalOverflow(page);
    const pnlCard = page.getByRole('region', {
      name: 'Estado de Resultados de Utilidad Neta Real',
    });
    await expect(pnlCard).toBeVisible();
    await expect(pnlCard).toContainText('Mermas $ 0 + Gastos $ 0');

    expect(pageErrors).toEqual([]);
  });

  test('P8-2. Cuentas por Pagar a Proveedores, Abonos Caja/Transferencia, Reversión 2-Toques, Arqueo COP, Bloqueo 409 y RBAC Cajero', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 1. Abrir Turno #1 ($ 150.000) para vincular el abono en efectivo al turno abierto
    await page.goto('/#/dashboard');
    await expectNoHorizontalOverflow(page);
    const shiftDialog = await openTurnoModalFromDashboardOrPos(page);
    await shiftDialog.getByRole('button', { name: /Turno Mañana/i }).click();
    await shiftDialog.getByRole('button', { name: '$ 150.000' }).click();
    await shiftDialog.getByRole('button', { name: /Abrir Turno de Caja/i }).click();
    await expect(shiftDialog.getByText('🟢 Turno #1 Abierto')).toBeVisible();
    await shiftDialog.getByRole('button', { name: 'Listo' }).click();

    // 2. Ir a Cuentas por Pagar (#/payables), validar KPIs y crear factura FAC-P8-701 ($ 200.000, +15d)
    await page.goto('/#/payables');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('heading', { name: 'Cuentas por Pagar', level: 2 })).toBeVisible();
    await expect(page.getByText('FAC-BAV-4410')).toBeVisible();
    await expect(page.getByText('FAC-COL-8821')).toBeVisible();
    await expect(page.getByText('$ 980.000')).toBeVisible();

    const newInvoiceBtn = page.getByRole('button', { name: /Nueva Factura a Crédito/i });
    await expectTapTarget(newInvoiceBtn, 44);
    await newInvoiceBtn.click();

    const createDialog = page.getByRole('dialog', {
      name: /Registrar Factura a Crédito de Proveedor/i,
    });
    await expect(createDialog).toBeVisible();
    await createDialog.getByLabel(/Proveedor \/ Distribuidora/i).selectOption('supp-postobon');
    await createDialog.getByLabel(/# Factura o Remisión/i).fill('FAC-P8-701');
    await createDialog.getByLabel(/Valor Total de la Factura \(COP\)/i).fill('200000');
    await createDialog.getByRole('button', { name: '+15 días' }).click();
    await createDialog.getByRole('button', { name: /Guardar Factura/i }).click();

    await expect(page.getByText('FAC-P8-701', { exact: true })).toBeVisible();
    await expect(page.getByText('$ 1.180.000')).toBeVisible();

    // 3. Registrar Abono 1 ($ 80.000 Efectivo de Caja) y Abono 2 ($ 20.000 Transferencia)
    const payBtn1 = page.getByRole('button', { name: 'Abonar factura FAC-P8-701' });
    await expectTapTarget(payBtn1, 44);
    await payBtn1.click();

    const payDialog1 = page.getByRole('dialog', { name: /Registrar Abono · FAC-P8-701/i });
    await payDialog1.getByLabel(/Valor del Abono \(COP\)/i).fill('80000');
    await payDialog1.getByRole('button', { name: /Efectivo de Caja/i }).click();
    await payDialog1.getByLabel(/Comprobante \/ Referencia/i).fill('RC-P8-80');
    await expect(payDialog1.getByText('$ 120.000')).toBeVisible();
    await payDialog1.getByRole('button', { name: /Confirmar Abono/i }).click();
    await expect(page.getByRole('status')).toContainText('Nuevo saldo: $ 120.000');

    await page.getByRole('button', { name: 'Abonar factura FAC-P8-701' }).click();
    const payDialog2 = page.getByRole('dialog', { name: /Registrar Abono · FAC-P8-701/i });
    await payDialog2.getByLabel(/Valor del Abono \(COP\)/i).fill('20000');
    await payDialog2.getByRole('button', { name: /Transferencia Nequi \/ Bancolombia/i }).click();
    await payDialog2.getByLabel(/Comprobante \/ Referencia/i).fill('NEQ-P8-20');
    await expect(payDialog2.locator('span').filter({ hasText: '$ 100.000' })).toBeVisible();
    await payDialog2.getByRole('button', { name: /Confirmar Abono/i }).click();
    await expect(page.getByRole('status')).toContainText('Nuevo saldo: $ 100.000');

    // 4. Detalle de factura: revertir el abono de $ 20.000 en 2 toques y verificar saldo $ 120.000
    await page.getByRole('button', { name: 'Ver detalle de factura FAC-P8-701' }).click();
    const detailDialog = page.getByRole('dialog', { name: /Factura FAC-P8-701/i });
    await expect(detailDialog.getByText(/Ref: RC-P8-80/i)).toBeVisible();
    await expect(detailDialog.getByText(/Ref: NEQ-P8-20/i)).toBeVisible();

    const revert20kBtn = detailDialog.getByRole('button', {
      name: /Anular abono de \$ 20\.000/i,
    });
    await expectTapTarget(revert20kBtn, 44);
    await revert20kBtn.click();
    await detailDialog.getByRole('button', { name: /Confirmar anulación/i }).click();

    await expect(page.getByRole('status')).toContainText('Saldo actualizado: $ 120.000');
    await expect(detailDialog.getByText(/Ref: NEQ-P8-20/i)).toHaveCount(0);
    await detailDialog.getByRole('button', { name: 'Cerrar', exact: true }).first().click();

    // 5. Pestaña Cartera por Proveedor
    await page.getByRole('button', { name: /Cartera por Proveedor/i }).click();
    await expectNoHorizontalOverflow(page);
    await expect(
      page.getByRole('button', { name: /Ver facturas \(Postobón Distribuidora Sur\)/i })
    ).toBeVisible();

    // 6. Dashboard: banner de alerta + CashShiftModal + Arqueo COP descontando -$ 80.000
    await page.goto('/#/dashboard');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByText(/Alertas de Cuentas por Pagar a Proveedores/i)).toBeVisible();

    const checkShiftDialog = await openTurnoModalFromDashboardOrPos(page);
    await expect(checkShiftDialog.getByText(/Abonos Proveedores \(1\)/i)).toBeVisible();
    await expect(checkShiftDialog.getByText('-$ 80.000')).toBeVisible();
    await checkShiftDialog.getByRole('button', { name: /Arqueo y Cerrar Turno/i }).first().click();

    const closingDialog = page.getByRole('dialog', { name: /Arqueo y Cierre de Caja/i });
    await expect(closingDialog).toBeVisible();
    await expect(closingDialog.getByText(/Abonos Proveedores \(1\)/i)).toBeVisible();
    await expect(closingDialog.getByText('-$ 80.000')).toBeVisible();

    // Esperado: Base $ 150.000 + Ventas $ 50.000 - Abono $ 80.000 = $ 120.000
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 100.000' }).click();
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 20.000' }).click();
    await expect(closingDialog.getByText(/Cuadrado \(\$ 0\)/i)).toBeVisible();
    await closingDialog.getByRole('button', { name: /Cerrar Caja y Generar Acta/i }).click();

    const savedDialog = page.getByRole('dialog', { name: /Acta de Cierre/i });
    await expect(savedDialog.getByText(/Cierre de Caja Guardado con Éxito/i)).toBeVisible();
    await savedDialog.getByRole('button', { name: 'Listo' }).click();

    // 7. Candado HTTP 409: no se puede anular el abono en efectivo de un turno ya cerrado
    const lockedPaymentStatus = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const listRes = await fetch('/api/supplier-payables', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = await listRes.json();
      const target = Array.isArray(list)
        ? list.find((p: { invoice_number?: string }) => p.invoice_number === 'FAC-P8-701')
        : null;
      const cashPayment = target?.payments?.find(
        (pay: { reference?: string }) => pay.reference === 'RC-P8-80'
      );
      const delRes = await fetch(
        `/api/supplier-payables/${encodeURIComponent(target.id)}/payments/${encodeURIComponent(cashPayment.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      return delRes.status;
    });
    expect(lockedPaymentStatus).toBe(409);

    // 8. RBAC Cajero: bloqueado en UI (#/payables -> Acceso restringido) y API (403)
    await logoutCurrentUser(page);
    await loginAsCashier(page);

    await page.goto('/#/payables');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();

    const cashierPayablesStatuses = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      const [getRes, postRes] = await Promise.all([
        fetch('/api/supplier-payables', { headers }),
        fetch('/api/supplier-payables', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            supplier_id: 'supp-postobon',
            invoice_number: 'FAC-CAJERO-403',
            total_cents: 5000000,
          }),
        }),
      ]);
      return [getRes.status, postRes.status];
    });
    expect(cashierPayablesStatuses).toEqual([403, 403]);

    expect(pageErrors).toEqual([]);
  });

  test('P8-3. Gestión de Domicilios, Vueltas Contraentrega ($50k), Rastreo Público, Fallido con Sencillo, Liquidación en Arqueo, Bloqueo 409 y RBAC Cajero', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupProductionE2EHarness(page);

    // 1. Vecino 1 (Don Hernán P8) crea domicilio pagando con billete de $ 50.000
    await page.goto('/#/tienda/surtifacil');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SurtiFácil Abastos Central');

    await page.getByRole('button', { name: /AGREGAR/i }).first().click();
    await page.getByRole('button', { name: /Abrir canasta y confirmar pedido/i }).click();
    await page.getByLabel(/Tu Nombre y Apellido \*/i).fill('Don Hernán P8');
    await page.getByLabel(/Dirección de Entrega \*/i).fill('Carrera 76 # 32-10 Apto 101');
    await page.getByRole('button', { name: '$ 50.000', exact: true }).click();
    await expect(page.getByText(/El domiciliario llevará vueltas de: \$ 42\.300/i)).toBeVisible();
    await page.getByRole('button', { name: /Confirmar Pedido Vecinal/i }).click();
    await expect(page).toHaveURL(/#\/pedido\//);
    const trackingUrl1 = page.url();

    // 2. Vecino 2 (Doña Lucía Fallido) crea domicilio pagando con billete de $ 20.000
    await page.goto('/#/tienda/surtifacil');
    await page.getByRole('button', { name: /AGREGAR/i }).first().click();
    await page.getByRole('button', { name: /Abrir canasta y confirmar pedido/i }).click();
    await page.getByLabel(/Tu Nombre y Apellido \*/i).fill('Doña Lucía Fallido');
    await page.getByLabel(/Dirección de Entrega \*/i).fill('Calle 44 # 70-15');
    await page.getByRole('button', { name: '$ 20.000', exact: true }).click();
    await expect(page.getByText(/El domiciliario llevará vueltas de: \$ 12\.300/i)).toBeVisible();
    await page.getByRole('button', { name: /Confirmar Pedido Vecinal/i }).click();
    await expect(page).toHaveURL(/#\/pedido\//);

    // 3. Admin abre Turno #1 ($ 150.000) antes de liquidar repartidores
    await loginAsStaffAdmin(page);
    await page.goto('/#/dashboard');
    const shiftDialog = await openTurnoModalFromDashboardOrPos(page);
    await shiftDialog.getByRole('button', { name: /Turno Mañana/i }).click();
    await shiftDialog.getByRole('button', { name: '$ 150.000' }).click();
    await shiftDialog.getByRole('button', { name: /Abrir Turno de Caja/i }).click();
    await expect(shiftDialog.getByText('🟢 Turno #1 Abierto')).toBeVisible();
    await shiftDialog.getByRole('button', { name: 'Listo' }).click();

    // 4. Admin crea repartidor Andrés Moto P8 en #/deliveries y asigna ambos domicilios
    await page.goto('/#/deliveries');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('heading', { name: 'Gestión de Domicilios', level: 2 })).toBeVisible();

    const newDriverBtn = page.getByRole('button', { name: /Nuevo Repartidor/i });
    await expectTapTarget(newDriverBtn, 44);
    await newDriverBtn.click();

    const drvDialog = page.getByRole('dialog', { name: /Nuevo Repartidor del Barrio/i });
    await drvDialog.getByLabel(/Nombre Completo \*/i).fill('Andrés Moto P8');
    await drvDialog.getByLabel(/WhatsApp \/ Celular/i).fill('3051112233');
    await drvDialog.getByLabel(/Placa o Referencia/i).fill('ABC-88P');
    await drvDialog.getByRole('button', { name: /Registrar Repartidor/i }).click();
    await expect(page.getByRole('status')).toContainText('Repartidor Andrés Moto P8 agregado');

    // Asignar Pedido 1 (Don Hernán P8)
    const hernanCard = page.locator('article').filter({ hasText: 'Don Hernán P8' }).first();
    await hernanCard.getByRole('button', { name: /Asignar y Despachar/i }).click();
    const assignDialog1 = page.getByRole('dialog', { name: /Asignar Domicilio/i });
    await assignDialog1
      .getByLabel(/Repartidor del Barrio \*/i)
      .selectOption({ label: '🏍️ Andrés Moto P8 (ABC-88P)' });
    await expect(assignDialog1.getByText('$ 42.300')).toBeVisible();
    await assignDialog1.getByRole('button', { name: /Confirmar Despacho/i }).click();
    await expect(page.getByRole('status')).toContainText('despachado con Andrés Moto P8');

    // Asignar Pedido 2 (Doña Lucía Fallido)
    const luciaCard = page.locator('article').filter({ hasText: 'Doña Lucía Fallido' }).first();
    await luciaCard.getByRole('button', { name: /Asignar y Despachar/i }).click();
    const assignDialog2 = page.getByRole('dialog', { name: /Asignar Domicilio/i });
    await assignDialog2
      .getByLabel(/Repartidor del Barrio \*/i)
      .selectOption({ label: '🏍️ Andrés Moto P8 (ABC-88P)' });
    await expect(assignDialog2.getByText('$ 12.300')).toBeVisible();
    await assignDialog2.getByRole('button', { name: /Confirmar Despacho/i }).click();
    await expect(page.getByRole('status')).toContainText('despachado con Andrés Moto P8');

    // 5. Verificar en rastreo público #/pedido/:token el repartidor asignado y vueltas listas
    await page.goto(trackingUrl1);
    await expectNoHorizontalOverflow(page);
    await expect(page.getByText(/Repartidor asignado:/i)).toBeVisible();
    await expect(page.getByText('Andrés Moto P8', { exact: true })).toBeVisible();
    await expect(page.getByText(/Lleva vueltas listas:/i)).toBeVisible();
    await expect(page.getByText('$ 42.300').first()).toBeVisible();

    // 6. Volver a #/deliveries: marcar Pedido 1 Entregado y Pedido 2 No Entregado (2 toques)
    await page.goto('/#/deliveries');
    await expectNoHorizontalOverflow(page);

    const hernanRouteCard = page.locator('article').filter({ hasText: 'Don Hernán P8' }).first();
    await hernanRouteCard.getByRole('button', { name: /Marcar Entregado/i }).click();
    await expect(page.getByRole('status')).toContainText('entregado y facturado');

    const luciaRouteCard = page.locator('article').filter({ hasText: 'Doña Lucía Fallido' }).first();
    await luciaRouteCard.getByRole('button', { name: /No Entregado/i }).click();
    await luciaRouteCard
      .getByLabel(/Motivo de no entrega/i)
      .fill('No contestó en portería');
    await luciaRouteCard.getByRole('button', { name: /Confirmar No Entregado/i }).click();
    await expect(page.getByRole('status')).toContainText('marcado como no entregado');

    // 7. Liquidar a Andrés Moto P8 (1 OK + 1 no ent., conservando $ 54.600 de vueltas, pagando $ 3.500 desde caja)
    await page.getByRole('button', { name: /Ir a Liquidar \(Andrés Moto P8\)/i }).first().click();
    const settleDialog = page.getByRole('dialog', {
      name: /Liquidar Repartidor · Andrés Moto P8/i,
    });
    await expect(settleDialog).toBeVisible();
    await expect(settleDialog.getByText(/1 OK · 1 no ent\./i)).toBeVisible();
    await settleDialog.getByRole('button', { name: /Usar valor domicilios \(\$ 3\.500\)/i }).click();
    await expect(settleDialog.getByText(/Cuadrado \(\$ 0\)/i)).toBeVisible();
    await settleDialog.getByRole('button', { name: /Confirmar Liquidación/i }).click();
    await expect(page.getByRole('status')).toContainText('Liquidación #1 de Andrés Moto P8');

    // 8. Verificar descuento -$ 3.500 en CashShiftModal y CashClosingModal, cerrar caja y validar candado 409
    await page.goto('/#/dashboard');
    const shiftCheck = await openTurnoModalFromDashboardOrPos(page);
    await expect(shiftCheck.getByText(/Pagos Domiciliarios \(1\)/i)).toBeVisible();
    await expect(shiftCheck.getByText('-$ 3.500')).toBeVisible();
    await shiftCheck.getByRole('button', { name: /Arqueo y Cerrar Turno/i }).first().click();

    const closingDialog = page.getByRole('dialog', { name: /Arqueo y Cierre de Caja/i });
    await expect(closingDialog).toBeVisible();
    await expect(closingDialog.getByText(/Pagos Domiciliarios \(1\)/i)).toBeVisible();
    await expect(closingDialog.getByText('-$ 3.500')).toBeVisible();

    // Esperado: Base $ 150.000 + Ventas ($ 50.000 + $ 7.700) - Domiciliario $ 3.500 = $ 204.200
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 100.000' }).click();
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 100.000' }).click();
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 2.000' }).click();
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 2.000' }).click();
    await closingDialog.getByRole('button', { name: 'Sumar moneda de $ 200' }).click();
    await expect(closingDialog.getByText(/Cuadrado \(\$ 0\)/i)).toBeVisible();
    await closingDialog.getByRole('button', { name: /Cerrar Caja y Generar Acta/i }).click();

    const savedDialog = page.getByRole('dialog', { name: /Acta de Cierre/i });
    await expect(savedDialog.getByText(/Cierre de Caja Guardado con Éxito/i)).toBeVisible();
    await savedDialog.getByRole('button', { name: 'Listo' }).click();

    const lockedSettlementStatus = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const listRes = await fetch('/api/delivery-settlements', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = await listRes.json();
      const targetId = Array.isArray(list) && list[0]?.id ? list[0].id : 'none';
      const delRes = await fetch(`/api/delivery-settlements/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      return delRes.status;
    });
    expect(lockedSettlementStatus).toBe(409);

    // 9. RBAC Cajero en #/deliveries: opera despacho pero NO crea repartidores ni revierte liquidaciones (403)
    await logoutCurrentUser(page);
    await loginAsCashier(page);

    await page.goto('/#/deliveries');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('heading', { name: 'Gestión de Domicilios', level: 2 })).toBeVisible();
    await expect(page.getByRole('button', { name: /Nuevo Repartidor/i })).toHaveCount(0);

    await page.getByRole('button', { name: /Liquidaciones/i }).click();
    await expect(page.getByRole('button', { name: /Revertir Liquidación/i })).toHaveCount(0);

    const cashierDeliveryStatuses = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      const listRes = await fetch('/api/delivery-settlements', { headers });
      const list = await listRes.json();
      const targetId = Array.isArray(list) && list[0]?.id ? list[0].id : 'none';

      const [createDrvRes, delSetRes] = await Promise.all([
        fetch('/api/delivery-drivers', {
          method: 'POST',
          headers,
          body: JSON.stringify({ name: 'Repartidor Cajero', vehicle_type: 'moto' }),
        }),
        fetch(`/api/delivery-settlements/${encodeURIComponent(targetId)}`, {
          method: 'DELETE',
          headers,
        }),
      ]);
      return [createDrvRes.status, delSetRes.status];
    });
    expect(cashierDeliveryStatuses).toEqual([403, 403]);

    expect(pageErrors).toEqual([]);
  });

  test('P8-4. Importación Masiva CSV/Excel, Ajuste de Precios, Asistente Canasta Colombiana, Trazabilidad Kardex y RBAC Cajero', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 1. Abrir Inventario (#/inventory) y validar botones de Canasta Rápida e Importar CSV
    await page.goto('/#/inventory');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('heading', { name: 'Inventario y Catálogo', level: 2 })).toBeVisible();

    const basketBtn = page.getByRole('button', { name: /Canasta Rápida/i }).first();
    await expectTapTarget(basketBtn, 44);
    await basketBtn.click();

    const basketDialog = page.getByRole('dialog', { name: /Canasta Familiar Colombiana/i });
    await expect(basketDialog).toBeVisible();
    await basketDialog.getByRole('button', { name: /Desayuno Paisa y Lácteos/i }).click();
    await basketDialog.getByRole('button', { name: /Cargar \d+ productos a mi catálogo/i }).click();
    await expect(basketDialog.getByText(/Tu catálogo está listo para vender/i)).toBeVisible();
    await basketDialog.getByRole('button', { name: /Ver en Inventario/i }).click();

    await expect(page.getByText('Chocolate Corona 500g').first()).toBeVisible();

    // 2. Importación Masiva CSV/Excel: actualizar precio + crear producto a granel + validar fila con error
    const importBtn = page.getByRole('button', { name: /Importar CSV \/ Precios/i }).first();
    await expectTapTarget(importBtn, 44);
    await importBtn.click();

    const importDialog = page.getByRole('dialog', {
      name: /Importar Catálogo y Actualizar Precios/i,
    });
    await expect(importDialog).toBeVisible();

    const csvPayload = [
      'Nombre;Categoria;Precio (COP);Costo (COP);Stock;Unidad;Codigo de Barras;Granel',
      'Leche Entera Colanta 1L;Lácteos y Huevos;4600;3300;40;litro;7702129001100;NO',
      'Yuca Fresca Llanera;Frutas y Verduras;2400;1500;15.5;kilo;;SI',
      'Producto Error Sin Precio;Granos y Despensa;0;1000;5;unidad;;NO',
    ].join('\n');

    await importDialog.getByLabel(/Pega aquí tu tabla desde Excel/i).fill(csvPayload);
    await expect(importDialog.getByText('Total: 3')).toBeVisible();
    await expect(importDialog.getByText('Nuevos: 1')).toBeVisible();
    await expect(importDialog.getByText('Actualizaciones: 1')).toBeVisible();
    await expect(importDialog.getByText('Errores: 1')).toBeVisible();

    // Filtrar vista previa por Errores y volver a Todos
    await importDialog.getByRole('button', { name: 'Errores', exact: true }).click();
    await expect(
      importDialog.locator('table').getByText('Producto Error Sin Precio', { exact: true })
    ).toBeVisible();
    await importDialog.getByRole('button', { name: 'Todos', exact: true }).click();

    await importDialog.getByRole('button', { name: /Importar 2 producto\(s\)/i }).click();
    await expect(importDialog.getByText(/Lote procesado con éxito/i)).toBeVisible();
    await importDialog.getByRole('button', { name: /Listo, volver al catálogo/i }).click();

    // 3. Buscar Yuca Fresca Llanera y verificar trazabilidad en Kardex
    await page.getByLabel(/Buscar por nombre, categoría o código/i).fill('Yuca Fresca Llanera');
    await expect(page.getByText('Yuca Fresca Llanera').first()).toBeVisible();

    const kardexBtn = page
      .getByRole('button', { name: 'Ver Kardex de Yuca Fresca Llanera' })
      .filter({ visible: true })
      .first();
    await expect(kardexBtn).toBeVisible();
    await expectTapTarget(kardexBtn, 44);
    await kardexBtn.click();

    const kardexDialog = page.getByRole('dialog', { name: /Kardex de Inventario/i });
    await expect(kardexDialog).toBeVisible();
    await expect(kardexDialog.getByText(/Importación masiva/i).first()).toBeVisible();
    await kardexDialog.getByRole('button', { name: 'Cerrar', exact: true }).first().click();

    // 4. RBAC Cajero: oculta botones en #/inventory y devuelve HTTP 403 en POST /api/products/bulk-import
    await logoutCurrentUser(page);
    await loginAsCashier(page);

    await page.goto('/#/inventory');
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('heading', { name: 'Inventario y Catálogo', level: 2 })).toBeVisible();
    await expect(page.getByRole('button', { name: /Canasta Rápida/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Importar CSV \/ Precios/i })).toHaveCount(0);

    const cashierBulkImportStatus = await page.evaluate(async () => {
      const token = window.localStorage.getItem('sf_auth_token') || '';
      const res = await fetch('/api/products/bulk-import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: [
            {
              name: 'Producto Cajero Bloqueado',
              category: 'Granos y Despensa',
              price_pesos: 3000,
              stock: 5,
            },
          ],
        }),
      });
      return res.status;
    });
    expect(cashierBulkImportStatus).toBe(403);

    expect(pageErrors).toEqual([]);
  });
});
