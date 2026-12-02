export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  order: number;
  is_active: boolean;
  products_count?: number;
  total_products_count?: number;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  order: number;
  is_active: boolean;
  products_count?: number;
  total_products_count?: number;
}

export interface DeviceSeries {
  id: number;
  brand_id: number;
  category_id: number;
  name: string;
  slug: string;
  order: number;
  is_active: boolean;
  brand?: Brand;
  category?: Category;
  products_count?: number;
  total_products_count?: number;
}

export interface ProductImage {
  id: number;
  product_id?: number;
  product_unit_id?: number | null;
  url: string;
  order: number;
}

export interface PublicProductUnit {
  id: number;
  storage: string | null;
  ram: string | null;
  color: string | null;
  region_code: string | null;
  condition: "new" | "used";
  battery_health: number | null;
  cosmetic_grade: string | null;
  completeness: string | null;
  condition_notes: string | null;
  branch: "room330" | "room281";
  price: string;
  price_idr: number;
  warranty_days: number;
  images?: ProductImage[];
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  price_idr: number;
  has_price_range?: boolean;
  cost_price?: string;
  condition: "new" | "used";
  condition_summary?: "new" | "used" | "both";
  is_serialized?: boolean;
  branch: "room330" | "room281" | "both";
  stock: number;
  stock_room330?: number;
  stock_room281?: number;
  stock_status: "Tersedia" | "Stok Menipis" | "Stok Habis";
  is_featured: boolean;
  is_active: boolean;
  category_id?: number;
  brand_id?: number | null;
  device_series_id?: number | null;
  wa_message_template?: string | null;
  category?: Category;
  brand?: Brand;
  device_series?: DeviceSeries;
  images: ProductImage[];
  available_units?: PublicProductUnit[];
  wa_link: string;
  meta_title: string;
  meta_description: string;
}

export interface ProductUnit {
  id: number;
  product_id: number;
  imei_1: string | null;
  imei_2: string | null;
  serial_number: string | null;
  tac: string | null;
  storage: string | null;
  ram: string | null;
  color: string | null;
  region_code: string | null;
  condition: "new" | "used";
  battery_health: number | null;
  cosmetic_grade: string | null;
  completeness: string | null;
  icloud_status: string | null;
  condition_notes: string | null;
  cost_price: string;
  repair_cost: string;
  selling_price: string | null;
  branch: "room330" | "room281";
  status: "available" | "reserved" | "sold" | "in_service" | "returned";
  warranty_days: number;
  sold_at: string | null;
  warranty_until: string | null;
  product?: Product;
  images?: ProductImage[];
  repairs?: Array<{
    id: number;
    repair_date: string;
    cost: string;
    description: string;
  }>;
}

export interface ImeiLookupResult {
  imei: string;
  tac: string | null;
  is_valid_luhn: boolean;
  source: string;
  duplicate_active: boolean;
  active_unit: {
    id: number;
    product_name: string;
    branch: string;
    status: string;
  } | null;
  suggested: {
    brand_name: string | null;
    model_name: string | null;
    model_code: string | null;
    brand_id: number | null;
    device_series_id: number | null;
    product_id: number | null;
    storage: string | null;
    color: string | null;
    region_code: string | null;
    icloud_status: string | null;
    warranty_info: string | null;
  };
}

export interface AccountBalance {
  id: number;
  code: string;
  name: string;
  type: "asset" | "liability" | "equity" | "revenue" | "cogs" | "expense";
  subtype: string | null;
  branch: string | null;
  debit: number;
  credit: number;
  balance: number;
}

export interface Supplier {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  purchases_count?: number;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  id_number: string | null;
  photo_path?: string | null;
  photo_url?: string | null;
  address: string | null;
  notes: string | null;
  sales_count?: number;
  installment_plans_count?: number;
  service_orders_count?: number;
}

export type ServiceOrderStatus = "queued" | "in_progress" | "completed" | "picked_up" | "cancelled";
export type ServicePaymentStatus = "unpaid" | "partial" | "paid";
export type ServicePaymentMethod = "cash" | "transfer" | "linepay" | "mixed";

export interface ServicePayment {
  id: number;
  service_order_id: number;
  payment_date: string;
  amount: number | string;
  payment_method: ServicePaymentMethod;
  account_id: number;
  account?: { id: number; code: string; name: string } | null;
  notes: string | null;
  created_at?: string;
}

export interface ServiceOrder {
  id: number;
  service_number: string;
  branch: "room330" | "room281";
  customer_id: number;
  customer?: Customer | null;
  device_type: string;
  imei_or_sn: string | null;
  service_description: string;
  account_security_note: string | null;
  service_cost: number | string;
  cost_journaled_amount?: number | string;
  cost_account_id: number | null;
  cost_account?: { id: number; code: string; name: string } | null;
  service_fee: number | string;
  paid_amount: number | string;
  remaining_balance?: number;
  estimated_profit?: number;
  payment_method: ServicePaymentMethod | null;
  payment_account_id: number | null;
  payment_account?: { id: number; code: string; name: string } | null;
  status: ServiceOrderStatus;
  payment_status: ServicePaymentStatus;
  received_at: string;
  completed_at: string | null;
  picked_up_at: string | null;
  notes: string | null;
  payments?: ServicePayment[];
  created_at?: string;
  updated_at?: string;
}

export interface ServiceOrderSummary {
  active_count: number;
  unpaid_count: number;
  total_paid: number;
  total_cost: number;
  total_fee: number;
  net_profit: number;
}

export interface ActivityLogItem {
  id: number;
  user_id: number | null;
  actor_name: string;
  module: string;
  action: string;
  subject_type: string | null;
  subject_id: number | null;
  subject_label: string | null;
  branch: string | null;
  description: string;
  properties: {
    old?: Record<string, unknown>;
    new?: Record<string, unknown>;
    [key: string]: unknown;
  } | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface ActivityLogSummary {
  today_count: number;
  today_logins: number;
  total_count: number;
  retention_months: number;
}

export interface Banner {
  id: number;
  title: string | null;
  image_url: string;
  link_url: string | null;
  order: number;
  is_active: boolean;
}

export interface PaginationMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  path?: string;
  per_page: number;
  to: number | null;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  links?: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta?: PaginationMeta;
  // Root-level fields returned by Laravel LengthAwarePaginator (response()->json($paginator))
  current_page?: number;
  from?: number | null;
  last_page?: number;
  per_page?: number;
  to?: number | null;
  total?: number;
}
