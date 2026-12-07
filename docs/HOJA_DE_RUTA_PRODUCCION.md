# Hoja de Ruta hacia Producción — SurtiFácil SaaS (`surtifacil`)

Este archivo es la **fuente de verdad persistente entre sesiones** para el comando `/avanzar`. Cada vez que una tarea se planifica, construye, valida con pruebas unitarias y Playwright, y se sube al repositorio (`git commit` + `git push` para despliegue en Cloudflare Pages), se marca con `[x]` aquí.

---

## Visión de Producto y Modelo de Negocio (SaaS para Abastos y Tiendas de Barrio en Medellín)

**SurtiFácil SaaS** transforma cualquier tienda de barrio, minimercado, legumbrería o local de abastos en Medellín y el Valle de Aburrá en un comercio digitalizado, rentable y sin fricción operativa:

1. **Arquitectura 100 % Cloud-Native de Costo Cero Inicial:**
   - **Autenticación:** Firebase Authentication (`surtifacilapp`) para identidad segura (Email/Contraseña y Google).
   - **Frontend, API y Base de Datos:** Cloudflare Pages (`https://surtifacil.pages.dev`) + Cloudflare Pages Functions (`/api/*`) + **Cloudflare D1 SQLite Serverless** (`surtifacil-db`) con aislamiento estricto multi-tenant por `negocio_id`.
2. **Cuatro Pilares Comerciales para el Tendero Paisa:**
   - **Control Total del Negocio desde su Panel Staff:** Inventario por unidades/libras/cubetas, escáner de códigos de barras, márgenes reales, órdenes a proveedores, libro digital de **Fiados** y arqueo de caja en pesos colombianos (`COP`).
   - **Modo Kiosco / iPad Afuera del Local (`/kiosco/:slug`):** Pantalla táctil de autoatención en la entrada del local donde los clientes arman su pedido en segundos, obtienen su número de turno y descongestionan el mostrador en hora pico.
   - **Vitrina Vecinal (`/tienda/:slug`) + Afiche QR Imprimible:** Catálogo digital del barrio con pedidos a domicilio o para recoger.
   - **Bot Sarin impulsado por DeepSeek API (`deepseek-chat`):**
     - **Sarin Vecino (WhatsApp y Web):** Atiende clientes 24/7, consulta stock real en D1, arma el mercado y registra el domicilio automáticamente.
     - **Sarin Copiloto Tendero (Voz Manos Libres en POS + Analítica):** Permite facturar dictando con la voz y responder preguntas gerenciales del negocio al instante.

---

## Tareas Completadas (`[x]`)

- [x] **Paso 1 — Conexión de Repositorio y Despliegue de Producción en Cloudflare Pages (`https://surtifacil.pages.dev`):**
  - Configurado `Root directory: web`, preset `React (Vite)`, comando `npm run build`, salida `dist` y `NODE_VERSION=22` en Cloudflare Pages.
  - Creado [`web/public/_redirects`](../web/public/_redirects) para soporte de rutas SPA y script `build` de respaldo en [`package.json`](../package.json).
  - Verificado despliegue en vivo respondiendo `200 OK` con PWA y Service Worker activos.
- [x] **Paso 2 — Configuración de Autenticación Exclusiva en Firebase (`surtifacilapp`):**
  - Registrada la aplicación web `surtifacil-web` en el proyecto Firebase `surtifacilapp` (`595703512941`).
  - Habilitados los proveedores de acceso **Correo electrónico/contraseña** y **Google**.
  - Configuradas las variables `VITE_FIREBASE_*` y `VITE_BACKEND_URL=https://surtifacil.pages.dev` tanto en Cloudflare Pages como en [`web/.env.local`](../web/.env.local).
- [x] **Paso 3 — Creación y Vinculación de Base de Datos Serverless Cloudflare D1 (`surtifacil-db`):**
  - Creada la base de datos D1 `surtifacil-db` (UUID: `33619f1c-3375-48d4-a04d-3a882de4349c`) y vinculada como binding `DB` en Cloudflare Pages (`Production` y `Preview`).
  - Diseñado y ejecutado el esquema relacional inicial en [`docs/schema-d1.sql`](./schema-d1.sql) con las 9 tablas base e índices operativos.
  - Definido el sistema de diseño y estándares de ingeniería en [`DESIGN.md`](../DESIGN.md) y creada la skill automatizada `/avanzar`.
- [x] **Tarea 1 — Capa de API Serverless en Cloudflare Pages Functions (`/api/*`), Esquema Multi-Tenant (`negocio_id`) en D1 y Verificación JWT de Firebase Auth:**
  - Creado esquema relacional multi-tenant e insertadas semillas en [`docs/schema-d1.sql`](./schema-d1.sql) para el negocio insignia `surtifacil` y SuperAdmin `andres.san1404@gmail.com`.
  - Construido el verificador criptográfico JWT RS256 con Web Crypto API en [`web/functions/_lib/firebaseAuth.ts`](../web/functions/_lib/firebaseAuth.ts) contra claves públicas de Google y soporte de tokens de desarrollo.
  - Implementado middleware de autenticación y aislamiento multi-tenant en [`web/functions/_lib/authMiddleware.ts`](../web/functions/_lib/authMiddleware.ts) con soporte para switch de local del SuperAdmin vía `X-Negocio-Id`.
  - Construido el enrutador de API en [`web/functions/api/[[route]].ts`](../web/functions/api/[[route]].ts) cubriendo `/health`, `/auth/me`, `/auth/provision`, `/auth/provision-user`, `/auth/sync-claims`, catálogo `/products` (CRUD multi-tenant), ventas `/sales` (transacciones atómicas con descuento de stock y cargos de fiado), `/credits` (clientes y libro de fiados con validación de no sobre-abono), `/suppliers` y órdenes `/orders` (con incremento de stock en recepción) y gestión de empleados `/users`.
  - Verificado con 9/9 pruebas unitarias de API en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts) (289/289 tests en Vitest pasando en verde), build de producción sin errores y 8/8 tests de Playwright pasando en verde.

---

## Matriz de 6 Niveles de Modelo y Esfuerzo (3.8 Flash + Argon)

Para maximizar la eficiencia de tokens y la precisión de razonamiento en cada sesión independiente con `/avanzar`, cada tarea pendiente se clasifica eligiendo **exactamente uno** de estos 6 niveles:

1. **`3.8 Flash (Low)`**: Cambios cosméticos, copy, variables de entorno o ajustes CSS aislados.
2. **`3.8 Flash (Medium)`**: Modales, formularios estándar, generadores Canvas (afiches QR) y reportes de solo lectura.
3. **`3.8 Flash (High)`**: Refactorizaciones modulares masivas, integración de múltiples componentes y APIs REST serverless.
4. **`Argon (Low)`**: Lógica de mostrador sensible con APIs de hardware (Fullscreen API, alertas acústicas Web Audio API).
5. **`Argon (Medium)`**: Algoritmos complejos de servidor, transacciones atómicas multitabla y orquestación de IA (DeepSeek + Function Calling / Web Speech).
6. **`Argon (High)`**: Arquitecturas complejas, sincronización offline bidireccional (IndexedDB + replay de colas) y suites E2E integrales.

---

## Tareas Pendientes por Ejecutar con `/avanzar` (`[ ]`)

- [x] **Tarea 2 — Enlace Completo de Servicios Frontend a Cloudflare D1 y Eliminación de Firestore en Cliente:**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica:**
    1. Cliente HTTP unificado [`web/src/services/apiClient.ts`](../web/src/services/apiClient.ts) implementado con inyección automática de Bearer Token de Firebase Auth, header multi-tenant `X-Negocio-Id`, tipado de errores (`ApiError`), control de tenant override y bus de eventos reactivo (`emitDataChange` / `onDataChange`).
    2. Refactorizados todos los servicios de dominio a Cloudflare D1 (`authService.ts`, `productService.ts`, `saleService.ts`, `creditService.ts`, `supplierService.ts`, `reportService.ts`, `stockAlertService.ts`, `whatsappService.ts`) manteniendo el modo mock para entornos de desarrollo y pruebas.
    3. Eliminada completamente la dependencia de `firebase/firestore` en el cliente (`firebase/config.ts`), logrando una reducción de **323.37 kB** en el bundle de producción (`firebase-vendor` pasó de 493.69 kB a 170.32 kB; 35.86 kB gzip).
    4. 100% de las pruebas unitarias en verde (33 suites, 282 tests aprobados en Vitest), build de producción (`npm run build:web`) sin advertencias ni errores y suite Playwright ejecutada.

- [x] **Tarea 3 — Rediseño de Navegación Administrativa (Patrón HoneyBook), Pasillos y Catálogo Táctil (Sinergia Rappi Aisles + Blinkit) y Configuración del Local (`/inventario` y `/configuracion`):**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica:**
    1. **Navegación HoneyBook:** Barra lateral oscura (`bg-sf-dark`) en [`AppShell.tsx`](../web/src/components/layout/AppShell.tsx) y [`navItems.ts`](../web/src/components/layout/navItems.ts) con cabecera de tienda ("SurtiFácil", estado "Tienda Abierta"), 6 subgrupos desplegables con chevrons (*Mostrador y Ventas*, *Cartera y Fiados*, *Catálogo y Bodega*, *Proveedores*, *Canales Vecinales*, *Configuración*), barra superior Desktop con botón hero `+ Nueva Venta` y menú emergente de perfil de cajero.
    2. **Explorador de Pasillos (Rappi Aisles):** Cuadrícula de 2 columnas en [`Inventory.tsx`](../web/src/components/Inventory.tsx) con pasillos oficiales de abastos (*Fruver*, *Panadería*, *Lácteos*, *Granos*, *Carnes*, *Snacks*, *Bebidas*, *Aseo*, *Cuidado Personal*) con conteo en vivo de productos y acceso instantáneo.
    3. **Catálogo Táctil en Mostrador (Blinkit):** Riel vertical izquierdo para navegación a un toque entre pasillos, cuadrícula táctil con badges de unidad (`libra`, `kilo`, `litro`, `cubeta`, `paquete`, `unidad`), precios en moneda colombiana con [`formatCOP`](../web/src/utils/currency.ts), badges de stock, switches de visibilidad (*Kiosco iPad*, *Tienda Web*, *En Oferta*) y **Edición Rápida en Línea (Quick Inline Edit)** de precio y stock.
    4. **Gestor de Combos y Kits de Mercado:** Módulo de combos y kits con cálculo de ahorro estimado, gestión de ítems y endpoints serverless `/api/combos` en Cloudflare Pages Functions y D1 (`combos` table).
    5. **Configuración del Negocio:** Nueva vista [`StoreSettings.tsx`](../web/src/components/StoreSettings.tsx) (ruta `#/settings`) con selector de barrios paisas, datos informativos de pago (Nequi / Bancolombia), estado de suscripción y cuota IA Sarin, e **Interruptores de Modalidades de Entrega** (*Habilitar Domicilios* con valor del envío en COP y *Habilitar Retiro en Tienda*), persistidos en `negocios.config_json` en D1.
    6. **100% de Pruebas en Verde:** 35 suites de prueba en Vitest (290 tests aprobados), build de producción sin errores y 8/8 pruebas E2E en Playwright aprobadas.

- [x] **Tarea 4 — Plataforma SaaS Multi-Tenant para Abastos en Medellín: Landing Comercial (Patrón Mobbin Food & Drink), Rediseño de Login, Planes, Registro de Locales (`/registro-negocio`) y Panel SuperAdmin (`/super-admin`):**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Objetivo:** Convertir SurtiFácil en un SaaS comercializable para cientos de tiendas de barrio en Medellín, dotándolo de una landing page pública de alta conversión, login moderno con split-screen, control centralizado de suscripciones y cuotas de IA por tienda.
  - **Evidencia Técnica de Implementación:**
    1. **Landing Page Comercial (`LandingPage.tsx` en `#/landing`):** Construida siguiendo el patrón Food & Drink Home de Mobbin con hero de alto impacto (*"Moderniza tu mostrador de abastos, fiados y ventas en Medellín"*), CTAs directos (`[ Registrar mi Tienda Gratis ]` y `[ Ver Demostración en Vivo ]`), vitrina interactiva de pasillos Rappi con selector de categorías Blinkit, canasta de mercado interactiva con cálculo en vivo en `formatCOP` y selector visual de los 4 planes offline.
    2. **Rediseño de Login (`Login.tsx`):** Renovado con arquitectura split-screen (patrón Food & Drink Login en Mobbin). Panel izquierdo en desktop con identidad visual de abastos y viñetas de valor; panel derecho ergonómico con botón Google estilizado, campos con iconos, botón accesible para alternar visibilidad de clave (`👁️`), enlaces directos a captación (`#/registro-negocio`) y vitrina comercial (`#/landing`).
    3. **Definición de Planes y Modelos SaaS (`web/src/types/tenant.ts` y `tenantService.ts`):** Modelados los 4 planes SaaS offline (Prueba 3d $5.000 COP / 300 turnos IA, Semanal 7d $19.900 COP / 700 turnos IA, Quincenal 15d $34.900 COP / 1.500 turnos IA, Mensual 30d $59.900 COP / 3.000 turnos IA y Enterprise Insignia ilimitado) junto a la lista oficial de barrios y comunas de Medellín.
    4. **Página de Captación y Registro de Tiendas (`RegisterStore.tsx` en `#/registro-negocio`):** Formulario intuitivo con selector interactivo de planes, generación predictiva de slug para vitrina pública (`#/tienda/:slug`), selector de barrios del Valle de Aburrá y pantalla de bienvenida con resumen de credenciales y botón a WhatsApp.
    5. **Centro de Control SuperAdmin (`SuperAdminStores.tsx` en `#/super-admin`):** Panel exclusivo para `andres.san1404@gmail.com` con 4 KPIs de plataforma (Total Tiendas, Tiendas Activas, Recaudo Estimado Mensual en COP, Consumo Global Sarin IA), tabla de locales con filtros y búsqueda, botones de renovación rápida a 1 clic (`+3d`, `+7d`, `+15d`, `+30d`), suspensión/activación y función **"Operar esta tienda"** para gestionar catálogo y mostrador desde el header (`AppShell.tsx`).
    6. **Banner de Suscripción en Mostrador (`SubscriptionBanner.tsx`):** Integrado en el `Dashboard` mostrando plan activo, días restantes con alerta visual, consumo de Sarin IA con barra de progreso y botón directo para renovar por WhatsApp.
    7. **API Serverless en Cloudflare Pages Functions (`web/functions/api/[[route]].ts`):** Endpoints públicos `POST /api/registro-negocio` y privados `GET /api/super-admin/negocios`, `PUT /api/super-admin/negocios/:id`, `POST /api/super-admin/negocios/:id/renovar` con transacciones seguras y aislamiento multi-tenant.
    8. **100% de Pruebas en Verde:** 36 suites de Vitest (299 tests aprobados), build de producción impecable (`tsc && vite build`) y 10/10 pruebas E2E en Playwright aprobadas en navegadores desktop, mobile y tablet.

