import type { WholesaleTier } from '../utils/wholesalePricing';
import type { LoyaltyConfig } from '../utils/loyaltyEngine';

export type CustomerOrderSource = 'kiosk' | 'web' | 'whatsapp';

export type CustomerOrderDeliveryType = 'pickup_counter' | 'delivery';

export type CustomerOrderPaymentMethod = 'cash' | 'transfer' | 'credit';

export type CustomerOrderStatus = 'pending' | 'preparing' | 'ready_or_on_way' | 'completed' | 'cancelled';

export interface CustomerOrderItem {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price_cents: number;
  subtotal_cents: number;
  regular_unit_price_cents?: number;
  applied_wholesale_tier?: WholesaleTier | null;
  wholesale_savings_cents?: number;
  image_url?: string;
  unit?: string;
  allow_fractional?: boolean | number;
}

export interface CustomerOrder {
  id: string;
  negocio_id: string;
  order_code: string; // ej: '#K-01', '#W-05'
  source: CustomerOrderSource;
  customer_name: string;
  customer_phone?: string | null;
  delivery_type: CustomerOrderDeliveryType;
  delivery_address?: string | null;
  delivery_neighborhood?: string | null;
  payment_method: CustomerOrderPaymentMethod;
  items_json: string; // Serializado en D1
  items?: CustomerOrderItem[]; // Parseado en frontend
  subtotal_cents?: number;
  coupon_code?: string | null;
  coupon_discount_cents?: number;
  loyalty_account_id?: string | null;
  loyalty_points_redeemed?: number;
  loyalty_discount_cents?: number;
  loyalty_points_earned?: number;
  loyalty_settled?: number;
  delivery_fee_cents?: number;
  cash_tendered_cents?: number;
  change_float_cents?: number;
  driver_id?: string | null;
  driver_name?: string | null;
  driver_vehicle_type?: string | null;
  delivery_status?: 'unassigned' | 'out_for_delivery' | 'delivered' | 'failed';
  delivery_notes?: string | null;
  dispatched_at?: string | null;
  delivered_at?: string | null;
  delivery_settlement_id?: string | null;
  settled_at?: string | null;
  total_cents: number;
  status: CustomerOrderStatus;
  tracking_token?: string | null;
  sale_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateCustomerOrderInput {
  slug?: string;
  negocio_id?: string;
  customer_name: string;
  customer_phone?: string;
  delivery_type: CustomerOrderDeliveryType;
  delivery_address?: string;
  delivery_neighborhood?: string;
  payment_method: CustomerOrderPaymentMethod;
  cash_tendered_cents?: number;
  coupon_code?: string;
  loyalty_points_redeemed?: number;
  items: Array<{
    product_id: string;
    product_name?: string;
    quantity: number;
    unit_price_cents?: number;
    image_url?: string;
    unit?: string;
  }>;
  source: CustomerOrderSource;
}

export interface PublicStoreData {
  id: string;
  slug: string;
  nombre: string;
  barrio?: string;
  ciudad?: string;
  telefono_whatsapp?: string;
  direccion?: string;
  horario?: string;
  logo_url?: string;
  estado: string;
  costo_domicilio_cents: number;
  datos_pago_offline?: string;
  config: {
    slogan?: string;
    permite_domicilio?: boolean;
    permite_retiro?: boolean;
    allow_kiosk?: boolean;
    allow_whatsapp?: boolean;
    loyalty?: LoyaltyConfig;
    [key: string]: unknown;
  };
  loyalty_config?: LoyaltyConfig;
  products: Array<{
    id: string;
    name: string;
    price_cents: number;
    stock: number;
    unit: string;
    category?: string;
    image_url?: string;
    barcode?: string;
    visible_kiosco: number;
    visible_tienda: number;
    en_oferta: number;
    precio_oferta_cents?: number | null;
    wholesale_tiers?: WholesaleTier[];
    wholesale_tiers_json?: string | null;
    allow_fractional?: boolean | number;
  }>;
  combos: Array<{
    id: string;
    name: string;
    description?: string;
    price_cents: number;
    items_json: string;
    image_url?: string;
    visible_kiosco: number;
    visible_tienda: number;
  }>;
}

