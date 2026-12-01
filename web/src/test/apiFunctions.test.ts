import { describe, it, expect, vi, beforeEach } from 'vitest';
import { onRequest } from '../../functions/api/[[route]]';
import { hashPasswordLegacySHA256, resetRateLimitsForTests } from '../../functions/_lib/securityCrypto';
import { D1Database, D1PreparedStatement, D1Result, Env } from '../../functions/types';

// Simulador en memoria de Cloudflare D1 para pruebas unitarias
class MockD1Database implements D1Database {
  public tables: {
    negocios: any[];
    users: any[];
    products: any[];
    sales: any[];
    sale_items: any[];
    credit_customers: any[];
    credit_entries: any[];
    suppliers: any[];
    purchase_orders: any[];
    purchase_order_items: any[];
    combos: any[];
    customer_orders: any[];
    whatsapp_conversations: any[];
    whatsapp_messages: any[];
    cash_closings: any[];
    cash_expenses: any[];
    cash_shifts: any[];
    cash_withdrawals: any[];
    supplier_payables: any[];
    supplier_payable_payments: any[];
    delivery_drivers: any[];
    delivery_settlements: any[];
    inventory_shrinkage: any[];
    inventory_kardex: any[];
    loyalty_accounts: any[];
    loyalty_movements: any[];
    discount_coupons: any[];
    _system_secrets: Array<{ secret_key: string; secret_value: string; updated_at?: string }>;
  };