- [x] **Tarea 5 — Modo Kiosco Táctil / iPad Afuera del Local (`#/kiosco/:slug`) y Bandeja de Pedidos en Vivo en POS con Alerta Sonora:**
  - **Nivel Recomendado:** `Argon (Low)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica:**
    1. **Tabla y Endpoints Serverless en Cloudflare D1 y Pages Functions:** Endpoints públicos `GET /api/public/store/:slug`, `POST /api/customer-orders` y `GET /api/customer-orders/track/:token`, junto a los endpoints privados de mostrador `GET /api/customer-orders`, `PUT /api/customer-orders/:id/status` y `POST /api/customer-orders/:id/convert-to-sale` con cálculo autoritativo de precios en D1 y emisión de turnos correlativos (`#K-01`).
    2. **Vista Kiosco Táctil de Autoatención (`KioskMode.tsx` en `#/kiosco/:slug`):** Diseñada para iPad/tablets en la entrada del local con objetivos táctiles de `56×56 px`, soporte para `Fullscreen API`, sinergia Rappi Aisles (pasillos ilustrados) + Blinkit (productos táctiles de alto contraste con badges de unidad y precio en `formatCOP`), canasta persistente con controles `+`/`-`, checkout de 2 pasos sin fricción (Nombre del cliente + Efectivo / Transferencia / Fiado) y pantalla de **Turno Gigante** con cuenta regresiva de 15 segundos y reinicio automático.
    3. **Timbre Acústico de Mostrador (`audioAlerts.ts`):** Chime armónico de 2 notas sintetizado mediante la Web Audio API nativa (`playNewOrderChime`) sin dependencias externas, alertando al cajero cuando un cliente genera un turno en el iPad.
    4. **Bandeja de Pedidos en Vivo en POS (`LiveOrdersTray.tsx` y `CreateSale.tsx`):** Pestaña integrada en mostrador con sondeo continuo, visualización de pedidos entrantes de Kiosco/Web y botón de **1 clic: "Facturar y Despachar"** que ejecuta una transacción atómica en D1 descontando stock y emitiendo la venta oficial.
    5. **Integración en Navegación (`AppShell.tsx` y `App.tsx`):** Enlace directo al Modo Kiosco iPad en "Canales y Vecinos" y en el menú móvil, y enrutador hash dedicado para cargar el Kiosco en pantalla completa tanto para clientes sin sesión como para el staff.
    6. **100% de Pruebas en Verde:** 37 suites de Vitest (306 tests aprobados), build de producción impecable (`tsc && vite build`) y 11/11 pruebas E2E en Playwright aprobadas en navegadores desktop, mobile y tablet.

- [x] **Tarea 6 — Catálogo Web Vecinal por Negocio (`#/tienda/:slug`), Rastreo de Pedido en Vivo (`#/pedido/:token`) y Generador de Afiche QR Imprimible:**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica:**
    1. **Catálogo Web Vecinal (`PublicStorefront.tsx` en `#/tienda/:slug`):** Storefront público y responsive con cabecera personalizada del local (nombre, barrio, horario, WhatsApp y estado Abierto), chips de modalidades de entrega (*Domicilios en el barrio* con valor oficial en COP y *Retiro en tienda*), sinergia Rappi Aisles (selector de pasillos de abastos con emojis) + Blinkit (tarjetas táctiles de producto con badges de unidad, precios en `formatCOP` y badges de oferta), combos y kits de mercado con ahorro en COP, canasta flotante interactiva y drawer de checkout vecinal de 2 pasos sin fricción que genera el pedido autoritativo en D1 (`POST /api/customer-orders` con `source: 'web'`).
    2. **Rastreo de Pedido en Vivo (`OrderTracking.tsx` en `#/pedido/:token`):** Vista pública de seguimiento con barra de progreso visual de 4 etapas (*Recibido* ➔ *Alistando tu mercado* ➔ *En camino / Listo para entrega* ➔ *Entregado* o estado de cancelación), sondeo en vivo automático cada 10 segundos, resumen financiero detallado en `formatCOP` y botón directo de contacto con el tendero por WhatsApp con mensaje pre-redactado.
    3. **Generador Autónomo de QR y Afiches Imprimibles en Canvas (`qrCode.ts`, `qrPosterGenerator.ts` y `StoreQRCard.tsx`):** Codificador QR puro en TypeScript (modo Byte, ECC nivel M) sin dependencias externas, generador de afiches en Canvas a 1200×1600 px (formato póster de alta resolución) para *Tienda Vecinal* o *Modo Kiosco iPad*, descarga instantánea en PNG, impresión directa (`window.print`) e integración dentro de la configuración del negocio (`StoreSettings.tsx`) y menú de navegación lateral (`AppShell.tsx`).
    4. **100% de Pruebas en Verde:** 39 suites de prueba en Vitest (318 tests aprobados), build de producción impecable (`tsc && vite build`) y 12/12 pruebas activas de Playwright aprobadas en navegadores desktop, mobile y tablet.

- [x] **Tarea 7 — Integración de DeepSeek API y Bot Sarin Vecino para Pedidos Automáticos por WhatsApp y Chat Web:**
  - **Nivel Recomendado:** `Argon (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor de IA y Control Atómico de Cuota (`deepseekEngine.ts`):** Implementada integración con DeepSeek API (`https://api.deepseek.com/chat/completions`) compatible con el protocolo OpenAI Chat Completions, con soporte de *Function Calling* (`tools`), autenticación por secreto `DEEPSEEK_API_KEY`, verificación atómica y descuento transaccional de `cuota_ia_usada` en la tabla `negocios` de Cloudflare D1.
    2. **Orquestador Autónomo Sarin Vecino (`sarinCustomerOrchestrator.ts`):** Desarrollado orquestador con personalidad de tendero paisa de Medellín y 4 herramientas autoritativas sobre D1:
       - `consultar_catalogo_abastos`: Búsqueda de víveres, precios en COP, ofertas y combos disponibles en D1.
       - `modificar_canasta_pedido`: Gestión interactiva de la canasta temporal del vecino (`add`, `remove`, `set`, `clear`) validando inventario real en bodega.
       - `confirmar_pedido_cliente`: Lectura de modalidades activas (`permite_domicilio` y `permite_retiro`), solicitud de selección cuando ambas aplican, cálculo del valor de envío en `formatCOP` (`costo_domicilio_cents`), inserción autoritativa en `customer_orders` (`delivery_type: 'delivery' | 'pickup_counter'`), emisión de turno correlativo (`#W-01`) y generación de enlace de rastreo en vivo (`#/pedido/:token`).
       - `consultar_estado_o_escalar`: Consulta del estado en vivo de pedidos o transferencia al tendero con pausa temporal del bot (`handoff` por 2 horas).
       - **Motor de Reglas Resiliente:** Motor de fallback determinístico que garantiza funcionamiento ininterrumpido en entornos sin conexión a DeepSeek o pruebas locales.
    3. **Webhooks de WhatsApp y Endpoints Serverless en D1 (`web/functions/api/[[route]].ts`):**
       - `GET /api/webhooks/whatsapp`: Verificación HMAC y token challenge de Meta WhatsApp Cloud API (`hub.mode`, `hub.challenge`).
       - `POST /api/webhooks/whatsapp`: Recepción de mensajes entrantes, detección multi-tenant del local por teléfono y procesamiento con Sarin.
       - `GET /api/whatsapp/conversations` y `GET /api/whatsapp/conversations/:id/messages`: Bandeja y mensajes en vivo aislados por `negocio_id`.
       - `POST /api/whatsapp/conversations/:id/toggle-bot`: Alternancia de bot activo vs pausa para atención personal del tendero.
       - `POST /api/whatsapp/send`: Envío de mensajes de mostrador a clientes con soporte de contratos Meta.
       - `POST /api/whatsapp/simulate`: Simulador interactivo de pedidos con Sarin desde el panel administrativo.
       - `POST /api/ai/sarin-chat`: Endpoint público para el chat vecinal en tienda web.
    4. **Renovación de Vista Mostrador (`WhatsAppChat.tsx`):** Bandeja en vivo con indicadores de estado (*Bot Sarin Activo* / *Pausado por Tendero*), botón de alternancia rápida a 1 toque, visor de canasta en curso del cliente, y **Simulador Interactivo de Sarin** con presets rápidos (*"Consultar verduras y frutas"*, *"Pedir leche y arroz"*, *"Domicilio en Laureles"*), visualización en tiempo real de herramientas invocadas y link a turno generado.
    5. **100% de Pruebas en Verde:** 40 suites de prueba en Vitest (329 tests aprobados), build de producción impecable (`tsc && vite build`) y 15/15 pruebas activas de Playwright aprobadas en navegadores desktop, mobile y tablet.

