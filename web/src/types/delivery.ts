import type { CustomerOrder } from './customerOrder';
import type {
  DeliveryDriver,
  DeliveryOrderStage,
  DeliveryPayoutSource,
  DeliverySettlement,
  DeliverySettlementStatus,
  DeliveryVehicleType,
  DriverUnsettledSummary,
} from '../utils/deliveryAccounting';

export type {
  DeliveryDriver,
  DeliveryOrderStage,
  DeliveryPayoutSource,
  DeliverySettlement,
  DeliverySettlementStatus,
  DeliveryVehicleType,
  DriverUnsettledSummary,
};

export interface DeliveryBoardSummary {
  unassigned_count: number;
  out_for_delivery_count: number;
  delivered_unsettled_count: number;
  failed_unsettled_count: number;
  settled_count: number;
  cash_in_street_cents: number;
  float_in_street_cents: number;
  total_unsettled_cash_cents: number;
  drivers_active_count: number;
}

export interface DeliveryBoardData {
  orders: CustomerOrder[];
  drivers: DeliveryDriver[];
  settlements: DeliverySettlement[];
  summary: DeliveryBoardSummary;
}

export interface CreateDeliveryDriverInput {
  name: string;
  phone?: string;
  vehicle_type: DeliveryVehicleType;
  plate_or_ref?: string;
  notes?: string;
}

export interface UpdateDeliveryDriverInput {
  name?: string;
  phone?: string | null;
  vehicle_type?: DeliveryVehicleType;
  plate_or_ref?: string | null;
  notes?: string | null;
  active?: boolean | number;
}

export interface AssignDeliveryInput {
  driver_id: string;
  cash_tendered_cents?: number;
  change_float_cents?: number;
  delivery_notes?: string;
}

export interface DriverSettlementPreview {
  driver: DeliveryDriver;
  summary: DriverUnsettledSummary;
  orders: CustomerOrder[];
}

export interface CreateDriverSettlementInput {
  driver_id: string;
  order_ids?: string[];
  driver_payout_cents?: number;
  payout_source?: DeliveryPayoutSource;
  received_cash_cents: number;
  notes?: string;
}