  constructor() {
    this.tables = {
      negocios: [
        {
          id: 'surtifacil',
          slug: 'surtifacil',
          nombre: 'SurtiFácil Abastos Central',
          barrio: 'Centro',
          ciudad: 'Medellín',
          estado: 'activo',
          plan_id: 'enterprise',
        },
      ],
      users: [
        {
          id: 'admin-1',
          negocio_id: 'surtifacil',
          email: 'admin@surtifacil.com',
          display_name: 'Admin Test',
          role: 'admin',
          is_super_admin: 1,
          active: 1,
        },
        {
          id: 'cashier-1',
          negocio_id: 'surtifacil',
          email: 'cajero@surtifacil.com',
          display_name: 'Cajero Test',
          role: 'cashier',
          is_super_admin: 0,
          active: 1,
        },
      ],
      products: [
        {
          id: 'p-1',
          negocio_id: 'surtifacil',
          name: 'Arroz Diana 1kg',
          price_cents: 450000,
          stock: 20,
          min_stock: 5,
          unit: 'libra',
          category: 'Granos y Despensa',
          last_cost_cents: 350000,
          barcode: '7701234567890',
          visible_kiosco: 1,
          visible_tienda: 1,
          wholesale_tiers_json: '[]',
        },
        {
          id: 'p-other-store',
          negocio_id: 'otra-tienda',
          name: 'Producto Secreto Otra Tienda',
          price_cents: 999900,
          stock: 10,
          min_stock: 2,
          unit: 'unidad',
          category: 'General',
          last_cost_cents: 800000,
          barcode: '9999999999999',
          visible_kiosco: 1,
          visible_tienda: 1,
          wholesale_tiers_json: '[]',
        },
      ],
      sales: [],
      sale_items: [],
      credit_customers: [
        {
          id: 'cust-1',
          negocio_id: 'surtifacil',
          name: 'Doña Gloria',
          phone: '3001234567',
          balance_cents: 5000000, // Debe $50.000 COP
          active: 1,
        },
      ],
      credit_entries: [],
      suppliers: [
        {
          id: 'supp-1',
          negocio_id: 'surtifacil',
          name: 'Distribuidora Paisa',
          active: 1,
        },
      ],
      purchase_orders: [],
      purchase_order_items: [],
      combos: [],
      customer_orders: [],
      whatsapp_conversations: [
        {
          id: 'conv-1',
          negocio_id: 'surtifacil',
          phone_number: '+573001234567',
          customer_name: 'Vecino Test',
          status: 'active',
          bot_active: 1,
          paused_until: null,
          cart_json: '[]',
          last_message_text: 'Hola vecino',
          last_message_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
      whatsapp_messages: [],
      cash_closings: [],
      cash_expenses: [],
      cash_shifts: [],
      cash_withdrawals: [],
      supplier_payables: [],
      supplier_payable_payments: [],
      delivery_drivers: [],
      delivery_settlements: [],
      inventory_shrinkage: [],
      inventory_kardex: [],
      loyalty_accounts: [
        {
          id: 'loy-carlos',
          negocio_id: 'surtifacil',
          phone: '3004567890',
          customer_name: 'Don Carlos Restrepo',
          points_balance: 85,
          lifetime_points_earned: 120,
          lifetime_points_redeemed: 35,
          total_purchases_count: 9,
          total_spent_cents: 12000000,
          active: 1,
          last_activity_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: 'loy-otro',
          negocio_id: 'otra-tienda',
          phone: '3004567890',
          customer_name: 'Cliente Otra Tienda',
          points_balance: 500,
          lifetime_points_earned: 500,
          lifetime_points_redeemed: 0,
          total_purchases_count: 5,
          total_spent_cents: 5000000,
          active: 1,
          last_activity_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
      loyalty_movements: [],
      discount_coupons: [
        {
          id: 'coup-vecino10',
          negocio_id: 'surtifacil',
          code: 'VECINO10',
          description: '10% de descuento vecinos',
          discount_type: 'percentage',
          discount_value: 10,
          min_purchase_cents: 1000000,
          max_discount_cents: 1000000,
          max_uses: 100,
          used_count: 0,
          expires_at: null,
          active: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: 'coup-otro',
          negocio_id: 'otra-tienda',
          code: 'SECRETO50',
          description: 'Solo otra tienda',
          discount_type: 'percentage',
          discount_value: 50,
          min_purchase_cents: 0,
          max_discount_cents: null,
          max_uses: 10,
          used_count: 0,
          expires_at: null,
          active: 1,
        },
      ],
      _system_secrets: [],
    };
  }

  prepare(query: string): D1PreparedStatement {
    const db = this;
    let boundValues: any[] = [];

    const stmt: D1PreparedStatement = {
      bind(...values: any[]) {
        boundValues = values;
        return stmt;
      },
      async first<T = unknown>(colName?: string): Promise<T | null> {
        const res = await stmt.all<T>();
        if (!res.results || res.results.length === 0) return null;
        if (colName) return ((res.results[0] as any)[colName] ?? null) as T;
        return res.results[0] as T;
      },
      async all<T = unknown>(): Promise<D1Result<T>> {
        const q = query.trim();

        if (q.includes('SELECT 1 as alive')) {
          return { results: [{ alive: 1 } as unknown as T], success: true };
        }

        if (q.includes('FROM _system_secrets WHERE secret_key = ?')) {
          const sec = db.tables._system_secrets.find((s) => s.secret_key === boundValues[0]);
          return { results: sec ? [sec as T] : [], success: true };
        }

        if (q.includes('FROM users WHERE id = ?')) {
          const user = db.tables.users.find((u) => u.id === boundValues[0]);
          return { results: user ? [user as T] : [], success: true };
        }

        if (q.includes('FROM users WHERE email = ?') || q.includes('FROM users WHERE lower(email) = ?')) {
          const targetEmail = String(boundValues[0] || '').toLowerCase();
          const user = db.tables.users.find(
            (u) =>
              String(u.email || '').toLowerCase() === targetEmail &&
              (!q.includes('deleted_at IS NULL') || !u.deleted_at)
          );
          return { results: user ? [user as T] : [], success: true };
        }

        if (q.includes('FROM negocios WHERE id = ?')) {
          const n = db.tables.negocios.find((neg) => neg.id === boundValues[0]);
          return { results: n ? [n as T] : [], success: true };
        }

        if (q.includes('FROM negocios WHERE slug = ?')) {
          const n = db.tables.negocios.find((neg) => neg.slug === boundValues[0]);
          return { results: n ? [n as T] : [], success: true };
        }

        if (q.includes('FROM negocios n') || q.includes('FROM negocios ORDER BY')) {
          const res = db.tables.negocios.map((n) => ({
            ...n,
            total_products: db.tables.products.filter((p) => p.negocio_id === n.id).length,
            total_users: db.tables.users.filter((u) => u.negocio_id === n.id).length,
            total_sales: db.tables.sales.filter((s) => s.negocio_id === n.id).length,
          }));
          return { results: res as T[], success: true };
        }

        if (q.includes('FROM products WHERE negocio_id = ?') && q.includes('id IN')) {
          // Extract product IDs
          const storeId = boundValues[0];
          const ids = boundValues.slice(1);
          const prods = db.tables.products.filter(
            (p) => p.negocio_id === storeId && ids.includes(p.id)
          );
          return { results: prods as T[], success: true };
        }

        if (q.includes('FROM products') && q.includes('WHERE id = ? AND negocio_id = ?')) {
          const p = db.tables.products.find(
            (prod) => prod.id === boundValues[0] && (!boundValues[1] || prod.negocio_id === boundValues[1])
          );
          return { results: p ? [p as T] : [], success: true };
        }

        if (q.includes('FROM products') && q.includes('negocio_id = ?')) {
          const prods = db.tables.products.filter((p) => p.negocio_id === boundValues[0]);
          return { results: prods as T[], success: true };
        }

        if (q.includes('FROM customer_orders WHERE id = ? AND negocio_id = ?')) {
          const o = db.tables.customer_orders.find(
            (ord) => ord.id === boundValues[0] && ord.negocio_id === boundValues[1]
          );
          return { results: o ? [o as T] : [], success: true };
        }

        if (q.includes('FROM customer_orders WHERE id = ?')) {
          const o = db.tables.customer_orders.find((ord) => ord.id === boundValues[0]);
          return { results: o ? [o as T] : [], success: true };
        }

        if (q.includes('FROM customer_orders WHERE tracking_token = ?')) {
          const o = db.tables.customer_orders.find((ord) => ord.tracking_token === boundValues[0]);
          return { results: o ? [o as T] : [], success: true };
        }

        if (q.includes('SELECT COUNT(*) as count FROM customer_orders') && q.includes("delivery_status = 'out_for_delivery'")) {
          const count = db.tables.customer_orders.filter(
            (o) =>
              o.negocio_id === boundValues[0] &&
              o.driver_id === boundValues[1] &&
              o.delivery_status === 'out_for_delivery'
          ).length;
          return { results: [{ count } as unknown as T], success: true };
        }

        if (q.includes('SELECT COUNT(*) as count FROM customer_orders')) {
          const count = db.tables.customer_orders.filter(
            (o) => o.negocio_id === boundValues[0] && (!boundValues[1] || o.source === boundValues[1])
          ).length;
          return { results: [{ count } as unknown as T], success: true };
        }

        if (q.includes('FROM customer_orders WHERE negocio_id = ?') && q.includes("delivery_type = 'delivery'") && q.includes('delivery_settlement_id IS NULL')) {
          const list = db.tables.customer_orders.filter(
            (o) =>
              o.negocio_id === boundValues[0] &&
              o.delivery_type === 'delivery' &&
              o.driver_id === boundValues[1] &&
              !o.delivery_settlement_id
          );
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM customer_orders WHERE negocio_id = ?') && q.includes("delivery_type = 'delivery'")) {
          const list = db.tables.customer_orders.filter(
            (o) => o.negocio_id === boundValues[0] && o.delivery_type === 'delivery'
          );
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM customer_orders WHERE negocio_id = ?')) {
          let list = db.tables.customer_orders.filter((o) => o.negocio_id === boundValues[0]);
          if (boundValues[1]) {
            list = list.filter((o) => o.status === boundValues[1]);
          }
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM products WHERE id = ? AND negocio_id = ?')) {
          const p = db.tables.products.find(
            (prod) => prod.id === boundValues[0] && prod.negocio_id === boundValues[1]
          );
          return { results: p ? [p as T] : [], success: true };
        }

        if (q.includes('FROM sales') && q.includes("payment_method = 'cash'")) {
          const sales = db.tables.sales.filter(
            (s) => s.negocio_id === boundValues[0] && s.payment_method === 'cash'
          );
          const totalCash = sales.reduce((acc, s) => acc + (s.total_cents || s.total || 0), 0);
          return { results: [{ count: sales.length, total_cash_cents: totalCash } as unknown as T], success: true };
        }

        if (q.includes('FROM sales') && q.includes("COALESCE(status, 'completed') != 'voided'") && q.includes('totalCents')) {
          const activeSales = db.tables.sales.filter(
            (s) => s.negocio_id === boundValues[0] && (s.status || 'completed') !== 'voided'
          );
          const totalCents = activeSales.reduce((acc, s) => acc + (s.total_cents || s.total || 0), 0);
          return { results: [{ count: activeSales.length, totalCents } as unknown as T], success: true };
        }

        if (q.includes('FROM sales') && q.includes("COALESCE(status, 'completed') != 'voided'")) {
          const sinceIso = boundValues[1];
          const activeSales = db.tables.sales.filter(
            (s) =>
              s.negocio_id === boundValues[0] &&
              (s.status || 'completed') !== 'voided' &&
              (!sinceIso || s.created_at >= sinceIso)
          );
          return { results: activeSales as T[], success: true };
        }

        if (q.includes('FROM credit_entries') && q.includes("type = 'payment'")) {
          const excludeSaleReversals = q.includes('sale_id IS NULL');
          const sinceIso = boundValues[1];
          const entries = db.tables.credit_entries.filter(
            (e) =>
              e.negocio_id === boundValues[0] &&
              e.type === 'payment' &&
              (!excludeSaleReversals || !e.sale_id) &&
              (!sinceIso || e.created_at >= sinceIso)
          );
          const totalCash = entries.reduce((acc, e) => acc + (e.amount_cents || 0), 0);
          return { results: [{ count: entries.length, total_credit_cash_cents: totalCash } as unknown as T], success: true };
        }

        if (q.includes('FROM sales WHERE id = ? AND negocio_id = ?')) {
          const s = db.tables.sales.find(
            (sale) => sale.id === boundValues[0] && sale.negocio_id === boundValues[1]
          );
          return { results: s ? [s as T] : [], success: true };
        }

        if (q.includes('FROM sales WHERE negocio_id = ? AND created_at >= ?')) {
          const sinceIso = boundValues[1];
          const s = db.tables.sales.filter(
            (sale) => sale.negocio_id === boundValues[0] && (!sinceIso || sale.created_at >= sinceIso)
          );
          return { results: s as T[], success: true };
        }

        if (q.includes('FROM sales WHERE negocio_id = ?')) {
          const s = db.tables.sales.filter((sale) => sale.negocio_id === boundValues[0]);
          return { results: s as T[], success: true };
        }

        if (q.includes('FROM sale_items WHERE sale_id = ?')) {
          const items = db.tables.sale_items.filter((it) => it.sale_id === boundValues[0]);
          return { results: items as T[], success: true };
        }

        if (q.includes('FROM credit_customers WHERE negocio_id = ? AND phone = ?')) {
          const c = db.tables.credit_customers.find(
            (cust) => cust.negocio_id === boundValues[0] && cust.phone === boundValues[1] && cust.active === 1
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('FROM credit_customers WHERE negocio_id = ?')) {
          const c = db.tables.credit_customers.filter((cust) => cust.negocio_id === boundValues[0]);
          return { results: c as T[], success: true };
        }

        if (q.includes('FROM credit_customers WHERE id = ? AND negocio_id = ?')) {
          const c = db.tables.credit_customers.find(
            (cust) => cust.id === boundValues[0] && cust.negocio_id === boundValues[1]
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('FROM suppliers WHERE id = ? AND negocio_id = ?')) {
          const s = db.tables.suppliers.find(
            (sup) => sup.id === boundValues[0] && sup.negocio_id === boundValues[1]
          );
          return { results: s ? [s as T] : [], success: true };
        }

        if (q.includes('FROM suppliers WHERE negocio_id = ?')) {
          const s = db.tables.suppliers.filter((sup) => sup.negocio_id === boundValues[0]);
          return { results: s as T[], success: true };
        }

        if (q.includes('SELECT COUNT(*) as count FROM supplier_payables WHERE supplier_id = ? AND negocio_id = ?')) {
          const cnt = db.tables.supplier_payables.filter(
            (p) => p.supplier_id === boundValues[0] && p.negocio_id === boundValues[1]
          ).length;
          return { results: [{ count: cnt } as unknown as T], success: true };
        }

        if (q.includes('FROM supplier_payables WHERE id = ? AND negocio_id = ?')) {
          const p = db.tables.supplier_payables.find(
            (row) => row.id === boundValues[0] && row.negocio_id === boundValues[1]
          );
          return { results: p ? [p as T] : [], success: true };
        }

        if (q.includes('FROM supplier_payables WHERE negocio_id = ?')) {
          let list = db.tables.supplier_payables.filter((row) => row.negocio_id === boundValues[0]);
          let idx = 1;
          if (q.includes('AND status = ?')) {
            const st = boundValues[idx++];
            list = list.filter((row) => row.status === st);
          }
          if (q.includes('AND supplier_id = ?')) {
            const sid = boundValues[idx++];
            list = list.filter((row) => row.supplier_id === sid);
          }
          list = [...list].sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM supplier_payable_payments') && q.includes('total_supplier_cash_cents')) {
          const [negId, openedAt] = boundValues;
          const matches = db.tables.supplier_payable_payments.filter(
            (p) => p.negocio_id === negId && p.payment_method === 'cash' && (!openedAt || p.created_at >= openedAt)
          );
          const total = matches.reduce((sum, p) => sum + (p.amount_cents || 0), 0);
          return {
            results: [{ count: matches.length, total_supplier_cash_cents: total } as unknown as T],
            success: true,
          };
        }

        if (q.includes('FROM delivery_drivers WHERE id = ? AND negocio_id = ?')) {
          const d = db.tables.delivery_drivers.find(
            (row) => row.id === boundValues[0] && row.negocio_id === boundValues[1]
          );
          return { results: d ? [d as T] : [], success: true };
        }

        if (q.includes('FROM delivery_drivers WHERE negocio_id = ?')) {
          const list = db.tables.delivery_drivers.filter((row) => row.negocio_id === boundValues[0]);
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM delivery_settlements') && q.includes('total_delivery_cash_cents')) {
          const [negId, openedAt] = boundValues;
          const matches = db.tables.delivery_settlements.filter(
            (s) =>
              s.negocio_id === negId &&
              s.payout_source === 'cash_drawer' &&
              (s.driver_payout_cents || 0) > 0 &&
              (!openedAt || (s.settled_at || s.created_at) >= openedAt)
          );
          const total = matches.reduce((sum, s) => sum + (s.driver_payout_cents || 0), 0);
          return {
            results: [{ count: matches.length, total_delivery_cash_cents: total } as unknown as T],
            success: true,
          };
        }

        if (q.includes('SELECT COALESCE(MAX(settlement_number), 0) + 1 as next_number FROM delivery_settlements')) {
          const list = db.tables.delivery_settlements.filter((s) => s.negocio_id === boundValues[0]);
          const maxNum = list.reduce((max, s) => Math.max(max, s.settlement_number || 0), 0);
          return { results: [{ next_number: maxNum + 1 } as unknown as T], success: true };
        }

        if (q.includes('FROM delivery_settlements WHERE id = ? AND negocio_id = ?')) {
          const found = db.tables.delivery_settlements.find(
            (s) => s.id === boundValues[0] && s.negocio_id === boundValues[1]
          );
          return { results: found ? [found as T] : [], success: true };
        }

        if (q.includes('FROM delivery_settlements WHERE negocio_id = ?')) {
          const list = db.tables.delivery_settlements
            .filter((s) => s.negocio_id === boundValues[0])
            .sort((a, b) => String(b.settled_at || '').localeCompare(String(a.settled_at || '')));
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM supplier_payable_payments') && q.includes('GROUP BY payable_id')) {
          const counts = new Map<string, number>();
          for (const p of db.tables.supplier_payable_payments) {
            if (p.negocio_id === boundValues[0]) {
              counts.set(p.payable_id, (counts.get(p.payable_id) || 0) + 1);
            }
          }
          const res = Array.from(counts.entries()).map(([payable_id, cnt]) => ({ payable_id, cnt }));
          return { results: res as T[], success: true };
        }

        if (q.includes('FROM supplier_payable_payments WHERE id = ? AND payable_id = ? AND negocio_id = ?')) {
          const found = db.tables.supplier_payable_payments.find(
            (p) => p.id === boundValues[0] && p.payable_id === boundValues[1] && p.negocio_id === boundValues[2]
          );
          return { results: found ? [found as T] : [], success: true };
        }

        if (q.includes('FROM supplier_payable_payments WHERE payable_id = ? AND negocio_id = ?')) {
          const list = db.tables.supplier_payable_payments
            .filter((p) => p.payable_id === boundValues[0] && p.negocio_id === boundValues[1])
            .sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM purchase_orders WHERE id = ? AND negocio_id = ?')) {
          const o = db.tables.purchase_orders.find(
            (ord) => ord.id === boundValues[0] && ord.negocio_id === boundValues[1]
          );
          return { results: o ? [o as T] : [], success: true };
        }

        if (q.includes('FROM purchase_order_items WHERE order_id = ?')) {
          const items = db.tables.purchase_order_items.filter((it) => it.order_id === boundValues[0]);
          return { results: items as T[], success: true };
        }

        if (q.includes('FROM users WHERE negocio_id = ?')) {
          const u = db.tables.users.filter(
            (user) => user.negocio_id === boundValues[0] && !user.deleted_at
          );
          return { results: u as T[], success: true };
        }

        if (q.includes('FROM combos WHERE id = ? AND negocio_id = ?')) {
          const c = db.tables.combos.find(
            (cb: any) => cb.id === boundValues[0] && cb.negocio_id === boundValues[1]
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('FROM combos WHERE negocio_id = ?')) {
          const c = db.tables.combos.filter((cb: any) => cb.negocio_id === boundValues[0]);
          return { results: c as T[], success: true };
        }

        if (q.includes('SELECT cuota_ia_total, cuota_ia_usada, estado FROM negocios WHERE id = ?')) {
          const n = db.tables.negocios.find((neg) => neg.id === boundValues[0]);
          return {
            results: n
              ? ([
                  {
                    cuota_ia_total: n.cuota_ia_total ?? 300,
                    cuota_ia_usada: n.cuota_ia_usada ?? 0,
                    estado: n.estado || 'activo',
                  },
                ] as unknown as T[])
              : [],
            success: true,
          };
        }

        if (q.includes('FROM whatsapp_conversations') && q.includes('id = ? AND negocio_id = ?')) {
          const c = db.tables.whatsapp_conversations.find(
            (conv) => conv.id === boundValues[0] && conv.negocio_id === boundValues[1]
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('FROM whatsapp_conversations') && q.includes('phone_number = ?')) {
          const c = db.tables.whatsapp_conversations.find(
            (conv) => conv.negocio_id === boundValues[0] && conv.phone_number === boundValues[1]
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('FROM whatsapp_conversations') && q.includes('negocio_id = ?')) {
          const list = db.tables.whatsapp_conversations.filter((c) => c.negocio_id === boundValues[0]);
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM whatsapp_messages') && q.includes('conversation_id = ?')) {
          const list = db.tables.whatsapp_messages.filter(
            (m) => m.conversation_id === boundValues[0] && (!boundValues[1] || m.negocio_id === boundValues[1])
          );
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM cash_closings WHERE negocio_id = ? AND closed_at >= ?')) {
          const found = db.tables.cash_closings.find(
            (c) => c.negocio_id === boundValues[0] && c.closed_at >= boundValues[1]
          );
          return { results: found ? [found as T] : [], success: true };
        }

        if (q.includes('FROM cash_closings') && q.includes('ORDER BY closed_at DESC LIMIT 1')) {
          const list = db.tables.cash_closings
            .filter((c) => c.negocio_id === boundValues[0])
            .sort((a, b) => new Date(b.closed_at).getTime() - new Date(a.closed_at).getTime());
          return { results: list.length > 0 ? [list[0] as T] : [], success: true };
        }

        if (q.includes('FROM cash_closings') && q.includes('ORDER BY closed_at DESC')) {
          const list = db.tables.cash_closings
            .filter((c) => c.negocio_id === boundValues[0])
            .sort((a, b) => new Date(b.closed_at).getTime() - new Date(a.closed_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM cash_closings') && q.includes('WHERE id = ? AND negocio_id = ?')) {
          const c = db.tables.cash_closings.find(
            (cl) => cl.id === boundValues[0] && cl.negocio_id === boundValues[1]
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('SELECT COALESCE(MAX(closing_number), 0) + 1 as next_number FROM cash_closings')) {
          const closings = db.tables.cash_closings.filter((c) => c.negocio_id === boundValues[0]);
          const maxNum = closings.reduce((max, c) => Math.max(max, c.closing_number || 0), 0);
          return { results: [{ next_number: maxNum + 1 } as unknown as T], success: true };
        }

        if (q.includes('FROM cash_expenses') && q.includes('total_expenses_cash_cents')) {
          const expenses = db.tables.cash_expenses.filter(
            (e) =>
              e.negocio_id === boundValues[0] &&
              e.payment_method === 'cash' &&
              (!boundValues[1] || e.created_at >= boundValues[1])
          );
          const totalExpensesCashCents = expenses.reduce((acc, e) => acc + (e.amount_cents || 0), 0);
          return {
            results: [{ count: expenses.length, total_expenses_cash_cents: totalExpensesCashCents } as unknown as T],
            success: true,
          };
        }

        if (q.includes('FROM cash_expenses WHERE id = ? AND negocio_id = ?')) {
          const e = db.tables.cash_expenses.find(
            (exp) => exp.id === boundValues[0] && exp.negocio_id === boundValues[1]
          );
          return { results: e ? [e as T] : [], success: true };
        }

        if (q.includes('FROM cash_expenses WHERE negocio_id = ?')) {
          let list = db.tables.cash_expenses.filter((exp) => exp.negocio_id === boundValues[0]);
          if (boundValues[1]) {
            list = list.filter((exp) => exp.created_at >= boundValues[1]);
          }
          list = list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM cash_shifts') && q.includes("status = 'open'")) {
          const list = db.tables.cash_shifts
            .filter((s) => s.negocio_id === boundValues[0] && s.status === 'open')
            .sort((a, b) => new Date(b.opened_at).getTime() - new Date(a.opened_at).getTime());
          return { results: list.length > 0 ? [list[0] as T] : [], success: true };
        }

        if (q.includes('SELECT COALESCE(MAX(shift_number), 0) + 1 as next_number FROM cash_shifts')) {
          const shifts = db.tables.cash_shifts.filter((s) => s.negocio_id === boundValues[0]);
          const maxNum = shifts.reduce((max, s) => Math.max(max, s.shift_number || 0), 0);
          return { results: [{ next_number: maxNum + 1 } as unknown as T], success: true };
        }

        if (q.includes('FROM cash_shifts WHERE id = ? AND negocio_id = ?')) {
          const s = db.tables.cash_shifts.find(
            (sh) => sh.id === boundValues[0] && sh.negocio_id === boundValues[1]
          );
          return { results: s ? [s as T] : [], success: true };
        }

        if (q.includes('FROM cash_shifts WHERE negocio_id = ?')) {
          const list = db.tables.cash_shifts
            .filter((s) => s.negocio_id === boundValues[0])
            .sort((a, b) => new Date(b.opened_at).getTime() - new Date(a.opened_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM cash_withdrawals') && q.includes('total_withdrawals_cents')) {
          let list: any[] = [];
          if (q.includes('shift_id = ?')) {
            const [negId, shiftId, openedAt] = boundValues;
            list = db.tables.cash_withdrawals.filter(
              (w) => w.negocio_id === negId && (w.shift_id === shiftId || (!w.shift_id && w.created_at >= openedAt))
            );
          } else {
            const [negId, openedAt] = boundValues;
            list = db.tables.cash_withdrawals.filter(
              (w) => w.negocio_id === negId && (!openedAt || w.created_at >= openedAt)
            );
          }
          const total = list.reduce((sum, w) => sum + (w.amount_cents || 0), 0);
          return {
            results: [{ count: list.length, total_withdrawals_cents: total } as unknown as T],
            success: true,
          };
        }

        if (q.includes('SELECT shift_id, amount_cents FROM cash_withdrawals WHERE negocio_id = ?')) {
          const list = db.tables.cash_withdrawals.filter((w) => w.negocio_id === boundValues[0]);
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM cash_withdrawals WHERE id = ? AND negocio_id = ?')) {
          const w = db.tables.cash_withdrawals.find(
            (wd) => wd.id === boundValues[0] && wd.negocio_id === boundValues[1]
          );
          return { results: w ? [w as T] : [], success: true };
        }

        if (q.includes('FROM cash_withdrawals') && q.includes('shift_id = ? OR')) {
          const [negId, shiftId, sinceIso] = boundValues;
          const list = db.tables.cash_withdrawals
            .filter(
              (w) => w.negocio_id === negId && (w.shift_id === shiftId || (!w.shift_id && w.created_at >= sinceIso))
            )
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM cash_withdrawals WHERE negocio_id = ? AND shift_id = ?')) {
          const [negId, shiftId] = boundValues;
          const list = db.tables.cash_withdrawals
            .filter((w) => w.negocio_id === negId && w.shift_id === shiftId)
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM cash_withdrawals WHERE negocio_id = ?')) {
          let list = db.tables.cash_withdrawals.filter((w) => w.negocio_id === boundValues[0]);
          if (boundValues[1]) {
            list = list.filter((w) => w.created_at >= boundValues[1]);
          }
          list = list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM inventory_shrinkage WHERE id = ? AND negocio_id = ?')) {
          const entry = db.tables.inventory_shrinkage.find(
            (s) => s.id === boundValues[0] && s.negocio_id === boundValues[1]
          );
          return { results: entry ? [entry as T] : [], success: true };
        }

        if (q.includes('FROM inventory_shrinkage WHERE negocio_id = ?')) {
          let list = db.tables.inventory_shrinkage.filter((s) => s.negocio_id === boundValues[0]);
          let idx = 1;
          if (q.includes('created_at >= ?')) {
            const since = boundValues[idx++];
            list = list.filter((s) => s.created_at >= since);
          }
          if (q.includes('reason = ?')) {
            const r = boundValues[idx++];
            list = list.filter((s) => s.reason === r);
          }
          if (q.includes('product_id = ?')) {
            const pId = boundValues[idx++];
            list = list.filter((s) => s.product_id === pId);
          }
          list = list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM loyalty_accounts') && q.includes('total_members')) {
          const list = db.tables.loyalty_accounts.filter(
            (a) => a.negocio_id === boundValues[0] && a.active === 1
          );
          return {
            results: [
              {
                total_members: list.length,
                active_points_balance: list.reduce((s, a) => s + (a.points_balance || 0), 0),
                lifetime_points_earned: list.reduce((s, a) => s + (a.lifetime_points_earned || 0), 0),
                lifetime_points_redeemed: list.reduce((s, a) => s + (a.lifetime_points_redeemed || 0), 0),
              } as unknown as T,
            ],
            success: true,
          };
        }

        if (q.includes('FROM loyalty_accounts WHERE negocio_id = ? AND phone = ?')) {
          const [negId, phone] = boundValues;
          const acc = db.tables.loyalty_accounts.find(
            (a) =>
              a.negocio_id === negId &&
              a.phone === phone &&
              (!q.includes('active = 1') || a.active === 1)
          );
          return { results: acc ? [acc as T] : [], success: true };
        }

        if (q.includes('FROM loyalty_accounts WHERE id = ? AND negocio_id = ?')) {
          const [accId, negId] = boundValues;
          const acc = db.tables.loyalty_accounts.find(
            (a) => a.id === accId && a.negocio_id === negId
          );
          return { results: acc ? [acc as T] : [], success: true };
        }

        if (q.includes('FROM loyalty_accounts WHERE negocio_id = ?')) {
          const list = db.tables.loyalty_accounts.filter(
            (a) => a.negocio_id === boundValues[0] && a.active === 1
          );
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM loyalty_movements WHERE negocio_id = ? AND account_id = ?')) {
          const [negId, accId] = boundValues;
          const list = db.tables.loyalty_movements.filter(
            (m) => m.negocio_id === negId && m.account_id === accId
          );
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM discount_coupons') && q.includes('active_coupons_count')) {
          const list = db.tables.discount_coupons.filter((c) => c.negocio_id === boundValues[0]);
          return {
            results: [
              {
                active_coupons_count: list.filter((c) => c.active === 1).length,
                total_coupon_redemptions: list.reduce((s, c) => s + (c.used_count || 0), 0),
              } as unknown as T,
            ],
            success: true,
          };
        }

        if (q.includes('FROM discount_coupons WHERE negocio_id = ? AND code = ?')) {
          const [negId, code] = boundValues;
          const c = db.tables.discount_coupons.find(
            (cp) => cp.negocio_id === negId && cp.code === code
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('FROM discount_coupons WHERE id = ? AND negocio_id = ?')) {
          const [coupId, negId] = boundValues;
          const c = db.tables.discount_coupons.find(
            (cp) => cp.id === coupId && cp.negocio_id === negId
          );
          return { results: c ? [c as T] : [], success: true };
        }

        if (q.includes('FROM discount_coupons WHERE negocio_id = ?')) {
          const list = db.tables.discount_coupons.filter((c) => c.negocio_id === boundValues[0]);
          return { results: list as T[], success: true };
        }

        if (q.includes('FROM inventory_kardex WHERE negocio_id = ? AND product_id = ?')) {
          const negId = boundValues[0];
          const prodId = boundValues[1];
          let list = db.tables.inventory_kardex.filter(
            (k) => k.negocio_id === negId && k.product_id === prodId
          );
          if (q.includes('AND movement_type = ?')) {
            const mvType = boundValues[2];
            list = list.filter((k) => k.movement_type === mvType);
          }
          list = [...list].sort((a, b) => {
            const cmp = String(b.created_at || '').localeCompare(String(a.created_at || ''));
            return cmp !== 0 ? cmp : String(b.id || '').localeCompare(String(a.id || ''));
          });
          if (q.includes('LIMIT 1')) {
            return { results: list.slice(0, 1) as T[], success: true };
          }
          if (q.includes('LIMIT ?')) {
            const limitVal = Number(boundValues[boundValues.length - 1] || 100);
            return { results: list.slice(0, limitVal) as T[], success: true };
          }
          return { results: list as T[], success: true };
        }

        return { results: [], success: true };
      },
      async run() {
        const q = query.trim();

        if (q.startsWith('INSERT INTO products')) {
          const [
            id, negocio_id, name, price_cents, stock, min_stock, unit, category, image_url,
            supplier_id, barcode, visible_kiosco, visible_tienda, en_oferta, precio_oferta_cents,
            wholesale_tiers_json, allow_fractional, last_cost_cents, _lastCostSource, expiration_date,
          ] = boundValues;
          db.tables.products.push({
            id,
            negocio_id,
            name,
            price_cents,
            stock,
            min_stock,
            unit,
            category,
            image_url,
            supplier_id,
            barcode,
            visible_kiosco,
            visible_tienda,
            en_oferta,
            precio_oferta_cents,
            wholesale_tiers_json: wholesale_tiers_json ?? '[]',
            allow_fractional: allow_fractional ?? 0,
            last_cost_cents,
            expiration_date: expiration_date ?? null,
          });
        }

        if (
          q.includes('UPDATE products') &&
          q.includes('last_cost_cents = COALESCE(?, last_cost_cents)') &&
          q.includes('WHERE id = ? AND negocio_id = ?')
        ) {
          const [
            name, price_cents, stock, min_stock, unit, category, image_url,
            barcode, visible_kiosco, visible_tienda, en_oferta,
            precio_oferta_cents, allow_fractional, last_cost_cents, last_cost_source,
            expiration_date, prodId, negId,
          ] = boundValues;
          const prod = db.tables.products.find((p) => p.id === prodId && p.negocio_id === negId);
          if (prod) {
            prod.name = name;
            prod.price_cents = price_cents;
            prod.stock = stock;
            prod.min_stock = min_stock;
            prod.unit = unit;
            prod.category = category;
            if (image_url !== null) prod.image_url = image_url;
            if (barcode !== null) prod.barcode = barcode;
            prod.visible_kiosco = visible_kiosco;
            prod.visible_tienda = visible_tienda;
            prod.en_oferta = en_oferta;
            prod.precio_oferta_cents = precio_oferta_cents;
            prod.allow_fractional = allow_fractional;
            if (last_cost_cents !== null) prod.last_cost_cents = last_cost_cents;
            if (last_cost_source !== null) prod.last_cost_source = last_cost_source;
            prod.expiration_date = expiration_date;
          }
        }

        if (
          q.includes('UPDATE products') &&
          q.includes('expiration_date = ?') &&
          !q.includes('stock = stock') &&
          !q.includes('last_cost_cents = COALESCE(?, last_cost_cents)')
        ) {
          const [
            name, price_cents, stock, min_stock, unit, category, image_url,
            supplier_id, barcode, visible_kiosco, visible_tienda, en_oferta,
            precio_oferta_cents, wholesale_tiers_json, allow_fractional, expiration_date, prodId, negId,
          ] = boundValues;
          const prod = db.tables.products.find((p) => p.id === prodId && p.negocio_id === negId);
          if (prod) {
            if (name !== null) prod.name = name;
            if (price_cents !== null) prod.price_cents = price_cents;
            if (stock !== null) prod.stock = stock;
            if (min_stock !== null) prod.min_stock = min_stock;
            if (unit !== null) prod.unit = unit;
            if (category !== null) prod.category = category;
            if (image_url !== null) prod.image_url = image_url;
            if (supplier_id !== null) prod.supplier_id = supplier_id;
            if (barcode !== null) prod.barcode = barcode;
            if (visible_kiosco !== null) prod.visible_kiosco = visible_kiosco;
            if (visible_tienda !== null) prod.visible_tienda = visible_tienda;
            if (en_oferta !== null) prod.en_oferta = en_oferta;
            if (precio_oferta_cents !== null) prod.precio_oferta_cents = precio_oferta_cents;
            if (wholesale_tiers_json !== null) prod.wholesale_tiers_json = wholesale_tiers_json;
            if (allow_fractional !== undefined && allow_fractional !== null) {
              prod.allow_fractional = allow_fractional;
            }
            prod.expiration_date = expiration_date;
          }
        }

        if (
          q.includes('UPDATE products') &&
          q.includes('SET stock = ?') &&
          q.includes('WHERE id = ? AND negocio_id = ?')
        ) {
          const [nextStock, prodId, negId] = boundValues;
          const prod = db.tables.products.find((p) => p.id === prodId && p.negocio_id === negId);
          if (prod) {
            prod.stock = Math.round(Number(nextStock) * 1000) / 1000;
          }
        }

        if (q.includes('UPDATE products') && q.includes('stock - ?')) {
          const [qty, prodId, negId] = boundValues;
          const prod = db.tables.products.find((p) => p.id === prodId && p.negocio_id === negId);
          if (prod) {
            const rawNext = Number(prod.stock) - Number(qty);
            prod.stock = q.includes('MAX(0, stock - ?)')
              ? Math.max(0, Math.round(rawNext * 1000) / 1000)
              : Math.round(rawNext * 1000) / 1000;
          }
        }

        if (q.includes('UPDATE products') && q.includes('stock = stock + ?')) {
          if (q.includes('last_cost_cents')) {
            const [qty, lastCost, prodId, negId] = boundValues;
            const prod = db.tables.products.find((p) => p.id === prodId && p.negocio_id === negId);
            if (prod) {
              prod.stock = Math.round((Number(prod.stock) + Number(qty)) * 1000) / 1000;
              prod.last_cost_cents = lastCost;
            }
          } else {
            const [qty, prodId, negId] = boundValues;
            const prod = db.tables.products.find((p) => p.id === prodId && p.negocio_id === negId);
            if (prod) {
              prod.stock = Math.round((Number(prod.stock) + Number(qty)) * 1000) / 1000;
            }
          }
        }

        if (q.startsWith('INSERT INTO inventory_kardex')) {
          const [
            id, negocio_id, product_id, product_name, unit, movement_type,
            quantity_delta, stock_before, stock_after, unit_cost_cents, unit_price_cents,
            total_value_cents, reference_id, notes, created_by_uid, created_by_name,
          ] = boundValues;
          db.tables.inventory_kardex.push({
            id,
            negocio_id,
            product_id,
            product_name,
            unit,
            movement_type,
            quantity_delta,
            stock_before,
            stock_after,
            unit_cost_cents,
            unit_price_cents,
            total_value_cents,
            reference_id,
            notes,
            created_by_uid,
            created_by_name,
            created_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('INSERT INTO inventory_shrinkage')) {
          const [
            id, negocio_id, product_id, product_name, category, unit, quantity,
            unit_cost_cents, total_cost_loss_cents, retail_value_cents, cost_source,
            reason, notes, created_by_uid, created_by_name, created_at,
          ] = boundValues;
          db.tables.inventory_shrinkage.push({
            id,
            negocio_id,
            product_id,
            product_name,
            category,
            unit,
            quantity,
            unit_cost_cents,
            total_cost_loss_cents,
            retail_value_cents,
            cost_source,
            reason,
            notes,
            created_by_uid,
            created_by_name,
            created_at,
          });
        }

        if (q.startsWith('DELETE FROM inventory_shrinkage WHERE id = ? AND negocio_id = ?')) {
          const [shkId, negId] = boundValues;
          db.tables.inventory_shrinkage = db.tables.inventory_shrinkage.filter(
            (s) => !(s.id === shkId && s.negocio_id === negId)
          );
        }

        if (q.startsWith('INSERT INTO sales')) {
          if (q.includes('payment_breakdown_json')) {
            const [
              id, negocio_id, total_cents, subtotal_cents, coupon_code, coupon_discount_cents,
              loyalty_account_id, loyalty_phone, loyalty_points_redeemed, loyalty_discount_cents, loyalty_points_earned,
              payment_method, payment_breakdown_json, credit_customer_id, credit_customer_name, total_cost_cents, created_by_uid, created_by_role,
            ] = boundValues;
            db.tables.sales.push({
              id,
              negocio_id,
              total_cents,
              subtotal_cents,
              coupon_code,
              coupon_discount_cents,
              loyalty_account_id,
              loyalty_phone,
              loyalty_points_redeemed,
              loyalty_discount_cents,
              loyalty_points_earned,
              payment_method,
              payment_breakdown_json,
              status: 'completed',
              credit_customer_id,
              credit_customer_name,
              total_cost_cents,
              created_by_uid,
              created_by_role,
              created_at: new Date().toISOString(),
            });
          } else if (q.includes('total_cost_cents')) {
            const [
              id, negocio_id, total_cents, subtotal_cents, coupon_code, coupon_discount_cents,
              loyalty_account_id, loyalty_phone, loyalty_points_redeemed, loyalty_discount_cents, loyalty_points_earned,
              payment_method, credit_customer_id, credit_customer_name, total_cost_cents, created_by_uid, created_by_role,
            ] = boundValues;
            db.tables.sales.push({
              id,
              negocio_id,
              total_cents,
              subtotal_cents,
              coupon_code,
              coupon_discount_cents,
              loyalty_account_id,
              loyalty_phone,
              loyalty_points_redeemed,
              loyalty_discount_cents,
              loyalty_points_earned,
              payment_method,
              status: 'completed',
              credit_customer_id,
              credit_customer_name,
              total_cost_cents,
              created_by_uid,
              created_by_role,
              created_at: new Date().toISOString(),
            });
          } else {
            const [
              id, negocio_id, total_cents, subtotal_cents, coupon_code, coupon_discount_cents,
              loyalty_account_id, loyalty_phone, loyalty_points_redeemed, loyalty_discount_cents, loyalty_points_earned,
              payment_method, credit_customer_id, credit_customer_name, created_by_uid, created_by_role,
            ] = boundValues;
            db.tables.sales.push({
              id,
              negocio_id,
              total_cents,
              subtotal_cents,
              coupon_code,
              coupon_discount_cents,
              loyalty_account_id,
              loyalty_phone,
              loyalty_points_redeemed,
              loyalty_discount_cents,
              loyalty_points_earned,
              payment_method,
              status: 'completed',
              credit_customer_id,
              credit_customer_name,
              created_by_uid,
              created_by_role,
              created_at: new Date().toISOString(),
            });
          }
        }

        if (q.startsWith('UPDATE sales') && q.includes("SET status = 'voided'")) {
          const [voided_at, voided_by_uid, voided_by_name, void_reason, saleId, negId] = boundValues;
          const sale = db.tables.sales.find((s) => s.id === saleId && s.negocio_id === negId);
          if (sale) {
            sale.status = 'voided';
            sale.voided_at = voided_at;
            sale.voided_by_uid = voided_by_uid;
            sale.voided_by_name = voided_by_name;
            sale.void_reason = void_reason;
          }
        }

        if (q.startsWith('INSERT INTO sale_items')) {
          const [id, sale_id, product_id, product_name, quantity, price_cents, subtotal_cents, unit_cost_cents, cost_subtotal_cents, category] = boundValues;
          db.tables.sale_items.push({
            id,
            sale_id,
            product_id,
            product_name,
            quantity,
            price_cents,
            subtotal_cents,
            unit_cost_cents,
            cost_subtotal_cents,
            category,
          });
        }

        if (q.startsWith('INSERT INTO credit_entries')) {
          const [id, negocio_id, customer_id, type, amount_cents, description, sale_id, created_by_uid, created_by_role] = boundValues;
          db.tables.credit_entries.push({
            id,
            negocio_id,
            customer_id,
            type,
            amount_cents,
            description,
            sale_id,
            created_by_uid,
            created_by_role,
            created_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('UPDATE credit_customers SET balance_cents = balance_cents + ?')) {
          const [delta, customer_id, negId] = boundValues;
          const cust = db.tables.credit_customers.find(
            (c) => c.id === customer_id && c.negocio_id === negId
          );
          if (cust) cust.balance_cents += delta;
        }

        if (q.startsWith('UPDATE credit_customers SET balance_cents = MAX(0, balance_cents - ?)')) {
          const [delta, customer_id, negId] = boundValues;
          const cust = db.tables.credit_customers.find(
            (c) => c.id === customer_id && c.negocio_id === negId
          );
          if (cust) cust.balance_cents = Math.max(0, cust.balance_cents - delta);
        }

        if (q.startsWith('INSERT INTO purchase_orders')) {
          const [id, negocio_id, supplier_id, supplier_name, total_cents, expected_date, notes] = boundValues;
          db.tables.purchase_orders.push({
            id,
            negocio_id,
            supplier_id,
            supplier_name,
            status: 'draft',
            total_cents,
            expected_date,
            notes,
            created_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('INSERT INTO purchase_order_items')) {
          const [id, order_id, product_id, name, category, quantity, unit_cost_cents] = boundValues;
          db.tables.purchase_order_items.push({
            id,
            order_id,
            product_id,
            name,
            category,
            quantity,
            received_quantity: 0,
            unit_cost_cents,
          });
        }

        if (q.includes("UPDATE purchase_orders SET status = 'received'")) {
          const [orderId, negId] = boundValues;
          const ord = db.tables.purchase_orders.find(
            (o) => o.id === orderId && o.negocio_id === negId
          );
          if (ord) ord.status = 'received';
        }

        if (q.startsWith('DELETE FROM products WHERE id = ? AND negocio_id = ?')) {
          const [prodId, negId] = boundValues;
          db.tables.products = db.tables.products.filter(
            (p) => !(p.id === prodId && p.negocio_id === negId)
          );
        }

        if (q.includes('CREATE TABLE IF NOT EXISTS _system_secrets')) {
          return { success: true };
        }

        if (q.startsWith('INSERT OR IGNORE INTO _system_secrets')) {
          const [secretKey, secretValue] = boundValues;
          if (!db.tables._system_secrets.some((s) => s.secret_key === secretKey)) {
            db.tables._system_secrets.push({ secret_key: secretKey, secret_value: secretValue });
          }
          return { success: true };
        }

        if (q.includes('INTO _system_secrets') && q.includes('ON CONFLICT(secret_key)')) {
          const secretValue = boundValues[0];
          const existing = db.tables._system_secrets.find((s) => s.secret_key === 'demo_quick_access_enabled');
          if (existing) {
            existing.secret_value = secretValue;
          } else {
            db.tables._system_secrets.push({ secret_key: 'demo_quick_access_enabled', secret_value: secretValue });
          }
          return { success: true };
        }

        if (q.startsWith('CREATE TABLE IF NOT EXISTS combos') || q.startsWith('CREATE TABLE IF NOT EXISTS negocios')) {
          return { success: true };
        }

        if (q.startsWith('INSERT INTO negocios')) {
          const [id, slug, nombre, barrio, phone, direccion, planId, expiresAt, cuotaIA, configJson] = boundValues;
          db.tables.negocios.push({
            id,
            slug,
            nombre,
            barrio,
            ciudad: 'Medellín',
            telefono_whatsapp: phone,
            direccion,
            estado: 'activo',
            plan_id: planId,
            suscripcion_vence_en: expiresAt,
            cuota_ia_total: cuotaIA,
            cuota_ia_usada: 0,
            costo_domicilio_cents: 0,
            config_json: configJson,
          });
        }

        if (q.startsWith('INSERT OR REPLACE INTO users')) {
          const [id, negocio_id, email, display_name, password_hash] = boundValues;
          db.tables.users = db.tables.users.filter((u) => u.id !== id);
          db.tables.users.push({
            id,
            negocio_id,
            email,
            display_name,
            role: 'admin',
            is_super_admin: 0,
            active: 1,
            password_hash: password_hash ?? null,
          });
        }

        if (q.startsWith('INSERT INTO users')) {
          if (q.includes('password_hash')) {
            const [id, negocio_id, email, display_name, role, password_hash] = boundValues;
            db.tables.users.push({
              id,
              negocio_id,
              email,
              display_name,
              role: role || 'cashier',
              is_super_admin: 0,
              active: 1,
              password_hash: password_hash ?? null,
            });
          } else {
            const [id, negocio_id, email, display_name] = boundValues;
            db.tables.users.push({
              id,
              negocio_id,
              email,
              display_name,
              role: 'admin',
              is_super_admin: 0,
              active: 1,
            });
          }
        }

        if (q.startsWith('UPDATE users SET password_hash = ? WHERE id = ?')) {
          const [pwdHash, uid] = boundValues;
          const usr = db.tables.users.find((u) => u.id === uid);
          if (usr) usr.password_hash = pwdHash;
        }

        if (q.includes('suscripcion_vence_en = ?') && q.includes('UPDATE negocios')) {
          const [expiresAt, cuotaIA, targetId] = boundValues;
          const neg = db.tables.negocios.find((n: any) => n.id === targetId);
          if (neg) {
            neg.suscripcion_vence_en = expiresAt;
            neg.cuota_ia_total = cuotaIA;
            neg.estado = 'activo';
          }
        }

        if (q.startsWith('UPDATE negocios SET config_json = ?')) {
          const [configJson, negId] = boundValues;
          const neg = db.tables.negocios.find((n: any) => n.id === negId);
          if (neg) neg.config_json = configJson;
          return { success: true };
        }

        if (q.startsWith('UPDATE negocios SET')) {
          const [nombre, barrio, direccion, telefono, horario, costoDom, datosPago, configJson, negId] = boundValues;
          const neg = db.tables.negocios.find((n: any) => n.id === negId);
          if (neg) {
            if (nombre !== null) neg.nombre = nombre;
            if (barrio !== null) neg.barrio = barrio;
            if (direccion !== null) neg.direccion = direccion;
            if (telefono !== null) neg.telefono_whatsapp = telefono;
            if (horario !== null) neg.horario = horario;
            if (costoDom !== null) neg.costo_domicilio_cents = costoDom;
            if (datosPago !== null) neg.datos_pago_offline = datosPago;
            neg.config_json = configJson;
          }
        }

        if (q.startsWith('INSERT INTO combos')) {
          const [id, negocio_id, name, description, price_cents, items_json, image_url, active, visible_kiosco, visible_tienda] = boundValues;
          db.tables.combos.push({
            id,
            negocio_id,
            name,
            description,
            price_cents,
            items_json,
            image_url,
            active,
            visible_kiosco,
            visible_tienda,
          });
        }

        if (q.startsWith('DELETE FROM combos WHERE id = ? AND negocio_id = ?')) {
          const [comboId, negId] = boundValues;
          db.tables.combos = db.tables.combos.filter((c: any) => !(c.id === comboId && c.negocio_id === negId));
        }

        if (q.startsWith('INSERT INTO customer_orders')) {
          if (q.includes('delivery_fee_cents, cash_tendered_cents, change_float_cents')) {
            const [
              id, negocio_id, order_code, source, customer_name, customer_phone,
              delivery_type, delivery_address, delivery_neighborhood, payment_method,
              items_json, subtotal_cents, coupon_code, coupon_discount_cents,
              loyalty_account_id, loyalty_points_redeemed, loyalty_discount_cents, loyalty_points_earned,
              delivery_fee_cents, cash_tendered_cents, change_float_cents,
              total_cents, tracking_token,
            ] = boundValues;
            db.tables.customer_orders.push({
              id,
              negocio_id,
              order_code,
              source,
              customer_name,
              customer_phone,
              delivery_type,
              delivery_address,
              delivery_neighborhood,
              payment_method,
              items_json,
              subtotal_cents,
              coupon_code,
              coupon_discount_cents,
              loyalty_account_id,
              loyalty_points_redeemed,
              loyalty_discount_cents,
              loyalty_points_earned,
              loyalty_settled: 0,
              delivery_fee_cents: delivery_fee_cents ?? 0,
              cash_tendered_cents: cash_tendered_cents ?? 0,
              change_float_cents: change_float_cents ?? 0,
              delivery_status: 'unassigned',
              driver_id: null,
              driver_name: null,
              delivery_notes: null,
              dispatched_at: null,
              delivered_at: null,
              delivery_settlement_id: null,
              settled_at: null,
              total_cents,
              status: 'pending',
              tracking_token,
              created_at: new Date().toISOString(),
            });
          } else {
            const [
              id, negocio_id, order_code, source, customer_name, customer_phone,
              delivery_type, delivery_address, delivery_neighborhood, payment_method,
              items_json, subtotal_cents, coupon_code, coupon_discount_cents,
              loyalty_account_id, loyalty_points_redeemed, loyalty_discount_cents, loyalty_points_earned,
              total_cents, tracking_token,
            ] = boundValues;
            db.tables.customer_orders.push({
              id,
              negocio_id,
              order_code,
              source,
              customer_name,
              customer_phone,
              delivery_type,
              delivery_address,
              delivery_neighborhood,
              payment_method,
              items_json,
              subtotal_cents,
              coupon_code,
              coupon_discount_cents,
              loyalty_account_id,
              loyalty_points_redeemed,
              loyalty_discount_cents,
              loyalty_points_earned,
              loyalty_settled: 0,
              delivery_fee_cents: 0,
              cash_tendered_cents: 0,
              change_float_cents: 0,
              delivery_status: 'unassigned',
              driver_id: null,
              driver_name: null,
              delivery_notes: null,
              dispatched_at: null,
              delivered_at: null,
              delivery_settlement_id: null,
              settled_at: null,
              total_cents,
              status: 'pending',
              tracking_token,
              created_at: new Date().toISOString(),
            });
          }
        }

        if (q.startsWith('UPDATE customer_orders')) {
          const negId = boundValues[boundValues.length - 1];
          if (q.includes('WHERE delivery_settlement_id = ? AND negocio_id = ?')) {
            const [updatedAt, settlementId] = boundValues;
            for (const ord of db.tables.customer_orders) {
              if (ord.delivery_settlement_id === settlementId && ord.negocio_id === negId) {
                ord.delivery_settlement_id = null;
                ord.settled_at = null;
                ord.updated_at = updatedAt;
              }
            }
          } else {
            const orderId = boundValues[boundValues.length - 2];
            const ord = db.tables.customer_orders.find((o) => o.id === orderId && o.negocio_id === negId);
            if (ord) {
              if (q.includes('SET delivery_settlement_id = ?')) {
                const [settlementId, settledAt, updatedAt] = boundValues;
                ord.delivery_settlement_id = settlementId;
                ord.settled_at = settledAt;
                ord.updated_at = updatedAt;
              } else if (q.includes("delivery_status = 'out_for_delivery'") && q.includes('SET driver_id = ?')) {
                const [driverId, driverName, cashTendered, changeFloat, notes, dispatchedAt, nextStatus, updatedAt] =
                  boundValues;
                ord.driver_id = driverId;
                ord.driver_name = driverName;
                ord.cash_tendered_cents = cashTendered;
                ord.change_float_cents = changeFloat;
                ord.delivery_status = 'out_for_delivery';
                ord.delivery_notes = notes;
                ord.dispatched_at = ord.dispatched_at || dispatchedAt;
                ord.status = nextStatus;
                ord.updated_at = updatedAt;
              } else if (q.includes("SET delivery_status = 'delivered'")) {
                if (q.includes('sale_id = ?')) {
                  const [saleId, deliveredAt, notes, loyaltyAccId, updatedAt] = boundValues;
                  ord.delivery_status = 'delivered';
                  ord.status = 'completed';
                  ord.sale_id = saleId;
                  ord.delivered_at = ord.delivered_at || deliveredAt;
                  if (notes) ord.delivery_notes = notes;
                  ord.loyalty_settled = 1;
                  if (loyaltyAccId) ord.loyalty_account_id = loyaltyAccId;
                  ord.updated_at = updatedAt;
                } else {
                  const [deliveredAt, notes, updatedAt] = boundValues;
                  ord.delivery_status = 'delivered';
                  ord.status = 'completed';
                  ord.delivered_at = ord.delivered_at || deliveredAt;
                  if (notes) ord.delivery_notes = notes;
                  ord.updated_at = updatedAt;
                }
              } else if (q.includes("SET delivery_status = 'failed'")) {
                const [loyaltySettled, notes, updatedAt] = boundValues;
                ord.delivery_status = 'failed';
                ord.status = 'cancelled';
                ord.loyalty_settled = loyaltySettled;
                if (notes) ord.delivery_notes = notes;
                ord.updated_at = updatedAt;
              } else if (q.includes('SET driver_id = NULL')) {
                const [notes, updatedAt] = boundValues;
                ord.driver_id = null;
                ord.driver_name = null;
                ord.dispatched_at = null;
                ord.delivery_status = 'unassigned';
                ord.status = 'preparing';
                if (notes) ord.delivery_notes = notes;
                ord.updated_at = updatedAt;
              } else if (q.includes("SET delivery_status = 'out_for_delivery'")) {
                const [notes, updatedAt] = boundValues;
                ord.delivery_status = 'out_for_delivery';
                ord.status = 'ready_or_on_way';
                if (notes) ord.delivery_notes = notes;
                ord.updated_at = updatedAt;
              } else if (q.includes("status = 'completed'")) {
                ord.status = 'completed';
                ord.sale_id = boundValues[0];
                ord.loyalty_settled = 1;
                if (boundValues[1]) ord.loyalty_account_id = boundValues[1];
              } else {
                ord.status = boundValues[0];
                ord.loyalty_settled = boundValues[1];
                if (boundValues[2]) ord.loyalty_account_id = boundValues[2];
              }
            }
          }
        }

        if (q.startsWith('INSERT INTO loyalty_accounts')) {
          const [id, negocio_id, phone, customer_name, points_balance, lifetime_points_earned, total_spent_cents] =
            boundValues;
          db.tables.loyalty_accounts.push({
            id,
            negocio_id,
            phone,
            customer_name,
            points_balance,
            lifetime_points_earned,
            lifetime_points_redeemed: 0,
            total_purchases_count: q.includes('0, 0, 0') ? 0 : 1,
            total_spent_cents: total_spent_cents ?? 0,
            active: 1,
            last_activity_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('UPDATE loyalty_accounts')) {
          const negId = boundValues[boundValues.length - 1];
          const accId = boundValues[boundValues.length - 2];
          const acc = db.tables.loyalty_accounts.find((a) => a.id === accId && a.negocio_id === negId);
          if (acc) {
            if (q.includes('points_balance = points_balance - ? + ?')) {
              const [redeemed, earned, addEarned, addRedeemed, addSpent] = boundValues;
              acc.points_balance = Math.max(0, acc.points_balance - redeemed + earned);
              acc.lifetime_points_earned += addEarned;
              acc.lifetime_points_redeemed += addRedeemed;
              acc.total_purchases_count += 1;
              acc.total_spent_cents += addSpent;
            } else if (q.includes('points_balance = MAX(0, points_balance + ?)')) {
              const [delta, subEarned, subRedeemed, subSpent] = boundValues;
              acc.points_balance = Math.max(0, acc.points_balance + delta);
              acc.lifetime_points_earned = Math.max(0, acc.lifetime_points_earned - subEarned);
              acc.lifetime_points_redeemed = Math.max(0, acc.lifetime_points_redeemed - subRedeemed);
              acc.total_purchases_count = Math.max(0, acc.total_purchases_count - 1);
              acc.total_spent_cents = Math.max(0, acc.total_spent_cents - subSpent);
            } else if (q.includes('points_balance = MAX(0, points_balance - ?)')) {
              const [redeemed, addRedeemed] = boundValues;
              acc.points_balance = Math.max(0, acc.points_balance - redeemed);
              acc.lifetime_points_redeemed += addRedeemed;
            } else if (q.includes('points_balance = points_balance + ?') && q.includes('total_purchases_count')) {
              const [earned, addEarned, addSpent] = boundValues;
              acc.points_balance += earned;
              acc.lifetime_points_earned += addEarned;
              acc.total_purchases_count += 1;
              acc.total_spent_cents += addSpent;
            } else if (q.includes('points_balance = points_balance + ?')) {
              const [refunded, subRedeemed] = boundValues;
              acc.points_balance += refunded;
              acc.lifetime_points_redeemed = Math.max(0, acc.lifetime_points_redeemed - subRedeemed);
            } else if (q.includes('points_balance = ?')) {
              const [nextBal, addEarned] = boundValues;
              acc.points_balance = nextBal;
              acc.lifetime_points_earned += addEarned;
            }
          }
        }

        if (q.startsWith('INSERT INTO loyalty_movements')) {
          if (q.includes("'redeem'") || q.includes("'earn'") || q.includes("'bonus'") || q.includes("'adjust'")) {
            if (q.includes("VALUES (?, ?, ?, 'redeem'") || q.includes("VALUES (?, ?, ?, 'earn'") || q.includes("VALUES (?, ?, ?, 'adjust'")) {
              if (q.includes(', sale_id, order_id,')) {
                const [id, negocio_id, account_id, points_delta, balance_after, amount_cents, description, sale_id, order_id, uid, role] = boundValues;
                db.tables.loyalty_movements.push({
                  id, negocio_id, account_id, type: 'earn', points_delta, balance_after, amount_cents, description, sale_id, order_id, created_by_uid: uid, created_by_role: role, created_at: new Date().toISOString(),
                });
              } else if (q.includes(', order_id,')) {
                const [id, negocio_id, account_id, points_delta, balance_after, amount_cents, description, order_id] = boundValues;
                db.tables.loyalty_movements.push({
                  id, negocio_id, account_id, type: q.includes("'redeem'") ? 'redeem' : 'adjust', points_delta, balance_after, amount_cents, description, order_id, created_at: new Date().toISOString(),
                });
              } else {
                const [id, negocio_id, account_id, points_delta, balance_after, amount_cents, description, sale_id, uid, role] = boundValues;
                db.tables.loyalty_movements.push({
                  id,
                  negocio_id,
                  account_id,
                  type: q.includes("'redeem'") ? 'redeem' : q.includes("'adjust'") ? 'adjust' : 'earn',
                  points_delta,
                  balance_after,
                  amount_cents,
                  description,
                  sale_id,
                  created_by_uid: uid,
                  created_by_role: role,
                  created_at: new Date().toISOString(),
                });
              }
            } else if (q.includes("'bonus'")) {
              const [id, negocio_id, account_id, points_delta, balance_after, uid, role] = boundValues;
              db.tables.loyalty_movements.push({
                id, negocio_id, account_id, type: 'bonus', points_delta, balance_after, amount_cents: 0, description: 'Bono de bienvenida', created_by_uid: uid, created_by_role: role, created_at: new Date().toISOString(),
              });
            }
          } else {
            const [id, negocio_id, account_id, type, points_delta, balance_after, description, uid, role] = boundValues;
            db.tables.loyalty_movements.push({
              id, negocio_id, account_id, type, points_delta, balance_after, amount_cents: 0, description, created_by_uid: uid, created_by_role: role, created_at: new Date().toISOString(),
            });
          }
        }

        if (q.startsWith('INSERT INTO discount_coupons')) {
          const [id, negocio_id, code, description, discount_type, discount_value, min_purchase_cents, max_discount_cents, max_uses, expires_at, created_by_uid] = boundValues;
          db.tables.discount_coupons.push({
            id,
            negocio_id,
            code,
            description,
            discount_type,
            discount_value,
            min_purchase_cents,
            max_discount_cents,
            max_uses,
            used_count: 0,
            expires_at,
            active: 1,
            created_by_uid,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('UPDATE discount_coupons SET used_count = used_count + 1')) {
          const [coupId, negId] = boundValues;
          const c = db.tables.discount_coupons.find((cp) => cp.id === coupId && cp.negocio_id === negId);
          if (c) c.used_count += 1;
        } else if (q.startsWith('UPDATE discount_coupons SET used_count = MAX(0, used_count - 1)')) {
          const [negId, code] = boundValues;
          const c = db.tables.discount_coupons.find((cp) => cp.negocio_id === negId && cp.code === code);
          if (c) c.used_count = Math.max(0, c.used_count - 1);
        } else if (q.startsWith('UPDATE discount_coupons')) {
          const [active, description, minPurchase, maxDisc, maxUses, expiresAt, coupId, negId] = boundValues;
          const c = db.tables.discount_coupons.find((cp) => cp.id === coupId && cp.negocio_id === negId);
          if (c) {
            c.active = active;
            c.description = description;
            c.min_purchase_cents = minPurchase;
            c.max_discount_cents = maxDisc;
            c.max_uses = maxUses;
            c.expires_at = expiresAt;
          }
        }

        if (q.startsWith('DELETE FROM discount_coupons WHERE id = ? AND negocio_id = ?')) {
          const [coupId, negId] = boundValues;
          db.tables.discount_coupons = db.tables.discount_coupons.filter(
            (cp) => !(cp.id === coupId && cp.negocio_id === negId)
          );
        }

        if (q.startsWith('INSERT INTO whatsapp_conversations')) {
          const [id, negocio_id, phone_number, customer_name] = boundValues;
          db.tables.whatsapp_conversations.push({
            id,
            negocio_id,
            phone_number,
            customer_name,
            status: 'active',
            bot_active: 1,
            paused_until: null,
            cart_json: '[]',
            last_message_text: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('INSERT INTO whatsapp_messages')) {
          const [id, conversation_id, negocio_id, direction, sender, message_text, message_type, metadata_json] = boundValues;
          db.tables.whatsapp_messages.push({
            id,
            conversation_id,
            negocio_id,
            direction,
            sender,
            message_text,
            message_type,
            metadata_json: metadata_json || '{}',
            created_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('UPDATE whatsapp_conversations')) {
          if (q.includes('bot_active = 1')) {
            const [convId, negId] = boundValues;
            const conv = db.tables.whatsapp_conversations.find((c) => c.id === convId && c.negocio_id === negId);
            if (conv) {
              conv.bot_active = 1;
              conv.status = 'active';
              conv.paused_until = null;
            }
          } else if (q.includes('bot_active = 0')) {
            const [pausedHours, convId, negId] = boundValues;
            const conv = db.tables.whatsapp_conversations.find((c) => c.id === convId && c.negocio_id === negId);
            if (conv) {
              conv.bot_active = 0;
              conv.status = 'paused';
              conv.paused_until = new Date(Date.now() + Number(pausedHours) * 3600 * 1000).toISOString();
            }
          } else if (q.includes('cart_json = ?')) {
            const [cartJson, lastMsg, convId, negId] = boundValues;
            const conv = db.tables.whatsapp_conversations.find((c) => c.id === convId && c.negocio_id === negId);
            if (conv) {
              conv.cart_json = cartJson;
              conv.last_message_text = lastMsg;
            }
          } else if (q.includes('last_message_text = ?')) {
            const [lastMsg, convId, negId] = boundValues;
            const conv = db.tables.whatsapp_conversations.find((c) => c.id === convId && c.negocio_id === negId);
            if (conv) {
              conv.last_message_text = lastMsg;
            }
          }
        }

        if (q.startsWith('INSERT INTO cash_closings')) {
          const [
            id, negocio_id, closing_number, opened_at, closed_at, closed_by_uid, closed_by_name,
            initial_cash_cents, sales_cash_cents, credit_payments_cash_cents, expected_cash_cents,
            counted_cash_cents, difference_cents, status, breakdown_json, notes, total_sales_count,
            expenses_cash_cents, shift_id, shift_label, opened_by_uid, opened_by_name, withdrawals_cash_cents,
            supplier_payments_cash_cents, delivery_payouts_cash_cents,
          ] = boundValues;
          db.tables.cash_closings.push({
            id,
            negocio_id,
            closing_number,
            opened_at,
            closed_at,
            closed_by_uid,
            closed_by_name,
            initial_cash_cents,
            sales_cash_cents,
            credit_payments_cash_cents,
            expected_cash_cents,
            counted_cash_cents,
            difference_cents,
            status,
            breakdown_json,
            notes,
            total_sales_count,
            expenses_cash_cents: expenses_cash_cents ?? 0,
            shift_id: shift_id ?? null,
            shift_label: shift_label ?? null,
            opened_by_uid: opened_by_uid ?? null,
            opened_by_name: opened_by_name ?? null,
            withdrawals_cash_cents: withdrawals_cash_cents ?? 0,
            supplier_payments_cash_cents: supplier_payments_cash_cents ?? 0,
            delivery_payouts_cash_cents: delivery_payouts_cash_cents ?? 0,
            created_at: new Date().toISOString(),
          });
        }

        if (q.startsWith('INSERT INTO supplier_payables')) {
          const [
            id, negocio_id, supplier_id, supplier_name, purchase_order_id, invoice_number,
            issue_date, due_date, total_cents, paid_cents, balance_cents, status, notes,
            created_by_uid, created_by_name, created_at, updated_at,
          ] = boundValues;
          db.tables.supplier_payables.push({
            id, negocio_id, supplier_id, supplier_name, purchase_order_id, invoice_number,
            issue_date, due_date, total_cents, paid_cents, balance_cents, status, notes,
            created_by_uid, created_by_name, created_at, updated_at,
          });
        }

        if (q.startsWith('INSERT INTO supplier_payable_payments')) {
          const [
            id, negocio_id, payable_id, supplier_id, amount_cents, payment_method,
            reference, notes, paid_at, created_by_uid, created_by_name, created_at,
          ] = boundValues;
          db.tables.supplier_payable_payments.push({
            id, negocio_id, payable_id, supplier_id, amount_cents, payment_method,
            reference, notes, paid_at, created_by_uid, created_by_name, created_at,
          });
        }

        if (q.startsWith("UPDATE supplier_payables SET status = 'cancelled'")) {
          const [updatedAt, payableId, negId] = boundValues;
          const row = db.tables.supplier_payables.find(
            (p) => p.id === payableId && p.negocio_id === negId
          );
          if (row) {
            row.status = 'cancelled';
            row.balance_cents = 0;
            row.updated_at = updatedAt;
          }
        } else if (q.startsWith('UPDATE supplier_payables SET paid_cents = ?')) {
          const [paid_cents, balance_cents, status, updated_at, payableId, negId] = boundValues;
          const row = db.tables.supplier_payables.find(
            (p) => p.id === payableId && p.negocio_id === negId
          );
          if (row) {
            row.paid_cents = paid_cents;
            row.balance_cents = balance_cents;
            row.status = status;
            row.updated_at = updated_at;
          }
        }

        if (q.startsWith('DELETE FROM supplier_payable_payments WHERE id = ?')) {
          const [paymentId, payableId, negId] = boundValues;
          db.tables.supplier_payable_payments = db.tables.supplier_payable_payments.filter(
            (p) => !(p.id === paymentId && p.payable_id === payableId && p.negocio_id === negId)
          );
        }

        if (q.startsWith('INSERT INTO delivery_drivers')) {
          const [id, negocio_id, name, phone, vehicle_type, plate_or_ref, notes, created_at, updated_at] =
            boundValues;
          db.tables.delivery_drivers.push({
            id,
            negocio_id,
            name,
            phone,
            vehicle_type,
            plate_or_ref,
            notes,
            active: 1,
            created_at,
            updated_at,
          });
        }

        if (q.startsWith('UPDATE delivery_drivers')) {
          const [name, phone, vehicle_type, plate_or_ref, notes, active, updated_at, driverId, negId] =
            boundValues;
          const row = db.tables.delivery_drivers.find(
            (d) => d.id === driverId && d.negocio_id === negId
          );
          if (row) {
            row.name = name;
            row.phone = phone;
            row.vehicle_type = vehicle_type;
            row.plate_or_ref = plate_or_ref;
            row.notes = notes;
            row.active = active;
            row.updated_at = updated_at;
          }
        }

        if (q.startsWith('INSERT INTO delivery_settlements')) {
          const [
            id, negocio_id, settlement_number, driver_id, driver_name,
            orders_count, delivered_count, failed_count, order_ids_json,
            total_orders_value_cents, cash_orders_total_cents, transfer_orders_total_cents,
            credit_orders_total_cents, delivery_fees_total_cents, change_float_given_cents,
            expected_cash_return_cents, driver_payout_cents, payout_source,
            expected_net_return_cents, received_cash_cents, difference_cents, status,
            notes, settled_by_uid, settled_by_name, settled_at, created_at,
          ] = boundValues;
          db.tables.delivery_settlements.push({
            id,
            negocio_id,
            settlement_number,
            driver_id,
            driver_name,
            orders_count,
            delivered_count,
            failed_count,
            order_ids_json,
            total_orders_value_cents,
            cash_orders_total_cents,
            transfer_orders_total_cents,
            credit_orders_total_cents,
            delivery_fees_total_cents,
            change_float_given_cents,
            expected_cash_return_cents,
            driver_payout_cents,
            payout_source,
            expected_net_return_cents,
            received_cash_cents,
            difference_cents,
            status,
            notes,
            settled_by_uid,
            settled_by_name,
            settled_at,
            created_at,
          });
        }

        if (q.startsWith('DELETE FROM delivery_settlements WHERE id = ?')) {
          const [settlementId, negId] = boundValues;
          db.tables.delivery_settlements = db.tables.delivery_settlements.filter(
            (s) => !(s.id === settlementId && s.negocio_id === negId)
          );
        }

        if (q.startsWith('INSERT INTO cash_shifts')) {
          const [
            id, negocio_id, shift_number, shift_label, opened_at, opened_by_uid,
            opened_by_name, opened_by_role, initial_cash_cents, opening_notes, created_at,
          ] = boundValues;
          db.tables.cash_shifts.push({
            id,
            negocio_id,
            shift_number,
            shift_label,
            status: 'open',
            opened_at,
            opened_by_uid,
            opened_by_name,
            opened_by_role,
            initial_cash_cents,
            opening_notes,
            created_at,
          });
        }

        if (q.startsWith('UPDATE cash_shifts')) {
          const [
            closed_at, closed_by_uid, closed_by_name, closing_id, expected_cash_cents,
            counted_cash_cents, difference_cents, closing_status, shiftId, negId,
          ] = boundValues;
          const shift = db.tables.cash_shifts.find((s) => s.id === shiftId && s.negocio_id === negId);
          if (shift) {
            shift.status = 'closed';
            shift.closed_at = closed_at;
            shift.closed_by_uid = closed_by_uid;
            shift.closed_by_name = closed_by_name;
            shift.closing_id = closing_id;
            shift.expected_cash_cents = expected_cash_cents;
            shift.counted_cash_cents = counted_cash_cents;
            shift.difference_cents = difference_cents;
            shift.closing_status = closing_status;
          }
        }

        if (q.startsWith('INSERT INTO cash_withdrawals')) {
          const [
            id, negocio_id, shift_id, amount_cents, destination, reason, received_by,
            created_by_uid, created_by_name, created_by_role, created_at,
          ] = boundValues;
          db.tables.cash_withdrawals.push({
            id,
            negocio_id,
            shift_id,
            amount_cents,
            destination,
            reason,
            received_by,
            created_by_uid,
            created_by_name,
            created_by_role,
            created_at,
          });
        }

        if (q.startsWith('DELETE FROM cash_withdrawals WHERE id = ? AND negocio_id = ?')) {
          const [withdrawalId, negId] = boundValues;
          db.tables.cash_withdrawals = db.tables.cash_withdrawals.filter(
            (w) => !(w.id === withdrawalId && w.negocio_id === negId)
          );
        }

        if (q.startsWith('INSERT INTO cash_expenses')) {
          const [id, negocio_id, category, description, beneficiary, amount_cents, payment_method, created_by_uid, created_by_name, created_at] = boundValues;
          db.tables.cash_expenses.push({
            id,
            negocio_id,
            category,
            description,
            beneficiary,
            amount_cents,
            payment_method,
            created_by_uid,
            created_by_name,
            created_at,
          });
        }

        if (q.startsWith('DELETE FROM cash_expenses WHERE id = ? AND negocio_id = ?')) {
          const [expenseId, negId] = boundValues;
          db.tables.cash_expenses = db.tables.cash_expenses.filter(
            (e) => !(e.id === expenseId && e.negocio_id === negId)
          );
        }

        if (q.includes('UPDATE negocios') && q.includes('cuota_ia_usada = cuota_ia_usada + 1')) {
          const [negId] = boundValues;
          const neg = db.tables.negocios.find((n) => n.id === negId);
          if (neg) neg.cuota_ia_usada = (neg.cuota_ia_usada ?? 0) + 1;
        }

        return { success: true };
      },
      async raw() {
        return [];
      },
    };
    return stmt;
  }

  async batch(statements: any[]) {
    const results: any[] = [];
    for (const stmt of statements) {
      results.push(await stmt.run());
    }
    return results;
  }

  async dump() {
    return new ArrayBuffer(0);
  }

  async exec(query: string) {
    return { success: true };
  }
}

function createMockContext(
  method: string,
  url: string,
  headers: Record<string, string> = {},
  body: any = null,
  db: MockD1Database,
  envOverrides: Partial<Env> = {}
) {
  const reqInit: RequestInit = {
    method,
    headers: new Headers(headers),
  };
  if (body) {
    reqInit.body = typeof body === 'string' ? body : JSON.stringify(body);
    if (!headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
      (reqInit.headers as Headers).set('Content-Type', 'application/json');
    }
  }

  const req = new Request(url, reqInit);

  const env: Env = {
    DB: db,
    FIREBASE_PROJECT_ID: 'surtifacilapp',
    ...envOverrides,
  };

  return {
    request: req,
    env,
    params: {},
    data: {},
    functionPath: '/api',
    waitUntil: vi.fn(),
    next: vi.fn(),
  };
}

describe('Cloudflare Pages Functions API (/api/*)', () => {
  let db: MockD1Database;

  beforeEach(() => {
    resetRateLimitsForTests();
    db = new MockD1Database();
  });

  it('GET /api/health retorna 200 OK con d1: true', async () => {
    const ctx = createMockContext('GET', 'http://localhost/api/health', {}, null, db);
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('ok');
    expect(data.d1).toBe(true);
  });

  it('rechaza llamadas sin token de autenticación con 401', async () => {
    const ctx = createMockContext('GET', 'http://localhost/api/products', {}, null, db);
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toContain('token');
  });

  it('GET /api/products filtra estrictamente por el negocio_id del usuario', async () => {
    const ctx = createMockContext(
      'GET',
      'http://localhost/api/products',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(200);
    const products = await res.json();
    expect(products.length).toBe(1);
    expect(products[0].name).toBe('Arroz Diana 1kg');
    // Verifica que el producto de 'otra-tienda' no se filtre jamás
    expect(products.some((p: any) => p.name === 'Producto Secreto Otra Tienda')).toBe(false);
  });

  it('POST /api/products crea un producto validando datos y asociando negocio_id', async () => {
    const newProd = {
      name: 'Leche Colanta 1L',
      price_cents: 380000,
      stock: 30,
      unit: 'litro',
      category: 'Lácteos y Huevos',
    };
    const ctx = createMockContext(
      'POST',
      'http://localhost/api/products',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      newProd,
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(created.name).toBe('Leche Colanta 1L');
    expect(created.negocio_id).toBe('surtifacil');
    expect(created.stock).toBe(30);
  });

  it('POST /api/sales registra venta atómica, descuenta stock y autoriza precios en servidor', async () => {
    const salePayload = {
      payment_method: 'cash',
      items: [
        {
          product_id: 'p-1',
          quantity: 2,
        },
      ],
    };

    const ctx = createMockContext(
      'POST',
      'http://localhost/api/sales',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      salePayload,
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(201);
    const sale = await res.json();
    // 2 * 450000 = 900000 ($9.000 COP)
    expect(sale.total_cents).toBe(900000);
    expect(sale.items.length).toBe(1);

    // Stock de Arroz Diana debió reducirse de 20 a 18
    const arroz = db.tables.products.find((p) => p.id === 'p-1');
    expect(arroz?.stock).toBe(18);
  });

  it('POST /api/sales registra venta a crédito aumentando saldo del cliente de fiados', async () => {
    const salePayload = {
      payment_method: 'credit',
      credit_customer_id: 'cust-1',
      credit_customer_name: 'Doña Gloria',
      items: [
        {
          product_id: 'p-1',
          quantity: 1, // 450000 ($4.500 COP)
        },
      ],
    };

    const ctx = createMockContext(
      'POST',
      'http://localhost/api/sales',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      salePayload,
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(201);

    // Saldo inicial 5000000 + 450000 = 5450000
    const donaGloria = db.tables.credit_customers.find((c) => c.id === 'cust-1');
    expect(donaGloria?.balance_cents).toBe(5450000);
    expect(db.tables.credit_entries.length).toBe(1);
    expect(db.tables.credit_entries[0].type).toBe('debt');
  });

  it('POST /api/credits/entries valida que el abono no exceda la deuda actual', async () => {
    const overpayment = {
      customer_id: 'cust-1',
      type: 'payment',
      amount_cents: 6000000, // Deuda es 5000000
      description: 'Abono excesivo',
    };

    const ctx = createMockContext(
      'POST',
      'http://localhost/api/credits/entries',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      overpayment,
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(400);
    const err = await res.json();
    expect(err.error).toContain('no puede superar la deuda actual');
  });

  it('PUT /api/orders/:id con status received incrementa stock y actualiza costo de compra', async () => {
    // 1. Crear orden
    const createCtx = createMockContext(
      'POST',
      'http://localhost/api/orders',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        supplier_id: 'supp-1',
        supplier_name: 'Distribuidora Paisa',
        items: [
          {
            product_id: 'p-1',
            name: 'Arroz Diana 1kg',
            quantity: 15,
            unit_cost_cents: 360000,
          },
        ],
      },
      db
    );
    const createRes = await onRequest(createCtx as any);
    expect(createRes.status).toBe(201);
    const order = await createRes.json();

    // 2. Recibir orden
    const receiveCtx = createMockContext(
      'PUT',
      `http://localhost/api/orders/${order.id}`,
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { status: 'received' },
      db
    );
    const receiveRes = await onRequest(receiveCtx as any);
    expect(receiveRes.status).toBe(200);

    // Stock de Arroz Diana debió aumentar 20 + 15 = 35 y costo a 360000
    const arroz = db.tables.products.find((p) => p.id === 'p-1');
    expect(arroz?.stock).toBe(35);
    expect(arroz?.last_cost_cents).toBe(360000);
  });

  it('GET /api/users bloquea acceso a cajeros y permite a administradores', async () => {
    // Cajero intentando listar usuarios
    const cashierCtx = createMockContext(
      'GET',
      'http://localhost/api/users',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      null,
      db
    );
    const cashierRes = await onRequest(cashierCtx as any);
    expect(cashierRes.status).toBe(403);

    // Administrador listando usuarios
    const adminCtx = createMockContext(
      'GET',
      'http://localhost/api/users',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const adminRes = await onRequest(adminCtx as any);
    expect(adminRes.status).toBe(200);
    const users = await adminRes.json();
    expect(users.length).toBe(2);
  });

  it('GET y PUT /api/settings actualiza y retorna la configuración del local y modalidades de entrega', async () => {
    // 1. Obtener configuración inicial
    const getCtx = createMockContext(
      'GET',
      'http://localhost/api/settings',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const getRes = await onRequest(getCtx as any);
    expect(getRes.status).toBe(200);
    const settings = await getRes.json();
    expect(settings.slug).toBe('surtifacil');

    // 2. Modificar con PUT
    const putCtx = createMockContext(
      'PUT',
      'http://localhost/api/settings',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        nombre: 'SurtiFácil Abastos El Poblado',
        barrio: 'El Poblado',
        costo_domicilio_cents: 450000,
        permite_domicilio: true,
        permite_retiro: false,
        slogan: 'Calidad vecinal en Medellín',
      },
      db
    );
    const putRes = await onRequest(putCtx as any);
    expect(putRes.status).toBe(200);
    const updated = await putRes.json();
    expect(updated.nombre).toBe('SurtiFácil Abastos El Poblado');
    expect(updated.barrio).toBe('El Poblado');
    expect(updated.costo_domicilio_cents).toBe(450000);
    expect(JSON.parse(updated.config_json).permite_retiro).toBe(false);
  });

  it('GET y POST /api/combos gestiona combos y kits de mercado con aislamiento multi-tenant', async () => {
    // 1. Crear combo
    const createCtx = createMockContext(
      'POST',
      'http://localhost/api/combos',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        name: 'Combo Desayuno Paisa',
        description: 'Arepas tela, quesito y chocolate',
        price_cents: 950000,
        items: [
          { product_id: 'p-1', product_name: 'Arroz Diana 1kg', quantity: 2, unit_price_cents: 450000 },
        ],
      },
      db
    );
    const createRes = await onRequest(createCtx as any);
    expect(createRes.status).toBe(201);
    const combo = await createRes.json();
    expect(combo.name).toBe('Combo Desayuno Paisa');
    expect(combo.price_cents).toBe(950000);

    // 2. Listar combos
    const listCtx = createMockContext(
      'GET',
      'http://localhost/api/combos',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const listRes = await onRequest(listCtx as any);
    expect(listRes.status).toBe(200);
    const combos = await listRes.json();
    expect(combos.length).toBe(1);
    expect(combos[0].name).toBe('Combo Desayuno Paisa');
  });

  it('POST /api/registro-negocio registra una nueva tienda con plan y crea su admin', async () => {
    const regCtx = createMockContext(
      'POST',
      'http://localhost/api/registro-negocio',
      {},
      {
        nombre: 'Minimercado Don Paisa',
        slug: 'minimercado-don-paisa',
        owner_name: 'Don Paisa',
        email: 'donpaisa@abastos.co',
        telefono_whatsapp: '3009998877',
        barrio: 'San Javier (Comuna 13)',
        plan_id: 'quincenal_15d',
      },
      db
    );
    const regRes = await onRequest(regCtx as any);
    expect(regRes.status).toBe(201);
    const resBody = await regRes.json();
    expect(resBody.success).toBe(true);
    expect(resBody.negocio.slug).toBe('minimercado-don-paisa');
    expect(resBody.negocio.plan_id).toBe('quincenal_15d');
    expect(resBody.negocio.cuota_ia_total).toBe(1500);

    // Intentar registrar el mismo slug debe retornar 409
    const dupCtx = createMockContext(
      'POST',
      'http://localhost/api/registro-negocio',
      {},
      {
        nombre: 'Otro Minimercado',
        slug: 'minimercado-don-paisa',
        email: 'otro@abastos.co',
        telefono_whatsapp: '3001112233',
        plan_id: 'prueba_3d',
      },
      db
    );
    const dupRes = await onRequest(dupCtx as any);
    expect(dupRes.status).toBe(409);
  });

  it('GET /api/super-admin/negocios y /renovar gestionan la plataforma y suscripciones', async () => {
    // 1. Usuario normal (cajero) intentando acceder a SuperAdmin -> 403
    const cashierCtx = createMockContext(
      'GET',
      'http://localhost/api/super-admin/negocios',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      null,
      db
    );
    const forbiddenRes = await onRequest(cashierCtx as any);
    expect(forbiddenRes.status).toBe(403);

    // 2. SuperAdmin accediendo -> 200 con KPIs y lista
    const superAdminCtx = createMockContext(
      'GET',
      'http://localhost/api/super-admin/negocios',
      { Authorization: 'Bearer mock:admin-1:andres.san1404@gmail.com:admin' },
      null,
      db
    );
    const saRes = await onRequest(superAdminCtx as any);
    expect(saRes.status).toBe(200);
    const saData = await saRes.json();
    expect(saData.kpis).toBeDefined();
    expect(saData.kpis.totalTiendas).toBeGreaterThanOrEqual(1);
    expect(saData.negocios.length).toBeGreaterThanOrEqual(1);

    // 3. Renovar negocio
    const renewCtx = createMockContext(
      'POST',
      'http://localhost/api/super-admin/negocios/surtifacil/renovar',
      { Authorization: 'Bearer mock:admin-1:andres.san1404@gmail.com:admin' },
      { days: 7, add_cuota_ia: 700 },
      db
    );
    const renewRes = await onRequest(renewCtx as any);
    expect(renewRes.status).toBe(200);
    const renewed = await renewRes.json();
    expect(renewed.estado).toBe('activo');
  });

  it('GET /api/public/store/:slug devuelve la tienda y catálogo activo para Kiosco', async () => {
    const pubCtx = createMockContext(
      'GET',
      'http://localhost/api/public/store/surtifacil',
      {},
      null,
      db
    );
    const pubRes = await onRequest(pubCtx as any);
    expect(pubRes.status).toBe(200);
    const pubData = await pubRes.json();
    expect(pubData.store.slug).toBe('surtifacil');
    expect(pubData.store.nombre).toBe('SurtiFácil Abastos Central');
    expect(Array.isArray(pubData.products)).toBe(true);
    expect(pubData.products.length).toBeGreaterThanOrEqual(1);
  });

  it('POST y GET /api/customer-orders gestiona el flujo de Kiosco y conversión a venta', async () => {
    // 1. Crear pedido público desde Kiosco
    const orderPayload = {
      slug: 'surtifacil',
      source: 'kiosk',
      customer_name: 'Don Carlos Vecino',
      customer_phone: '3001234567',
      delivery_type: 'pickup_counter',
      payment_method: 'cash',
      items: [
        {
          product_id: 'p-1',
          quantity: 2,
        },
      ],
    };

    const createCtx = createMockContext(
      'POST',
      'http://localhost/api/customer-orders',
      {},
      orderPayload,
      db
    );
    const createRes = await onRequest(createCtx as any);
    expect(createRes.status).toBe(201);
    const createData = await createRes.json();
    expect(createData.success).toBe(true);
    expect(createData.order.order_code).toMatch(/^#K-\d+/);
    expect(createData.order.customer_name).toBe('Don Carlos Vecino');
    expect(createData.order.status).toBe('pending');
    expect(createData.order.tracking_token).toBeDefined();

    const orderId = createData.order.id;

    // 2. El tendero consulta la lista de pedidos en el POS
    const listCtx = createMockContext(
      'GET',
      'http://localhost/api/customer-orders?status=pending',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      null,
      db
    );
    const listRes = await onRequest(listCtx as any);
    expect(listRes.status).toBe(200);
    const orders = await listRes.json();
    expect(orders.some((o: any) => o.id === orderId)).toBe(true);

    // 3. El tendero factura el pedido en 1 clic desde el POS
    const convertCtx = createMockContext(
      'POST',
      `http://localhost/api/customer-orders/${orderId}/convert-to-sale`,
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      { payment_method: 'cash' },
      db
    );
    const convertRes = await onRequest(convertCtx as any);
    expect(convertRes.status).toBe(200);
    const convertData = await convertRes.json();
    expect(convertData.success).toBe(true);
    expect(convertData.sale_id).toBeDefined();
  });

  it('verifica el webhook de WhatsApp Cloud API mediante challenge GET', async () => {
    const db = new MockD1Database();
    const ctx = createMockContext(
      'GET',
      'http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=surtifacil-webhook-secret&hub.challenge=test_challenge_123',
      {},
      null,
      db
    );

    const res = await onRequest(ctx as any);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toBe('test_challenge_123');
  });

  it('recibe mensajes de WhatsApp vía webhook y responde con 200 OK', async () => {
    const db = new MockD1Database();
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ profile: { name: 'Doña Gloria' } }],
                messages: [
                  {
                    from: '+573001234567',
                    text: { body: 'Hola vecino, ¿tiene arroz?' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const ctx = createMockContext(
      'POST',
      'http://localhost/api/webhooks/whatsapp',
      {},
      payload,
      db
    );

    const res = await onRequest(ctx as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
  });

  it('permite al tendero listar conversaciones, enviar mensajes y alternar el Bot Sarin', async () => {
    const db = new MockD1Database();

    // 1. Listar conversaciones
    const listCtx = createMockContext(
      'GET',
      'http://localhost/api/whatsapp/conversations',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const listRes = await onRequest(listCtx as any);
    expect(listRes.status).toBe(200);
    const convs = await listRes.json();
    expect(Array.isArray(convs)).toBe(true);
    expect(convs.length).toBeGreaterThan(0);

    // 2. Enviar mensaje del tendero a cliente
    const sendCtx = createMockContext(
      'POST',
      'http://localhost/api/whatsapp/send',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { conversationId: 'conv-1', message: '¡Hola! Ya te alisto el pedido.' },
      db
    );
    const sendRes = await onRequest(sendCtx as any);
    expect(sendRes.status).toBe(200);
    const sendData = await sendRes.json();
    expect(sendData.success).toBe(true);
    expect(sendData.id).toMatch(/^wamid-/);

    // 3. Alternar estado del bot (pausar para atención personal)
    const toggleCtx = createMockContext(
      'POST',
      'http://localhost/api/whatsapp/conversations/conv-1/toggle-bot',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { botActive: false, pausedHours: 2 },
      db
    );
    const toggleRes = await onRequest(toggleCtx as any);
    expect(toggleRes.status).toBe(200);
    const toggleData = await toggleRes.json();
    expect(toggleData.success).toBe(true);
    expect(toggleData.botActive).toBe(false);
  });

  it('procesa simulación interactiva de Sarin y chat web vecinal', async () => {
    const db = new MockD1Database();

    // 1. Simulación desde panel staff
    const simCtx = createMockContext(
      'POST',
      'http://localhost/api/whatsapp/simulate',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        phoneNumber: '+573009998877',
        customerName: 'Don Jaime',
        messageText: 'Hola vecino, ¿qué tiene de despensa?',
      },
      db
    );
    const simRes = await onRequest(simCtx as any);
    expect(simRes.status).toBe(200);
    const simData = await simRes.json();
    expect(simData.success).toBe(true);
    expect(simData.reply).toBeDefined();

    // 2. Chat web público con Sarin
    const webCtx = createMockContext(
      'POST',
      'http://localhost/api/ai/sarin-chat',
      {},
      {
        slug: 'surtifacil',
        customerName: 'Vecina Web',
        messageText: '¿Tienen arroz disponible?',
      },
      db
    );
    const webRes = await onRequest(webCtx as any);
    expect(webRes.status).toBe(200);
    const webData = await webRes.json();
    expect(webData.success).toBe(true);
    expect(webData.reply).toContain('Arroz');
  });

  it('calcula resumen de turno, registra arqueo físico COP y lista actas de cierre', async () => {
    const db = new MockD1Database();

    // 1. Simular una venta en efectivo en la base de datos
    db.tables.sales.push({
      id: 'sale-test-cash',
      negocio_id: 'surtifacil',
      total_cents: 3500000, // $ 35.000 COP
      payment_method: 'cash',
      created_at: new Date().toISOString(),
    });

    // 2. GET /api/cash-closings/summary
    const summaryCtx = createMockContext(
      'GET',
      'http://localhost/api/cash-closings/summary?initial_base_cents=10000000',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const summaryRes = await onRequest(summaryCtx as any);
    expect(summaryRes.status).toBe(200);
    const summaryData = await summaryRes.json();
    expect(summaryData.initial_cash_cents).toBe(10000000); // $ 100.000 COP
    expect(summaryData.sales_cash_cents).toBe(3500000); // $ 35.000 COP
    expect(summaryData.expected_cash_cents).toBe(13500000); // $ 135.000 COP

    // 3. POST /api/cash-closings con denominaciones COP contadas exactamente (cuadrado)
    // 1 billete de 100.000 ($100k = 10000000 cents) + 1 billete de 20.000 ($20k = 2000000 cents) + 15 monedas de 1.000 ($15k = 1500000 cents) = $ 135.000 COP
    const closingCtx = createMockContext(
      'POST',
      'http://localhost/api/cash-closings',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        initial_cash_cents: 10000000,
        breakdown: {
          bills: {
            '100000': 1,
            '20000': 1,
          },
          coins: {
            '1000': 15,
          },
        },
        notes: 'Arqueo de turno tarde sin novedades',
      },
      db
    );
    const closingRes = await onRequest(closingCtx as any);
    expect(closingRes.status).toBe(201);
    const closingData = await closingRes.json();
    expect(closingData.counted_cash_cents).toBe(13500000);
    expect(closingData.expected_cash_cents).toBe(13500000);
    expect(closingData.difference_cents).toBe(0);
    expect(closingData.status).toBe('balanced');
    expect(closingData.closing_number).toBe(1);

    // 4. GET /api/cash-closings
    const listCtx = createMockContext(
      'GET',
      'http://localhost/api/cash-closings',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const listRes = await onRequest(listCtx as any);
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(Array.isArray(listData)).toBe(true);
    expect(listData.length).toBe(1);
    expect(listData[0].notes).toBe('Arqueo de turno tarde sin novedades');
  });

  it('obtiene una venta individual por ID para emisión de tirilla térmica', async () => {
    const db = new MockD1Database();
    db.tables.sales.push({
      id: 'sale-single-1',
      negocio_id: 'surtifacil',
      total_cents: 1250000,
      payment_method: 'cash',
      created_at: new Date().toISOString(),
    });
    db.tables.sale_items.push({
      id: 'item-1',
      sale_id: 'sale-single-1',
      product_id: 'p-1',
      product_name: 'Arroz Diana 1kg',
      quantity: 2,
      price_cents: 420000,
      subtotal_cents: 840000,
    });

    const ctx = createMockContext(
      'GET',
      'http://localhost/api/sales/sale-single-1',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      null,
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.id).toBe('sale-single-1');
    expect(data.items.length).toBe(1);
    expect(data.items[0].product_name).toBe('Arroz Diana 1kg');
  });

  it('GET /api/integrations/status reporta el estado de DeepSeek, WhatsApp y D1', async () => {
    const ctx = createMockContext(
      'GET',
      'http://localhost/api/integrations/status',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.database.status).toBe('connected');
    expect(data.database.engine).toContain('D1');
    expect(data.deepseek.model).toBe('deepseek-chat');
    expect(data.whatsapp.webhook_url).toContain('/api/webhooks/whatsapp');
  });

  it('POST /api/integrations/test-deepseek responde con modo simulado cuando no hay API key', async () => {
    const ctx = createMockContext(
      'POST',
      'http://localhost/api/integrations/test-deepseek',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {},
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.mode).toBe('simulated_heuristic');
  });

  it('registra gastos de caja menor, los descuenta del arqueo COP y permite anularlos con aislamiento multi-tenant', async () => {
    const db = new MockD1Database();

    // 1. Registrar venta en efectivo de $ 40.000 COP
    db.tables.sales.push({
      id: 'sale-exp-1',
      negocio_id: 'surtifacil',
      total_cents: 4000000,
      payment_method: 'cash',
      created_at: new Date().toISOString(),
    });

    // 2. Registrar un gasto en efectivo de $ 15.000 COP vía POST /api/cash-expenses
    const createExpenseCtx = createMockContext(
      'POST',
      'http://localhost/api/cash-expenses',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      {
        category: 'proveedor_contado',
        description: 'Pago de arepas y panadería del día',
        beneficiary: 'Panadería El Trigo',
        amount_cents: 1500000,
        payment_method: 'cash',
      },
      db
    );
    const createRes = await onRequest(createExpenseCtx as any);
    expect(createRes.status).toBe(201);
    const createdExpense = await createRes.json();
    expect(createdExpense.amount_cents).toBe(1500000);
    expect(createdExpense.negocio_id).toBe('surtifacil');

    // 3. Registrar un gasto por transferencia (NO debe descontar del efectivo de caja)
    const createTransferExpenseCtx = createMockContext(
      'POST',
      'http://localhost/api/cash-expenses',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      {
        category: 'servicios_aseo',
        description: 'Pago factura internet Nequi',
        amount_cents: 5000000,
        payment_method: 'transfer',
      },
      db
    );
    const transferRes = await onRequest(createTransferExpenseCtx as any);
    expect(transferRes.status).toBe(201);

    // 4. GET /api/cash-closings/summary debe descontar únicamente los $ 15.000 en efectivo:
    // Base $ 100.000 + Ventas $ 40.000 - Gastos Efectivo $ 15.000 = $ 125.000 (12500000 cents)
    const summaryCtx = createMockContext(
      'GET',
      'http://localhost/api/cash-closings/summary?initial_base_cents=10000000',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const summaryRes = await onRequest(summaryCtx as any);
    expect(summaryRes.status).toBe(200);
    const summaryData = await summaryRes.json();
    expect(summaryData.expenses_cash_cents).toBe(1500000);
    expect(summaryData.expenses_cash_count).toBe(1);
    expect(summaryData.expected_cash_cents).toBe(12500000);

    // 5. POST /api/cash-closings con $ 125.000 contados debe dar Cuadrado ($ 0) y guardar expenses_cash_cents
    const closingCtx = createMockContext(
      'POST',
      'http://localhost/api/cash-closings',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        initial_cash_cents: 10000000,
        breakdown: {
          bills: { '100000': 1, '20000': 1, '5000': 1 },
          coins: {},
        },
      },
      db
    );
    const closingRes = await onRequest(closingCtx as any);
    expect(closingRes.status).toBe(201);
    const closingData = await closingRes.json();
    expect(closingData.expected_cash_cents).toBe(12500000);
    expect(closingData.expenses_cash_cents).toBe(1500000);
    expect(closingData.status).toBe('balanced');

    // 6. DELETE /api/cash-expenses/:id elimina el gasto
    const deleteCtx = createMockContext(
      'DELETE',
      `http://localhost/api/cash-expenses/${createdExpense.id}`,
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const deleteRes = await onRequest(deleteCtx as any);
    expect(deleteRes.status).toBe(200);

    const listCtx = createMockContext(
      'GET',
      'http://localhost/api/cash-expenses',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const listRes = await onRequest(listCtx as any);
    const listData = await listRes.json();
    expect(listData.length).toBe(1);
    expect(listData[0].payment_method).toBe('transfer');
  });

  it('registra mermas con descuento atómico, cálculo de costo, aislamiento multi-tenant, expiración y reversión', async () => {
    const db = new MockD1Database();
    // Stock inicial de p-1 = 20, last_cost_cents = 350000 ($3.500), price_cents = 450000 ($4.500)

    // 1. Cajero no autorizado (403) para dar de baja merma
    const cashierDeniedCtx = createMockContext(
      'POST',
      'http://localhost/api/shrinkage',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      { product_id: 'p-1', quantity: 2, reason: 'damaged' },
      db
    );
    const deniedRes = await onRequest(cashierDeniedCtx as any);
    expect(deniedRes.status).toBe(403);

    // 2. Rechaza dar de baja más que el stock disponible
    const overStockCtx = createMockContext(
      'POST',
      'http://localhost/api/shrinkage',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { product_id: 'p-1', quantity: 99, reason: 'damaged' },
      db
    );
    const overRes = await onRequest(overStockCtx as any);
    expect(overRes.status).toBe(400);

    // 3. Aislamiento multi-tenant: no permite tocar producto de otra tienda (p-other-store)
    const crossTenantCtx = createMockContext(
      'POST',
      'http://localhost/api/shrinkage',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { product_id: 'p-other-store', quantity: 1, reason: 'expired' },
      db
    );
    const crossRes = await onRequest(crossTenantCtx as any);
    expect(crossRes.status).toBe(404);

    // 4. POST /api/shrinkage descuenta stock y calcula pérdida al costo autoritativamente
    const createCtx = createMockContext(
      'POST',
      'http://localhost/api/shrinkage',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { product_id: 'p-1', quantity: 3, reason: 'damaged', notes: 'Bulto roto en bodega' },
      db
    );
    const createRes = await onRequest(createCtx as any);
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.total_cost_loss_cents).toBe(3 * 350000);
    expect(created.retail_value_cents).toBe(3 * 450000);
    expect(created.updated_stock).toBe(17);
    expect(db.tables.products.find((p) => p.id === 'p-1')?.stock).toBe(17);

    // 5. GET /api/shrinkage/summary refleja el total de unidades y pérdida
    const summaryCtx = createMockContext(
      'GET',
      'http://localhost/api/shrinkage/summary',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const summaryRes = await onRequest(summaryCtx as any);
    expect(summaryRes.status).toBe(200);
    const summaryData = await summaryRes.json();
    expect(summaryData.total_units).toBe(3);
    expect(summaryData.total_cost_loss_cents).toBe(1050000);
    expect(summaryData.by_reason.damaged.count).toBe(1);

    // 6. PUT /api/products/:id actualiza y permite limpiar expiration_date
    const putExpCtx = createMockContext(
      'PUT',
      'http://localhost/api/products/p-1',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { expiration_date: '2026-12-01' },
      db
    );
    const putExpRes = await onRequest(putExpCtx as any);
    expect(putExpRes.status).toBe(200);
    expect((await putExpRes.json()).expiration_date).toBe('2026-12-01');

    const clearExpCtx = createMockContext(
      'PUT',
      'http://localhost/api/products/p-1',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      { expiration_date: null },
      db
    );
    const clearExpRes = await onRequest(clearExpCtx as any);
    expect(clearExpRes.status).toBe(200);
    expect((await clearExpRes.json()).expiration_date).toBeNull();

    // 7. DELETE /api/shrinkage/:id revierte la merma y devuelve el stock atomicamente
    const revertCtx = createMockContext(
      'DELETE',
      `http://localhost/api/shrinkage/${created.id}`,
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db
    );
    const revertRes = await onRequest(revertCtx as any);
    expect(revertRes.status).toBe(200);
    expect(db.tables.products.find((p) => p.id === 'p-1')?.stock).toBe(20);
  });

  it('soporta escalas mayoristas en productos y calcula precios autoritativos en ventas y pedidos', async () => {
    const db = new MockD1Database();

    // 1. POST /api/products rechaza escala mayorista con precio >= precio normal (400)
    const invalidProdCtx = createMockContext(
      'POST',
      'http://localhost/api/products',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        name: 'Aceite Girasol 1L',
        price_cents: 800000,
        stock: 20,
        wholesale_tiers: [{ min_quantity: 3, unit_price_cents: 800000 }],
      },
      db
    );
    const invalidProdRes = await onRequest(invalidProdCtx as any);
    expect(invalidProdRes.status).toBe(400);

    // 2. POST /api/products crea producto con múltiples escalas mayoristas y las ordena
    const validProdCtx = createMockContext(
      'POST',
      'http://localhost/api/products',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        name: 'Aceite Girasol 1L',
        price_cents: 800000,
        stock: 20,
        category: 'Despensa',
        wholesale_tiers: [
          { min_quantity: 6, unit_price_cents: 700000 },
          { min_quantity: 3, unit_price_cents: 750000 },
        ],
      },
      db
    );
    const validProdRes = await onRequest(validProdCtx as any);
    expect(validProdRes.status).toBe(201);
    const createdProd = await validProdRes.json();
    expect(createdProd.wholesale_tiers).toEqual([
      { min_quantity: 3, unit_price_cents: 750000 },
      { min_quantity: 6, unit_price_cents: 700000 },
    ]);

    // 3. PUT /api/products/p-1 actualiza escalas mayoristas y quedan visibles en tienda pública
    const putProdCtx = createMockContext(
      'PUT',
      'http://localhost/api/products/p-1',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      {
        wholesale_tiers: [
          { min_quantity: 3, unit_price_cents: 400000 },
          { min_quantity: 6, unit_price_cents: 380000 },
        ],
      },
      db
    );
    const putProdRes = await onRequest(putProdCtx as any);
    expect(putProdRes.status).toBe(200);
    expect((await putProdRes.json()).wholesale_tiers).toEqual([
      { min_quantity: 3, unit_price_cents: 400000 },
      { min_quantity: 6, unit_price_cents: 380000 },
    ]);

    const storeCtx = createMockContext(
      'GET',
      'http://localhost/api/public/store/surtifacil',
      {},
      null,
      db
    );
    const storeRes = await onRequest(storeCtx as any);
    expect(storeRes.status).toBe(200);
    const storeData = await storeRes.json();
    const publicP1 = storeData.products.find((p: any) => p.id === 'p-1');
    expect(publicP1?.wholesale_tiers).toEqual([
      { min_quantity: 3, unit_price_cents: 400000 },
      { min_quantity: 6, unit_price_cents: 380000 },
    ]);

    // 4. POST /api/sales ignora precio manipulado del cliente y aplica tramo 3+ autoritativamente
    const saleCtx = createMockContext(
      'POST',
      'http://localhost/api/sales',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      {
        items: [{ product_id: 'p-1', quantity: 3, price_cents: 100 }],
        payment_method: 'cash',
      },
      db
    );
    const saleRes = await onRequest(saleCtx as any);
    expect(saleRes.status).toBe(201);
    const createdSale = await saleRes.json();
    expect(createdSale.total_cents).toBe(1200000);
    expect(createdSale.items[0]).toMatchObject({
      product_id: 'p-1',
      quantity: 3,
      price_cents: 400000,
      subtotal_cents: 1200000,
      regular_price_cents: 450000,
      applied_wholesale_tier: { min_quantity: 3, unit_price_cents: 400000 },
      wholesale_savings_cents: 150000,
    });

    // 5. POST /api/customer-orders aplica tramo 6+ en pedidos Kiosco/Tienda Web
    const orderCtx = createMockContext(
      'POST',
      'http://localhost/api/customer-orders',
      {},
      {
        slug: 'surtifacil',
        source: 'web',
        customer_name: 'Doña Patricia',
        delivery_type: 'pickup_counter',
        payment_method: 'cash',
        items: [{ product_id: 'p-1', quantity: 6 }],
      },
      db
    );
    const orderRes = await onRequest(orderCtx as any);
    expect(orderRes.status).toBe(201);
    const orderData = await orderRes.json();
    const createdOrder = orderData.order || orderData;
    expect(createdOrder.total_cents).toBe(2280000);
    const parsedOrderItems =
      typeof createdOrder.items_json === 'string'
        ? JSON.parse(createdOrder.items_json)
        : createdOrder.items;
    expect(parsedOrderItems[0]).toMatchObject({
      product_id: 'p-1',
      quantity: 6,
      unit_price_cents: 380000,
      subtotal_cents: 2280000,
      applied_wholesale_tier: { min_quantity: 6, unit_price_cents: 380000 },
      wholesale_savings_cents: 420000,
    });
  });

  it('POST /api/registro-negocio emite token d1s. firmado, cifra clave PBKDF2 y autentica en origen de producción', async () => {
    const regCtx = createMockContext(
      'POST',
      'https://surtifacil.pages.dev/api/registro-negocio',
      {},
      {
        nombre: 'Abastos Blindados',
        slug: 'abastos-blindados',
        owner_name: 'Sofía Vélez',
        email: 'sofia@abastosblindados.co',
        password: 'ClaveSegura2026!',
        telefono_whatsapp: '3007778899',
        barrio: 'Envigado',
        plan_id: 'prueba_3d',
      },
      db,
      { ENVIRONMENT: 'production', JWT_SECRET: 'secreto-super-largo-de-produccion-32chars' }
    );

    const regRes = await onRequest(regCtx as any);
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.token).toMatch(/^d1s\./);

    const createdUser = db.tables.users.find((u) => u.email === 'sofia@abastosblindados.co');
    expect(createdUser?.password_hash).toMatch(/^pbkdf2\$sha256\$100000\$/);

    // El token firmado funciona en dominio productivo mientras los tokens sin firma son rechazados con 401
    const prodCtx = createMockContext(
      'GET',
      'https://surtifacil.pages.dev/api/products',
      { Authorization: `Bearer ${regData.token}` },
      null,
      db,
      { ENVIRONMENT: 'production', JWT_SECRET: 'secreto-super-largo-de-produccion-32chars' }
    );
    const prodRes = await onRequest(prodCtx as any);
    expect(prodRes.status).toBe(200);

    const mockAttackCtx = createMockContext(
      'GET',
      'https://surtifacil.pages.dev/api/products',
      { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
      null,
      db,
      { ENVIRONMENT: 'production', JWT_SECRET: 'secreto-super-largo-de-produccion-32chars' }
    );
    const mockAttackRes = await onRequest(mockAttackCtx as any);
    expect(mockAttackRes.status).toBe(401);
  });

  it('POST /api/auth/login migra hash SHA-256 legado a PBKDF2-SHA256 y bloquea quick_access de SuperAdmin en producción', async () => {
    const legacyHash = await hashPasswordLegacySHA256('ClaveLegada99');
    db.tables.users.push({
      id: 'user-legacy-1',
      negocio_id: 'surtifacil',
      email: 'legado@tienda.co',
      display_name: 'Don Legado',
      role: 'admin',
      is_super_admin: 0,
      active: 1,
      password_hash: legacyHash,
    });
    db.tables.users.push({
      id: 'admin-andres-san1404',
      negocio_id: 'surtifacil',
      email: 'andres.san1404@gmail.com',
      display_name: 'Andrés Sánchez (SuperAdmin)',
      role: 'admin',
      is_super_admin: 1,
      active: 1,
      password_hash: null,
    });

    const loginCtx = createMockContext(
      'POST',
      'https://surtifacil.pages.dev/api/auth/login',
      {},
      { email: 'legado@tienda.co', password: 'ClaveLegada99' },
      db,
      { ENVIRONMENT: 'production' }
    );
    const loginRes = await onRequest(loginCtx as any);
    expect(loginRes.status).toBe(200);
    const loginData = await loginRes.json();
    expect(loginData.authenticated).toBe(true);
    expect(loginData.token).toMatch(/^d1s\./);

    const migratedUser = db.tables.users.find((u) => u.id === 'user-legacy-1');
    expect(migratedUser?.password_hash).toMatch(/^pbkdf2\$sha256\$100000\$/);

    // Bloqueo obligatorio del acceso rápido de SuperAdmin en origen de producción
    const superQuickCtx = createMockContext(
      'POST',
      'https://surtifacil.pages.dev/api/auth/login',
      {},
      { email: 'andres.san1404@gmail.com', quick_access: true },
      db,
      { ENVIRONMENT: 'production' }
    );
    const superQuickRes = await onRequest(superQuickCtx as any);
    expect(superQuickRes.status).toBe(403);
  });

  it('POST /api/auth/provision-user rechaza escalamiento de privilegios por cajero con 403', async () => {
    const ctx = createMockContext(
      'POST',
      'http://localhost/api/auth/provision-user',
      { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
      { email: 'nuevo@tienda.co', password: 'Password123', role: 'admin' },
      db
    );
    const res = await onRequest(ctx as any);
    expect(res.status).toBe(403);
  });

  it('POST /api/webhooks/whatsapp exige firma HMAC X-Hub-Signature-256 válida cuando WHATSAPP_APP_SECRET está configurado', async () => {
    const appSecret = 'meta_app_secret_test_123456';
    const rawPayload = JSON.stringify({ entry: [] });

    const unsignedCtx = createMockContext(
      'POST',
      'https://surtifacil.pages.dev/api/webhooks/whatsapp',
      {},
      rawPayload,
      db,
      { ENVIRONMENT: 'production', WHATSAPP_APP_SECRET: appSecret }
    );
    const unsignedRes = await onRequest(unsignedCtx as any);
    expect(unsignedRes.status).toBe(401);

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(appSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawPayload));
    const sigHex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const signedCtx = createMockContext(
      'POST',
      'https://surtifacil.pages.dev/api/webhooks/whatsapp',
      { 'X-Hub-Signature-256': `sha256=${sigHex}` },
      rawPayload,
      db,
      { ENVIRONMENT: 'production', WHATSAPP_APP_SECRET: appSecret }
    );
    const signedRes = await onRequest(signedCtx as any);
    expect(signedRes.status).toBe(200);
  });

  it('PUT /api/super-admin/security-config desactiva modo demo y bloquea quick_access en /api/auth/login', async () => {
    db.tables.users.push({
      id: 'admin-andres-san1404',
      negocio_id: 'surtifacil',
      email: 'andres.san1404@gmail.com',
      display_name: 'Andrés Sánchez (SuperAdmin)',
      role: 'admin',
      is_super_admin: 1,
      active: 1,
    });

    const toggleCtx = createMockContext(
      'PUT',
      'http://localhost/api/super-admin/security-config',
      { Authorization: 'Bearer mock:admin-1:andres.san1404@gmail.com:admin' },
      { demo_quick_access_enabled: false },
      db
    );
    const toggleRes = await onRequest(toggleCtx as any);
    expect(toggleRes.status).toBe(200);
    const toggleData = await toggleRes.json();
    expect(toggleData.demo_quick_access_enabled).toBe(false);

    const pubCtx = createMockContext('GET', 'http://localhost/api/auth/public-config', {}, null, db);
    const pubRes = await onRequest(pubCtx as any);
    const pubData = await pubRes.json();
    expect(pubData.demo_quick_access_enabled).toBe(false);

    const quickLoginCtx = createMockContext(
      'POST',
      'http://localhost/api/auth/login',
      {},
      { email: 'admin@surtifacil.com', quick_access: true },
      db
    );
    const quickLoginRes = await onRequest(quickLoginCtx as any);
    expect(quickLoginRes.status).toBe(403);
  });

  describe('Club de Puntos del Barrio y Cupones (Multi-Tenant + Transacciones Atómicas)', () => {
    it('aísla cuentas y cupones por negocio_id y enmascara apellido en consulta pública', async () => {
      // Consulta privada en 'surtifacil' NO ve la cuenta de 'otra-tienda' (500 pts) ni el cupón SECRETO50
      const listCtx = createMockContext(
        'GET',
        'http://localhost/api/loyalty/accounts',
        { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
        null,
        db
      );
      const listRes = await onRequest(listCtx as any);
      expect(listRes.status).toBe(200);
      const listData = await listRes.json();
      expect(listData.some((a: any) => a.id === 'loy-otro')).toBe(false);
      expect(listData.some((a: any) => a.id === 'loy-carlos')).toBe(true);

      const coupCtx = createMockContext(
        'GET',
        'http://localhost/api/coupons',
        { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
        null,
        db
      );
      const coupRes = await onRequest(coupCtx as any);
      const coupData = await coupRes.json();
      expect(coupData.some((c: any) => c.code === 'SECRETO50')).toBe(false);

      // Consulta pública enmascara el apellido ("Don Carlos Restrepo" -> "Don Carlos R.")
      const pubLookup = createMockContext(
        'GET',
        'http://localhost/api/public/loyalty/lookup?slug=surtifacil&phone=+573004567890',
        {},
        null,
        db
      );
      const pubRes = await onRequest(pubLookup as any);
      expect(pubRes.status).toBe(200);
      const pubData = await pubRes.json();
      expect(pubData.enrolled).toBe(true);
      expect(pubData.display_name).toBe('Don Carlos R.');
      expect(pubData.points_balance).toBe(85);
      expect(pubData.redeemable_value_cents).toBe(425000);
    });

    it('aplica RBAC estricto: cajero recibe 403 al crear cupón, ajustar puntos o cambiar reglas', async () => {
      const cashierCouponCtx = createMockContext(
        'POST',
        'http://localhost/api/coupons',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        { code: 'NUEVO10', discount_type: 'percentage', discount_value: 10 },
        db
      );
      expect((await onRequest(cashierCouponCtx as any)).status).toBe(403);

      const cashierAdjustCtx = createMockContext(
        'POST',
        'http://localhost/api/loyalty/accounts/loy-carlos/adjust',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        { points_delta: 20, description: 'Bono' },
        db
      );
      expect((await onRequest(cashierAdjustCtx as any)).status).toBe(403);

      const cashierCfgCtx = createMockContext(
        'PUT',
        'http://localhost/api/loyalty/config',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        { pesos_per_point_cents: 50000 },
        db
      );
      expect((await onRequest(cashierCfgCtx as any)).status).toBe(403);

      // Cajero SÍ puede consultar puntos y validar cupones para cobrar en mostrador
      const cashierLookupCtx = createMockContext(
        'GET',
        'http://localhost/api/loyalty/accounts/lookup?phone=3004567890',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        null,
        db
      );
      expect((await onRequest(cashierLookupCtx as any)).status).toBe(200);
    });

    it('POST /api/sales liquida cupón + canje de puntos + acumulación en servidor y bloquea sobre-canje', async () => {
      // 3 uds de Arroz ($4.500 c/u = $13.500 = 1.350.000 cents).
      // Cupón VECINO10 (10%) -> -$1.350 -> queda $12.150 (1.215.000 cents).
      // Canje 50 pts -> -$2.500 (250.000 cents) -> pagado $9.650 (965.000 cents) -> gana 9 pts.
      // Saldo Don Carlos: 85 - 50 + 9 = 44 pts.
      const saleCtx = createMockContext(
        'POST',
        'http://localhost/api/sales',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        {
          payment_method: 'cash',
          items: [{ product_id: 'p-1', quantity: 3 }],
          loyalty_phone: '3004567890',
          loyalty_points_redeemed: 50,
          coupon_code: 'vecino10',
        },
        db
      );
      const res = await onRequest(saleCtx as any);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.subtotal_cents).toBe(1350000);
      expect(data.coupon_code).toBe('VECINO10');
      expect(data.coupon_discount_cents).toBe(135000);
      expect(data.loyalty_points_redeemed).toBe(50);
      expect(data.loyalty_discount_cents).toBe(250000);
      expect(data.total_cents).toBe(965000);
      expect(data.loyalty_points_earned).toBe(9);
      expect(data.loyalty_balance_after).toBe(44);

      const carlos = db.tables.loyalty_accounts.find((a) => a.id === 'loy-carlos');
      expect(carlos?.points_balance).toBe(44);
      const coupon = db.tables.discount_coupons.find((c) => c.code === 'VECINO10');
      expect(coupon?.used_count).toBe(1);

      // Intento de sobre-canje (pedir 100 pts teniendo solo 44) -> 400
      const overCtx = createMockContext(
        'POST',
        'http://localhost/api/sales',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        {
          payment_method: 'cash',
          items: [{ product_id: 'p-1', quantity: 3 }],
          loyalty_phone: '3004567890',
          loyalty_points_redeemed: 100,
        },
        db
      );
      const overRes = await onRequest(overCtx as any);
      expect(overRes.status).toBe(400);
    });

    it('ciclo pedido web/kiosco: reserva cupón/puntos, acredita al facturar 1 vez y reintegra al cancelar', async () => {
      // 1. Pedido con canje de 20 pts y cupón VECINO10 (3 uds Arroz = $13.500 -> -10% $1.350 -> -$1.000 pts = $11.150 -> gana 11 pts)
      const orderCtx = createMockContext(
        'POST',
        'http://localhost/api/customer-orders',
        {},
        {
          slug: 'surtifacil',
          source: 'web',
          customer_name: 'Don Carlos Restrepo',
          customer_phone: '3004567890',
          delivery_type: 'pickup_counter',
          payment_method: 'cash',
          coupon_code: 'VECINO10',
          loyalty_points_redeemed: 20,
          items: [{ product_id: 'p-1', quantity: 3 }],
        },
        db
      );
      const orderRes = await onRequest(orderCtx as any);
      expect(orderRes.status).toBe(201);
      const orderData = await orderRes.json();
      expect(orderData.order.total_cents).toBe(1115000);
      expect(orderData.order.loyalty_points_earned).toBe(11);
      // Reserva inmediata: 85 - 20 = 65 pts
      expect(db.tables.loyalty_accounts.find((a) => a.id === 'loy-carlos')?.points_balance).toBe(65);

      // 2. Facturar orden -> acredita los 11 pts -> 65 + 11 = 76 pts
      const convertCtx = createMockContext(
        'POST',
        `http://localhost/api/customer-orders/${orderData.order.id}/convert-to-sale`,
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        {},
        db
      );
      const convertRes = await onRequest(convertCtx as any);
      expect(convertRes.status).toBe(200);
      expect(db.tables.loyalty_accounts.find((a) => a.id === 'loy-carlos')?.points_balance).toBe(76);

      // 3. Crear segundo pedido con canje de 16 pts + VECINO10 y CANCELARLO -> reintegra puntos y cupón
      const order2Ctx = createMockContext(
        'POST',
        'http://localhost/api/customer-orders',
        {},
        {
          slug: 'surtifacil',
          source: 'kiosk',
          customer_name: 'Don Carlos Restrepo',
          customer_phone: '3004567890',
          delivery_type: 'pickup_counter',
          payment_method: 'cash',
          coupon_code: 'VECINO10',
          loyalty_points_redeemed: 16,
          items: [{ product_id: 'p-1', quantity: 3 }],
        },
        db
      );
      const order2Res = await onRequest(order2Ctx as any);
      const order2Data = await order2Res.json();
      expect(db.tables.loyalty_accounts.find((a) => a.id === 'loy-carlos')?.points_balance).toBe(60);
      expect(db.tables.discount_coupons.find((c) => c.code === 'VECINO10')?.used_count).toBe(2);

      const cancelCtx = createMockContext(
        'PUT',
        `http://localhost/api/customer-orders/${order2Data.order.id}/status`,
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        { status: 'cancelled' },
        db
      );
      const cancelRes = await onRequest(cancelCtx as any);
      expect(cancelRes.status).toBe(200);
      expect(db.tables.loyalty_accounts.find((a) => a.id === 'loy-carlos')?.points_balance).toBe(76);
      expect(db.tables.discount_coupons.find((c) => c.code === 'VECINO10')?.used_count).toBe(1);
    });
  });

  describe('Tarea 30 — Pagos Mixtos, Anulación Atómica (/api/sales/:id/void) y Utilidad Neta Real (/api/reports/net-profit)', () => {
    it('registra ventas con pago mixto (Efectivo + Fiado), carga solo la porción fiada y refleja el desglose en arqueo de caja', async () => {
      const db = new MockD1Database();
      const initialDebt = db.tables.credit_customers.find((c) => c.id === 'cust-1')!.balance_cents; // 5.000.000

      // 2 unidades de p-1 ($4.500 c/u = $9.000 = 900.000 cents)
      // Desglose incorrecto debe fallar con 400
      const badCtx = createMockContext(
        'POST',
        'http://localhost/api/sales',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        {
          items: [{ product_id: 'p-1', quantity: 2 }],
          payment_method: 'mixed',
          payment_breakdown: [
            { method: 'cash', amount_cents: 400000 },
            { method: 'other', amount_cents: 400000 },
          ],
        },
        db
      );
      const badRes = await onRequest(badCtx as any);
      expect(badRes.status).toBe(400);

      // Desglose exacto: $4.000 efectivo + $5.000 fiado a Doña Gloria (cust-1)
      const okCtx = createMockContext(
        'POST',
        'http://localhost/api/sales',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        {
          items: [{ product_id: 'p-1', quantity: 2 }],
          payment_method: 'mixed',
          credit_customer_id: 'cust-1',
          payment_breakdown: [
            { method: 'cash', amount_cents: 400000 },
            { method: 'credit', amount_cents: 500000 },
          ],
        },
        db
      );
      const okRes = await onRequest(okCtx as any);
      expect(okRes.status).toBe(201);
      const okData = await okRes.json();
      expect(okData.payment_method).toBe('mixed');
      expect(okData.payment_breakdown).toEqual([
        { method: 'cash', amount_cents: 400000 },
        { method: 'credit', amount_cents: 500000 },
      ]);
      expect(db.tables.credit_customers.find((c) => c.id === 'cust-1')?.balance_cents).toBe(
        initialDebt + 500000
      );

      // El arqueo de caja solo suma los $4.000 en efectivo y reporta $5.000 en credit
      const closingCtx = createMockContext(
        'GET',
        'http://localhost/api/cash-closings/summary?initial_base_cents=10000000',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        undefined,
        db
      );
      const closingRes = await onRequest(closingCtx as any);
      expect(closingRes.status).toBe(200);
      const summary = await closingRes.json();
      expect(summary.sales_cash_cents).toBe(400000);
      expect(summary.credit_payments_cash_cents).toBe(0);
      expect(summary.expected_cash_cents).toBe(10400000);
      expect(summary.other_sales).toContainEqual({
        payment_method: 'credit',
        count: 1,
        total_cents: 500000,
      });
    });

    it('POST /api/sales/:id/void exige rol admin/manager, reintegra stock, revierte fiado/puntos/cupón sin inflar arqueo y excluye de totales', async () => {
      const db = new MockD1Database();
      const stockBefore = db.tables.products.find((p) => p.id === 'p-1')!.stock; // 20
      const debtBefore = db.tables.credit_customers.find((c) => c.id === 'cust-1')!.balance_cents; // 5.000.000
      const pointsBefore = db.tables.loyalty_accounts.find((a) => a.id === 'loy-carlos')!.points_balance; // 85

      // 1. Crear venta de 3x p-1 ($13.500 = 1.350.000) con cupón VECINO10 (-$1.350) + canje 10 pts (-$1.000) => $11.150
      // Pago mixto: $6.150 efectivo + $5.000 fiado
      const saleCtx = createMockContext(
        'POST',
        'http://localhost/api/sales',
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        {
          items: [{ product_id: 'p-1', quantity: 3 }],
          payment_method: 'mixed',
          credit_customer_id: 'cust-1',
          payment_breakdown: [
            { method: 'cash', amount_cents: 665000 },
            { method: 'credit', amount_cents: 500000 },
          ],
          loyalty_phone: '3004567890',
          loyalty_points_redeemed: 10,
          coupon_code: 'VECINO10',
        },
        db
      );
      const saleRes = await onRequest(saleCtx as any);
      expect(saleRes.status).toBe(201);
      const saleData = await saleRes.json();

      expect(db.tables.products.find((p) => p.id === 'p-1')?.stock).toBe(stockBefore - 3);
      expect(db.tables.credit_customers.find((c) => c.id === 'cust-1')?.balance_cents).toBe(debtBefore + 500000);
      expect(db.tables.discount_coupons.find((c) => c.code === 'VECINO10')?.used_count).toBe(1);

      // 2. Cajero NO puede anular (403)
      const cashierVoidCtx = createMockContext(
        'POST',
        `http://localhost/api/sales/${saleData.id}/void`,
        { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' },
        { reason: 'Devolución del cliente' },
        db
      );
      const cashierVoidRes = await onRequest(cashierVoidCtx as any);
      expect(cashierVoidRes.status).toBe(403);

      // 3. Motivo corto falla (400)
      const shortReasonCtx = createMockContext(
        'POST',
        `http://localhost/api/sales/${saleData.id}/void`,
        { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
        { reason: 'no' },
        db
      );
      expect((await onRequest(shortReasonCtx as any)).status).toBe(400);

      // 4. Otro negocio NO puede anular venta ajena (404)
      const crossTenantCtx = createMockContext(
        'POST',
        `http://localhost/api/sales/${saleData.id}/void`,
        {
          Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin',
          'X-Negocio-Id': 'otra-tienda',
        },
        { reason: 'Intento cruzado' },
        db
      );
      expect((await onRequest(crossTenantCtx as any)).status).toBe(404);

      // 5. Admin anula exitosamente
      const voidCtx = createMockContext(
        'POST',
        `http://localhost/api/sales/${saleData.id}/void`,
        { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
        { reason: 'Devolución del cliente en mostrador' },
        db
      );
      const voidRes = await onRequest(voidCtx as any);
      expect(voidRes.status).toBe(200);
      const voidPayload = await voidRes.json();
      expect(voidPayload.restocked_units).toBe(3);
      expect(voidPayload.credit_reversed_cents).toBe(500000);
      expect(voidPayload.sale.status).toBe('voided');

      // Stock, fiado, cupón y puntos revertidos exactamente
      expect(db.tables.products.find((p) => p.id === 'p-1')?.stock).toBe(stockBefore);
      expect(db.tables.credit_customers.find((c) => c.id === 'cust-1')?.balance_cents).toBe(debtBefore);
      expect(db.tables.discount_coupons.find((c) => c.code === 'VECINO10')?.used_count).toBe(0);
      expect(db.tables.loyalty_accounts.find((a) => a.id === 'loy-carlos')?.points_balance).toBe(pointsBefore);

      // 6. Doble anulación bloqueada con 409
      const doubleVoidCtx = createMockContext(
        'POST',
        `http://localhost/api/sales/${saleData.id}/void`,
        { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
        { reason: 'Intento duplicado de anulación' },
        db
      );
      const doubleVoidRes = await onRequest(doubleVoidCtx as any);
      expect(doubleVoidRes.status).toBe(409);

      // 7. Totales excluyen la venta anulada y el arqueo NO cuenta la reversión de fiado como efectivo entrante
      const totalsCtx = createMockContext(
        'GET',
        'http://localhost/api/sales?totals=true',
        { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
        undefined,
        db
      );
      const totalsData = await (await onRequest(totalsCtx as any)).json();
      expect(totalsData).toEqual({ count: 0, totalCents: 0 });

      const summaryCtx = createMockContext(
        'GET',
        'http://localhost/api/cash-closings/summary?initial_base_cents=10000000',
        { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
        undefined,
        db
      );
      const summaryData = await (await onRequest(summaryCtx as any)).json();
      expect(summaryData.sales_cash_cents).toBe(0);
      expect(summaryData.credit_payments_cash_cents).toBe(0);
      expect(summaryData.expected_cash_cents).toBe(10000000);
    });

    it('GET /api/reports/net-profit consolida ingresos vigentes, CMV, mermas y caja menor en Utilidad Neta Real', async () => {
      const db = new MockD1Database();

      // Venta vigente: 2x p-1 (PVP $4.500 c/u = $9.000, costo $3.500 c/u = $7.000 -> Margen bruto $2.000)
      await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/sales',
          { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
          {
            items: [{ product_id: 'p-1', quantity: 2 }],
            payment_method: 'cash',
          },
          db
        ) as any
      );

      // Venta anulada (no debe sumar ni ingresos ni CMV)
      const voidTargetRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/sales',
          { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
          {
            items: [{ product_id: 'p-1', quantity: 1 }],
            payment_method: 'other',
          },
          db
        ) as any
      );
      const voidTarget = await voidTargetRes.json();
      await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/sales/${voidTarget.id}/void`,
          { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
          { reason: 'Anulada para prueba de P&G' },
          db
        ) as any
      );

      // Merma de 1 unidad de p-1 ($3.500 al costo = 350.000 cents)
      await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/shrinkage',
          { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
          { product_id: 'p-1', quantity: 1, reason: 'damaged' },
          db
        ) as any
      );

      // Gasto Caja Menor de $1.000 (100.000 cents)
      await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-expenses',
          { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
          { category: 'insumos_bolsas', description: 'Bolsas biodegradables', amount_cents: 100000, payment_method: 'cash' },
          db
        ) as any
      );

      const pnlRes = await onRequest(
        createMockContext(
          'GET',
          'http://localhost/api/reports/net-profit?days=30',
          { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' },
          undefined,
          db
        ) as any
      );
      expect(pnlRes.status).toBe(200);
      const pnl = await pnlRes.json();

      expect(pnl.active_sales_count).toBe(1);
      expect(pnl.voided_sales_count).toBe(1);
      expect(pnl.revenue_cents).toBe(900000);
      expect(pnl.cogs_cents).toBe(700000);
      expect(pnl.gross_profit_cents).toBe(200000);
      expect(pnl.shrinkage_loss_cents).toBe(350000);
      expect(pnl.operating_expenses_cents).toBe(100000);
      expect(pnl.total_deductions_cents).toBe(450000);
      expect(pnl.net_profit_cents).toBe(-250000);
    });
  });

  describe('Tarea 31 — Venta a Granel y Kardex Trazable en D1', () => {
    it('crea producto fraccionable con Kardex inicial y vende peso fraccionado con redondeo a peso COP entero', async () => {
      const db = new MockD1Database();
      const adminAuth = { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' };

      const createRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/products',
          adminAuth,
          {
            name: 'Papa Criolla Fresca',
            price_cents: 400000, // $4.000 / lb
            last_cost_cents: 260000, // $2.600 / lb
            stock: 20,
            min_stock: 4,
            unit: 'libra',
            category: 'Frutas y Verduras',
            allow_fractional: true,
          },
          db
        ) as any
      );
      expect(createRes.status).toBe(201);
      const created = await createRes.json();
      expect(created.allow_fractional).toBe(true);

      // Rechaza venta fraccionada en producto NO fraccionable (p-1 tiene allow_fractional falsy y unit libra, ojo: p-1 tiene unit: 'libra' -> auto-detecta? Probemos con producto unit 'unidad')
      const unitProdRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/products',
          adminAuth,
          {
            name: 'Aceite 1L Sellado',
            price_cents: 950000,
            stock: 10,
            unit: 'unidad',
            category: 'Despensa',
            allow_fractional: false,
          },
          db
        ) as any
      );
      expect(unitProdRes.status).toBe(201);
      const unitProd = await unitProdRes.json();

      const badFracRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/sales',
          adminAuth,
          {
            items: [{ product_id: unitProd.id, quantity: 0.5 }],
            payment_method: 'cash',
          },
          db
        ) as any
      );
      expect(badFracRes.status).toBe(400);

      // Venta válida a granel: 0.75 lb de Papa Criolla ($4.000/lb = $3.000 COP)
      const bulkSaleRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/sales',
          adminAuth,
          {
            items: [{ product_id: created.id, quantity: 0.75 }],
            payment_method: 'cash',
          },
          db
        ) as any
      );
      expect(bulkSaleRes.status).toBe(201);
      const bulkSale = await bulkSaleRes.json();
      expect(bulkSale.total_cents).toBe(300000);
      expect(bulkSale.items[0].quantity).toBe(0.75);
      expect(bulkSale.items[0].subtotal_cents).toBe(300000);

      const storedProd = db.tables.products.find((p) => p.id === created.id);
      expect(storedProd.stock).toBe(19.25);

      // Anulación de la venta fraccionada reintegra exactamente 0.75 lb y registra 'sale_void'
      const voidRes = await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/sales/${bulkSale.id}/void`,
          adminAuth,
          { reason: 'Cliente cambió por yuca' },
          db
        ) as any
      );
      expect(voidRes.status).toBe(200);
      expect(storedProd.stock).toBe(20);

      // Merma fraccionada de 0.5 lb y reversión
      const shkRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/shrinkage',
          adminAuth,
          {
            product_id: created.id,
            quantity: 0.5,
            reason: 'damaged',
            notes: 'Papa machacada en bulto',
          },
          db
        ) as any
      );
      expect(shkRes.status).toBe(201);
      const shkBody = await shkRes.json();
      expect(shkBody.quantity).toBe(0.5);
      expect(shkBody.total_cost_loss_cents).toBe(130000);
      expect(storedProd.stock).toBe(19.5);

      const revRes = await onRequest(
        createMockContext(
          'DELETE',
          `http://localhost/api/shrinkage/${shkBody.id}`,
          adminAuth,
          undefined,
          db
        ) as any
      );
      expect(revRes.status).toBe(200);
      expect(storedProd.stock).toBe(20);

      // Consulta de Kardex completo
      const kdxRes = await onRequest(
        createMockContext(
          'GET',
          `http://localhost/api/products/${created.id}/kardex`,
          adminAuth,
          undefined,
          db
        ) as any
      );
      expect(kdxRes.status).toBe(200);
      const kdxData = await kdxRes.json();
      const types = kdxData.entries.map((e: any) => e.movement_type);
      expect(types).toContain('initial');
      expect(types).toContain('sale');
      expect(types).toContain('sale_void');
      expect(types).toContain('shrinkage');
      expect(types).toContain('shrinkage_revert');
    });

    it('protege ajuste manual de Kardex con RBAC, aislamiento multi-tenant y acepta pedido público fraccionado', async () => {
      const db = new MockD1Database();
      db.tables.products[0].allow_fractional = 1;
      const adminAuth = { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' };
      const cashierAuth = { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' };

      // Producto de otra tienda no es accesible (404)
      const crossTenantRes = await onRequest(
        createMockContext(
          'GET',
          'http://localhost/api/products/p-other-store/kardex',
          adminAuth,
          undefined,
          db
        ) as any
      );
      expect(crossTenantRes.status).toBe(404);

      // Cajero no puede ajustar Kardex manualmente (403)
      const forbiddenRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/products/p-1/kardex/adjust',
          cashierAuth,
          { mode: 'add', quantity: 2.5, reason: 'Intento sin permiso' },
          db
        ) as any
      );
      expect(forbiddenRes.status).toBe(403);

      // Admin realiza ajuste de conteo físico (+2.5 lb)
      const adjRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/products/p-1/kardex/adjust',
          adminAuth,
          { mode: 'add', quantity: 2.5, reason: 'Conteo físico báscula' },
          db
        ) as any
      );
      expect(adjRes.status).toBe(200);
      const adjData = await adjRes.json();
      expect(adjData.product.stock).toBe(22.5);
      expect(adjData.entry.movement_type).toBe('adjustment');
      expect(adjData.entry.quantity_delta).toBe(2.5);

      // Recepción de orden de compra genera Kardex 'purchase'
      const orderCreate = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/orders',
          adminAuth,
          {
            supplier_id: 'supp-1',
            supplier_name: 'Distribuidora Paisa',
            items: [{ product_id: 'p-1', product_name: 'Arroz Diana 1kg', quantity: 5, unit_cost_cents: 360000 }],
          },
          db
        ) as any
      );
      expect(orderCreate.status).toBe(201);
      const createdOrder = await orderCreate.json();

      const receiveRes = await onRequest(
        createMockContext(
          'PUT',
          `http://localhost/api/orders/${createdOrder.id}`,
          adminAuth,
          { status: 'received' },
          db
        ) as any
      );
      expect(receiveRes.status).toBe(200);
      const purchaseKdx = db.tables.inventory_kardex.find(
        (k) => k.product_id === 'p-1' && k.movement_type === 'purchase'
      );
      expect(purchaseKdx).toBeDefined();
      expect(purchaseKdx.quantity_delta).toBe(5);

      // Pedido de Kiosco/Tienda vecinal acepta 0.5 lb en producto pesable
      const publicOrderRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/customer-orders',
          {},
          {
            slug: 'surtifacil',
            source: 'kiosk',
            customer_name: 'Vecina Rosa',
            delivery_type: 'pickup_counter',
            payment_method: 'cash',
            items: [{ product_id: 'p-1', quantity: 0.5 }],
          },
          db
        ) as any
      );
      expect(publicOrderRes.status).toBe(201);
      const publicOrderData = await publicOrderRes.json();
      expect(publicOrderData.order.items[0].quantity).toBe(0.5);
      expect(publicOrderData.order.subtotal_cents).toBe(225000);
    });

    it('gestiona turnos de caja con base inicial, sangrías, RBAC, aislamiento multi-tenant y cierre atómico', async () => {
      const cashierAuth = { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' };
      const adminAuth = { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' };
      const otherStoreAuth = { Authorization: 'Bearer mock:other-admin:otro@tienda.com:admin:otra-tienda' };

      // 1. Abrir turno por cajero con base $ 150.000 COP
      const openRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-shifts/open',
          cashierAuth,
          { initial_cash_cents: 15000000, shift_label: 'manana', opening_notes: 'Base sencillo' },
          db
        ) as any
      );
      expect(openRes.status).toBe(201);
      const openedShift = await openRes.json();
      expect(openedShift.shift_number).toBe(1);
      expect(openedShift.status).toBe('open');
      expect(openedShift.initial_cash_cents).toBe(15000000);

      // 2. Doble apertura rechazada con 409
      const dupOpenRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-shifts/open',
          adminAuth,
          { initial_cash_cents: 10000000, shift_label: 'tarde' },
          db
        ) as any
      );
      expect(dupOpenRes.status).toBe(409);

      // 3. Registrar venta en efectivo ($ 80.000), gasto efectivo ($ 10.000) y sangría ($ 50.000)
      db.tables.sales.push({
        id: 'sale-shift-cash-1',
        negocio_id: 'surtifacil',
        total_cents: 8000000,
        payment_method: 'cash',
        status: 'completed',
        created_at: new Date().toISOString(),
      });

      const expRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-expenses',
          cashierAuth,
          { category: 'insumos_bolsas', description: 'Bolsas turno', amount_cents: 1000000, payment_method: 'cash' },
          db
        ) as any
      );
      expect(expRes.status).toBe(201);

      const withRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-withdrawals',
          cashierAuth,
          { amount_cents: 5000000, destination: 'caja_fuerte', reason: 'Resguardo billetes altos', received_by: 'Caja fuerte' },
          db
        ) as any
      );
      expect(withRes.status).toBe(201);
      const createdWithdrawal = await withRes.json();
      expect(createdWithdrawal.shift_id).toBe(openedShift.id);

      // 4. Cajero NO puede anular sangría (403)
      const delForbiddenRes = await onRequest(
        createMockContext(
          'DELETE',
          `http://localhost/api/cash-withdrawals/${createdWithdrawal.id}`,
          cashierAuth,
          null,
          db
        ) as any
      );
      expect(delForbiddenRes.status).toBe(403);

      // 5. Aislamiento multi-tenant: otra tienda no ve el turno ni la sangría
      db.tables.negocios.push({
        id: 'otra-tienda',
        slug: 'otra-tienda',
        nombre: 'Otra Tienda',
        estado: 'activo',
        plan_id: 'mensual_30d',
      });
      const otherActiveRes = await onRequest(
        createMockContext('GET', 'http://localhost/api/cash-shifts/active', otherStoreAuth, null, db) as any
      );
      expect(otherActiveRes.status).toBe(200);
      const otherActiveData = await otherActiveRes.json();
      expect(otherActiveData.active_shift).toBeNull();
      expect(otherActiveData.withdrawals).toHaveLength(0);

      // 6. Summary en SurtiFácil: 150.000 + 80.000 - 10.000 - 50.000 = 170.000 COP (17000000 cents)
      const summaryRes = await onRequest(
        createMockContext(
          'GET',
          'http://localhost/api/cash-closings/summary?initial_base_cents=10000000',
          adminAuth,
          null,
          db
        ) as any
      );
      expect(summaryRes.status).toBe(200);
      const summaryData = await summaryRes.json();
      expect(summaryData.initial_cash_cents).toBe(15000000);
      expect(summaryData.expenses_cash_cents).toBe(1000000);
      expect(summaryData.withdrawals_cash_cents).toBe(5000000);
      expect(summaryData.expected_cash_cents).toBe(17000000);
      expect(summaryData.active_shift?.id).toBe(openedShift.id);

      // 7. Cierre atómico con $ 170.000 contados (Cuadrado) cierra también el turno en cash_shifts
      const closeRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-closings',
          adminAuth,
          {
            initial_cash_cents: 99999, // El servidor debe usar la base autoritativa del turno (15000000)
            breakdown: { bills: { '100000': 1, '50000': 1, '20000': 1 }, coins: {} },
            notes: 'Cierre turno mañana cuadrado',
          },
          db
        ) as any
      );
      expect(closeRes.status).toBe(201);
      const closeData = await closeRes.json();
      expect(closeData.initial_cash_cents).toBe(15000000);
      expect(closeData.withdrawals_cash_cents).toBe(5000000);
      expect(closeData.expected_cash_cents).toBe(17000000);
      expect(closeData.status).toBe('balanced');
      expect(closeData.shift_id).toBe(openedShift.id);
      expect(closeData.opened_by_name).toBe('Cajero Test');

      // 8. Admin no puede anular sangría de un turno ya cerrado (409)
      const delClosedRes = await onRequest(
        createMockContext(
          'DELETE',
          `http://localhost/api/cash-withdrawals/${createdWithdrawal.id}`,
          adminAuth,
          null,
          db
        ) as any
      );
      expect(delClosedRes.status).toBe(409);

      // 9. Historial de turnos refleja estado cerrado y total de sangrías
      const shiftsListRes = await onRequest(
        createMockContext('GET', 'http://localhost/api/cash-shifts', adminAuth, null, db) as any
      );
      expect(shiftsListRes.status).toBe(200);
      const shiftsList = await shiftsListRes.json();
      expect(shiftsList).toHaveLength(1);
      expect(shiftsList[0].status).toBe('closed');
      expect(shiftsList[0].withdrawals_count).toBe(1);
      expect(shiftsList[0].withdrawals_total_cents).toBe(5000000);
    });

    it('gestiona cuentas por pagar a proveedores con abonos atómicos, RBAC, arqueo sin contaminar P&G y aislamiento multi-tenant', async () => {
      const cashierAuth = { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' };
      const adminAuth = { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' };
      const otherStoreAuth = { Authorization: 'Bearer mock:other-admin:otro@tienda.com:admin:otra-tienda' };

      // 1. Cajero no puede acceder a Cuentas por Pagar (403)
      const cashierForbidden = await onRequest(
        createMockContext('GET', 'http://localhost/api/supplier-payables', cashierAuth, null, db) as any
      );
      expect(cashierForbidden.status).toBe(403);

      // 2. Admin crea factura a crédito de $ 200.000 COP para 'supp-1'
      const todayIso = new Date().toISOString().slice(0, 10);
      const dueDateObj = new Date();
      dueDateObj.setDate(dueDateObj.getDate() + 15);
      const dueIso = dueDateObj.toISOString().slice(0, 10);

      const createRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/supplier-payables',
          adminAuth,
          {
            supplier_id: 'supp-1',
            invoice_number: 'FAC-DIST-901',
            total_cents: 20000000,
            issue_date: todayIso,
            due_date: dueIso,
            notes: 'Pedido abarrotes a 15 días',
          },
          db
        ) as any
      );
      expect(createRes.status).toBe(201);
      const createdPayable = await createRes.json();
      expect(createdPayable.status).toBe('pending');
      expect(createdPayable.balance_cents).toBe(20000000);

      // 3. Abono parcial por transferencia ($ 50.000) -> status 'partial', no afecta arqueo efectivo
      const transferPayRes = await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/supplier-payables/${createdPayable.id}/payments`,
          adminAuth,
          { amount_cents: 5000000, payment_method: 'transfer', reference: 'NEQ-123' },
          db
        ) as any
      );
      expect(transferPayRes.status).toBe(201);
      const transferData = await transferPayRes.json();
      expect(transferData.payable.status).toBe('partial');
      expect(transferData.payable.balance_cents).toBe(15000000);

      // 4. Rechaza sobre-abono ($ 160.000 > $ 150.000) con 400
      const overPayRes = await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/supplier-payables/${createdPayable.id}/payments`,
          adminAuth,
          { amount_cents: 16000000, payment_method: 'cash' },
          db
        ) as any
      );
      expect(overPayRes.status).toBe(400);

      // 5. Abono restante en efectivo de caja ($ 150.000) -> status 'paid'
      const cashPayRes = await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/supplier-payables/${createdPayable.id}/payments`,
          adminAuth,
          { amount_cents: 15000000, payment_method: 'cash', reference: 'RC-09' },
          db
        ) as any
      );
      expect(cashPayRes.status).toBe(201);
      const cashData = await cashPayRes.json();
      expect(cashData.payable.status).toBe('paid');
      expect(cashData.payable.balance_cents).toBe(0);
      const cashPaymentId = cashData.payment.id;

      // 6. Intento de abonar factura ya pagada -> 409
      const paidPayRes = await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/supplier-payables/${createdPayable.id}/payments`,
          adminAuth,
          { amount_cents: 100000, payment_method: 'cash' },
          db
        ) as any
      );
      expect(paidPayRes.status).toBe(409);

      // 7. Arqueo descuenta $ 150.000 del efectivo de caja sin contaminar P&G (net-profit)
      const summaryRes = await onRequest(
        createMockContext(
          'GET',
          'http://localhost/api/cash-closings/summary?initial_base_cents=20000000',
          adminAuth,
          null,
          db
        ) as any
      );
      expect(summaryRes.status).toBe(200);
      const summaryData = await summaryRes.json();
      expect(summaryData.supplier_payments_cash_cents).toBe(15000000);
      expect(summaryData.expected_cash_cents).toBe(5000000);

      const netProfitRes = await onRequest(
        createMockContext('GET', 'http://localhost/api/reports/net-profit?days=30', adminAuth, null, db) as any
      );
      expect(netProfitRes.status).toBe(200);
      const netProfit = await netProfitRes.json();
      expect(netProfit.operating_expenses_cents).toBe(0);

      // 8. Aislamiento multi-tenant: otra tienda ve 0 facturas y recibe 404 al consultar la de surtifacil
      db.tables.negocios.push({
        id: 'otra-tienda',
        slug: 'otra-tienda',
        nombre: 'Otra Tienda',
        estado: 'activo',
        plan_id: 'mensual_30d',
      });
      const otherListRes = await onRequest(
        createMockContext('GET', 'http://localhost/api/supplier-payables', otherStoreAuth, null, db) as any
      );
      expect(otherListRes.status).toBe(200);
      expect(await otherListRes.json()).toHaveLength(0);

      const otherDetailRes = await onRequest(
        createMockContext(
          'GET',
          `http://localhost/api/supplier-payables/${createdPayable.id}`,
          otherStoreAuth,
          null,
          db
        ) as any
      );
      expect(otherDetailRes.status).toBe(404);

      // 9. Al cerrar caja ya no permite anular el abono en efectivo de ese turno (409)
      const closeRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-closings',
          adminAuth,
          { initial_cash_cents: 20000000, breakdown: { bills: { '50000': 1 }, coins: {} } },
          db
        ) as any
      );
      expect(closeRes.status).toBe(201);
      const closeData = await closeRes.json();
      expect(closeData.supplier_payments_cash_cents).toBe(15000000);

      const revertClosedRes = await onRequest(
        createMockContext(
          'DELETE',
          `http://localhost/api/supplier-payables/${createdPayable.id}/payments/${cashPaymentId}`,
          adminAuth,
          null,
          db
        ) as any
      );
      expect(revertClosedRes.status).toBe(409);
    });
  });

  describe('10. Gestión de Domicilios, Repartidores y Liquidación (/api/delivery-drivers, /deliveries, /delivery-settlements)', () => {
    it('permite crear repartidor (RBAC 403 cajero), asignar con vueltas, facturar al entregar, liquidar con impacto en arqueo y aislar multi-tenant', async () => {
      const cashierAuth = { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' };
      const adminAuth = { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' };
      const otherStoreAuth = { Authorization: 'Bearer mock:other-admin:otro@tienda.com:admin:otra-tienda' };
      db.tables.negocios[0].costo_domicilio_cents = 350000; // $ 3.500 COP

      // 1. Rol Cajero NO puede crear repartidores (403)
      const cashierCreateDrv = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/delivery-drivers',
          cashierAuth,
          { name: 'Repartidor No Autorizado', vehicle_type: 'moto' },
          db
        ) as any
      );
      expect(cashierCreateDrv.status).toBe(403);

      // 2. Admin crea repartidor válido
      const adminCreateDrv = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/delivery-drivers',
          adminAuth,
          { name: 'Julián Restrepo', phone: '3007778899', vehicle_type: 'moto', plate_or_ref: 'KLM-45E' },
          db
        ) as any
      );
      expect(adminCreateDrv.status).toBe(201);
      const driver = await adminCreateDrv.json();
      expect(driver.id).toBeTruthy();

      // 3. Cliente crea pedido a domicilio en efectivo pagando con billete de $ 50.000
      const orderCreateRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/customer-orders',
          {},
          {
            slug: 'surtifacil',
            source: 'web',
            customer_name: 'Doña Gloria',
            customer_phone: '3001112233',
            delivery_type: 'delivery',
            delivery_address: 'Calle 52 # 48-15',
            delivery_neighborhood: 'Centro',
            payment_method: 'cash',
            cash_tendered_cents: 5000000,
            items: [{ product_id: 'p-1', quantity: 2 }], // 2 * 450000 = 900000 + 350000 envío = 1250000
          },
          db
        ) as any
      );
      expect(orderCreateRes.status).toBe(201);
      const orderJson = await orderCreateRes.json();
      const order = orderJson.order;
      expect(order.total_cents).toBe(1250000);
      expect(order.cash_tendered_cents).toBe(5000000);
      expect(order.change_float_cents).toBe(3750000); // 50.000 - 12.500 = 37.500

      // 4. Cajero asigna el pedido al repartidor y verifica rastreo público
      const assignRes = await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/deliveries/${order.id}/assign`,
          cashierAuth,
          {
            driver_id: driver.id,
            cash_tendered_cents: 5000000,
            delivery_notes: 'Timbrar en portería',
          },
          db
        ) as any
      );
      expect(assignRes.status).toBe(200);
      const assigned = await assignRes.json();
      expect(assigned.delivery_status).toBe('out_for_delivery');
      expect(assigned.driver_name).toBe('Julián Restrepo');
      expect(assigned.change_float_cents).toBe(3750000);

      const trackRes = await onRequest(
        createMockContext(
          'GET',
          `http://localhost/api/customer-orders/track/${order.tracking_token}`,
          {},
          null,
          db
        ) as any
      );
      expect(trackRes.status).toBe(200);
      const trackData = await trackRes.json();
      expect(trackData.order.driver_name).toBe('Julián Restrepo');
      expect(trackData.order.driver_vehicle_type).toBe('moto');
      expect(trackData.order.change_float_cents).toBe(3750000);

      // 5. Marcar pedido como entregado -> crea venta atómica, descuenta stock y registra Kardex
      const stockBefore = db.tables.products.find((p) => p.id === 'p-1')!.stock;
      const deliveredRes = await onRequest(
        createMockContext(
          'PUT',
          `http://localhost/api/deliveries/${order.id}/status`,
          cashierAuth,
          { delivery_status: 'delivered' },
          db
        ) as any
      );
      expect(deliveredRes.status).toBe(200);
      const delivered = await deliveredRes.json();
      expect(delivered.delivery_status).toBe('delivered');
      expect(delivered.status).toBe('completed');
      expect(delivered.sale_id).toBeTruthy();

      const stockAfter = db.tables.products.find((p) => p.id === 'p-1')!.stock;
      expect(stockAfter).toBe(stockBefore - 2);
      expect(db.tables.sales.length).toBeGreaterThanOrEqual(1);
      expect(db.tables.inventory_kardex.some((k) => k.reference_id === delivered.sale_id)).toBe(true);

      // 6. Preview y liquidación con pago de domicilio ($ 3.500) descontado de caja
      const previewRes = await onRequest(
        createMockContext(
          'GET',
          `http://localhost/api/delivery-settlements/preview?driver_id=${driver.id}`,
          cashierAuth,
          null,
          db
        ) as any
      );
      expect(previewRes.status).toBe(200);
      const preview = await previewRes.json();
      expect(preview.summary.delivered_count).toBe(1);
      expect(preview.summary.expected_gross_cash_cents).toBe(5000000); // 12.500 + 37.500 = 50.000

      const settleRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/delivery-settlements',
          cashierAuth,
          {
            driver_id: driver.id,
            order_ids: [order.id],
            driver_payout_cents: 350000,
            payout_source: 'cash_drawer',
            received_cash_cents: 4650000,
            notes: 'Corte turno mañana',
          },
          db
        ) as any
      );
      expect(settleRes.status).toBe(201);
      const settlement = await settleRes.json();
      expect(settlement.status).toBe('balanced');
      expect(settlement.expected_net_return_cents).toBe(4650000);

      // 7. Cajero NO puede revertir liquidaciones (403)
      const cashierRevertRes = await onRequest(
        createMockContext(
          'DELETE',
          `http://localhost/api/delivery-settlements/${settlement.id}`,
          cashierAuth,
          null,
          db
        ) as any
      );
      expect(cashierRevertRes.status).toBe(403);

      // 8. Arqueo refleja el descuento de pago domiciliario (-$ 3.500)
      const summaryRes = await onRequest(
        createMockContext('GET', 'http://localhost/api/cash-closings/summary', adminAuth, null, db) as any
      );
      expect(summaryRes.status).toBe(200);
      const cashSummary = await summaryRes.json();
      expect(cashSummary.delivery_payouts_cash_cents).toBe(350000);
      expect(cashSummary.delivery_payouts_cash_count).toBe(1);

      // 9. Aislamiento multi-tenant: otra tienda recibe 404 al intentar asignar pedido de surtifacil
      db.tables.negocios.push({
        id: 'otra-tienda',
        slug: 'otra-tienda',
        nombre: 'Otra Tienda',
        estado: 'activo',
        plan_id: 'mensual_30d',
      });
      const otherAssignRes = await onRequest(
        createMockContext(
          'POST',
          `http://localhost/api/deliveries/${order.id}/assign`,
          otherStoreAuth,
          { driver_id: driver.id },
          db
        ) as any
      );
      expect(otherAssignRes.status).toBe(404);

      // 10. Cerrar caja bloquea con 409 la reversión de liquidación pagada en efectivo
      const closeRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/cash-closings',
          adminAuth,
          { initial_cash_cents: 10000000, breakdown: { bills: { '50000': 2 }, coins: {} } },
          db
        ) as any
      );
      expect(closeRes.status).toBe(201);
      const closeData = await closeRes.json();
      expect(closeData.delivery_payouts_cash_cents).toBe(350000);

      const revertClosedRes = await onRequest(
        createMockContext(
          'DELETE',
          `http://localhost/api/delivery-settlements/${settlement.id}`,
          adminAuth,
          null,
          db
        ) as any
      );
      expect(revertClosedRes.status).toBe(409);
    });
  });

  describe('POST /api/products/bulk-import (Tarea 36)', () => {
    const adminAuth = { Authorization: 'Bearer mock:admin-1:admin@surtifacil.com:admin' };
    const cashierAuth = { Authorization: 'Bearer mock:cashier-1:cajero@surtifacil.com:cashier' };

    it('crea y actualiza productos en lote con Kardex, modo solo precios, aislamiento multi-tenant y RBAC', async () => {
      const db = new MockD1Database();

      // 1. Cajero recibe 403 al intentar importar catálogo en lote
      const cashierRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/products/bulk-import',
          cashierAuth,
          { items: [{ name: 'Yuca', price_pesos: 2500, stock: 5 }] },
          db
        ) as any
      );
      expect(cashierRes.status).toBe(403);

      // 2. Admin importa: actualiza Arroz Diana por barcode y crea Yuca Fresca a granel + 1 fila inválida omitida
      const importRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/products/bulk-import',
          adminAuth,
          {
            update_mode: 'upsert',
            stock_mode: 'add',
            source: 'csv',
            skip_invalid: true,
            items: [
              {
                name: 'Arroz Diana 1kg',
                barcode: '7701234567890',
                price_pesos: 4900,
                cost_pesos: 3700,
                stock: 5,
                unit: 'libra',
              },
              {
                name: 'Yuca Fresca Llanera',
                category: 'Frutas y Verduras',
                price_pesos: 2400,
                cost_pesos: 1500,
                stock: 12.5,
                unit: 'kilo',
                allow_fractional: true,
              },
              {
                name: 'Fila Inválida Sin Precio',
                price_pesos: 0,
                stock: 4,
              },
            ],
          },
          db
        ) as any
      );

      expect(importRes.status).toBe(200);
      const importData = await importRes.json();
      expect(importData.created_count).toBe(1);
      expect(importData.updated_count).toBe(1);
      expect(importData.error_count).toBe(1);
      expect(importData.price_changes_count).toBe(1);
      expect(importData.kardex_entries_count).toBe(2);

      const arroz = db.tables.products.find((p) => p.id === 'p-1');
      expect(arroz?.price_cents).toBe(490000);
      expect(arroz?.stock).toBe(25);

      const yuca = db.tables.products.find((p) => p.name === 'Yuca Fresca Llanera' && p.negocio_id === 'surtifacil');
      expect(yuca).toBeDefined();
      expect(yuca?.stock).toBe(12.5);
      expect(yuca?.allow_fractional).toBe(1);

      // Producto de otra tienda permanece intacto
      const otherProd = db.tables.products.find((p) => p.id === 'p-other-store');
      expect(otherProd?.price_cents).toBe(999900);

      // Kardex registró 1 alta inicial y 1 ajuste
      expect(db.tables.inventory_kardex).toHaveLength(2);

      // 3. Modo solo precios conserva stock actual y aplica ajuste +10%
      const pricesOnlyRes = await onRequest(
        createMockContext(
          'POST',
          'http://localhost/api/products/bulk-import',
          adminAuth,
          {
            update_mode: 'prices_only',
            price_adjustment_percent: 10,
            items: [
              { name: 'Arroz Diana 1kg', price_pesos: 5000, stock: 999 },
              { name: 'No Existe', price_pesos: 1000, stock: 5 },
            ],
          },
          db
        ) as any
      );
      expect(pricesOnlyRes.status).toBe(200);
      const pricesOnlyData = await pricesOnlyRes.json();
      expect(pricesOnlyData.updated_count).toBe(1);
      expect(pricesOnlyData.skipped_count).toBe(1);
      expect(arroz?.price_cents).toBe(550000);
      expect(arroz?.stock).toBe(25);
    });
  });
});