- [x] **Tarea 8 — Bot Sarin Copiloto del Tendero: Voz Manos Libres en POS y Consultor Gerencial de Negocio con DeepSeek:**
  - **Nivel Recomendado:** `Argon (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor de Voz Manos Libres en POS (`sarinVoiceParser.ts` y `SarinVoicePOS.tsx`):**
       - Reconocimiento de voz continuo con palabra de activación **"Sarin"** (`Web Speech API` `es-CO`) y botón táctil de micrófono (`min-h-[44px]`).
       - Parser de lenguaje natural con soporte de modismos colombianos ("dos leches", "una libra de arroz", "pagan con 20 mil / 50 mil", "fiado a Don Carlos", "limpiar", "cobrar"), matching difuso contra catálogo y control de stock.
       - Cálculo autoritativo de totales, cálculo de **Vueltas en Tamaño Gigante** (`text-2xl font-black`), alerta de seguridad si el dinero recibido es insuficiente y **Doble Confirmación Didáctica** (síntesis de voz hablada `speakSarinResponse` + tarjeta visual de alto contraste con botones de *Aplicar a la Venta*, *Deshacer* y *Repetir por Voz*).
    2. **Orquestador Analítico y Endpoint Serverless en Cloudflare D1 (`sarinCopilotOrchestrator.ts` y `/api/ai/copilot`):**
       - Integración con DeepSeek API (`callDeepSeekChat` con function calling), verificación y descuento atómico de `cuota_ia_usada` en tabla `negocios` y fallback heurístico determinístico con tono paisa.
       - 4 herramientas analíticas de solo lectura sobre D1:
         * `consultar_ventas_y_ganancias`: ventas totales, costo, ganancia neta en COP y margen % por período (hoy, semana, mes).
         * `consultar_deudores_fiados`: ranking del top 5 de clientes deudores en libro de fiados con saldo en `formatCOP` y teléfonos.
         * `consultar_stock_critico`: productos bajo el mínimo o agotados con datos de proveedor.
         * `sugerir_orden_compra`: cantidades recomendadas de reposición e inversión estimada en COP.
    3. **Copiloto Gerencial Interactivo (`SarinBusinessCopilot.tsx`):**
       - Modal accesible desde la cabecera Desktop (`DesktopTopBar`), menú móvil (`MobileTopBar` y hoja "Más"), barra lateral (`Sidebar`) y tarjeta destacada en el `Dashboard`.
       - Chips de acceso rápido a 1 toque (*"Ventas y Ganancias de Hoy"*, *"Top Clientes en Fiados"*, *"Stock Crítico y Agotados"*, *"Lista Sugerida de Compra"*), chat interactivo con voz y texto, síntesis de voz (`🔊 Escuchar`) y tarjetas visuales ricas para cada herramienta ejecutada.
    4. **100% de Pruebas en Verde:** 42 suites de prueba en Vitest (343 tests aprobados), build de producción impecable (`tsc && vite build`) y 16/16 pruebas activas de Playwright aprobadas en navegadores desktop, mobile y tablet.

- [x] **Tarea 9 — Cierre de Caja con Arqueo Físico de Billetes/Monedas COP, Ticket Térmico (58mm/80mm) y Cobro Amigable de Fiados por WhatsApp:**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Módulo de Arqueo Físico COP y Cierre de Caja (`CashClosingModal.tsx` y tabla `cash_closings` en Cloudflare D1):**
       - Cuadrícula táctil con touch targets $\ge 44\times 44\text{ px}$ para las 11 denominaciones oficiales colombianas: 6 billetes (\$100k, \$50k, \$20k, \$10k, \$5k, \$2k) y 5 monedas (\$1k, \$500, \$200, \$100, \$50) con selectores rápidos y teclado numérico.
       - Comparador en tiempo real entre Efectivo Esperado (Base inicial + Ventas efectivo del turno + Abonos a fiados en efectivo) vs Efectivo Físico Contado.
       - Badges semánticos automáticos de estado: `Cuadrado` (diferencia $0), `Sobrante` (superávit) y `Faltante` (déficit).
       - Persistencia inmutable en tabla `cash_closings` de D1 con endpoints serverless autoritativos (`/api/cash-closings/summary`, `POST /api/cash-closings`, `GET /api/cash-closings`, `GET /api/cash-closings/:id`), emisión de Acta Oficial numerada y fallback en memoria.
       - Accesible desde la barra superior de `CreateSale.tsx` ("🔒 Arqueo / Cierre COP"), la vista `Sales.tsx`, el `Dashboard.tsx`, la barra lateral `Sidebar`, el menú de perfil desktop y la hoja móvil "Más".
    2. **Comprobante Térmico Digital (58mm / 80mm) y Exportación Excel CSV (`ThermalReceiptModal.tsx`, `receiptGenerator.ts`, `csvExporter.ts`):**
       - Modal de vista previa e impresión de tirilla térmica con selector de ancho (58 mm para impresoras portátiles bluetooth y 80 mm para impresoras de mostrador).
       - Reglas `@media print` en `web/src/index.css` que aíslan únicamente la tirilla de compra o de cierre, forzando modo monocromático y ocultando barras, botones y menús.
       - Botón directo para compartir el comprobante estructurado y estilizado con emojis por WhatsApp al cliente o al administrador.
       - Exportador a Excel (`.csv`) con prefijo UTF-8 BOM (`\uFEFF`) para compatibilidad nativa con Microsoft Excel en español y sanitización de inyección de fórmulas CSV.
    3. **Cobro Amigable de Fiados por WhatsApp (`Credits.tsx`):**
       - Botón táctil `📲` de 1 clic en la tabla de clientes deudores y tarjeta de cobro destacado en el detalle del cliente.
       - Generación automática de mensaje cordial y personalizado con el nombre del vecino, saldo total pendiente en `formatCOP`, lista de últimos movimientos (fiados y abonos) y datos bancarios para transferencias Nequi/Bancolombia.
    4. **100% de Pruebas en Verde:** 45 suites de prueba en Vitest (360 tests aprobados), compilación de producción impecable (`tsc && vite build`) y 16/16 pruebas activas de Playwright aprobadas en navegadores desktop, mobile y tablet.

- [x] **Tarea 10 — Modo Offline Resiliente en Mostrador (IndexedDB + Cola de Sincronización Multi-Tenant) y Suite E2E Completa con Playwright:**
  - **Nivel Recomendado:** `Argon (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor Offline Multi-Tenant sobre IndexedDB (`offlineSyncService.ts`):**
       - Base de datos local `surtifacil_offline_v1` sobre IndexedDB con espejo determinístico en memoria y aislamiento estricto por `negocio_id` en los almacenes `products_cache`, `customers_cache` y `sync_queue`.
       - Caché automático del catálogo de productos y clientes del libro de fiados al consultar en línea (`productService.ts`, `saleService.ts`, `creditService.ts`) para lectura instantánea sin conexión en el mostrador.
       - Descuento optimista de stock local en caché al registrar ventas sin red y actualización inmediata del saldo local del cliente al registrar ventas fiadas o abonos en modo offline.
       - Cola FIFO (`enqueueOfflineSale`, `enqueueOfflineCreditEntry`, `syncPendingQueue`) que reenvía secuencialmente las operaciones pendientes a `/api/sales` y `/api/credits/:customerId/entries` al recuperar conexión (`window.online`), con soporte de modo offline simulado (`setSimulatedOfflineMode`) para pruebas de contingencia en mostrador.
    2. **Banner Interactivo de Contingencia y Modal Inspector de Cola (`OfflineSyncBanner.tsx`, `AppShell.tsx`, `CreateSale.tsx`):**
       - Píldora de estado de red (`OfflineStatusPill`) integrada en la barra superior de `CreateSale.tsx` para conmutar o verificar el estado de red e inspeccionar la cola.
       - Banner global interactivo (`OfflineSyncBanner`) en `AppShell.tsx` que alerta al cajero cuando opera sin red o tiene operaciones en cola y ofrece sincronización manual a 1 toque (*"Sincronizar Ahora"*).
       - Modal de inspección de cola (`OfflineQueueModal`) con detalle de cada venta o abono pendiente, montos en `formatCOP`, estado de sincronización y descarte individual seguro.
    3. **Suite E2E de Certificación de Producción en Playwright (`qa/e2e/saas-production.spec.ts`):**
       - **Escenario 1:** Registro público multi-tenant de nueva tienda (`#/registro-negocio`), aprovisionamiento de credenciales y login de staff (`#/login`).
       - **Escenario 2:** Gestión de catálogo, creación de producto/combo en `#/inventory` y configuración de tienda con afiche QR en `#/settings`.
       - **Escenario 3:** Flujo completo de pedido en **Modo Kiosco iPad** (`#/kiosco/surtifacil`), generación de turno y facturación a 1 clic desde la bandeja en vivo del POS (`#/create-sale`).
       - **Escenario 4:** Flujo completo de **Tienda Vecinal** (`#/tienda/surtifacil`) y rastreo de pedido en tiempo real (`#/pedido/:token`).
       - **Escenario 5:** Venta en POS con **Sarin Voz Manos Libres**, **Copiloto Gerencial Sarin IA**, **Libro de Fiados** (`#/credits`), **Arqueo de Caja COP** (`CashClosingModal`) y **Panel SuperAdmin Multi-Tenant** (`#/super-admin`).
       - **Escenario 6:** Contingencia en **Modo Offline Resiliente** en POS (caché IndexedDB + encolado FIFO de venta offline + inspección en modal + reconexión y sincronización automática con el servidor).
    4. **100% de Pruebas en Verde:** 46 suites de prueba en Vitest (363 tests aprobados), compilación de producción impecable (`tsc && vite build`) y 22/22 pruebas activas de Playwright aprobadas (incluyendo los 6 escenarios integrales de `qa/e2e/saas-production.spec.ts` y las suites multi-dispositivo).

---

## Fase 2 — Certificación de Acceso Real en Producción y Pruebas Multi-Rol

- [x] **Tarea 11 — Auto-Migración de Esquema Multi-Tenant en Cloudflare D1 (`dbSchema.ts`) y Semillas Operativas en Producción:**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Migrador Idempotente de Esquema en Frío (`web/functions/_lib/dbSchema.ts`):**
       - Soluciona de raíz el error en producción `D1_ERROR: no such column: negocio_id` y `D1_ERROR: no such table: negocios` en `surtifacil-db` ejecutando automáticamente `ensureDatabaseSchema(env.DB)` antes de cada petición `/api/*` y dentro de `authenticateRequest`.
       - Crea todas las tablas multi-tenant (`negocios`, `users`, `suppliers`, `products`, `combos`, `credit_customers`, `credit_entries`, `sales`, `sale_items`, `purchase_orders`, `purchase_order_items`, `customer_orders`, `cash_closings`) y migra mediante `ALTER TABLE ... ADD COLUMN` cualquier tabla heredada de Fase 1 añadiendo `negocio_id`, `is_super_admin`, `password_hash`, `visible_kiosco`, `visible_tienda`, `en_oferta`, `precio_oferta_cents`, `last_cost_cents`, etc.
    2. **Semillas Oficiales de Producción (`INSERT OR IGNORE`):**
       - Tiendas activas (`surtifacil`, `abastos-la-80`), catálogo completo de abastos visible en Kiosco y Tienda Vecinal, combo `Combo Desayuno Paisa`, clientes de fiados (`Don Carlos Restrepo`, `Doña Marta Gómez`), proveedores y cuentas oficiales por rol (`andres.san1404@gmail.com`, `admin@surtifacil.com`, `gerente@surtifacil.com`, `cajero@surtifacil.com`, `ejemplo@mitienda.com`, `qa@surtifacil.com`).

- [x] **Tarea 12 — Autenticación Híbrida (Firebase + D1 Nativo `/api/auth/login`), Aprovisionamiento Google/Registro y Panel de Acceso Rápido Multi-Rol en `Login.tsx`:**
  - **Nivel Recomendado:** `Argon (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Endpoint de Login Nativo en Cloudflare D1 (`POST /api/auth/login` en `web/functions/api/[[route]].ts`):**
       - Verifica usuarios contra la tabla `users` en D1 mediante hash SHA-256 (`hashPassword` con Web Crypto API) para tiendas recién registradas y empleados creados desde `#/users`, además de habilitar el acceso de las cuentas semilla oficiales (`ejemplo@mitienda.com`, `admin@surtifacil.com`, `cajero@surtifacil.com`, `gerente@surtifacil.com`, `andres.san1404@gmail.com`).
       - Emite tokens de sesión (`d1:<uid>:<email>:<role>:<negocioId>`) validados por `verifyFirebaseIdToken` (`firebaseAuth.ts`) e inyectados automáticamente por `apiClient.ts` (`sf_auth_token`).
    2. **Auto-Aprovisionamiento en Login con Google y Entrada Directa tras Registro (`authMiddleware.ts` y `RegisterStore.tsx`):**
       - Cualquier usuario autenticado con Google o Firebase que ingrese por primera vez es auto-aprovisionado automáticamente en la tabla `users` de D1 sin ser rechazado.
       - Al registrar una nueva tienda en `#/registro-negocio`, se cifra su `password_hash` en D1, se siembran 3 productos iniciales en su catálogo y se habilita el botón **"🚀 Entrar directo a mi tienda ahora"** (`establishDirectSession`) para ingresar en 1 clic sin volver a digitar credenciales.
    3. **Panel de Acceso Rápido Multi-Rol en `Login.tsx` (`loginWithQuickRole`):**
       - Botones táctiles (`min-h-[44px]`) en `#/login` para ingresar en 1 clic como **🏪 Admin** (`admin@surtifacil.com`), **🛒 Cajero** (`cajero@surtifacil.com`), **📦 Gerente** (`gerente@surtifacil.com`), **👑 SuperAdmin** (`andres.san1404@gmail.com`), **🛍️ Vista Cliente Tienda** (`#/tienda/surtifacil`) y **📱 Vista Cliente Kiosco** (`#/kiosco/surtifacil`).

- [x] **Tarea 13 — Suite E2E de Certificación de Acceso Multi-Rol (`qa/e2e/access-roles.spec.ts`):**
  - **Nivel Recomendado:** `Argon (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Escenario 1:** Inicio de sesión por formulario en `#/login` con `ejemplo@mitienda.com` y verificación de carga del `Panel de Control`.
    2. **Escenario 2:** Acceso Rápido en 1 Clic para **Cajero**, **Gerente**, **Admin** y **SuperAdmin**, validando redirección a cada módulo y bloqueo RBAC (`Acceso restringido` para Cajero en `#/suppliers` y para Gerente en `#/employees`).
    3. **Escenario 3:** Registro de nueva tienda en `#/registro-negocio`, entrada directa en 1 clic (`🚀 Entrar directo a mi tienda ahora`), cierre de sesión y re-ingreso mediante correo y contraseña en `#/login`.
    4. **Escenario 4:** Acceso directo desde `#/login` como **Cliente** hacia **Tienda Vecinal** (`#/tienda/surtifacil`) y **Kiosco Táctil iPad** (`#/kiosco/surtifacil`) verificando catálogo en vivo.

---

## Fase 3 — Expansión Comercial, Auditoría DIAN y Certificación Total

- [x] **Tarea 14 — Notificaciones Push Web / PWA en Segundo Plano para Pedidos en Mostrador (`notificationService.ts`):**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Servicio Web Push & Audio Chime (`web/src/services/notificationService.ts`):**
       - Soporte nativo para Web Notification API con vibración `[200, 100, 200]`, icono oficial PWA y fallback acústico Web Audio API dual-tone (`playNewOrderChime`) a 880 Hz / 1174.6 Hz.
       - Disparo proactivo en la bandeja de pedidos en vivo (`LiveOrdersTray.tsx`) al recibir nuevos turnos de Kiosco o pedidos web vecinales.
       - Botón accesible en la cabecera del POS (`CreateSale.tsx`) para activar/desactivar alertas sonoras de mostrador (`aria-label="Alertas de mostrador activas"` / `"Activar alertas de mostrador"`).

- [x] **Tarea 15 — Centro de Integraciones y Auditoría de Secretos en Vivo (DeepSeek IA y WhatsApp Cloud API en `StoreSettings.tsx`):**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Endpoints de Auditoría Segura (`/api/integrations/status` y `/api/integrations/test-deepseek` en `web/functions/api/[[route]].ts`):**
       - Inspección en el Edge de variables de entorno (`DEEPSEEK_API_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`) sin filtrar valores sensibles.
       - Test en vivo con medición de latencia en milisegundos (`latency_ms`) y respuesta inmediata al frontend.
    2. **Panel de Gestión de Integraciones (`StoreSettings.tsx` Bloques 5 y 6):**
       - Diagnóstico de notificaciones push del navegador con botón de prueba en 1 clic ("🔔 Probar Alerta Ahora").
       - Tarjeta interactiva de DeepSeek IA con botón de prueba de conexión y tarjeta de WhatsApp Cloud API con URL de Webhook y botón de copiado rápido al portapapeles.

- [x] **Tarea 16 — Libro Fiscal de Registro Diario de Ventas (DIAN Colombia) y Exportación Contable en Excel CSV / PDF Imprimible:**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Agregador Fiscal Diario (`web/src/services/fiscalLedgerGenerator.ts`):**
       - Cumplimiento estricto del Artículo 616-1 del Estatuto Tributario para contribuyentes no responsables de IVA en Colombia.
       - Desglose día por día de ingresos brutos por medio de pago (**Efectivo**, **Transferencia Nequi/Bancolombia**, **Fiado**), conteo de transacciones, rango de comprobantes emitidos y total consolidado en COP.
       - Exportador a archivo CSV contable codificado con UTF-8 BOM para apertura perfecta en Microsoft Excel en español (`downloadFiscalLedgerCSV`).
    2. **Modal Interactivo de Consulta e Impresión (`FiscalLedgerModal.tsx` y `Reports.tsx`):**
       - Filtro dinámico de períodos (últimos 7 días, 15 días, 30 días, 60 días o año completo).
       - Tabla con pie de totales consolidados y botones táctiles de exportación a Excel e impresión limpia optimizada (`window.print()`).

- [x] **Tarea 17 — Suite E2E de Certificación de Fase 3 y Despliegue en Vivo:**
  - **Nivel Recomendado:** `Argon (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Pruebas Unitarias Vitest:** 49 archivos de prueba y 375 tests pasando al 100% (`notificationService.test.ts`, `fiscalLedgerGenerator.test.ts`, `integrationService.test.ts`, `apiFunctions.test.ts`).
    2. **Suite E2E Playwright:** 27 pruebas de producción pasando sin fallos (`saas-production.spec.ts` Escenario 7 certificando Libro Fiscal DIAN, alertas sonoras del POS y test de DeepSeek en vivo).
    3. **Compilación de Producción:** `npm run build:web` generado con éxito (4.98s) con PWA Service Worker activo.

---

## Fase 4 — Catálogo Fotográfico Ultra-Realista de Productos Colombianos y Gestión Móvil

- [x] **Tarea 18 — Banco de Empaques y Fotografías de la Canasta Familiar Colombiana + Componente `<ProductImage>` Reutilizable con Fallback y Lazy Loading:**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Banco Vectorial de Empaques Colombianos Auténticos (`web/public/images/products/`):**
       - Ilustraciones de empaques ultra-realistas en formato SVG a 400×400 px con sombreado 3D y tipografía oficial: `leche-colanta-1l.svg`, `huevos-santa-reyes.svg`, `panela-dona-panela.svg`, `arepas-chocolo.svg`, `salchichon-zenu.svg`, `saltin-noel.svg`, además de `default-product.svg` como fallback oficial.
       - Actualizado `web/src/data/colombianCatalog.ts` con nuevos productos típicos, marcas, códigos EAN-13 oficiales y matching difuso predictivo por nombre y código de barras.
    2. **Componente Transversal `<ProductImage>` (`web/src/components/ui/ProductImage.tsx`):**
       - Carga diferida nativa (`loading="lazy"` y `decoding="async"`).
       - Resolución predictiva automática mediante `findColombianProductImage` cuando no se suministra URL o cuando falla la carga remota.
       - Detector de fallos (`onError`) de doble nivel que elimina por completo iconos de imágenes rotas en el navegador y renderiza un contenedor SVG estilizado.
       - Badge ergonómico y accesible de oferta (`"🔥 Oferta"` u `offerBadgeText` personalizado) con soporte semántico `aria-label`.
    3. **Integración Transversal en Todas las Vistas de Usuario y Mostrador:**
       - **Landing Page (`LandingPage.tsx`):** Canasta de mercado interactiva y vitrina con productos auténticos de marcas colombianas (Colanta, Santa Reyes, Diana, Doña Panela, Don Maíz, Sello Rojo, Zenú, Noel, Margarita, Ramo).
       - **Modo Kiosco iPad (`KioskMode.tsx`):** Tarjetas táctiles de combos del barrio, productos estándar de abastos y resumen de turno/canasta.
       - **Tienda Vecinal (`PublicStorefront.tsx`):** Catálogo web vecinal, combos de ahorro y drawer de checkout con soporte de fotos reales.
       - **Punto de Venta POS (`CreateSale.tsx`):** Vistas responsive de mostrador (móvil y escritorio) con fotos de empaques en lugar de emojis.
       - **Inventario y Menú (`Inventory.tsx` y `AddProductModal.tsx`):** Tabla de catálogo, cuadrícula táctil, combos y modales de edición/alta de productos con vista previa reactiva.
    4. **100% de Pruebas en Verde:**
       - 50 suites de Vitest y 386 tests aprobados al 100% (incluyendo nueva suite `productImage.test.tsx` con 11 tests).
       - Compilación de producción impecable (`npm run build:web` en 6.12s) con PWA y Service Worker activo.
       - Suite E2E de Playwright ejecutada con 27/27 pruebas activas en verde en navegadores desktop, mobile y tablet.

- [x] **Tarea 19 — Carga Fotográfica desde el Celular y Compresor WebP en Navegador (`Inventory.tsx` y `AddProductModal.tsx`):**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Compresor WebP / JPEG en Cliente con Canvas HTML5 (`web/src/utils/imageCompressor.ts`):**
       - Redimensionamiento proporcional de fotos a un marco máximo de 800×800 px conservando la relación de aspecto original (`calculateTargetDimensions`).
       - Detección de soporte nativo WebP (`isWebPSupported`) con compresión progresiva de calidad (0.82 hasta 0.50) para garantizar siempre un peso inferior a 120 KB en Base64 Data URL (típicamente entre 30 y 75 KB).
       - Suavizado bicúbico de alta calidad (`imageSmoothingQuality = 'high'`) y fondo neutro para evitar artefactos en empaques con transparencias.
    2. **Componente Reutilizable `<ProductPhotoUploader />` (`web/src/components/ui/ProductPhotoUploader.tsx`):**
       - Objetivos táctiles mínimos $\ge 44\times 44\text{ px}$ (`min-h-[44px]`).
       - Botón directo para cámara trasera del celular (`capture="environment"`), botón para galería/archivos del dispositivo y selector expandible para ingresar URL manual o plantillas SVG de empaques colombianos.
       - Vista previa instantánea con `<ProductImage />`, badge de peso optimizado (`⚡ WebP Optimizado: 45 KB`) e indicador reactivo de compresión.
       - Botón accesible para remover foto con confirmación inmediata (`aria-label="Quitar foto del producto"`).
    3. **Integración Transversal en Catálogo (`AddProductModal.tsx`, `Inventory.tsx`, `ImageUploadAI.tsx`):**
       - Modal de nuevo producto (`AddProductModal.tsx`) y modal de edición de producto (`Inventory.tsx`) actualizados con `<ProductPhotoUploader />`.
       - Persistencia transparente en el campo `image_url` en SQLite / Cloudflare D1.
       - Soporte en `ImageUploadAI.tsx` para autocompletar la foto comprimida directamente en el formulario tras el análisis con Sarin IA.
    4. **100% de Pruebas en Verde:**
       - 52 suites de Vitest y 402 tests aprobados al 100% (incluyendo nuevas suites `imageCompressor.test.ts` con 11 tests y `productPhotoUploader.test.tsx` con 5 tests).
       - Compilación de producción impecable (`npm run build:web` en 5.74s) con PWA y Service Worker activo.
       - Suite E2E de Playwright ejecutada con 27/27 pruebas activas en verde en navegadores desktop, mobile y tablet (certificando el editor con foto en `qa/e2e/saas-production.spec.ts`).

---

## Fase 5 — Operaciones Avanzadas de Mostrador, Cobranza WhatsApp y Facturación Térmica

- [x] **Tarea 20 — Teclado Táctil de Billetes COP y Calculadora Visual de Vueltas en POS (`CreateSale.tsx`):**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Componente Reutilizable `<CashChangeCalculator />` (`web/src/components/CashChangeCalculator.tsx`):**
       - Teclado táctil de billetes colombianos con objetivos táctiles ergonómicos $\ge 44\times 44\text{ px}$ (`min-h-[44px]`).
       - Denominaciones rápidas de alta rotación en abastos: `[⚡ Exacto]`, `[$ 10.000]`, `[$ 20.000]`, `[$ 50.000]`, `[$ 100.000]` (junto a `$ 2.000` y `$ 5.000` para compras menores).
       - Entrada personalizada con selector numérico y botón accesible de limpieza rápida (`[Limpiar]`).
       - **Calculadora Visual de Vueltas en Verde Gigante:** Al recibir efectivo suficiente ($\ge \text{Total}$), muestra en tipografía gigante (`text-2xl sm:text-3xl font-black text-emerald-600`) el cambio exacto a entregar con desglose de recibo vs total.
       - **Protección Financiera de Caja:** Si el cliente entrega menos dinero que el total oficial, muestra alerta de alto contraste (`text-rose-600`) indicando el faltante exacto y deshabilita el botón de confirmación (`Dinero insuficiente · Faltan ...`).
    2. **Integración Transversal en Punto de Venta POS (`CreateSale.tsx`):**
       - Integrado en `CartPanel` tanto para vista de escritorio como en el drawer móvil (`isMobile`).
       - Enlazado con el Copiloto de Voz Sarin (`command.receivedCashCents` actualiza el teclado y calculadora automáticamente cuando se dictan ventas como *"pagan con 20 mil"*).
       - Persistencia del monto recibido (`received_cash_cents`) y vueltas (`change_cents`) en el objeto oficial de venta `Sale` y tirilla térmica (`receiptGenerator.ts`).
    3. **100% de Pruebas en Verde:**
       - 53 suites de Vitest y 410 tests aprobados al 100% (incluyendo nueva suite `cashChangeCalculator.test.tsx` con 6 tests y tests de caja en `createSale.test.tsx` y `receiptAndExport.test.ts`).
       - Compilación de producción impecable (`npm run build:web` en 5.23s) con Service Worker y precaché PWA generados.
       - Suite E2E de Playwright ejecutada con 27/27 pruebas activas en verde en navegadores desktop, mobile y tablet (certificando el teclado y vueltas en el Escenario 5 de `qa/e2e/saas-production.spec.ts`).

- [x] **Tarea 21 — Módulo de Cobranza Vecinal de Fiados por WhatsApp con Link Nequi/Bancolombia (`Credits.tsx`):**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor de Mensajería y Cobranza Vecinal (`web/src/utils/debtReminder.ts`):**
       - Generador de mensajes con modismos respetuosos y cordiales propios de Medellín, saldo actualizado en pesos colombianos con `formatCentsCOP`, y desglose de últimos movimientos (fiados y abonos).
       - Selector de tono paisa: `Amigable y cercano` (día a día), `Corte de Quincena / Mes` (15 o 30) y `Recordatorio Formal` con compromiso o fecha acordada de pago.
       - Parser de medios de pago (`parsePaymentDetails`) que detecta y estructura cuentas Nequi y Bancolombia a partir de los datos configurados en la tienda (`datos_pago_offline`).
       - Generador de enlaces oficiales click-to-chat de WhatsApp (`buildWhatsAppClickToChatUrl`) con sanitización de números y código de país colombiano (+57).
    2. **Modal Interactivo de Cobranza Vecinal (`DebtCollectionModal.tsx`):**
       - Diálogo táctil accesible con touch targets $\ge 44\times 44\text{ px}$.
       - Resumen visual destacado del cliente con saldo deudor en tipografía gigante (`text-2xl font-black text-red-600`).
       - Selector de tonos con chips táctiles, selector de fecha de compromiso (presets: `Sin fecha`, `Esta semana`, `Quincena`, `Fin de mes`, `Personalizada`), edición de teléfono y vista previa en tiempo real dentro de una burbuja estilo WhatsApp.
       - Acciones directas: botón primario `[ 📲 Abrir en WhatsApp ]` y botón `[ 📋 Copiar Mensaje ]` con confirmación visual.
    3. **Integración Transversal en el Libro de Fiados (`Credits.tsx`):**
       - **Tabla Desktop:** Botón táctil `"📲 Cobrar"` en cada fila con deuda activa.
       - **Vista Móvil:** Botón táctil `"📲 Cobrar por WhatsApp"` en cada tarjeta de cliente moroso.
       - **Detalle de Cliente (`CustomerDetail`):** Banner destacado con botón de 1 clic `[ ⚡ Envío Rápido ]` y botón `[ 📲 Personalizar y Enviar ]`.
    4. **100% de Pruebas en Verde:**
       - 55 suites de Vitest y 420 tests aprobados al 100% (incluyendo nuevas suites `debtReminder.test.ts` con 7 tests y `debtCollectionModal.test.tsx` con 3 tests).
       - Compilación de producción impecable (`npm run build:web` en 12.21s) con Service Worker y precaché PWA generados.
       - Suite E2E de Playwright ejecutada con 27/27 pruebas activas en verde en navegadores desktop, mobile y tablet.

- [x] **Tarea 22 — Tirilla Térmica de 58mm y 80mm para Impresoras POS y Código QR de Seguimiento:**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Formato y Calibración Térmica 58mm y 80mm (`web/src/utils/receiptGenerator.ts` e `index.css`):**
       - Algoritmo de centrado y partición de líneas (`centerText`) que respeta anchos de columna estrictos (32 columnas para 58mm y 48 columnas para 80mm) con envoltura de texto por palabras sin cortes abruptos.
       - Reglas `@media print` perfeccionadas con `@page { margin: 0; size: auto; }`, desactivación de fondos, aislamiento absoluto de `.thermal-receipt-printable`, prevención de cortes accidentales (`page-break-inside: avoid`), renderizado vectorial nítido con `shape-rendering: crispEdges` y anchos exactos en milímetros (`58mm` y `80mm`) para impresoras Bluetooth y USB de 203 DPI.
    2. **Comprobante de Abono a Fiados y Leyenda DIAN Art. 616-1 (`CreditPaymentReceipt`):**
       - Soporte completo para recibos de abono (`generateCreditPaymentReceiptText` y `generateCreditPaymentWhatsAppText`) con desglose contable (Saldo Anterior, Valor Abonado, Nuevo Saldo Deudor en COP, Fecha, Hora, Cajero y Medio de Pago).
       - Inclusión obligatoria de la **Leyenda DIAN Art. 616-1** (*"SISTEMA POS - CONTROL INTERNO · NO RESPONSABLE DE IVA (ART. 616-1 E.T.)"* / *"RECIBO DE CAJA - CONTROL INTERNO"*) tanto en venta como en abono y en los comprobantes compartidos por WhatsApp.
    3. **Código QR Vectorial de Seguimiento Vecinal Integrado (`ThermalReceiptModal.tsx`):**
       - Generación autónoma de QR en SVG vectorial con `generateQRMatrix` y `qrMatrixToSVGPath` (cero librerías externas), apuntando al rastreo del pedido (`#/pedido/:token`) o al catálogo vecinal de la tienda (`#/tienda/:slug`).
       - Selector en cabecera para alternar dinámicamente entre `58mm (Estándar)` y `80mm (Ancho)`, y switch táctil `[ 📷 Con QR / Sin QR ]`.
    4. **Integración Transversal en el Libro de Fiados (`Credits.tsx`):**
       - Emisión automática de la tirilla térmica tras registrar exitosamente cualquier abono en `CustomerDetail`.
       - Botón accesible `[ 🧾 Tirilla ]` en cada abono del historial de movimientos para reimpresión o envío por WhatsApp en cualquier momento.
    5. **100% de Pruebas en Verde:**
       - 56 suites de Vitest y 427 tests aprobados al 100% (incluyendo nueva suite `thermalReceiptModal.test.tsx` con 6 tests y tests extendidos en `receiptAndExport.test.ts`).
       - Compilación de producción impecable (`npm run build:web` en 5.84s) con Service Worker y precaché PWA generados.
       - Suite E2E de Playwright ejecutada con 27/27 pruebas activas en verde en navegadores desktop, mobile y tablet.

- [x] **Tarea 23 — Suite E2E de Certificación Total (Fases 4 y 5) y Despliegue en Vivo:**
  - **Nivel Recomendado:** `Argon (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Pruebas Unitarias Extendidas de Compresión y Tirillas Térmicas (`imageCompressor.test.ts` y `receiptAndExport.test.ts`):**
       - Certificada la reducción progresiva de calidad en `compressProductImage` al exceder `maxSizeBytes`, el fallback automático a JPEG cuando WebP no está disponible y el manejo de errores ante imágenes dañadas (`Image.onerror`) en [`web/src/test/imageCompressor.test.ts`](../web/src/test/imageCompressor.test.ts).
       - Certificada la envoltura estricta a 32 columnas (`58mm`) y 48 columnas (`80mm`) sin truncar montos COP ni la leyenda DIAN Art. 616-1 en [`web/src/test/receiptAndExport.test.ts`](../web/src/test/receiptAndExport.test.ts).
    2. **Escenario 8 de Certificación E2E Fases 4 y 5 (`qa/e2e/saas-production.spec.ts`):**
       - **Catálogo Fotográfico Colombiano y Editor WebP:** Verificación de `<ProductImage />`, badge `OFERTA` y editor fotográfico `<ProductPhotoUploader />` en `#/inventory` (`Catálogo Táctil`) y en la vitrina `#/tienda/surtifacil`.
       - **Teclado Táctil de Billetes COP y Vueltas en POS (`#/create-sale`):** Validación del bloqueo de seguridad con billete insuficiente (`$ 2.000` frente a `$ 4.200`), cálculo exacto de vueltas con `$ 50.000` (`$ 45.800`) y registro exitoso de venta.
       - **Tirilla Térmica 58mm/80mm + QR + DIAN:** Apertura de `ThermalReceiptModal` tras la venta, validación de `Efectivo Recibido`, `Vueltas a Entregar`, leyenda `NO RESPONSABLE DE IVA (ART. 616-1 E.T.)`, cambio dinámico entre `58mm` y `80mm` y alternancia del código QR vectorial.
       - **Cobranza WhatsApp y Tirilla de Abono (`#/credits`):** Apertura de `DebtCollectionModal` para `Doña Marta Restrepo`, selección de tono `Corte Quincena` y fecha `Quincena (15 / 30)` con cuentas `Nequi`, registro de abono de `$ 5.000`, apertura automática del `Comprobante de Abono` con `NUEVO SALDO DEUDOR: $ 13.500`, leyenda DIAN Art. 616-1 y botón `🧾 Tirilla` en el historial.
    3. **100% de Pruebas en Verde:**
       - **Vitest:** 56 suites de prueba y 431 tests aprobados al 100%.
       - **Build de Producción:** `npm run build:web` (`tsc && vite build`) completado sin errores en 5.93 s con Service Worker y 69 entradas en precaché PWA.
       - **Playwright E2E:** 28/28 pruebas activas aprobadas en verde (7 pruebas opcionales dependientes de credenciales QA en vivo omitidas según configuración) en proyectos `chromium`, `mobile-chromium` y `tablet-chromium`.

---

## Fase 6 — Rentabilidad Real del Tendero: Caja Menor y Gastos del Día, Control de Mermas/Vencimientos, Fidelización Vecinal y Promociones por Volumen

- [x] **Tarea 24 — Caja Menor, Gastos Operativos del Turno y Descuento Automático en Arqueo de Caja COP (`PettyCashModal.tsx`, `CashClosingModal.tsx`, `CreateSale.tsx`, `Sales.tsx` y `/api/cash-expenses`):**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Esquema Multi-Tenant en Cloudflare D1 (`docs/schema-d1.sql` y `web/functions/_lib/dbSchema.ts`):**
       - Creada tabla `cash_expenses` con índice `idx_cash_expenses_negocio_date(negocio_id, created_at DESC)` para registrar salidas operativas aisladas por `negocio_id`.
       - Añadida columna `expenses_cash_cents INTEGER NOT NULL DEFAULT 0` a `cash_closings` mediante migración automática idempotente en frío.
    2. **Endpoints Serverless y Descuento Autoritativo en Servidor (`web/functions/api/[[route]].ts`):**
       - Implementados `GET /api/cash-expenses` (soporte `shift_only=true` y filtro `since`), `POST /api/cash-expenses` (validación de concepto no vacío y monto entero positivo en centavos) y `DELETE /api/cash-expenses/:id` aislados por `negocio_id`.
       - Integrado el descuento automático de los gastos de caja menor pagados en efectivo (`payment_method = 'cash'`) dentro de `GET /api/cash-closings/summary` y `POST /api/cash-closings` (`expected_cash_cents = initial + sales_cash + credit_payments_cash - expenses_cash`).
    3. **Interfaz Táctil de Caja Menor y Actualización de Arqueo / Tirilla (`PettyCashModal.tsx`, `CashClosingModal.tsx`, `CreateSale.tsx`, `Sales.tsx`, `Dashboard.tsx`, `receiptGenerator.ts`):**
       - Nuevo modal accesible `<PettyCashModal />` con resumen de egresos (efectivo vs transferencia), selector táctil de 6 categorías paisas (`Proveedor Contado`, `Bolsas e Insumos`, `Domicilios / Transporte`, `Aseo y Servicios`, `Almuerzo / Turno`, `Otro Gasto`), botones rápidos COP (`$ 5.000`, `$ 10.000`, `$ 20.000`, `$ 50.000`) e historial con anulación segura en 2 toques sin `window.confirm`.
       - Integración directa en `CreateSale.tsx`, `Sales.tsx`, `Dashboard.tsx` y dentro del propio `CashClosingModal.tsx` (`💸 Registrar Gasto`), además de reflejar `Gastos Caja Menor (-)` en el resumen del turno, acta guardada, tirilla térmica (58mm/80mm) y reporte WhatsApp de cierre.
       - Actualizado `apiClient.ts` (`hasAuthSession` y bus `'cash-expenses'`) y `cashClosingService.ts` / `cashExpenseService.ts` para soportar sesión Firebase Auth, D1 nativo y modo mock de pruebas.
    4. **100% de Pruebas en Verde:**
       - **Vitest:** 57 suites de prueba y 436 tests aprobados al 100% (incluyendo nueva suite [`web/src/test/cashExpense.test.tsx`](../web/src/test/cashExpense.test.tsx) y pruebas de API en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts)).
       - **Build de Producción:** `npm run build:web` (`tsc && vite build`) completado sin errores en 5.80 s con Service Worker y 69 entradas en precaché PWA.
       - **Playwright E2E:** 28/28 pruebas activas aprobadas en verde (7 opcionales dependientes de credenciales QA omitidas según configuración), validando en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts) el registro de un gasto de `$ 20.000` en Caja Menor y su descuento automático en el Arqueo de Caja COP.

