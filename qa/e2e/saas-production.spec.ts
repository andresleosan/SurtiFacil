import { expect, test } from '@playwright/test';
import { loginAsStaffAdmin, setupProductionE2EHarness } from './productionHarness';

test.describe('Suite E2E de Certificación de Producción — SurtiFácil SaaS', () => {
  test('1. Registro multi-tenant de nueva tienda (#/registro-negocio) y Login de Staff', async ({ page }) => {
    await setupProductionE2EHarness(page);

    // 1.1 Aprovisionamiento de un nuevo local en Medellín
    await page.goto('/#/registro-negocio');
    await expect(
      page.getByRole('heading', { name: 'Registra tu Tienda de Barrio o Abastos' }),
    ).toBeVisible();

    await page.getByLabel(/Nombre de la Tienda o Minimercado/i).fill('Abastos El Roble');
    await page.getByLabel(/Tu Nombre Completo/i).fill('Don Hernando Gaviria');
    await page.getByLabel(/Teléfono WhatsApp/i).fill('3009998877');
    await page.getByLabel(/Correo Electrónico de Acceso/i).fill('hernando@elroble.co');
    await page.getByLabel(/Contraseña de Administrador/i).fill('Roble2026!');

    await page.getByRole('button', { name: /Comenzar mi Tienda en SurtiFácil/i }).click();

    await expect(page.getByRole('heading', { name: '¡Bienvenido a SurtiFácil!' })).toBeVisible();
    await expect(page.getByText('#abastos-el-roble')).toBeVisible();

    // 1.2 Inicio de sesión del administrador
    await loginAsStaffAdmin(page);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('2. Gestión de catálogo, combos y configuración de tienda por el staff', async ({ page }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 2.1 Navegar a Inventario y Menú
    const sidebar = page.getByRole('complementary', { name: 'Menú principal' });
    await sidebar.getByRole('button', { name: 'Inventario' }).click();
    await expect(page).toHaveURL(/#\/inventory$/);

    await expect(page.getByText('Leche Entera Colanta 1L').first()).toBeVisible();
    await expect(page.getByText('Arroz Diana 1kg').first()).toBeVisible();

    // 2.1b Verificar editor fotográfico con captura desde celular y compresor WebP
    const editLecheBtn = page.getByRole('button', { name: /Editar Leche Entera Colanta 1L/i }).first();
    if (await editLecheBtn.isVisible()) {
      await editLecheBtn.click();
      await expect(page.getByRole('heading', { name: 'Editar producto' })).toBeVisible();
      await expect(page.getByRole('button', { name: /Tomar con Celular/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Subir de Galería/i })).toBeVisible();
      await page.getByRole('button', { name: 'Cancelar' }).click();
    }

    // Verificar pestaña de Combos y Kits
    const combosTab = page.getByRole('button', { name: /Combos y Kits/i });
    if (await combosTab.isVisible()) {
      await combosTab.click();
      await expect(page.getByText('Combo Desayuno Paisa')).toBeVisible();
    }

    // 2.2 Navegar a Configuración del Local (#/settings)
    await sidebar.getByRole('button', { name: 'Configuración', exact: true }).click();
    await expect(page).toHaveURL(/#\/settings$/);
    await expect(page.getByRole('heading', { name: 'Configuración del Negocio' })).toBeVisible();
    await expect(page.getByText(/Afiches y Códigos QR para el Mostrador/i)).toBeVisible();

    const saveBtn = page.getByRole('button', { name: /Guardar Configuración/i });
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
    await expect(page.getByText(/¡Configuración del local guardada exitosamente!/i)).toBeVisible();
  });

  test('3. Flujo completo de pedido en Modo Kiosco iPad (#/kiosco/surtifacil) y facturación en POS', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);

    // 3.1 Cliente arma su pedido en el iPad de la entrada
    await page.goto('/#/kiosco/surtifacil');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SurtiFácil Abastos Central');

    const addButtons = page.getByRole('button', { name: /Agregar/i });
    await expect(addButtons.first()).toBeVisible();
    await addButtons.first().click();

    await page.getByRole('button', { name: /CONTINUAR PEDIDO/i }).first().click();
    await page.getByLabel(/Tu Nombre o Apellido/i).fill('Don Octavio Kiosco');
    await page.getByRole('button', { name: /Siguiente: Forma de Pago/i }).click();
    await page.getByRole('button', { name: /Confirmar y Sacar Turno/i }).click();

    await expect(page.getByText(/¡Pedido Registrado con Éxito!/i)).toBeVisible();
    await expect(page.getByText('#K-01')).toBeVisible();

    // 3.2 Cajero recibe el pedido en la Bandeja en Vivo del POS y lo factura a 1 clic
    await loginAsStaffAdmin(page);
    await page.getByRole('button', { name: '+ Nueva Venta' }).click();
    await expect(page).toHaveURL(/#\/create-sale$/);

    await page.getByRole('button', { name: /Bandeja Pedidos Kiosco \/ Web/i }).click();
    await expect(page.getByText('Don Octavio Kiosco')).toBeVisible();
    await expect(page.getByText('#K-01')).toBeVisible();

    await page.getByRole('button', { name: /Facturar y Despachar/i }).click();
    await expect(page.getByText(/#K-01 facturado exitosamente/i)).toBeVisible();
  });

  test('4. Flujo de Tienda Vecinal (#/tienda/surtifacil) y rastreo de pedido en vivo (#/pedido/:token)', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);

    await page.goto('/#/tienda/surtifacil');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SurtiFácil Abastos Central');

    const addButtons = page.getByRole('button', { name: /AGREGAR/i });
    await expect(addButtons.first()).toBeVisible();
    await addButtons.first().click();

    await page.getByRole('button', { name: /Abrir canasta y confirmar pedido/i }).click();
    await page.getByLabel(/Tu Nombre y Apellido \*/i).fill('Doña Elena Laureles');

    const addressInput = page.getByLabel(/Dirección de Entrega \*/i);
    if (await addressInput.isVisible()) {
      await addressInput.fill('Circular 4 # 70-18 Apto 201');
    }

    await page.getByRole('button', { name: /Confirmar Pedido Vecinal/i }).click();

    await expect(page).toHaveURL(/#\/pedido\//);
    await expect(page.getByRole('heading', { name: /Rastreo de Pedido en Vivo/i })).toBeVisible();
    await expect(page.getByText(/Doña Elena Laureles/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /Hablar por WhatsApp con la Tienda/i })).toBeVisible();
  });

  test('5. Venta en POS con Copiloto Sarin, Libro de Fiados, Arqueo de Caja COP y Panel SuperAdmin', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 5.1 Venta en POS asistida por Voz Sarin
    await page.getByRole('button', { name: '+ Nueva Venta' }).click();
    await expect(page).toHaveURL(/#\/create-sale$/);

    await page.getByRole('button', { name: /Escribir \/ Simular comando/i }).click();
    await page.getByPlaceholder(/Sarin, dos leches/i).fill('Sarin, agrega dos leches, pagan con 20 mil');
    await page.getByRole('button', { name: /Interpretar Comando/i }).click();

    const confirmCard = page.getByRole('region', { name: /Confirmación didáctica de comando de voz/i });
    await expect(confirmCard).toBeVisible();
    await expect(confirmCard.getByText(/Vueltas a Entregar/i)).toBeVisible();
    await confirmCard.getByRole('button', { name: /Aplicar productos al carrito/i }).click();

    // 5.1.1 Teclado Táctil de Billetes COP y Calculadora Visual de Vueltas en POS (Tarea 20)
    const cashCalc = page.getByRole('region', { name: /Calculadora de efectivo y vueltas COP/i });
    await expect(cashCalc).toBeVisible();
    await expect(cashCalc.getByText(/Vueltas a Entregar/i)).toBeVisible();
    await expect(cashCalc.getByRole('button', { name: /Pago exacto de/i })).toBeVisible();

    await page.getByRole('button', { name: /Confirmar venta/i }).click();
    await expect(page.getByRole('status')).toContainText('Venta registrada exitosamente');

    // 5.2 Copiloto Gerencial Sarin IA
    await page.getByRole('button', { name: 'Abrir Sarin Copiloto Gerencial' }).first().click();
    const copilotDialog = page.getByRole('dialog', { name: /Sarin Copiloto Gerencial/i });
    await expect(copilotDialog).toBeVisible();
    await copilotDialog.getByRole('button', { name: /Ventas y Ganancias de Hoy/i }).click();
    await expect(copilotDialog.getByText(/Balance de Ventas/i)).toBeVisible();
    await copilotDialog.getByRole('button', { name: /Cerrar Copiloto Sarin/i }).click();

    // 5.3 Libro Digital de Fiados (#/credits)
    const sidebar = page.getByRole('complementary', { name: 'Menú principal' });
    await sidebar.getByRole('button', { name: 'Fiados', exact: true }).click();
    await expect(page).toHaveURL(/#\/credits$/);
    await expect(page.getByText('Doña Marta Restrepo')).toBeVisible();

    // 5.4 Caja Menor del Turno y Arqueo/Cierre de Caja COP
    await page.getByRole('button', { name: 'Menú de usuario' }).click();
    await page.getByRole('button', { name: /Arqueo y Cierre COP/i }).last().click();
    const closingDialog = page.getByRole('dialog', { name: /Arqueo y Cierre de Caja/i });
    await expect(closingDialog.getByText(/Resumen del Turno Actual/i)).toBeVisible();

    // Registrar gasto de caja menor desde el arqueo y verificar descuento automático
    await closingDialog.getByRole('button', { name: /Registrar Gasto/i }).click();
    const pettyDialog = page.getByRole('dialog', { name: /Caja Menor y Gastos del Turno/i });
    await expect(pettyDialog).toBeVisible();
    await pettyDialog.getByRole('button', { name: '$ 20.000' }).click();
    await pettyDialog.getByLabel(/Concepto \/ Descripción/i).fill('Pago panadería del turno');
    await pettyDialog.getByRole('button', { name: /Registrar Salida de Caja/i }).click();
    await expect(pettyDialog.getByRole('status')).toContainText('Salida registrada: $ 20.000');
    await pettyDialog.getByRole('button', { name: 'Listo' }).click();
    await expect(pettyDialog).not.toBeVisible();

    await expect(closingDialog.getByText(/Gastos Caja Menor \(1\)/i)).toBeVisible();
    await expect(closingDialog.getByText('-$ 20.000')).toBeVisible();

    await closingDialog.getByRole('button', { name: /Cerrar Caja y Generar Acta/i }).click();
    const savedDialog = page.getByRole('dialog', { name: /Acta de Cierre/i });
    await expect(savedDialog.getByText(/Cierre de Caja Guardado con Éxito/i)).toBeVisible();
    await expect(savedDialog.getByText(/Salidas de Caja Menor descontadas del esperado/i)).toBeVisible();
    await expect(savedDialog.getByText('-$ 20.000')).toBeVisible();
    await savedDialog.getByRole('button', { name: 'Listo' }).click();

    // 5.5 Centro de Control SuperAdmin (#/super-admin)
    await page.getByRole('button', { name: 'SuperAdmin' }).first().click();
    await expect(page).toHaveURL(/#\/super-admin$/);
    await expect(page.getByRole('heading', { name: 'Centro de Control SuperAdmin' })).toBeVisible();
    await expect(page.getByText('Mercados La 70 Laureles')).toBeVisible();
  });

  test('6. Modo Offline Resiliente en Mostrador (IndexedDB + Cola FIFO + Auto-Sincronización)', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 6.1 Ir al POS para que el catálogo quede respaldado en IndexedDB local
    await page.getByRole('button', { name: '+ Nueva Venta' }).click();
    await expect(page).toHaveURL(/#\/create-sale$/);
    await expect(page.getByText('Leche Entera Colanta 1L').first()).toBeVisible();

    // 6.2 Abrir el modal de Resiliencia Offline y activar el corte de internet simulado
    await page.getByRole('button', { name: 'Inspeccionar cola offline y resiliencia' }).click();
    const offlineDialog = page.getByRole('dialog', {
      name: /Resiliencia Offline y Cola FIFO Multi-Tenant/i,
    });
    await expect(offlineDialog).toBeVisible();

    await offlineDialog.getByRole('button', { name: /Simular Corte de Internet/i }).click();
    await offlineDialog.getByRole('button', { name: 'Cerrar', exact: true }).click();

    // 6.3 Verificar que el banner ámbar interactivo aparece en la cabecera
    const banner = page.getByRole('region', {
      name: 'Estado de modo offline y cola de sincronización',
    });
    await expect(banner).toBeVisible();
    await expect(banner.getByText(/Modo Offline Resiliente Activo/i)).toBeVisible();

    // 6.4 Registrar una venta en POS estando sin internet
    const list = page.getByRole('list', { name: 'Productos disponibles' });
    await list.getByRole('button', { name: /Agregar Leche Entera Colanta 1L/i }).click();
    await page.getByRole('button', { name: /Confirmar venta/i }).click();

    await expect(page.getByRole('status')).toContainText('Encolada en Modo Offline (FIFO)');
    await expect(banner.getByText('1 en cola FIFO')).toBeVisible();

    // 6.5 Reconectar y sincronizar desde el banner interactivo
    await banner.getByRole('button', { name: /Reconectar y Sincronizar/i }).click();
    await expect(banner).not.toBeVisible();
  });

  test('7. Suite Fase 3: Libro Fiscal DIAN, Notificaciones Push y Centro de Integraciones en Vivo', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 7.1 Reportes: Apertura del Libro Fiscal de Registro de Operaciones Diarias (DIAN Art. 616-1)
    await page.goto('/#/reports');
    const fiscalBtn = page.getByRole('button', { name: /Libro Fiscal DIAN/i });
    await expect(fiscalBtn).toBeVisible();
    await fiscalBtn.click();

    await expect(page.getByText(/Registro DIAN \(Art\. 616-1 E\.T\.\)/i)).toBeVisible();
    await expect(page.getByText(/No Responsable de IVA/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Exportar Excel CSV/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Imprimir/i })).toBeVisible();
    await page.getByRole('button', { name: 'Listo' }).click();

    // 7.2 POS Mostrador: Botón accesible de alertas de pedidos
    await page.goto('/#/create-sale');
    await expect(page.getByRole('button', { name: /Alertas/i })).toBeVisible();

    // 7.3 Configuración: Notificaciones push y Centro de Integraciones en Vivo
    await page.goto('/#/settings');
    await expect(page.getByText(/Notificaciones Push y Alertas de Mostrador/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Probar Alerta Ahora/i })).toBeVisible();
    await expect(page.getByText(/Centro de Integraciones y Auditoría de Secretos/i)).toBeVisible();
    await expect(page.getByText(/DeepSeek IA \(Copiloto\)/i)).toBeVisible();
    await expect(page.getByText(/WhatsApp Cloud API/i)).toBeVisible();

    // Probar conexión de DeepSeek en vivo
    const testDeepSeekBtn = page.getByRole('button', { name: /Probar Conexión DeepSeek/i });
    await expect(testDeepSeekBtn).toBeVisible();
    await testDeepSeekBtn.click();
    await expect(page.getByText(/Conexión exitosa/i).first()).toBeVisible();
  });

  test('8. Suite Fases 4 y 5: Catálogo Fotográfico Colombiano, Billetes COP, Cobranza WhatsApp y Tirilla Térmica (58mm/80mm + QR + DIAN)', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 8.1 Catálogo Fotográfico Colombiano y Editor con Compresor WebP (#/inventory)
    await page.goto('/#/inventory');
    await page.getByRole('button', { name: /Catálogo Táctil/i }).click();

    await expect(page.getByRole('img', { name: 'Leche Entera Colanta 1L' })).toBeVisible();
    await expect(page.getByText('OFERTA', { exact: true }).first()).toBeVisible();

    await page.getByRole('button', { name: /Editar Leche Entera Colanta 1L/i }).first().click();
    const editDialog = page.getByRole('dialog', { name: 'Editar producto' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByRole('button', { name: /Tomar con Celular/i })).toBeVisible();
    await expect(editDialog.getByRole('button', { name: /Subir de Galería/i })).toBeVisible();

    await editDialog.getByRole('button', { name: /escribir \/ pegar URL web de la foto/i }).click();
    await editDialog.getByLabel(/URL directa de imagen/i).fill('/images/products/leche-colanta-1l.svg');
    await editDialog.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(editDialog).not.toBeVisible();

    // Verificar también el badge accesible de <ProductImage /> en la vitrina vecinal
    await page.goto('/#/tienda/surtifacil');
    await expect(page.getByRole('img', { name: 'Arroz Diana 1kg' })).toBeVisible();
    await expect(page.getByLabel('Producto en oferta').first()).toBeVisible();

    // 8.2 Teclado Táctil de Billetes COP y Calculadora Visual de Vueltas en POS (#/create-sale)
    await page.goto('/#/create-sale');
    await page
      .getByRole('list', { name: 'Productos disponibles' })
      .getByRole('button', { name: /Agregar Leche Entera Colanta 1L/i })
      .click();

    const mobileCartBtn = page.getByRole('button', { name: /Ver carrito,/i });
    if (await mobileCartBtn.isVisible()) {
      await mobileCartBtn.click();
    }

    const cashCalc = page.getByRole('region', { name: /Calculadora de efectivo y vueltas COP/i });
    await expect(cashCalc).toBeVisible();

    // Billete insuficiente ($ 2.000 para compra de $ 4.200) -> bloquea la venta
    await cashCalc.getByRole('button', { name: /Paga con billete de \$ 2\.000/i }).click();
    await expect(cashCalc.getByRole('alert')).toContainText('Dinero Insuficiente');
    await expect(cashCalc.getByRole('alert')).toContainText('Faltan $2200.00');
    await expect(page.getByRole('button', { name: /Dinero insuficiente/i })).toBeDisabled();

    // Billete suficiente ($ 50.000 para compra de $ 4.200) -> vueltas $ 45.800
    await cashCalc.getByRole('button', { name: /Paga con billete de \$ 50\.000/i }).click();
    await expect(cashCalc.getByRole('status')).toContainText('Vueltas a Entregar');
    await expect(cashCalc.getByRole('status')).toContainText('$45800.00');

    const confirmSaleBtn = page.getByRole('button', { name: /Confirmar venta/i });
    await expect(confirmSaleBtn).toBeEnabled();
    await confirmSaleBtn.click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Venta registrada exitosamente' }),
    ).toBeVisible();

    // 8.3 Tirilla Térmica de 58mm y 80mm con Código QR Vecinal y Leyenda DIAN Art. 616-1
    await page.getByRole('button', { name: /Tirilla Térmica/i }).click();
    const receiptDialog = page.getByRole('dialog').filter({ hasText: /Tirilla de Venta/i });
    await expect(receiptDialog).toBeVisible();

    await expect(receiptDialog.getByText(/SURTIFÁCIL ABASTOS CENTRAL/i)).toBeVisible();
    await expect(receiptDialog.getByText(/Efectivo Recibido:/i)).toBeVisible();
    await expect(receiptDialog.getByText(/\$ 50\.000/)).toBeVisible();
    await expect(receiptDialog.getByText(/Vueltas a Entregar:/i)).toBeVisible();
    await expect(receiptDialog.getByText(/\$ 45\.800/)).toBeVisible();
    await expect(receiptDialog.getByText(/NO RESPONSABLE DE IVA/i)).toBeVisible();
    await expect(receiptDialog.getByText(/616-1 E\.T\./i)).toBeVisible();
    await expect(receiptDialog.getByLabel(/Código QR de verificación vecinal y pedidos/i)).toBeVisible();

    // Alternar entre 80mm y 58mm
    await receiptDialog.getByRole('button', { name: /80mm \(Ancho\)/i }).click();
    await expect(receiptDialog.getByText(/Vista previa térmica \(80mm\)/i)).toBeVisible();
    await expect(receiptDialog.getByText(/NO RESPONSABLE DE IVA \(ART\. 616-1 E\.T\.\)/i)).toBeVisible();
    await receiptDialog.getByRole('button', { name: /58mm \(Estándar\)/i }).click();
    await expect(receiptDialog.getByText(/Vista previa térmica \(58mm\)/i)).toBeVisible();

    // Alternar visualización de QR
    const toggleQrBtn = receiptDialog.getByRole('button', { name: /Alternar código QR en la tirilla/i });
    await toggleQrBtn.click();
    await expect(receiptDialog.getByLabel(/Código QR de verificación vecinal y pedidos/i)).not.toBeVisible();
    await toggleQrBtn.click();
    await expect(receiptDialog.getByLabel(/Código QR de verificación vecinal y pedidos/i)).toBeVisible();

    await receiptDialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await expect(receiptDialog).not.toBeVisible();

    // 8.4 Cobranza Vecinal de Fiados por WhatsApp con Link Nequi/Bancolombia y Tirilla Térmica de Abono (#/credits)
    await page.goto('/#/credits');
    await expect(page.getByText('Doña Marta Restrepo')).toBeVisible();

    await page.getByRole('button', { name: 'Cobrar por WhatsApp a Doña Marta Restrepo' }).click();
    const debtDialog = page.getByRole('dialog', { name: /Cobranza de Fiados por WhatsApp/i });
    await expect(debtDialog).toBeVisible();
    await expect(debtDialog.getByText('$ 18.500', { exact: true })).toBeVisible();

    await debtDialog.getByRole('radio', { name: /Corte Quincena/i }).click();
    await debtDialog.getByRole('button', { name: /Quincena \(15 \/ 30\)/i }).click();
    await expect(debtDialog.getByText(/Se acerca el corte de quincena/i)).toBeVisible();
    await expect(debtDialog.getByText(/Nequi: 300 123 4567/i)).toBeVisible();

    await debtDialog.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    await expect(debtDialog).not.toBeVisible();

    // Registrar abono a Doña Marta Restrepo y verificar tirilla automática de abono
    const desktopDetailBtn = page.getByRole('button', { name: 'Ver movimientos' }).first();
    if (await desktopDetailBtn.isVisible()) {
      await desktopDetailBtn.click();
    } else {
      await page.getByRole('button', { name: 'Ver Doña Marta Restrepo' }).click();
    }

    const detailDialog = page.getByRole('dialog', { name: 'Doña Marta Restrepo' });
    await expect(detailDialog).toBeVisible();
    await detailDialog.getByRole('button', { name: /Registrar abono/i }).click();
    await detailDialog.getByLabel(/Monto \(\$\)/i).fill('5000');
    await detailDialog.getByLabel(/Descripción/i).fill('Abono quincena Nequi');
    await detailDialog.getByRole('button', { name: /Guardar abono/i }).click();

    const paymentReceiptDialog = page.getByRole('dialog').filter({ hasText: /COMPROBANTE DE ABONO A FIADOS/i });
    await expect(paymentReceiptDialog).toBeVisible();
    await expect(paymentReceiptDialog.getByText(/VALOR ABONADO:/i)).toBeVisible();
    await expect(paymentReceiptDialog.getByText(/\$ 5\.000/)).toBeVisible();
    await expect(paymentReceiptDialog.getByText(/NUEVO SALDO DEUDOR:/i)).toBeVisible();
    await expect(paymentReceiptDialog.getByText(/\$ 13\.500/)).toBeVisible();
    await expect(paymentReceiptDialog.getByText(/616-1 E\.T\./i)).toBeVisible();
    await expect(paymentReceiptDialog.getByLabel(/Código QR de verificación vecinal y pedidos/i)).toBeVisible();

    await paymentReceiptDialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await expect(paymentReceiptDialog).not.toBeVisible();

    await expect(
      detailDialog.getByRole('button', { name: /Ver tirilla térmica del abono de \$5\.000/i }),
    ).toBeVisible();
  });

  test('9. Control de Mermas, Averías y Alertas de Vencimiento en Fruver y Bodega (#/inventory)', async ({ page }) => {
    await setupProductionE2EHarness(page);

    await page.goto('/#/login');
    await page.getByLabel('Correo electrónico').fill('andres.san1404@gmail.com');
    await page.getByLabel('Contraseña').fill('TestPass123!');
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click();

    await page.goto('/#/inventory');
    await expect(page.getByText(/2 productos próximos a vencer o vencidos/i)).toBeVisible();
    await expect(page.getByText('Aguacate Hass Maduro')).toBeVisible();
    await expect(page.getByText('Vence en 1d').first()).toBeVisible();

    // Filtrar por vencer
    await page.getByRole('button', { name: /Filtrar por vencer \(2\)/i }).click();
    await expect(page.getByText('Aguacate Hass Maduro')).toBeVisible();
    await expect(page.getByText('Arroz Diana 1kg')).not.toBeVisible();
    await page.getByRole('button', { name: /Mostrar todos/i }).click();
    await expect(page.getByText('Arroz Diana 1kg')).toBeVisible();

    // Abrir modal de Mermas y Averías
    await page.getByRole('button', { name: /Mermas y Averías/i }).click();
    const shrinkageDialog = page.getByRole('dialog', {
      name: /Control de Mermas, Averías y Vencimientos/i,
    });
    await expect(shrinkageDialog).toBeVisible();

    await shrinkageDialog.locator('#shrinkage-product').selectOption('prod-aguacate-1');
    await shrinkageDialog.getByRole('button', { name: /Daño Fruver \/ Maduración/i }).click();
    await shrinkageDialog.getByRole('button', { name: '2', exact: true }).click();
    await shrinkageDialog.getByLabel(/Observación \/ Detalle/i).fill('Aguacate pasado en exhibidor');

    await shrinkageDialog.getByRole('button', { name: /Registrar Baja de Inventario/i }).click();

    await expect(shrinkageDialog.getByRole('status')).toHaveText(
      /Baja registrada: -2 libra de Aguacate Hass Maduro/i,
    );
    await expect(shrinkageDialog.getByText(/−\$ 4\.800/)).toBeVisible();

    // Cerrar y verificar stock actualizado en inventario (25 -> 23)
    await shrinkageDialog.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    await expect(shrinkageDialog).not.toBeVisible();
    await expect(page.getByText(/^23$/).or(page.getByText(/23\s*uds\./i)).first()).toBeVisible();

    // Reabrir y revertir merma en 2 toques restaurando stock (23 -> 25)
    await page.getByRole('button', { name: /Registrar merma de Aguacate Hass Maduro/i }).click();
    const dialogAfter = page.getByRole('dialog', {
      name: /Control de Mermas, Averías y Vencimientos/i,
    });
    await expect(dialogAfter).toBeVisible();
    await dialogAfter.getByRole('button', { name: /Revertir merma de Aguacate Hass Maduro/i }).click();
    await dialogAfter.getByRole('button', { name: /Devolver \+2/i }).click();
    await expect(dialogAfter.getByRole('status')).toHaveText(/Merma revertida/i);
    await dialogAfter.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    await expect(page.getByText(/^25$/).or(page.getByText(/25\s*uds\./i)).first()).toBeVisible();
  });

  test('10. Promociones Mayoristas (3+ a precio especial) en Inventario, Kiosco iPad, POS y Tienda Vecinal', async ({ page }) => {
    await setupProductionE2EHarness(page);

    // 1. Autenticación y configuración adicional de escala mayorista en Inventario (#/inventory)
    await page.goto('/#/login');
    await page.getByLabel('Correo electrónico').fill('andres.san1404@gmail.com');
    await page.getByLabel('Contraseña').fill('TestPass123!');
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click();

    await page.goto('/#/inventory');
    await expect(page.getByText(/🏷️\s*3\+/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Editar Leche Entera Colanta 1L/i }).first().click();
    const editDialog = page.getByRole('dialog', { name: 'Editar producto' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByText('Precios Mayoristas / Descuento por Volumen')).toBeVisible();

    // Agregar segundo tramo rápido (+6 uds) y guardar
    await editDialog.getByRole('button', { name: '+6 uds' }).click();
    await editDialog.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(editDialog).not.toBeVisible();

    // 2. Kiosco iPad (#/kiosco/surtifacil): activar 3+ y revertir al bajar a 2
    await page.goto('/#/kiosco/surtifacil');
    await expect(page.getByText(/🏷️ Lleva 3\+ a \$ 3\.800 c\/u/i)).toBeVisible();

    await page.getByRole('button', { name: 'Agregar Leche Entera Colanta 1L al pedido' }).click();
    const kioskPlus = page.getByRole('button', {
      name: 'Agregar otra unidad de Leche Entera Colanta 1L',
      exact: true,
    });
    await kioskPlus.click(); // 2 uds
    await kioskPlus.click(); // 3 uds -> activa promo 3+ ($3.800 x 3 = $11.400, ahorro $1.200)

    await expect(page.getByText(/✅ Promo 3\+ activa · Ahorras \$ 1\.200/i)).toBeVisible();
    await expect(page.getByText('🏷️ Ahorro mayorista aplicado:').first()).toBeVisible();

    await page
      .getByRole('button', { name: 'Quitar una unidad de Leche Entera Colanta 1L', exact: true })
      .click(); // vuelve a 2
    await expect(page.getByText(/✅ Promo 3\+ activa/i)).not.toBeVisible();

    // 3. POS (#/create-sale): nudge -> 3+ -> ahorro mayorista -> confirmar venta
    await page.goto('/#/create-sale');
    const posList = page.getByRole('list', { name: 'Productos disponibles' });
    const posAddMilk = posList.getByRole('button', { name: /Agregar Leche Entera Colanta 1L/i });
    await expect(posList.getByText(/🏷️\s*3\+/).first()).toBeVisible();

    await posAddMilk.click();
    await posAddMilk.click();
    await expect(page.getByText(/\+1 para 3\+/i)).toBeVisible();

    await posAddMilk.click(); // 3 unidades
    await expect(page.getByText(/🏷️ Mayorista 3\+/i)).toBeVisible();
    await expect(page.getByText('Ahorro mayorista')).toBeVisible();

    await page.getByRole('button', { name: /Pago exacto de/i }).click();
    await page.getByRole('button', { name: /Confirmar venta/i }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Venta registrada exitosamente' })
    ).toBeVisible();

    // 4. Tienda Vecinal (#/tienda/surtifacil): badge promocional y ahorro dinámico en checkout
    await page.goto('/#/tienda/surtifacil');
    await expect(page.getByText(/🏷️\s*3\+ a /i).first()).toBeVisible();
    await page
      .getByRole('button', { name: /Agregar Leche Entera Colanta 1L a la canasta/i })
      .click();
    await page.getByRole('button', { name: /Abrir canasta y confirmar pedido/i }).click();
    await expect(page.getByText(/Lleva 2 más para pagar/i)).toBeVisible();
    const storePlus = page.getByRole('button', { name: 'Sumar uno de Leche Entera Colanta 1L' });
    await storePlus.click();
    await storePlus.click();
    await expect(page.getByText(/🏷️ Mayorista 3\+/i)).toBeVisible();
    await expect(page.getByText(/🏷️ Ahorro mayorista incluido:/i)).toBeVisible();
  });

  test('11. Club de Puntos del Barrio y Cupones WhatsApp (Admin #/loyalty, POS #/create-sale, Kiosco iPad y Tienda Vecinal)', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);

    // 1. Autenticación Admin y gestión en #/loyalty
    await page.goto('/#/login');
    await page.getByLabel('Correo electrónico').fill('andres.san1404@gmail.com');
    await page.getByLabel('Contraseña').fill('TestPass123!');
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click();

    await page.goto('/#/loyalty');
    await expect(page.getByRole('heading', { name: /Club de Puntos del Barrio/i })).toBeVisible();
    await expect(page.getByText('Don Carlos Restrepo')).toBeVisible();

    // Otorgar bono +50 pts a Don Carlos (85 -> 135 pts)
    await page.getByRole('button', { name: /Bono \/ Ajuste/i }).first().click();
    const adjustDialog = page.getByRole('dialog', { name: /Bono o Ajuste/i });
    await adjustDialog.getByRole('button', { name: '+50 pts' }).click();
    await adjustDialog.getByLabel(/Motivo del ajuste o bono/i).fill('Bono cliente frecuente');
    await adjustDialog.getByRole('button', { name: 'Aplicar Ajuste' }).click();
    await expect(page.getByText('⭐ 135 pts')).toBeVisible();

    // Crear cupón BARRIO15 en pestaña Cupones WhatsApp
    await page.getByRole('tab', { name: /Cupones WhatsApp/i }).click();
    await page.getByRole('button', { name: /Nuevo Cupón WhatsApp/i }).click();
    const coupDialog = page.getByRole('dialog', { name: /Crear Cupón Promocional WhatsApp/i });
    await coupDialog.getByLabel(/Código del Cupón/i).fill('BARRIO15');
    await coupDialog.getByLabel(/Porcentaje de descuento/i).fill('15');
    await coupDialog.getByLabel(/Compra Mínima/i).fill('5000');
    await coupDialog.getByRole('button', { name: 'Crear Cupón' }).click();
    await expect(page.getByText('BARRIO15')).toBeVisible();

    // 2. POS (#/create-sale): consulta celular, canje de puntos + cupón BARRIO15 + tirilla
    await page.goto('/#/create-sale');
    const posList = page.getByRole('list', { name: 'Productos disponibles' });
    const posAddMilk = posList.getByRole('button', { name: /Agregar Leche Entera Colanta 1L/i });
    await posAddMilk.click();
    await posAddMilk.click();
    await posAddMilk.click(); // 3 uds = $11.400

    const mobileCartBtn = page.getByRole('button', { name: /Ver carrito,/i });
    if (await mobileCartBtn.isVisible()) {
      await mobileCartBtn.click();
    }

    await page.getByRole('button', { name: /Club de Puntos \/ Cupón/i }).click();
    await page.getByLabel(/Celular del Vecino/i).fill('3004567890');
    await page.getByRole('button', { name: 'Consultar' }).click();
    await expect(page.getByText('Don Carlos Restrepo')).toBeVisible();

    await page.getByLabel(/Código de Cupón WhatsApp/i).fill('BARRIO15');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText(/🎟️ BARRIO15/i)).toBeVisible();

    await page.getByRole('button', { name: /Canjear máx\./i }).click();
    await page.getByRole('button', { name: /Pago exacto de/i }).click();
    await page.getByRole('button', { name: /Confirmar venta/i }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Venta registrada exitosamente' })).toBeVisible();
    await page.getByRole('button', { name: /Tirilla Térmica/i }).click();
    const receiptDialog = page.getByRole('dialog');
    await expect(receiptDialog).toContainText('Cupón BARRIO15:');
    await expect(receiptDialog).toContainText('Canje Puntos');
    await expect(receiptDialog).toContainText('Puntos Ganados Club:');
    await receiptDialog.getByRole('button', { name: 'Cerrar' }).first().click();

    // 3. Modo Kiosco iPad (#/kiosco/surtifacil): consulta puntos + canje + cupón VECINO10
    await page.goto('/#/kiosco/surtifacil');
    await page.getByRole('button', { name: 'Agregar Leche Entera Colanta 1L al pedido' }).click();
    const kioskPlus = page.getByRole('button', {
      name: 'Agregar otra unidad de Leche Entera Colanta 1L',
      exact: true,
    });
    await kioskPlus.click();
    await kioskPlus.click(); // 3 uds = $11.400

    await page.getByRole('button', { name: /CONTINUAR PEDIDO/i }).click();
    await page.getByLabel(/Teléfono WhatsApp/i).fill('3004567890');
    await page.getByRole('button', { name: /Consultar mis Puntos/i }).click();
    await expect(page.getByText(/Don Carlos R\./i)).toBeVisible();
    await page.getByRole('button', { name: /Usar \d+ puntos/i }).click();
    await page.getByRole('button', { name: /Siguiente: Forma de Pago/i }).click();

    await page.getByLabel(/¿Tienes un cupón de descuento\?/i).fill('VECINO10');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText(/🎟️ VECINO10/i)).toBeVisible();
    await page.getByRole('button', { name: /Confirmar y Sacar Turno/i }).click();

    await expect(page.getByText(/¡Pedido Registrado con Éxito!/i)).toBeVisible();
    await expect(page.getByText(/🎟️ Cupón VECINO10/i)).toBeVisible();

    // 4. Tienda Vecinal (#/tienda/surtifacil): Doña Marta (3112345678, 40 pts) + cupón VECINO10 -> rastreo
    await page.goto('/#/tienda/surtifacil');
    await page.getByRole('button', { name: /Agregar Leche Entera Colanta 1L a la canasta/i }).click();
    await page.getByRole('button', { name: /Abrir canasta y confirmar pedido/i }).click();
    const storePlusBtn = page.getByRole('button', { name: 'Sumar uno de Leche Entera Colanta 1L' });
    await storePlusBtn.click();
    await storePlusBtn.click(); // 3 uds = $11.400

    await page.getByRole('button', { name: /Retiro en Tienda/i }).click();
    await page.getByLabel(/Teléfono \/ WhatsApp de Contacto/i).fill('3112345678');
    await page.getByRole('button', { name: /Ver Puntos/i }).click();
    await expect(page.getByText(/Doña Marta G\./i)).toBeVisible();
    await page.getByRole('button', { name: /Usar \d+ puntos/i }).click();

    await page.getByLabel(/¿Tienes un cupón de descuento\?/i).fill('VECINO10');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText(/🎟️ VECINO10/i)).toBeVisible();

    await page.getByRole('button', { name: /Confirmar Pedido Vecinal/i }).click();
    await expect(page).toHaveURL(/#\/pedido\//);
    await expect(page.getByText(/🎟️ Cupón VECINO10:/i)).toBeVisible();
    await expect(page.getByText(/Puntos por ganar al entregar:/i)).toBeVisible();
  });

  test('12. Pagos Mixtos en POS, Anulación Atómica con Reintegro en #/sales y Estado de Resultados de Utilidad Neta Real en #/reports y #/margins', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);

    // 1. Login como Admin en #/login
    await page.goto('/#/login');
    await page.getByLabel('Correo electrónico').fill('andres.san1404@gmail.com');
    await page.getByLabel('Contraseña').fill('TestPass123!');
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click();

    // 2. POS (#/create-sale): 3 leches ($ 11.400 COP) en Pago Mixto Efectivo ($ 6.400) + Fiado ($ 5.000)
    await page.goto('/#/create-sale');
    const posList = page.getByRole('list', { name: 'Productos disponibles' });
    const posAddMilk = posList.getByRole('button', { name: /Agregar Leche Entera Colanta 1L/i });
    await posAddMilk.click();
    await posAddMilk.click();
    await posAddMilk.click();

    const mobileCartBtn = page.getByRole('button', { name: /Ver carrito,/i });
    if (await mobileCartBtn.isVisible()) {
      await mobileCartBtn.click();
    }

    await page.getByRole('radio', { name: /Mixto/i }).click();
    const mixedRegion = page.getByRole('region', { name: 'Desglose de pago mixto' });
    await expect(mixedRegion).toBeVisible();
    await mixedRegion.getByRole('button', { name: /Efectivo \+ 📒 Fiado/i }).click();

    const mixedCashInput = mixedRegion.getByLabel(/Efectivo \(COP\)/i);
    await mixedCashInput.fill('6400');
    await expect(mixedRegion).toContainText('Cuadre exacto');

    await page.getByLabel('Cliente al que se le fía').selectOption('cc-marta-1');
    await page.getByRole('button', { name: /Confirmar venta/i }).click();

    const successBanner = page.getByRole('status').filter({ hasText: 'Venta registrada exitosamente' });
    await expect(successBanner).toBeVisible();
    await expect(successBanner).toContainText('Pago Mixto');

    await page.getByRole('button', { name: /Tirilla Térmica/i }).click();
    const receiptDialog = page.getByRole('dialog');
    await expect(receiptDialog).toContainText('Pago Mixto');
    await expect(receiptDialog).toContainText('$ 6.400');
    await expect(receiptDialog).toContainText('$ 5.000');
    await receiptDialog.getByRole('button', { name: 'Cerrar' }).first().click();

    // 3. Historial (#/sales): auditoría de Pago Mixto y Anulación Atómica con reintegro de stock
    await page.goto('/#/sales');
    await expect(page.getByText(/Pago Mixto/i).first()).toBeVisible();
    await page.getByRole('button', { name: 'Ver detalles' }).first().click();
    await expect(page.getByText('🔀 Desglose de Pago Mixto')).toBeVisible();

    await page.getByRole('button', { name: /Anular \/ Devolver Venta/i }).click();
    const voidDialog = page.getByRole('dialog', { name: /Anular Venta/i });
    await expect(voidDialog).toBeVisible();
    await voidDialog.getByRole('button', { name: 'Devolución del cliente' }).click();
    await voidDialog.getByRole('button', { name: /Confirmar Anulación y Reintegrar Stock/i }).click();

    await expect(page.getByText(/anulada\. Se reintegraron 3 unidades/i)).toBeVisible();
    await expect(page.getByText('🚫 Anulada').first()).toBeVisible();
    await expect(page.getByText('Devolución del cliente').first()).toBeVisible();

    // 4. Registrar 1 venta vigente ($ 8.400) + 1 gasto Caja Menor ($ 5.000) y validar P&G en #/reports y #/margins
    await page.goto('/#/create-sale');
    const posList2 = page.getByRole('list', { name: 'Productos disponibles' });
    const posAddMilk2 = posList2.getByRole('button', { name: /Agregar Leche Entera Colanta 1L/i });
    await posAddMilk2.click();
    await posAddMilk2.click();
    await page.getByRole('button', { name: /Pago exacto de/i }).click();
    await page.getByRole('button', { name: /Confirmar venta/i }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Venta registrada exitosamente' })).toBeVisible();

    await page.getByRole('button', { name: /Caja Menor/i }).first().click();
    const pettyDialog = page.getByRole('dialog', { name: /Caja Menor y Gastos del Turno/i });
    await pettyDialog.getByRole('button', { name: /Bolsas e Insumos/i }).click();
    await pettyDialog.getByRole('button', { name: '$ 5.000' }).click();
    await pettyDialog.getByLabel(/Concepto \/ Descripción/i).fill('Bolsas turno');
    await pettyDialog.getByRole('button', { name: /Registrar Salida de Caja/i }).click();
    await expect(pettyDialog.getByRole('status')).toContainText('Salida registrada: $ 5.000');
    await pettyDialog.getByRole('button', { name: 'Listo' }).click();

    await page.goto('/#/reports');
    const pnlReports = page.getByRole('region', { name: 'Estado de Resultados de Utilidad Neta Real' });
    await expect(pnlReports).toBeVisible();
    await expect(pnlReports).toContainText('1 anulada excluida');
    await expect(pnlReports).toContainText('Ingresos Netos');
    await expect(pnlReports).toContainText('Margen Bruto');
    await expect(pnlReports).toContainText('-$ 5.000');
    await expect(pnlReports).toContainText('UTILIDAD NETA REAL');

    await page.goto('/#/margins');
    const pnlMargins = page.getByRole('region', { name: 'Estado de Resultados de Utilidad Neta Real' });
    await expect(pnlMargins).toBeVisible();
    await expect(pnlMargins).toContainText('UTILIDAD NETA REAL');
  });

  test('13. Venta a Granel por Peso / Valor COP en POS, Kiosco iPad y Tienda Vecinal + Kardex Trazable en #/inventory', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 1. POS (#/create-sale): Venta por Valor COP ($3.000 de Papa Criolla -> 0.75 lb)
    await page.goto('/#/create-sale');
    const posList = page.getByRole('list', { name: 'Productos disponibles' });
    const bulkPosCard = posList.getByRole('button', { name: /Agregar Papa Criolla a Granel/i }).first();
    await expect(bulkPosCard).toBeVisible();
    await bulkPosCard.click();

    const calcDialog = page.getByRole('dialog');
    await expect(calcDialog).toBeVisible();
    await calcDialog.getByRole('tab', { name: /Por Valor \(COP\)/i }).click();
    await calcDialog.getByRole('button', { name: '$ 3.000' }).click();
    await calcDialog.getByRole('button', { name: /Agregar 0\.75 lb/i }).click();
    await expect(calcDialog).not.toBeVisible();

    await expect(page.getByText('0.75 lb').first()).toBeVisible();
    await page.getByRole('button', { name: /Pago exacto de/i }).click();
    await page.getByRole('button', { name: /Confirmar venta/i }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Venta registrada exitosamente' })).toBeVisible();

    // 2. Inventario (#/inventory): Visor de Kardex trazable y Ajuste Manual Auditable
    await page.goto('/#/inventory');
    await expect(page.getByText('Papa Criolla a Granel').first()).toBeVisible();

    const kardexBtn = page
      .getByRole('button', { name: 'Ver Kardex de Papa Criolla a Granel' })
      .filter({ visible: true })
      .first();
    await expect(kardexBtn).toBeVisible();
    await kardexBtn.click();

    const kardexDialog = page.getByRole('dialog', { name: /Kardex de Inventario/i });
    await expect(kardexDialog).toBeVisible();
    await expect(kardexDialog.getByText('Inventario inicial bulto 30 lb')).toBeVisible();
    await expect(kardexDialog.getByText('Venta en mostrador POS')).toBeVisible();

    await kardexDialog.getByRole('button', { name: /Ajuste Manual de Stock/i }).click();
    await kardexDialog.getByLabel(/Cantidad/i).fill('1.25');
    await kardexDialog.getByRole('button', { name: 'Conteo físico de bodega' }).click();
    await kardexDialog.getByRole('button', { name: /Guardar Ajuste en Kardex/i }).click();

    await expect(kardexDialog.getByText(/stock actualizado a 30\.5 lb/i)).toBeVisible();
    await kardexDialog.getByRole('button', { name: 'Cerrar', exact: true }).first().click();
    await expect(kardexDialog).not.toBeVisible();

    // 3. Kiosco iPad (#/kiosco/surtifacil): Compra a granel 1/2 lb (0.5 lb)
    await page.goto('/#/kiosco/surtifacil');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SurtiFácil Abastos Central');

    const kioskWeightBtn = page
      .getByRole('button', { name: /Pesar y agregar Papa Criolla a Granel al pedido/i })
      .first();
    await expect(kioskWeightBtn).toBeVisible();
    await kioskWeightBtn.click();

    const kioskCalcDialog = page.getByRole('dialog');
    await expect(kioskCalcDialog).toBeVisible();
    await kioskCalcDialog.getByRole('button', { name: /½ lb/i }).click();
    await kioskCalcDialog.getByRole('button', { name: /Agregar 0\.5 lb/i }).click();
    await expect(kioskCalcDialog).not.toBeVisible();

    const kioskContinue = page.getByRole('button', { name: /CONTINUAR PEDIDO/i }).first();
    if (!(await kioskContinue.isVisible())) {
      await page.getByRole('button', { name: /Ver canasta con 1 productos/i }).click();
    }
    await kioskContinue.click();
    await page.getByLabel(/Tu Nombre o Apellido/i).fill('Don Germán Granel');
    await page.getByRole('button', { name: /Siguiente: Forma de Pago/i }).click();
    await page.getByRole('button', { name: /Confirmar y Sacar Turno/i }).click();
    await expect(page.getByText(/¡Pedido Registrado con Éxito!/i)).toBeVisible();

    // 4. Tienda Vecinal (#/tienda/surtifacil): Compra por Valor ($2.000 de Papa Criolla = 0.5 lb)
    await page.goto('/#/tienda/surtifacil');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SurtiFácil Abastos Central');

    const storeWeightBtn = page
      .getByRole('button', { name: /Elegir peso de Papa Criolla a Granel/i })
      .first();
    await expect(storeWeightBtn).toBeVisible();
    await storeWeightBtn.click();

    const storeCalcDialog = page.getByRole('dialog');
    await expect(storeCalcDialog).toBeVisible();
    await storeCalcDialog.getByRole('tab', { name: /Por Valor \(COP\)/i }).click();
    await storeCalcDialog.getByRole('button', { name: '$ 2.000' }).click();
    await storeCalcDialog.getByRole('button', { name: /Agregar 0\.5 lb/i }).click();
    await expect(storeCalcDialog).not.toBeVisible();

    await page.getByRole('button', { name: /Abrir canasta y confirmar pedido/i }).click();
    await page.getByLabel(/Tu Nombre y Apellido \*/i).fill('Doña Rosa Granel');
    const addrInput = page.getByLabel(/Dirección de Entrega \*/i);
    if (await addrInput.isVisible()) {
      await addrInput.fill('Calle 48 # 32-10');
    }
    await page.getByRole('button', { name: /Confirmar Pedido Vecinal/i }).click();

    await expect(page).toHaveURL(/#\/pedido\//);
    await expect(page.getByRole('heading', { name: /Rastreo de Pedido en Vivo/i })).toBeVisible();
    await expect(page.getByText(/Doña Rosa Granel/i)).toBeVisible();
  });

  test('14. Turnos de Caja con Base Inicial COP, Sangrías de Seguridad, Descuento en Arqueo y Trazabilidad por Cajero (Tarea 33)', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);

    // 1. Iniciar sesión como Cajero para validar apertura, sangría y bloqueo RBAC de anulación
    await page.goto('/#/login');
    await page.getByRole('button', { name: /Cajero/i }).first().click();
    await expect(page.getByRole('complementary', { name: 'Menú principal' })).toBeVisible();
    await page.goto('/#/create-sale');
    await expect(page.getByRole('heading', { name: 'Nueva venta', level: 2 })).toBeVisible();

    // Verificar cero desbordamiento horizontal en POS
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasOverflow).toBe(false);

    // 2. Abrir Turno de Caja con preset $ 150.000 COP (Turno Mañana)
    await page.getByRole('button', { name: /Turno \/ Sangrías/i }).first().click();
    const shiftDialog = page.getByRole('dialog', {
      name: /Turnos de Caja y Sangrías de Seguridad/i,
    });
    await expect(shiftDialog).toBeVisible();

    await shiftDialog.getByRole('button', { name: /Turno Mañana/i }).click();
    await shiftDialog.getByRole('button', { name: '$ 150.000' }).click();
    await shiftDialog.getByRole('button', { name: /Abrir Turno de Caja/i }).click();

    await expect(shiftDialog.getByRole('status')).toContainText('Turno #1 abierto con base de $ 150.000');
    await expect(shiftDialog.getByText('🟢 Turno #1 Abierto')).toBeVisible();

    // 3. Registrar Sangría de Seguridad de $ 50.000 hacia Caja Fuerte
    await shiftDialog.getByRole('button', { name: /Sangrías/i }).click();
    await shiftDialog.getByRole('button', { name: /Caja Fuerte \/ Bodega/i }).click();
    await shiftDialog.getByRole('button', { name: '$ 50.000' }).click();
    await shiftDialog.getByLabel(/Motivo \/ Concepto/i).fill('Resguardo preventivo billetes de 50');
    await shiftDialog.getByLabel(/Recibido por \/ Custodia/i).fill('Caja fuerte principal');
    await shiftDialog.getByRole('button', { name: /Registrar Sangría de Seguridad/i }).click();

    await expect(shiftDialog.getByRole('status')).toContainText('Sangría registrada: $ 50.000');

    // Rol Cajero NO puede anular sangrías
    await expect(
      shiftDialog.getByRole('button', { name: /Anular sangría Resguardo preventivo billetes de 50/i })
    ).toHaveCount(0);
    await expect(shiftDialog.getByText(/Solo Admin o Gerente puede anular sangrías/i)).toBeVisible();

    // 4. Pasar directo a Arqueo y Cerrar Turno: Base $150.000 + Ventas $50.000 - Sangría $50.000 = $150.000 esperado
    await shiftDialog.getByRole('button', { name: /Arqueo y Cerrar Turno/i }).first().click();
    const closingDialog = page.getByRole('dialog', { name: /Arqueo y Cierre de Caja/i });
    await expect(closingDialog).toBeVisible();

    await expect(closingDialog.getByText(/Turno #1/i)).toBeVisible();
    await expect(closingDialog.getByText(/Sangrías Seguridad \(1\)/i)).toBeVisible();
    await expect(closingDialog.getByText('-$ 50.000')).toBeVisible();
    await expect(closingDialog.getByLabel(/Base de Apertura/i)).toHaveAttribute('readonly', '');

    // Contar $ 150.000 físicos (1 billete de 100k + 1 billete de 50k) -> Cuadrado ($ 0)
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 100.000' }).click();
    await closingDialog.getByRole('button', { name: 'Sumar billete de $ 50.000' }).click();
    await expect(closingDialog.getByText(/Cuadrado \(\$ 0\)/i)).toBeVisible();

    await closingDialog.getByRole('button', { name: /Cerrar Caja y Generar Acta/i }).click();
    const savedDialog = page.getByRole('dialog', { name: /Acta de Cierre/i });
    await expect(savedDialog.getByText(/Cierre de Caja Guardado con Éxito/i)).toBeVisible();
    await expect(savedDialog.getByText(/Sangrías de Seguridad retiradas durante el turno/i)).toBeVisible();

    // 5. Tirilla térmica incluye Apertura y Sangrías Caja (-)
    await savedDialog.getByRole('button', { name: /Imprimir Tirilla/i }).click();
    const thermalDialog = page.getByRole('dialog').filter({ hasText: /ACTA DE ARQUEO Y CIERRE DE CAJA/i });
    await expect(thermalDialog.getByText(/Sangrías Caja \(-\):/i)).toBeVisible();
    await expect(thermalDialog.getByText(/Apertura:/i)).toBeVisible();
    await thermalDialog.getByRole('button', { name: /Cerrar/i }).first().click();
    await savedDialog.getByRole('button', { name: 'Listo' }).click();

    // 6. Reabrir Turno / Sangrías y verificar en Historial que el Turno #1 quedó cerrado Cuadrado
    await page.getByRole('button', { name: /Turno \/ Sangrías|Turno #1/i }).first().click();
    const reopenedDialog = page.getByRole('dialog', {
      name: /Turnos de Caja y Sangrías de Seguridad/i,
    });
    await reopenedDialog.getByRole('button', { name: /Historial/i }).click();
    await expect(reopenedDialog.getByText('Turno #1', { exact: true })).toBeVisible();
    await expect(reopenedDialog.getByText(/Cerrado Cuadrado/i)).toBeVisible();
    await expect(reopenedDialog.getByText(/Sangrías realizadas \(1\)/i)).toBeVisible();
  });

  test('15. Cuentas por Pagar a Proveedores: facturas a crédito, vencimientos, abono desde caja con impacto en arqueo y RBAC Cajero', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 1. Navegar a Cuentas por Pagar (#/payables)
    await page.goto('/#/payables');
    await expect(page.getByRole('heading', { name: 'Cuentas por Pagar', level: 2 })).toBeVisible();
    await expect(page.getByText('FAC-BAV-4410')).toBeVisible();
    await expect(page.getByText('FAC-COL-8821')).toBeVisible();
    await expect(page.getByText('$ 980.000')).toBeVisible();

    // 2. Registrar nueva factura a crédito de Postobón por $ 200.000 COP a +15 días
    await page.getByRole('button', { name: /Nueva Factura a Crédito/i }).click();
    const createDialog = page.getByRole('dialog', {
      name: /Registrar Factura a Crédito de Proveedor/i,
    });
    await expect(createDialog).toBeVisible();

    await createDialog.getByLabel(/Proveedor \/ Distribuidora/i).selectOption('supp-postobon');
    await createDialog.getByLabel(/# Factura o Remisión/i).fill('FAC-POS-902');
    await createDialog.getByLabel(/Valor Total de la Factura \(COP\)/i).fill('200000');
    await createDialog.getByRole('button', { name: '+15 días' }).click();
    await createDialog.getByRole('button', { name: /Guardar Factura/i }).click();

    await expect(page.getByText('FAC-POS-902', { exact: true })).toBeVisible();
    await expect(page.getByText('$ 1.180.000')).toBeVisible();

    // 3. Registrar abono parcial de $ 80.000 en Efectivo de Caja sobre FAC-POS-902
    await page.getByRole('button', { name: 'Abonar factura FAC-POS-902' }).click();
    const payDialog = page.getByRole('dialog', { name: /Registrar Abono · FAC-POS-902/i });
    await expect(payDialog).toBeVisible();

    await payDialog.getByLabel(/Valor del Abono \(COP\)/i).fill('80000');
    await payDialog.getByRole('button', { name: /Efectivo de Caja/i }).click();
    await payDialog.getByLabel(/Comprobante \/ Referencia/i).fill('RC-E2E-80');
    await expect(payDialog.getByText('$ 120.000')).toBeVisible();
    await payDialog.getByRole('button', { name: /Confirmar Abono/i }).click();

    await expect(page.getByRole('status')).toContainText('Nuevo saldo: $ 120.000');

    // 4. Consultar detalle de factura y pestaña Cartera por Proveedor
    await page.getByRole('button', { name: 'Ver detalle de factura FAC-POS-902' }).click();
    const detailDialog = page.getByRole('dialog', { name: /Factura FAC-POS-902/i });
    await expect(detailDialog.getByText('$ 80.000').first()).toBeVisible();
    await expect(detailDialog.getByText(/Ref: RC-E2E-80/i)).toBeVisible();
    await detailDialog.getByRole('button', { name: 'Cerrar' }).first().click();

    await page.getByRole('button', { name: /Cartera por Proveedor/i }).click();
    await expect(page.getByText(/Ver facturas \(Postobón Distribuidora Sur\)/i)).toBeVisible();

    // 5. Verificar en Arqueo / Cierre COP que el abono en efectivo de caja descuenta -$ 80.000
    await page.goto('/#/dashboard');
    await page.getByRole('button', { name: /Arqueo \/ Cierre COP/i }).first().click();
    const closingDialog = page.getByRole('dialog', { name: /Arqueo y Cierre de Caja/i });
    await expect(closingDialog).toBeVisible();
    await expect(closingDialog.getByText(/Abonos Proveedores \(1\)/i)).toBeVisible();
    await expect(closingDialog.getByText('-$ 80.000')).toBeVisible();
    await closingDialog.getByRole('button', { name: 'Cancelar' }).click();

    // 6. Verificar bloqueo RBAC de Cajero al intentar entrar a #/payables
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: /Entrar como Cajero/i }).click();
    await expect(page).toHaveURL(/#\/create-sale/);
    await page.goto('/#/payables');
    await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
  });

  test('16. Gestión de Domicilios y Repartidores: pedido web con billete $50k, asignación, rastreo con vueltas, entrega, liquidación en arqueo y RBAC Cajero', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);

    // 1. Vecino realiza pedido a domicilio desde #/tienda/surtifacil pagando con billete de $ 50.000
    await page.goto('/#/tienda/surtifacil');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SurtiFácil Abastos Central');
    await page.getByRole('button', { name: /AGREGAR/i }).first().click();

    await page.getByRole('button', { name: /Abrir canasta y confirmar pedido/i }).click();
    await page.getByLabel(/Tu Nombre y Apellido \*/i).fill('Don Hernán Domicilio');
    await page.getByLabel(/Dirección de Entrega \*/i).fill('Carrera 76 # 32-10 Apto 101');
    await page.getByRole('button', { name: '$ 50.000', exact: true }).click();
    await expect(page.getByText(/El domiciliario llevará vueltas de: \$ 42\.300/i)).toBeVisible();

    await page.getByRole('button', { name: /Confirmar Pedido Vecinal/i }).click();
    await expect(page).toHaveURL(/#\/pedido\//);
    const trackingUrl = page.url();

    // 2. Admin inicia sesión, crea repartidor en #/deliveries y asigna el pedido con control de vueltas
    await loginAsStaffAdmin(page);
    await page.goto('/#/deliveries');
    await expect(page.getByRole('heading', { name: 'Gestión de Domicilios', level: 2 })).toBeVisible();
    await expect(page.getByText('Don Hernán Domicilio')).toBeVisible();

    await page.getByRole('button', { name: /Nuevo Repartidor/i }).click();
    const drvDialog = page.getByRole('dialog', { name: /Nuevo Repartidor del Barrio/i });
    await drvDialog.getByLabel(/Nombre Completo \*/i).fill('Andrés Moto');
    await drvDialog.getByLabel(/WhatsApp \/ Celular/i).fill('3051112233');
    await drvDialog.getByLabel(/Placa o Referencia/i).fill('ABC-99G');
    await drvDialog.getByRole('button', { name: /Registrar Repartidor/i }).click();
    await expect(page.getByRole('status')).toContainText('Repartidor Andrés Moto agregado');

    await page.getByRole('button', { name: /Asignar y Despachar/i }).first().click();
    const assignDialog = page.getByRole('dialog', { name: /Asignar Domicilio/i });
    await assignDialog.getByLabel(/Repartidor del Barrio \*/i).selectOption({ label: '🏍️ Andrés Moto (ABC-99G)' });
    await expect(assignDialog.getByText('$ 42.300')).toBeVisible();
    await assignDialog.getByRole('button', { name: /Confirmar Despacho/i }).click();
    await expect(page.getByRole('status')).toContainText('despachado con Andrés Moto');

    // 3. Verificar en el rastreo público #/pedido/:token el repartidor asignado y vueltas listas
    await page.goto(trackingUrl);
    await expect(page.getByText(/Repartidor asignado:/i)).toBeVisible();
    await expect(page.getByText('Andrés Moto', { exact: true })).toBeVisible();
    await expect(page.getByText(/Lleva vueltas listas:/i)).toBeVisible();
    await expect(page.getByText('$ 42.300').first()).toBeVisible();

    // 4. Volver a #/deliveries, marcar entregado y liquidar repartidor pagando $ 3.500 de domicilio desde caja
    await page.goto('/#/deliveries');
    await page.getByRole('button', { name: /Marcar Entregado/i }).first().click();
    await expect(page.getByRole('status')).toContainText('entregado y facturado');

    await page.getByRole('button', { name: /Ir a Liquidar \(Andrés Moto\)/i }).click();
    const settleDialog = page.getByRole('dialog', { name: /Liquidar Repartidor · Andrés Moto/i });
    await expect(settleDialog).toBeVisible();
    await settleDialog.getByRole('button', { name: /Usar valor domicilios \(\$ 3\.500\)/i }).click();
    await expect(settleDialog.getByText(/Cuadrado \(\$ 0\)/i)).toBeVisible();
    await settleDialog.getByRole('button', { name: /Confirmar Liquidación/i }).click();
    await expect(page.getByRole('status')).toContainText('Liquidación #1 de Andrés Moto');

    // 5. Verificar en Arqueo / Cierre COP que el pago domiciliario descuenta -$ 3.500
    await page.goto('/#/dashboard');
    await page.getByRole('button', { name: /Arqueo \/ Cierre COP/i }).first().click();
    const closingDialog = page.getByRole('dialog', { name: /Arqueo y Cierre de Caja/i });
    await expect(closingDialog).toBeVisible();
    await expect(closingDialog.getByText(/Pagos Domiciliarios \(1\)/i)).toBeVisible();
    await expect(closingDialog.getByText('-$ 3.500')).toBeVisible();
    await closingDialog.getByRole('button', { name: 'Cancelar' }).click();

    // 6. Cajero puede operar #/deliveries pero NO puede crear repartidores (RBAC)
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: /Entrar como Cajero/i }).click();
    await expect(page).toHaveURL(/#\/create-sale/);
    await page.goto('/#/deliveries');
    await expect(page.getByRole('heading', { name: 'Gestión de Domicilios', level: 2 })).toBeVisible();
    await expect(page.getByRole('button', { name: /Nuevo Repartidor/i })).toHaveCount(0);
  });

  test('17. Importación Masiva CSV/Excel, Actualización de Precios en Lote y Asistente de Canasta Colombiana + RBAC Cajero', async ({
    page,
  }) => {
    await setupProductionE2EHarness(page);
    await loginAsStaffAdmin(page);

    // 1. Abrir Inventario y cargar un kit desde el Asistente Rápido de Canasta Colombiana
    await page.goto('/#/inventory');
    await expect(page.getByRole('heading', { name: 'Inventario y Catálogo', level: 2 })).toBeVisible();

    await page.getByRole('button', { name: /Canasta Rápida/i }).first().click();
    const basketDialog = page.getByRole('dialog', { name: /Canasta Familiar Colombiana/i });
    await expect(basketDialog).toBeVisible();

    await basketDialog.getByRole('button', { name: /Desayuno Paisa y Lácteos/i }).click();
    await basketDialog.getByRole('button', { name: /Cargar \d+ productos a mi catálogo/i }).click();
    await expect(basketDialog.getByText(/Tu catálogo está listo para vender/i)).toBeVisible();
    await basketDialog.getByRole('button', { name: /Ver en Inventario/i }).click();

    await expect(page.getByText('Chocolate Corona 500g').first()).toBeVisible();

    // 2. Abrir Importación Masiva CSV/Excel: actualizar precio de producto existente + crear producto a granel + validar fila inválida
    await page.getByRole('button', { name: /Importar CSV \/ Precios/i }).first().click();
    const importDialog = page.getByRole('dialog', { name: /Importar Catálogo y Actualizar Precios/i });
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

    await importDialog.getByRole('button', { name: /Importar 2 producto\(s\)/i }).click();
    await expect(importDialog.getByText(/Lote procesado con éxito/i)).toBeVisible();
    await importDialog.getByRole('button', { name: /Listo, volver al catálogo/i }).click();

    await expect(page.getByText('Yuca Fresca Llanera').first()).toBeVisible();

    // 3. Verificar bloqueo RBAC de Cajero en #/inventory (sin botones de importación masiva ni canasta rápida)
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.getByRole('button', { name: /Entrar como Cajero/i }).click();
    await expect(page).toHaveURL(/#\/create-sale/);
    await page.goto('/#/inventory');
    await expect(page.getByRole('heading', { name: 'Inventario y Catálogo', level: 2 })).toBeVisible();
    await expect(page.getByRole('button', { name: /Canasta Rápida/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Importar CSV \/ Precios/i })).toHaveCount(0);
  });
});
