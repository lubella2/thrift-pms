// Hand-written Supabase Database type.
// Regenerate with `supabase gen types typescript` once the project is linked
// for full compile-time accuracy; this covers every table used by the app.

export type UserRole = "owner" | "manager" | "cashier";
export type BranchType = "retail" | "wholesale";
export type ItemStatus = "available" | "reserved" | "sold";
export type ItemGrade = "A" | "B" | "C";
export type PaymentMethod = "cash" | "bank_transfer" | "mobile_payment";
export type SaleType = "retail" | "wholesale";
export type PackageStatus = "active" | "inactive";
export type WholesaleCompletionStatus = "in_progress" | "completed" | "cancelled";
export type ReservationStatus = "active" | "completed" | "expired" | "cancelled";
export type TransferStatus = "pending" | "completed" | "cancelled";

export interface Branch {
  id: string;
  name: string;
  type: BranchType;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  branch_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  item_code: string;
  photo_url: string | null;
  name: string;
  category_id: string;
  size: string | null;
  color: string | null;
  brand: string | null;
  grade: ItemGrade;
  purchase_cost: number;
  selling_price: number;
  branch_id: string;
  status: ItemStatus;
  low_stock_threshold: number;
  created_at: string;
  updated_at: string;
  category?: Category;
  branch?: Branch;
}

export interface Customer {
  id: string;
  name: string;
  shop_name: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Sale {
  id: string;
  receipt_number: string;
  branch_id: string;
  cashier_id: string;
  customer_id: string | null;
  sale_type: SaleType;
  payment_method: PaymentMethod;
  total_amount: number;
  is_voided: boolean;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  inventory_item_id: string;
  price_at_sale: number;
  created_at: string;
  inventory_item?: InventoryItem;
}

export interface PackageTemplate {
  id: string;
  name: string;
  price: number;
  status: PackageStatus;
  created_at: string;
  updated_at: string;
  details?: PackageTemplateDetail[];
}

export interface PackageTemplateDetail {
  id: string;
  package_template_id: string;
  category_id: string;
  allowed_qty: number;
  category?: Category;
}

export interface WholesalePackage {
  id: string;
  sale_id: string | null;
  package_template_id: string;
  customer_id: string;
  branch_id: string;
  cashier_id: string;
  total_price: number;
  completion_status: WholesaleCompletionStatus;
  created_at: string;
  completed_at: string | null;
}

export interface WholesalePackageItem {
  id: string;
  wholesale_package_id: string;
  inventory_item_id: string;
  category_id: string;
  created_at: string;
}

export interface Reservation {
  id: string;
  customer_id: string;
  branch_id: string;
  reserved_by: string;
  reservation_date: string;
  expiration_date: string;
  status: ReservationStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer?: Customer;
}

export interface Transfer {
  id: string;
  source_branch_id: string;
  destination_branch_id: string;
  transferred_by: string;
  status: TransferStatus;
  notes: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface Notification {
  id: string;
  type: string;
  message: string;
  branch_id: string | null;
  related_entity_type: string | null;
  related_entity_id: string | null;
  is_read: boolean;
  created_at: string;
}

// Loose Database type so the Supabase client stays type-checked without
// requiring the full generated schema. Table row shapes above are the
// source of truth used throughout the app code.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = any;