- [x] **Tarea 25 — Control de Mermas, Averías y Alertas de Vencimiento en Bodega y Fruver (`ShrinkageModal.tsx`, `Inventory.tsx` y `/api/shrinkage`):**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Objetivo:** Permitir al tendero y gerente dar de baja mercancía dañada, vencida o consumida internamente con descuento atómico de stock en D1, registro de pérdida al costo (`last_cost_cents`) y alertas de vencimiento próximo en Fruver y Lácteos.
  - **Completado (Evidencia Técnica Verificada):**
    1. **Esquema D1 y Auto-Migración (`docs/schema-d1.sql`, `web/functions/_lib/dbSchema.ts`):**
       - Añadida columna `expiration_date` (`YYYY-MM-DD`) en la tabla `products` y migración idempotente `ALTER TABLE products ADD COLUMN expiration_date TEXT`, sembrando fechas de vencimiento iniciales en perecederos Fruver y Lácteos (`prod-leche-alqueria-1l`, `prod-aguacate-hass`, `prod-arepas-antioquenas-x10`, `prod-quesito-antioqueno-400g`).
       - Creada tabla multi-tenant `inventory_shrinkage` e índice `idx_inventory_shrinkage_negocio_date` para registrar motivo, unidades dadas de baja, costo unitario (`last_cost_cents` o fallback 70%), pérdida total al costo y valor PVP dejado de percibir.
    2. **API REST Serverless y Reglas de Integridad (`web/functions/api/[[route]].ts`):**
       - Endpoints `GET /api/shrinkage`, `GET /api/shrinkage/summary`, `POST /api/shrinkage` y `DELETE /api/shrinkage/:id` estrictamente aislados por `negocio_id` y protegidos por RBAC (bloqueo `403` para rol `cashier` en altas/reversiones).
       - Descuento y reversión atómicos de inventario mediante `env.DB.batch([...])`, validación de stock suficiente y cálculo autoritativo de pérdida al costo en servidor, además de soporte para fijar/limpiar `expiration_date` en `POST /api/products` y `PUT /api/products/:id`.
    3. **Alertas de Vencimiento, Servicio e Interfaz Táctil (`stockAlertService.ts`, `shrinkage.ts`, `shrinkageService.ts`, `ShrinkageModal.tsx`, `Inventory.tsx`, `AddProductModal.tsx`, `StockAlerts.tsx`):**
       - Extendido `stockAlertService.ts` con `checkExpiringProducts`, `getExpiringAlertCount`, `getDaysUntilExpiration` e `isFruverOrDairyCategory` y renderizado en `StockAlerts.tsx` e `Inventory.tsx` (banner de capital en riesgo COP, badges `Vencido` / `Vence hoy` / `Vence en Xd`, filtro rápido `⏰ Por Vencer` y campo de fecha en alta/edición de productos).
       - Implementado `<ShrinkageModal />` accesible (`min-h-[44px]`, formato `formatCentsCOP`) con tarjetas de resumen, chips de perecederos próximos a vencer, 5 motivos táctiles, previsualización de pérdida al costo en tiempo real y reversión en 2 toques sin `window.confirm`.
    4. **100% de Pruebas en Verde:**
       - **Vitest:** 58 archivos de prueba y 442 tests aprobados al 100% (incluyendo [`web/src/test/shrinkage.test.tsx`](../web/src/test/shrinkage.test.tsx), pruebas ampliadas en [`web/src/test/stockAlertService.test.ts`](../web/src/test/stockAlertService.test.ts) y pruebas D1 en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts)).
       - **Build de Producción:** `npm run build:web` (`tsc && vite build`) completado sin errores en 11.06 s con Service Worker y 69 entradas en precaché PWA.
       - **Playwright E2E:** 29 pruebas aprobadas y 7 condicionales sin credenciales omitidas (0 fallos), validando en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts) las alertas de vencimiento en `#/inventory`, filtrado `Por vencer`, registro de merma Fruver con cálculo de costo COP y reversión atómica en 2 toques.

- [x] **Tarea 26 — Promociones Mayoristas / Descuentos por Volumen ("Lleva 3+ a Precio Especial") en POS, Kiosco iPad y Tienda Vecinal:**
  - **Nivel Recomendado:** `Argon (Low)`
  - **Objetivo:** Habilitar precios escalonados por cantidad (ej. desde 3 o 6 unidades) validados autoritativamente en el servidor D1 y visibles en POS (`CreateSale.tsx`), `KioskMode.tsx` y `PublicStorefront.tsx`.
  - **Completado (Evidencia Técnica Verificada):**
    1. **Motor Isomórfico y Esquema Multi-Tenant (`wholesalePricing.ts`, `schema-d1.sql`, `dbSchema.ts`):**
       - Implementado motor compartido en [`web/functions/_lib/wholesalePricing.ts`](../web/functions/_lib/wholesalePricing.ts) (reexportado en [`web/src/utils/wholesalePricing.ts`](../web/src/utils/wholesalePricing.ts)) con `parseWholesaleTiers`, `serializeWholesaleTiers`, `validateWholesaleTiersInput`, `resolveProductUnitPricing` y `getPrimaryWholesaleTier` (máximo 5 escalas por producto, cantidades mínimas enteras `2..999` únicas y precios estrictamente descendentes respecto al precio normal/oferta activa).
       - Añadida columna `wholesale_tiers_json` en `products` ([`docs/schema-d1.sql`](schema-d1.sql)) con auto-migración idempotente en `dbSchema.ts` y semillas mayoristas iniciales en productos clave (`prod-leche-alqueria-1l`, `prod-arroz-diana-1lb`, `prod-arepas-antioquenas-x10`).
    2. **Autoridad Financiera en Servidor, Bot Sarin y Offline Sync (`web/functions/api/[[route]].ts`, `sarinCustomerOrchestrator.ts`, `offlineSyncService.ts`):**
       - Validación y persistencia de `wholesale_tiers` en `POST /api/products` y `PUT /api/products/:id`, exposición en `GET /api/products` y `GET /api/public/store/:slug`, y recálculo autoritativo por cantidad en `POST /api/sales`, `POST /api/customer-orders` y conversión Kiosco/Web a venta (ignorando precios manipulados del cliente y registrando `regular_price_cents`, `applied_wholesale_tier` y `wholesale_savings_cents`).
       - Actualizado [`web/functions/_lib/sarinCustomerOrchestrator.ts`](../web/functions/_lib/sarinCustomerOrchestrator.ts) para mostrar `promo_mayorista` / `wholesale_tiers` en catálogo y recalcular escalas al modificar la canasta (`add`/`remove`/`set`), así como [`web/src/services/offlineSyncService.ts`](../web/src/services/offlineSyncService.ts), [`web/src/services/productService.ts`](../web/src/services/productService.ts), [`web/src/services/saleService.ts`](../web/src/services/saleService.ts), [`web/src/services/customerOrderService.ts`](../web/src/services/customerOrderService.ts) y [`web/src/utils/receiptGenerator.ts`](../web/src/utils/receiptGenerator.ts) (detalle `Promo X+ c/u` y `Ahorro Mayorista` en tirillas 58mm/80mm y WhatsApp).
    3. **Editor Táctil y Canales Omnicanal (`WholesaleTiersEditor.tsx`, `AddProductModal.tsx`, `Inventory.tsx`, `CreateSale.tsx`, `KioskMode.tsx`, `PublicStorefront.tsx`, `LiveOrdersTray.tsx`):**
       - Nuevo componente [`WholesaleTiersEditor.tsx`](../web/src/components/ui/WholesaleTiersEditor.tsx) con atajos rápidos (`+3 uds`, `+6 uds`, `+12 uds`), badge de porcentaje de ahorro y previsualización COP en alta (`AddProductModal.tsx`) y edición (`Inventory.tsx`).
       - Badges promocionales en catálogos, recálculo dinámico bidireccional al subir/bajar unidades, alertas de cuántas unidades faltan para la siguiente escala (`next_tier`) y desglose de ahorro en POS, Kiosco iPad, Tienda Vecinal y bandeja `LiveOrdersTray.tsx`.
    4. **100% de Pruebas en Verde:**
       - **Vitest:** 60 archivos de prueba y 453 tests aprobados al 100% en 18.19 s (incluyendo [`web/src/test/wholesalePricing.test.ts`](../web/src/test/wholesalePricing.test.ts), [`web/src/test/wholesaleFlows.test.tsx`](../web/src/test/wholesaleFlows.test.tsx), y cobertura ampliada en `apiFunctions.test.ts`, `sarinOrchestrator.test.ts` y `offlineSyncService.test.tsx`).
       - **Build de Producción:** `npm run build:web` (`tsc && vite build`) completado sin errores en 4.88 s con Service Worker y 69 entradas (`1852.22 KiB`) en precaché PWA.
       - **Playwright E2E:** 30 pruebas aprobadas en 45.7 s (7 opcionales dependientes de credenciales QA omitidas según configuración), validando en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts) (`10. Promociones Mayoristas (3+ a precio especial) en Inventario, Kiosco iPad, POS y Tienda Vecinal`) la edición en `#/inventory`, activación y reversión en Kiosco iPad, POS y Tienda Vecinal.

- [x] **Tarea 27 — Suite E2E de Certificación de Fase 6 (Rentabilidad Real: Caja Menor, Mermas y Mayoristas) y Despliegue en Vivo:**
  - **Nivel Recomendado:** `Argon (High)`
  - **Objetivo:** Certificar de extremo a extremo con Vitest y Playwright multi-dispositivo todos los flujos de rentabilidad real, mermas y precios por volumen de la Fase 6.
  - **Resultado de Implementación:**
    1. **Correcciones de Integración y Reglas Financieras/Seguridad Detectadas en Certificación:**
       - [`web/src/services/productService.ts`](../web/src/services/productService.ts) y [`web/src/services/saleService.ts`](../web/src/services/saleService.ts): Exportado y reutilizado `mapProductRow(row)` en `getProducts()` para preservar `expiration_date`, `unit`, `min_stock`, `image_url`, `visible_kiosco`, `visible_tienda` y `wholesale_tiers` en POS/Dashboard/caché offline (`<StockAlerts />`), y habilitado `hasAuthSession()` en `createSale` para sesiones nativas D1 / Acceso Rápido.
       - [`web/src/utils/sarinVoiceParser.ts`](../web/src/utils/sarinVoiceParser.ts) y [`web/src/components/SarinVoicePOS.tsx`](../web/src/components/SarinVoicePOS.tsx): Integrado `resolveProductUnitPricing(matchedProduct, qty)` en el analizador de voz POS para calcular tarifas mayoristas multi-tramo, ahorro mayorista (`wholesaleSavingsCents`) y vueltas exactas COP, mostrando el badge `🏷️ Mayorista X+` en la tarjeta de confirmación.
    2. **Ergonomía Multi-Dispositivo (`Desktop`, `Pixel 7` Móvil y `iPad gen 7 landscape`):**
       - [`web/src/components/layout/AppShell.tsx`](../web/src/components/layout/AppShell.tsx): Ajustado `DesktopTopBar` (ocultando etiquetas redundantes por debajo de `xl:` y añadiendo `shrink-0`/`whitespace-nowrap`) para eliminar desbordamiento horizontal en iPad landscape `1080px`.
       - [`web/src/components/CreateSale.tsx`](../web/src/components/CreateSale.tsx) y [`web/src/components/CashChangeCalculator.tsx`](../web/src/components/CashChangeCalculator.tsx): Añadida holgura inferior `pb-24 md:pb-0` sobre la barra fija móvil, corregida la cuadrícula de billetes (`grid-cols-3` + `⚡ Exacto` en `col-span-3`) y normalizado el flujo de `CartPanel` en tablet/desktop, además de estandarizar `min-h-[44px]` en controles táctiles de `ShrinkageModal.tsx`, `Inventory.tsx`, `WholesaleTiersEditor.tsx`, `ThermalReceiptModal.tsx` y `Sales.tsx`.
    3. **Harness Multi-Rol y Suite E2E Multi-Dispositivo (`chromium`, `mobile-chromium`, `tablet-chromium`):**
       - Creados [`qa/e2e/productionHarness.ts`](../qa/e2e/productionHarness.ts) (extraído desde `saas-production.spec.ts` con mocks RBAC multi-rol `admin`/`cashier`, bloqueo `403` de mermas para `cashier`, Caja Menor, precios mayoristas y pedidos Kiosco/Web) y [`qa/e2e/phase6-certification.spec.ts`](../qa/e2e/phase6-certification.spec.ts) (`P6-1` Caja Menor/Arqueo/Tirilla de Cierre, `P6-2` Mermas/Vencimientos/Reversión/RBAC Cajero, `P6-3` Mayoristas Multi-Tramo 3+ a 6+/Sarin Voz/Tirilla/Tienda->POS/Kiosco/Offline FIFO), y extendido [`qa/playwright.config.ts`](../qa/playwright.config.ts) para correr `phase6-certification.spec.ts` en los 3 dispositivos.
    4. **100% de Pruebas en Verde tras la Edición Final:**
       - **Vitest (`npm test`):** 60 archivos de prueba y 456 tests aprobados al 100% en 22.43 s (incluyendo nuevos casos en `saleService.test.ts` y `sarinVoicePOS.test.tsx`).
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores en 5.29 s con Service Worker y 70 entradas (`1853.09 KiB`) en precaché PWA.
       - **Playwright E2E (`npm run test:e2e`):** 39 pruebas aprobadas y 0 fallidas en 1.3 m (9/9 en `phase6-certification.spec.ts` en `chromium`, `mobile-chromium` y `tablet-chromium`; 10/10 en `saas-production.spec.ts`; 4/4 en `access-roles.spec.ts`; más suites de humo/canales públicos; las 7 omitidas corresponden exclusivamente a credenciales opcionales `QA_USER_EMAIL` no suministradas).

---

## Fase 7 — Blindaje de Seguridad Comercial, Fidelización Vecinal, Finanzas Reales y Venta a Granel

- [x] **Tarea 28 — Hardening de Seguridad Comercial Pre-Lanzamiento (JWT D1 Firmado HMAC-SHA256, PBKDF2-SHA256 por Usuario, Bloqueo de Tokens Mock en Producción, Firma HMAC Meta WhatsApp y Control de Modo Demo):**
  - **Nivel Recomendado:** `Argon (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Primitivas Criptográficas y Rate Limiting en Edge ([`web/functions/_lib/securityCrypto.ts`](../web/functions/_lib/securityCrypto.ts) y [`web/functions/types.d.ts`](../web/functions/types.d.ts)):**
       - Implementado hashing **PBKDF2-SHA256** (`hashPasswordPBKDF2`) con salt aleatorio de 16 bytes por usuario a `100.000` iteraciones (respetando el límite de Cloudflare Workers) y verificación en tiempo constante (`timingSafeEqualStrings`, `verifyPasswordHash`) con detección automática `needsRehash` para migrar hashes SHA-256 legados sin afectar contraseñas existentes.
       - Implementados tokens de sesión D1 firmados con **HMAC-SHA256** (`d1s.<payload>.<sig>`, `signD1SessionToken`, `verifyD1SessionToken`), secreto resuelto desde `env.JWT_SECRET` o tabla persistente `_system_secrets` en [`docs/schema-d1.sql`](schema-d1.sql) y [`web/functions/_lib/dbSchema.ts`](../web/functions/_lib/dbSchema.ts).
       - Política estricta de entorno (`isDevOrTestAuthAllowed`), verificación HMAC `X-Hub-Signature-256` de webhooks Meta WhatsApp (`verifyWhatsAppWebhookSignature`) y limitador de intentos por ventana deslizante (`checkRateLimit`).
    2. **Verificación JWT y Aislamiento Multi-Tenant en Middleware ([`web/functions/_lib/firebaseAuth.ts`](../web/functions/_lib/firebaseAuth.ts) y [`web/functions/_lib/authMiddleware.ts`](../web/functions/_lib/authMiddleware.ts)):**
       - `verifyFirebaseIdToken` valida criptográficamente tokens `d1s.*` y rechaza con HTTP `401` cualquier token sin firma (`mock:`, `d1:`, `test-`, `token`) en producción (`ENVIRONMENT === 'production'` u orígenes públicos como `surtifacil.pages.dev`), manteniendo compatibilidad en desarrollo/pruebas locales.
       - Cuentas externas nuevas de Google/Firebase sin fila previa reciben automáticamente su propio local aislado `tienda-<uid>` (jamás el local insignia `'surtifacil'`).
    3. **Blindaje de Endpoints Serverless ([`web/functions/api/[[route]].ts`](../web/functions/api/[[route]].ts)):**
       - Nuevos endpoints `GET /api/auth/public-config` y `PUT /api/super-admin/security-config` (exclusivo SuperAdmin) para activar/cerrar comercialmente el Acceso Rápido Demo en Login.
       - Endurecidos `POST /api/registro-negocio` (rate-limit, unicidad de correo y emisión de `d1s.*`), `POST /api/auth/login` (migración transparente a PBKDF2, rate-limit de fallos `429` y bloqueo de `quick_access` de SuperAdmin en producción), `POST /api/auth/provision-user` y `/api/users` (RBAC estricto y anti-colisión multi-tenant), `/api/webhooks/whatsapp` (firma HMAC obligatoria cuando `WHATSAPP_APP_SECRET` está presente) y `/api/integrations/status` (telemetría `security`).
    4. **Frontend Seguro y Auditoría Visual ([`authService.ts`](../web/src/services/authService.ts), [`Login.tsx`](../web/src/components/Login.tsx), [`integrationService.ts`](../web/src/services/integrationService.ts), [`StoreSettings.tsx`](../web/src/components/StoreSettings.tsx), [`tenantService.ts`](../web/src/services/tenantService.ts) y [`SuperAdminStores.tsx`](../web/src/components/SuperAdminStores.tsx)):**
       - Eliminado fallback local silencioso cuando el servidor rechaza credenciales o bloquea el modo demo, soporte en `registerUser` para sesiones D1 firmadas, ocultamiento automático de `Entrar como SuperAdmin` fuera de orígenes locales y control en tiempo real en `SuperAdminStores.tsx` + tarjeta `Blindaje Criptográfico Comercial` en `StoreSettings.tsx`.
    5. **100% de Pruebas en Verde tras la Edición Final:**
       - **Vitest (`npm test`):** 61 archivos de prueba y 468 tests aprobados al 100% en 24.75 s (incluyendo nueva suite [`web/src/test/securityHardening.test.ts`](../web/src/test/securityHardening.test.ts) y pruebas de integración en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts)).
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores en 5.54 s con Service Worker y 70 entradas (`1858.99 KiB`) en precaché PWA.
       - **Playwright E2E (`npm run test:e2e`):** 40 pruebas aprobadas y 0 fallidas en 1.7 m (incluyendo escenario 5 de [`qa/e2e/access-roles.spec.ts`](../qa/e2e/access-roles.spec.ts) y las suites multi-dispositivo en `chromium`, `mobile-chromium` y `tablet-chromium`; 7 pruebas condicionales sin credenciales `QA_USER_EMAIL` omitidas según configuración).

- [x] **Tarea 29 — Fidelización Vecinal ("Club de Puntos del Barrio" por Celular en POS, Kiosco iPad y Tienda Vecinal + Canje en COP + Cupones de Descuento por WhatsApp):**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Objetivo:** Retener a los vecinos del barrio premiando sus compras frecuentes por número de celular con puntos acumulables, redención autoritativa en pesos COP desde el servidor y cupones promocionales compartibles por WhatsApp.
  - **Alcance Planificado:**
    - Tablas multi-tenant `loyalty_accounts`, `loyalty_movements` y `discount_coupons` aisladas por `negocio_id` en Cloudflare D1 (`docs/schema-d1.sql` y `dbSchema.ts`).
    - Acumulación automática por cada venta o pedido web/kiosco completado, redención parcial/total en COP validada atómicamente en servidor (`POST /api/sales` y `POST /api/customer-orders`), y validación de cupones porcentuales o monto fijo COP.
    - Integración de consulta/canje rápido por celular en `CreateSale.tsx` (POS), `KioskMode.tsx` y `PublicStorefront.tsx`, gestor de Club de Puntos y Cupones en panel administrativo y envío de saldo/cupón por WhatsApp.
  - **Evidencia Técnica de Implementación:**
    - Motor isomórfico de reglas, validaciones de celular/cupón y liquidación financiera en [`web/functions/_lib/loyaltyEngine.ts`](web/functions/_lib/loyaltyEngine.ts) y [`web/src/utils/loyaltyEngine.ts`](web/src/utils/loyaltyEngine.ts) (`normalizeLoyaltyConfig`, `validateCouponForSubtotal`, `calculateMaxRedeemablePoints`, `calculatePointsEarned`, `settleOrderLoyaltyAndCoupon`).
    - Esquema multi-tenant y migración automática idempotente en Cloudflare D1 ([`docs/schema-d1.sql`](docs/schema-d1.sql) y [`web/functions/_lib/dbSchema.ts`](web/functions/_lib/dbSchema.ts)) con tablas `loyalty_accounts`, `loyalty_movements` y `discount_coupons`, columnas en `sales`/`customer_orders` y datos semilla (`VECINO10`, `MERCADO2000`, `3004567890`, `3112345678`).
    - Endpoints serverless multi-tenant y atómicos en [`web/functions/api/[[route]].ts`](web/functions/api/[[route]].ts): rutas públicas con rate limiting (`GET /api/public/store/:slug`, `GET /api/public/loyalty/lookup`, `POST /api/public/coupons/validate`), rutas privadas `/api/loyalty/*` y `/api/coupons/*` con control RBAC (`403` para `cashier` en reglas, bonos manuales y cupones), y liquidación en `env.DB.batch` dentro de `POST /api/sales`, `POST /api/customer-orders`, `PUT /api/customer-orders/:id/status` (`appendOrderLoyaltyEarnStatements` y reintegro al cancelar) y `POST /api/customer-orders/:id/convert-to-sale`.
    - Servicios tipados, soporte offline FIFO, recibos térmicos 58mm/80mm y mensajería WhatsApp en [`web/src/types/loyalty.ts`](web/src/types/loyalty.ts), [`web/src/services/loyaltyService.ts`](web/src/services/loyaltyService.ts), [`web/src/services/saleService.ts`](web/src/services/saleService.ts), [`web/src/services/customerOrderService.ts`](web/src/services/customerOrderService.ts), [`web/src/services/offlineSyncService.ts`](web/src/services/offlineSyncService.ts) y [`web/src/utils/receiptGenerator.ts`](web/src/utils/receiptGenerator.ts).
    - Panel administrativo [`web/src/components/LoyaltyClub.tsx`](web/src/components/LoyaltyClub.tsx) (`#/loyalty`) con simulador en vivo, alta/historial/ajuste de vecinos, cupones con eliminación en 2 toques e integración omnicanal en [`web/src/components/CreateSale.tsx`](web/src/components/CreateSale.tsx), [`web/src/components/LiveOrdersTray.tsx`](web/src/components/LiveOrdersTray.tsx), [`web/src/components/KioskMode.tsx`](web/src/components/KioskMode.tsx), [`web/src/components/PublicStorefront.tsx`](web/src/components/PublicStorefront.tsx) y [`web/src/components/OrderTracking.tsx`](web/src/components/OrderTracking.tsx) (`formatCentsCOP`).
    - Verificación integral tras la última edición de código: `npm test` (`63` archivos, `482` pruebas Vitest aprobadas en `19.14s`, incluyendo `loyaltyEngine.test.ts`, `apiFunctions.test.ts` y `loyaltyFlows.test.tsx`), `npm run build:web` (`tsc && vite build` sin errores, `758` módulos en `6.38s`, PWA precache `73 entries` / `1927.46 KiB`) y `npm run test:e2e` (`41 passed`, `7 skipped` condicionales por credenciales QA opcionales, `0 failed` en `1.5m`, incluyendo Escenario 11 omnicanal).

- [x] **Tarea 30 — Anulación/Devolución Atómica de Ventas con Reintegro de Stock, Pagos Mixtos (Efectivo + Transferencia / Fiado) y Estado de Resultados de Utilidad Neta Real:**
  - **Nivel Recomendado:** `Argon (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Objetivo:** Dotar al mostrador y reportes gerenciales de trazabilidad contable completa: reversión segura de ventas erróneas o devueltas, cobros divididos entre medios de pago y cálculo de utilidad neta real tras descontar mermas y gastos de caja menor.
  - **Alcance Planificado:**
    - Endpoint transaccional `POST /api/sales/:id/void` (protegido por rol `admin`/`manager`) con reintegro atómico en `env.DB.batch` de inventario, reversión de deuda en `credit_customers`/`credit_entries` si la venta incluyó fiado, registro de motivo y auditoría en `Sales.tsx`.
    - Soporte de pagos mixtos (`payment_breakdown` en `sales` y `CreateSale.tsx`) permitiendo dividir un cobro entre **Efectivo** + **Transferencia Nequi/Bancolombia** o pasar el saldo restante a **Fiado**, actualizando arqueo de caja y tirilla térmica 58mm/80mm.
    - Integración de pérdidas por Mermas (`inventory_shrinkage`) y Gastos Operativos de Caja Menor (`cash_expenses`) en `Reports.tsx` y `MarginReports.tsx` para presentar Margen Bruto, Deducciones y Utilidad Neta Real del período en `formatCOP`.
  - **Evidencia Técnica de Implementación:**
    - Motor contable isomórfico en [`web/functions/_lib/saleAccounting.ts`](../web/functions/_lib/saleAccounting.ts) y [`web/src/utils/saleAccounting.ts`](../web/src/utils/saleAccounting.ts) (`resolveSalePaymentBreakdown`, `parsePaymentBreakdown`, `extractSalePaymentBuckets`, `isSaleVoided`, `calculateNetProfitStatement`).
    - Esquema multi-tenant en [`docs/schema-d1.sql`](schema-d1.sql) y migración idempotente en [`web/functions/_lib/dbSchema.ts`](../web/functions/_lib/dbSchema.ts) (`payment_breakdown_json`, `status`, `voided_at`, `voided_by_uid`, `voided_by_name`, `void_reason` en `sales`).
    - Backend serverless en [`web/functions/api/[[route]].ts`](../web/functions/api/[[route]].ts) y [`web/functions/_lib/sarinCopilotOrchestrator.ts`](../web/functions/_lib/sarinCopilotOrchestrator.ts): `POST /api/sales/:id/void` atómico con `env.DB.batch`, control RBAC (`403` para `cashier`), validación de motivo (`400`) y doble anulación (`409`), reintegro de stock/crédito/puntos/cupón, desglose de pagos mixtos en `POST /api/sales`, exclusión de ventas anuladas en arqueo (`aggregateShiftSalesAndCredits`, `GET /api/sales?totals=true`, Sarin Copiloto) y endpoint `GET /api/reports/net-profit`.
    - Servicios, modo offline FIFO, libro DIAN, recibos térmicos y exportación CSV en [`web/src/firebase/db.ts`](../web/src/firebase/db.ts), [`web/src/services/saleService.ts`](../web/src/services/saleService.ts), [`web/src/services/offlineSyncService.ts`](../web/src/services/offlineSyncService.ts), [`web/src/services/cashClosingService.ts`](../web/src/services/cashClosingService.ts), [`web/src/services/fiscalLedgerGenerator.ts`](../web/src/services/fiscalLedgerGenerator.ts), [`web/src/services/reportService.ts`](../web/src/services/reportService.ts), [`web/src/services/marginService.ts`](../web/src/services/marginService.ts), [`web/src/utils/receiptGenerator.ts`](../web/src/utils/receiptGenerator.ts) y [`web/src/utils/csvExporter.ts`](../web/src/utils/csvExporter.ts).
    - Interfaz en [`web/src/components/CreateSale.tsx`](../web/src/components/CreateSale.tsx) (opción `Mixto`, presets rápidos y resolución de faltante de efectivo a Nequi/Fiado), [`web/src/components/Sales.tsx`](../web/src/components/Sales.tsx) (filtros Vigentes/Anuladas/Pago Mixto, modal accesible de anulación RBAC y banner de auditoría) y [`web/src/components/NetProfitStatementCard.tsx`](../web/src/components/NetProfitStatementCard.tsx) integrado en [`web/src/components/Reports.tsx`](../web/src/components/Reports.tsx), [`web/src/components/MarginReports.tsx`](../web/src/components/MarginReports.tsx) y [`web/src/components/Dashboard.tsx`](../web/src/components/Dashboard.tsx).
    - Verificación integral tras la última edición de código: `npm test` (`65` archivos, `494` pruebas Vitest aprobadas en `36.14s`, incluyendo `saleAccounting.test.ts`, `saleFlowsTarea30.test.tsx` y `apiFunctions.test.ts`), `npm run build:web` (`tsc && vite build` sin errores, `761` módulos en `37.39s`, PWA precache `75 entries` / `1960.04 KiB`) y `npm run test:e2e` (`42 passed`, `7 skipped` condicionales por credenciales QA opcionales, `0 failed` en `3.9m`, incluyendo Escenario 12 en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts)).

- [x] **Tarea 31 — Venta a Granel por Peso / Valor COP en Fruver, Granos y Carnes + Kardex Trazable de Inventario por Producto:**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Implementado:**
    - Helpers isomórficos de venta a granel y precisión decimal (`web/functions/_lib/bulkWeight.ts`, `web/src/utils/bulkWeight.ts`) + soporte fraccionado en escalas mayoristas (`web/functions/_lib/wholesalePricing.ts`), redondeo financiero entero en pesos COP sobre servidor D1, parser de voz Sarin para fracciones/valores (`web/src/utils/sarinVoiceParser.ts`), cola offline (`web/src/services/offlineSyncService.ts`) y tirillas térmicas/WhatsApp (`web/src/utils/receiptGenerator.ts`).
    - Esquema D1 multi-tenant (`docs/schema-d1.sql`, `web/functions/_lib/dbSchema.ts`) con `allow_fractional` en `products` y tabla auditable `inventory_kardex`, más endpoints `GET /api/products/:id/kardex`, `POST /api/products/:id/kardex/adjust` (RBAC admin/manager) y registro atómico en alta de producto, ajustes de catálogo, ventas, anulaciones, recepciones de compra, mermas y reversiones en `web/functions/api/[[route]].ts`.
    - Calculadora bidireccional peso ⇄ valor COP (`BulkWeightCalculatorModal.tsx`) integrada en POS (`CreateSale.tsx`), Kiosco iPad (`KioskMode.tsx`) y Tienda Vecinal (`PublicStorefront.tsx`), visor/ajuste/CSV (`ProductKardexModal.tsx`) en `Inventory.tsx`, y soporte fraccionado en `AddProductModal.tsx`, `ShrinkageModal.tsx`, `LiveOrdersTray.tsx` y `Sales.tsx`.
    - Verificación: `npm test` (`67/67` archivos, `506/506` pruebas en verde incluyendo `bulkWeight.test.ts`, `kardexAndBulkFlows.test.tsx` y `apiFunctions.test.ts`), `npm run build:web` limpio (767 módulos), y Playwright E2E `npm run test:e2e` (`43` aprobadas, `7` omitidas por credenciales live, `0` fallos, incluyendo Escenario 13 multi-flujo granel + Kardex).

- [x] **Tarea 32 — Suite E2E Multi-Dispositivo de Certificación Total de Fase 7 y Despliegue en Vivo:**
  - **Nivel Recomendado:** `Argon (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Objetivo:** Certificar de extremo a extremo con Vitest y Playwright multi-dispositivo (`chromium`, `mobile-chromium` y `tablet-chromium`) todos los flujos de seguridad comercial, fidelización/cupones, devoluciones/pagos mixtos/utilidad neta real y venta a granel/Kardex de la Fase 7.
  - **Evidencia Técnica de Implementación:**
    1. **Correcciones Reales Detectadas en Certificación:**
       - **Condición de carrera en sincronización offline (`web/src/services/offlineSyncService.ts`):** Serializada la ejecución concurrente de `syncPendingQueue` mediante `activeSyncPromise` asignado síncronamente antes del primer `await`, evitando el doble envío de ventas FIFO al pulsar *Reconectar y Sincronizar*, más prueba unitaria de regresión en [`web/src/test/offlineSyncService.test.tsx`](../web/src/test/offlineSyncService.test.tsx).
       - **Desbordamiento horizontal a `1280px` (`AppShell.tsx`, `StoreSettings.tsx`, `StoreQRCard.tsx`):** Ajustado `DesktopTopBar` (`min-w-0`, `truncate`, `2xl:inline-flex` en el chip de sede) y `min-w-0` en tarjetas/inputs de URLs largas para eliminar los `13px` de overflow en desktop.
       - **Paridad RBAC de Kardex y Ergonomía Táctil (`>= 44×44 px` y `text-base sm:text-sm`):** Habilitado el botón de consulta de Kardex en tabla desktop/tablet para rol `cashier` en [`Inventory.tsx`](../web/src/components/Inventory.tsx) y estandarizados objetivos táctiles e inputs móviles en [`ProductKardexModal.tsx`](../web/src/components/ProductKardexModal.tsx), [`CreateSale.tsx`](../web/src/components/CreateSale.tsx), [`SuperAdminStores.tsx`](../web/src/components/SuperAdminStores.tsx), [`StoreSettings.tsx`](../web/src/components/StoreSettings.tsx) y [`Sales.tsx`](../web/src/components/Sales.tsx).
    2. **Suite E2E Multi-Dispositivo de Fase 7 (`qa/e2e/phase7-certification.spec.ts`, `qa/e2e/productionHarness.ts`, `qa/playwright.config.ts`):**
       - **`P7-1`:** Blindaje comercial pre-lanzamiento (control de Modo Demo en `#/super-admin`, tarjeta criptográfica en `#/settings`, ocultamiento de acceso rápido en `#/login` + rechazo HTTP `403`, y reingreso con credenciales).
       - **`P7-2`:** Club de Puntos y Cupones WhatsApp omnicanal (`#/loyalty`, POS `#/create-sale` + tirilla térmica, Kiosco iPad `#/kiosco/surtifacil`, Tienda Vecinal `#/tienda/surtifacil` -> `#/pedido/:token`, y bloqueo RBAC `403` para Cajero).
       - **`P7-3`:** Pagos mixtos, impacto real en Arqueo COP, anulación atómica con reintegro de stock/fiado/arqueo, Estado de Resultados de Utilidad Neta Real P&G en `#/reports` y `#/margins`, y bloqueo RBAC `403` de anulación para Cajero.
       - **`P7-4`:** Venta a granel (peso y valor COP) en POS, Voz Sarin fraccionada, Modo Offline FIFO fraccionado, Kardex trazable con ajuste manual en `#/inventory`, Kiosco iPad (`>= 56px`), Tienda Vecinal y lectura permitida / ajuste bloqueado (`403`) para Cajero.
    3. **100% de Pruebas en Verde tras la Edición Final:**
       - **Vitest (`npm test`):** `67` archivos de prueba y `507` tests aprobados al 100% en `53.57s`.
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores (`767` módulos en `6.25s`, PWA precache `76 entries` / `2000.44 KiB`).
       - **Playwright E2E (`npm run test:e2e`):** `55` pruebas activas aprobadas y `0` fallidas en `2.5m` (`chromium`, `mobile-chromium` Pixel 7 y `tablet-chromium` iPad landscape; `7` omitidas condicionales de credenciales `QA_USER_EMAIL`).

---

## Fase 8 — Operación Diaria de Abastos y Escala Comercial

- [x] **Tarea 33 — Apertura/Cierre de Turnos por Cajero con Base Inicial COP, Retiros Parciales de Seguridad ("Sangrías" de Caja) y Trazabilidad de Turno:**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor Contable Isomórfico (`web/functions/_lib/cashShiftAccounting.ts` y `web/src/utils/cashShiftAccounting.ts`):**
       - Definidos tipos y metadatos de jornadas (`Turno Mañana`, `Turno Tarde`, `Turno Completo`, `Fin de Semana`), destinos de sangría (`Caja Fuerte / Bodega`, `Entrega al Dueño`, `Consignación Banco / Nequi`, `Cambio de Sencillo`), presets rápidos COP, validadores estrictos (`validateOpenShiftInput`, `validateCashWithdrawalInput`), cálculo de efectivo esperado en cajón (`calculateExpectedDrawerCashCents`) descontando caja menor y sangrías, y alerta preventiva de exceso en cajón (`>= $ 500.000 COP`).
    2. **Esquema Multi-Tenant en Cloudflare D1 (`docs/schema-d1.sql` y `web/functions/_lib/dbSchema.ts`):**
       - Creadas tablas `cash_shifts` y `cash_withdrawals` aisladas por `negocio_id` con índices operativos, más columnas `shift_id`, `shift_label`, `opened_by_uid`, `opened_by_name` y `withdrawals_cash_cents` en `cash_closings` mediante auto-migración idempotente.
    3. **API Serverless en Cloudflare Pages Functions (`web/functions/api/[[route]].ts`):**
       - Endpoints `GET /api/cash-shifts/active`, `POST /api/cash-shifts/open` (bloqueo `409` ante turno ya abierto), `GET /api/cash-shifts`, `GET /api/cash-withdrawals`, `POST /api/cash-withdrawals` y `DELETE /api/cash-withdrawals/:id` (con RBAC `403` para `cashier` y bloqueo `409` en turnos cerrados).
       - Integración en `GET /api/cash-closings/summary`, `POST /api/cash-closings` (cierre atómico del turno vía `env.DB.batch`) y `GET /api/cash-expenses?shift_only=true` sin contaminar el Estado de Resultados (`net-profit`).
    4. **Servicios, Tirilla Térmica, Exportación CSV e Interfaz Táctil (`cashShiftService.ts`, `cashClosingService.ts`, `CashShiftModal.tsx`, `CashClosingModal.tsx`, `CreateSale.tsx`, `Dashboard.tsx`, `Sales.tsx`, `AppShell.tsx`, `receiptGenerator.ts`, `csvExporter.ts`):**
       - Modal táctil `<CashShiftModal />` con 3 pestañas (*Turno Actual*, *Sangrías*, *Historial*), indicador en vivo `🟢 Turno #X` en POS, descuento automático de sangrías y trazabilidad `Apertura:` / `Sangrías Caja (-):` en tirilla térmica 58mm/80mm, reporte WhatsApp y Excel CSV.
    5. **100% de Pruebas en Verde tras la Última Edición:**
       - **Vitest (`npm test`):** `68` archivos de prueba y `512` tests aprobados al 100% en `18.26s` (incluyendo [`web/src/test/cashShift.test.tsx`](../web/src/test/cashShift.test.tsx) y pruebas integrales de servidor en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts)).
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores (`771` módulos en `5.32s`, PWA precache `76 entries` / `2036.17 KiB`).
       - **Playwright E2E (`npm run test:e2e`):** `56` pruebas activas aprobadas y `0` fallidas en `2.8m` (incluyendo Escenario 14 en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts) y suites multi-dispositivo `chromium`, `mobile-chromium` y `tablet-chromium`; `7` omitidas condicionales de credenciales `QA_USER_EMAIL`).

- [x] **Tarea 34 — Cuentas por Pagar a Proveedores (Facturas a Crédito de Distribuidoras, Fechas de Vencimiento y Abonos):**
  - **Nivel Recomendado:** `3.8 Flash (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor Contable Isomórfico y Arqueo Sin Contaminación de P&G ([`supplierPayablesAccounting.ts`](../web/functions/_lib/supplierPayablesAccounting.ts), [`web/src/utils/supplierPayablesAccounting.ts`](../web/src/utils/supplierPayablesAccounting.ts), [`web/src/types/supplierPayables.ts`](../web/src/types/supplierPayables.ts), [`cashShiftAccounting.ts`](../web/functions/_lib/cashShiftAccounting.ts)):**
       - Clasificación de vencimientos (`overdue`, `due_today`, `due_soon`, `upcoming`, `paid`, `cancelled`), validadores estrictos de facturas/abonos, consolidación por proveedor (`summarizeSupplierPayables`) y descuento dedicado `supplier_payments_cash_cents` en `calculateExpectedDrawerCashCents` sin contaminar `cash_expenses` ni el Estado de Resultados P&G.
    2. **Esquema Multi-Tenant en Cloudflare D1 y Auto-Migración ([`docs/schema-d1.sql`](schema-d1.sql), [`dbSchema.ts`](../web/functions/_lib/dbSchema.ts)):**
       - Tablas `supplier_payables` y `supplier_payable_payments` con índices por `negocio_id`, estado y fecha de vencimiento, columna `supplier_payments_cash_cents` en `cash_closings` y semillas operativas (`Bavaria / Ab-InBev Medellín`, `Postobón Distribuidora Sur`, `Cooperativa Colanta Medellín` y `Central Mayorista Bloque 14`).
    3. **API Serverless Transaccional y RBAC ([`web/functions/api/[[route]].ts`](../web/functions/api/[[route]].ts)):**
       - Endpoints `/api/supplier-payables`, `/api/supplier-payables/summary`, `/api/supplier-payables/:id`, `/api/supplier-payables/:id/payments` (`POST`/`DELETE`) y `/api/supplier-payables/:id/cancel` protegidos por `negocio_id`, RBAC (`admin`/`manager`, `403` para `cashier`), transacciones atómicas `env.DB.batch` y bloqueo `409` al intentar revertir abonos en efectivo de turnos ya cerrados.
    4. **Interfaz Táctil, Integraciones de Flujo, Tirilla y CSV ([`SupplierPayables.tsx`](../web/src/components/SupplierPayables.tsx), [`supplierPayablesService.ts`](../web/src/services/supplierPayablesService.ts), [`Suppliers.tsx`](../web/src/components/Suppliers.tsx), [`PurchaseOrders.tsx`](../web/src/components/PurchaseOrders.tsx), [`ReceiveOrder.tsx`](../web/src/components/ReceiveOrder.tsx), [`Dashboard.tsx`](../web/src/components/Dashboard.tsx), [`CashClosingModal.tsx`](../web/src/components/CashClosingModal.tsx), [`receiptGenerator.ts`](../web/src/utils/receiptGenerator.ts), [`csvExporter.ts`](../web/src/utils/csvExporter.ts), [`accessControl.ts`](../web/src/auth/accessControl.ts), [`navItems.ts`](../web/src/components/layout/navItems.ts), [`App.tsx`](../web/src/App.tsx)):**
       - Vista `#/payables` con 4 KPIs en `formatCentsCOP`, pestañas *Facturas por Pagar* y *Cartera por Proveedor*, presets de plazo (`+7d`, `+15d`, `+30d`, `+45d`), abonos parciales/totales desde caja/transferencia/dueño, reversión en 2 toques, recepción opcional de orden a crédito, alerta en `Dashboard` para Admin/Gerente, exportación CSV con BOM y línea dedicada en Arqueo/Tirilla 58mm-80mm.
    5. **100% de Pruebas en Verde tras la Última Edición:**
       - **Vitest (`npm test`):** `69` archivos de prueba y `518` tests aprobados al 100% en `47.87s` (incluyendo [`web/src/test/supplierPayables.test.tsx`](../web/src/test/supplierPayables.test.tsx) y pruebas D1 en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts)).
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores en `7.22s` (PWA precache `77 entries` / `2089.62 KiB`).
       - **Playwright E2E (`npm run test:e2e`):** `57` pruebas activas aprobadas y `0` fallidas en `3.6m` (incluyendo Escenario 15 en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts) y suites multi-dispositivo; `7` omitidas condicionales de credenciales `QA_USER_EMAIL`).

- [x] **Tarea 35 — Gestión de Domicilios y Repartidores del Barrio (Asignación de Pedidos Web/WhatsApp, Control de Vueltas Contraentrega y Liquidación):**
  - **Nivel Recomendado:** `Argon (Low)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor Contable Isomórfico y Cuadre en Arqueo ([`deliveryAccounting.ts`](../web/functions/_lib/deliveryAccounting.ts), [`web/src/utils/deliveryAccounting.ts`](../web/src/utils/deliveryAccounting.ts), [`cashShiftAccounting.ts`](../web/functions/_lib/cashShiftAccounting.ts)):**
       - Cálculo exacto de vueltas contraentrega (`calculateChangeDueCents`, `parseCashTenderedInputToCents`), validadores de repartidores y asignación (`validateDeliveryDriverInput`, `validateAssignDeliveryInput`), resumen de pedidos entregados/fallidos conservando la devolución del sencillo prestado (`summarizeDriverUnsettledOrders`), liquidación con estados `Cuadrado`/`Sobrante`/`Faltante` (`calculateDriverSettlement`), descuento dedicado `delivery_payouts_cash_cents` en `calculateExpectedDrawerCashCents` y mensajes WhatsApp en `formatCOP`.
    2. **Esquema Multi-Tenant en Cloudflare D1 y Auto-Migración ([`docs/schema-d1.sql`](schema-d1.sql), [`dbSchema.ts`](../web/functions/_lib/dbSchema.ts)):**
       - Tablas `delivery_drivers` y `delivery_settlements` aisladas por `negocio_id`, nuevas columnas de despacho/vueltas/liquidación en `customer_orders` y `delivery_payouts_cash_cents` en `cash_closings` con migración idempotente y semillas operativas para `'surtifacil'`.
    3. **API Serverless Transaccional y RBAC ([`web/functions/api/[[route]].ts`](../web/functions/api/[[route]].ts)):**
       - Endpoints `/api/delivery-drivers`, `/api/deliveries`, `/api/deliveries/:orderId/assign`, `/api/deliveries/:orderId/status` (facturación atómica con `buildOrderSaleConversionStatements` + Kardex + puntos al marcar entregado y protección contra doble venta), `/api/delivery-settlements`, `/api/delivery-settlements/preview` y reversión con RBAC (`403` para `cashier`) y bloqueo `409` tras cierre de turno.
       - Integración de `cash_tendered_cents`/`change_float_cents` en `POST /api/customer-orders`, repartidor asignado en `GET /api/customer-orders/track/:token` y descuento de pagos domiciliarios en caja en `GET /api/cash-closings/summary`, `POST /api/cash-closings` y `GET /api/cash-shifts/active`.
    4. **Interfaz Táctil, Vitrina Vecinal, Rastreo, Arqueo, Tirilla y CSV ([`Deliveries.tsx`](../web/src/components/Deliveries.tsx), [`deliveryService.ts`](../web/src/services/deliveryService.ts), [`PublicStorefront.tsx`](../web/src/components/PublicStorefront.tsx), [`OrderTracking.tsx`](../web/src/components/OrderTracking.tsx), [`LiveOrdersTray.tsx`](../web/src/components/LiveOrdersTray.tsx), [`Dashboard.tsx`](../web/src/components/Dashboard.tsx), [`CashClosingModal.tsx`](../web/src/components/CashClosingModal.tsx), [`receiptGenerator.ts`](../web/src/utils/receiptGenerator.ts), [`csvExporter.ts`](../web/src/utils/csvExporter.ts), [`accessControl.ts`](../web/src/auth/accessControl.ts), [`navItems.ts`](../web/src/components/layout/navItems.ts), [`App.tsx`](../web/src/App.tsx)):**
       - Vista `#/deliveries` con 4 KPIs en `formatCentsCOP`, pestañas *Despacho y Ruta*, *Liquidaciones* y *Repartidores*, modales táctiles de asignación con botones de billetes COP, liquidación con botón `⚡ Monto Exacto`, confirmación en 2 toques sin `window.confirm`, exportación CSV con BOM y alerta activa en `Dashboard`.
    5. **100% de Pruebas en Verde tras la Última Edición:**
       - **Vitest (`npm test`):** `70` archivos de prueba y `528` tests aprobados al 100% en `45.82s` (incluyendo [`web/src/test/deliveries.test.tsx`](../web/src/test/deliveries.test.tsx), [`web/src/test/accessControl.test.ts`](../web/src/test/accessControl.test.ts) y pruebas D1 en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts)).
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores en `7.42s` (`780` módulos, PWA precache `75 entries` / `2155.75 KiB`).
       - **Playwright E2E (`npm run test:e2e`):** `58` pruebas activas aprobadas y `0` fallidas en `3.0m` (incluyendo Escenario 16 en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts) y suites multi-dispositivo; `7` omitidas condicionales de credenciales `QA_USER_EMAIL`).

- [x] **Tarea 36 — Importación/Actualización Masiva de Catálogo y Precios por Excel/CSV + Asistente de Onboarding Rápido con Canasta Colombiana:**
  - **Nivel Recomendado:** `3.8 Flash (Medium)`
  - **Estado:** ✅ Completada y Desplegada
  - **Evidencia Técnica de Implementación:**
    1. **Motor Isomórfico de Importación y Validación ([`catalogImport.ts`](../web/functions/_lib/catalogImport.ts), [`web/src/utils/catalogImport.ts`](../web/src/utils/catalogImport.ts)):**
       - Parser CSV/TSV tolerante a BOM UTF-8, punto y coma (`;`), coma (`,`), tabulación, comillas RFC 4180, prefijos de inyección de fórmulas (`'`), formatos COP (`$ 4.500`, `18.500`) y alias en español/inglés.
       - Planificador `validateAndPlanCatalogImport` con cruce por código de barras y nombre normalizado, detección de duplicados en lote, modos `upsert` / `create_only` / `prices_only`, políticas de stock `keep_existing` / `replace` / `add`, ajuste porcentual en lote redondeado a múltiplos de `$50 COP` y validaciones de granel/oferta/vencimiento.
    2. **Canasta Familiar Colombiana Ampliada y Exportación/Plantilla CSV ([`colombianCatalog.ts`](../web/src/data/colombianCatalog.ts), [`csvExporter.ts`](../web/src/utils/csvExporter.ts)):**
       - 28 productos colombianos emblemáticos (incluyendo Fruver a granel y Aseo/Cuidado Personal), 4 kits de arranque (`Canasta Completa`, `Desayuno Paisa y Lácteos`, `Granos, Despensa y Aseo`, `Fruver y Granel`) y exportación/plantilla CSV UTF-8 BOM compatible con Excel.
    3. **Endpoint Serverless Transaccional en D1 y Servicio Frontend ([`web/functions/api/[[route]].ts`](../web/functions/api/[[route]].ts), [`productService.ts`](../web/src/services/productService.ts)):**
       - Endpoint `POST /api/products/bulk-import` aislado por `negocio_id`, protegido por RBAC (`admin`/`manager`, `403` para `cashier`), ejecución por lotes en `env.DB.batch` y trazabilidad automática en `inventory_kardex`, más soporte en `bulkImportProducts` para API real y modo mock.
    4. **Modales Táctiles e Integración Responsiva ([`CatalogBulkImportModal.tsx`](../web/src/components/CatalogBulkImportModal.tsx), [`ColombianBasketWizardModal.tsx`](../web/src/components/ColombianBasketWizardModal.tsx), [`Inventory.tsx`](../web/src/components/Inventory.tsx), [`Dashboard.tsx`](../web/src/components/Dashboard.tsx), [`PageHeader.tsx`](../web/src/components/ui/PageHeader.tsx)):**
       - Vista previa interactiva con diff de precios COP y errores por fila, asistente visual de Canasta Colombiana con precios y stocks editables inline, acceso rápido en Inventario/Dashboard (oculto para `cashier`) y ajuste responsivo de `PageHeader`/tabla para iPad landscape (`tablet-chromium`).
    5. **100% de Pruebas en Verde tras la Última Edición:**
       - **Vitest (`npm test`):** `71` archivos de prueba y `536` tests aprobados al 100% en `33.33s` (incluyendo [`web/src/test/catalogImport.test.tsx`](../web/src/test/catalogImport.test.tsx) y pruebas D1 en [`web/src/test/apiFunctions.test.ts`](../web/src/test/apiFunctions.test.ts)).
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores en `7.18s` (`784` módulos, PWA precache `76 entries` / `2203.18 KiB`).
       - **Playwright E2E (`npm run test:e2e`):** `59` pruebas activas aprobadas y `0` fallidas en `3.1m` (incluyendo Escenario 17 en [`qa/e2e/saas-production.spec.ts`](../qa/e2e/saas-production.spec.ts) y [`qa/e2e/productionHarness.ts`](../qa/e2e/productionHarness.ts), más suites multi-dispositivo `chromium`, `mobile-chromium` y `tablet-chromium`; `7` omitidas condicionales de credenciales `QA_USER_EMAIL`).

- [x] **Tarea 37 — Suite E2E Multi-Dispositivo de Certificación Total de Fase 8 y Despliegue en Vivo:**
  - **Nivel Recomendado:** `Argon (High)`
  - **Estado:** ✅ Completada y Desplegada
  - **Objetivo:** Certificar de extremo a extremo con Vitest y Playwright multi-dispositivo (`chromium`, `mobile-chromium` y `tablet-chromium`) todos los flujos de turnos/sangrías, cuentas por pagar a proveedores, gestión de domiciliarios e importación masiva de catálogo.
  - **Evidencia Técnica de Implementación:**
    1. **Correcciones Reales Detectadas en Auditoría de Fase 8:**
       - [`web/src/components/CashShiftModal.tsx`](../web/src/components/CashShiftModal.tsx): Corregido fallback falsy (`??` en lugar de `||`) en `Efectivo en Cajón` para mostrar `$ 0` correctamente cuando el saldo esperado del turno llega a cero, e incorporada la visualización de `Abonos Proveedores (N)` y `Pagos Domiciliarios (N)` dentro de la tarjeta del turno abierto, respaldado por prueba unitaria de regresión en [`web/src/test/cashShift.test.tsx`](../web/src/test/cashShift.test.tsx).
       - [`web/src/components/Deliveries.tsx`](../web/src/components/Deliveries.tsx): Estandarizado el botón `Ocultar` del banner de estado a objetivo táctil mínimo `>= 44×44 px` (`min-h-[44px] min-w-[44px] px-3`).
       - [`qa/e2e/productionHarness.ts`](../qa/e2e/productionHarness.ts): Corregido `ReferenceError` en `POST /api/products/bulk-import` (`jsonResponse` en lugar de `errorResponse` para `403`/`400`) y agregados los candados `409` de turno cerrado en `DELETE /api/supplier-payables/:id/payments/:paymentId` (abonos en efectivo) y `DELETE /api/delivery-settlements/:id` (liquidaciones con pago desde caja).
    2. **Suite E2E Multi-Dispositivo de Fase 8 ([`qa/e2e/phase8-certification.spec.ts`](../qa/e2e/phase8-certification.spec.ts) y [`qa/playwright.config.ts`](../qa/playwright.config.ts)):**
       - **`P8-1`:** Turnos de caja (apertura por Cajero, bloqueo `409` de doble apertura), sangrías de seguridad (`403` para Cajero y habilitación para Admin), Arqueo COP con tirilla térmica, candado `409` tras cierre e independencia del P&G (`#/reports`).
       - **`P8-2`:** Cuentas por pagar a proveedores (`#/payables`), abonos efectivo/transferencia, reversión en 2 toques, Cartera por Proveedor, alertas en `#/dashboard`, descuento en `CashShiftModal` y `CashClosingModal`, candado `409` tras cierre y bloqueo RBAC Cajero (`#/payables` y API `403`).
       - **`P8-3`:** Domicilios desde `#/tienda/surtifacil` con billetes `$ 50.000` / `$ 20.000`, creación y asignación de repartidor, rastreo público `#/pedido/:token` con vueltas listas, cierre de entregas (`Entregado` + `No Entregado` en 2 toques conservando sencillo), liquidación en caja, descuento en `CashShiftModal`/`CashClosingModal`, candado `409` tras cierre y RBAC Cajero (`403`).
       - **`P8-4`:** Asistente de Canasta Familiar Colombiana, importación masiva CSV/Excel con detección de errores y filtro en vista previa, trazabilidad automática en Kardex y bloqueo RBAC Cajero (`403` en `POST /api/products/bulk-import`).
    3. **100% de Pruebas en Verde tras la Última Edición:**
       - **Vitest (`npm test`):** `71` archivos de prueba y `537` tests aprobados al 100% en `30.61s`.
       - **Build de Producción (`npm run build:web`):** `tsc && vite build` completado sin errores en `6.45s` (`784` módulos, PWA precache `76 entries` / `2204.42 KiB`).
       - **Playwright E2E (`npm run test:e2e`):** `71` pruebas activas aprobadas y `0` fallidas en `3.1m` (`12/12` en `phase8-certification.spec.ts` en `chromium`, `mobile-chromium` Pixel 7 y `tablet-chromium` iPad landscape, más suites de Fases 6, 7 y acceso multi-rol; `7` omitidas condicionales de credenciales `QA_USER_EMAIL`).









