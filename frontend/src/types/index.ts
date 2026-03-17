export type PaymentMethod = 'cash' | 'card' | 'transfer';
export type InvoiceStatus = 'pending' | 'paid' | 'cancelled' | 'partial';
export type PurchasePaymentStatus = 'pending' | 'paid' | 'partial';
export type MovementType = 'in' | 'out' | 'adjustment' | 'sale' | 'purchase';

export interface Category {
  id: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category_id?: string;
  description?: string;
  price: number;
  cost: number;
  stock: number;
  min_stock: number;
  image?: string | null;
  barcode?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  created_at: string;
  total_purchases: number;
  purchase_count: number;
}

export interface Supplier {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  contact_person?: string;
  notes?: string;
  created_at: string;
  total_purchases: number;
}

export interface CartItem {
  product_id: string;
  product_name: string;
  quantity: number;
  price: number;
  cost: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  invoice_number: string;
  items: CartItem[];
  customer_id?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  notes?: string;
  created_at: string;
  status: InvoiceStatus;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  customer_id?: string;
  customer_name?: string;
  items: CartItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  discount: number;
  total: number;
  payment_method?: PaymentMethod;
  status: InvoiceStatus;
  due_date?: string;
  notes?: string;
  created_at: string;
  paid_at?: string;
}

export interface PurchaseItem {
  product_id: string;
  product_name: string;
  quantity: number;
  cost: number;
  subtotal: number;
}

export interface Purchase {
  id: string;
  purchase_number: string;
  supplier_id: string;
  supplier_name?: string;
  items: PurchaseItem[];
  subtotal: number;
  tax_amount: number;
  total: number;
  payment_status: PurchasePaymentStatus;
  payment_method?: PaymentMethod;
  notes?: string;
  created_at: string;
  paid_at?: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  color?: string;
}

export interface Expense {
  id: string;
  category_id: string;
  category_name?: string;
  amount: number;
  description: string;
  date: string;
  created_at: string;
}

export interface InventoryMovement {
  id: string;
  product_id: string;
  product_name: string;
  movement_type: MovementType;
  quantity: number;
  reference_id?: string;
  notes?: string;
  created_at: string;
}

export interface Settings {
  id: string;
  business_name: string;
  currency: string;
  tax_rate: number;
  address?: string;
  phone?: string;
  email?: string;
  logo?: string | null;
  receipt_message?: string;
  auto_sku?: boolean;
  sku_prefix?: string;
}

export interface InventoryCountItem {
  product_id: string;
  product_name: string;
  system_stock: number;
  counted_stock: number;
  difference: number;
  notes?: string;
}

export interface InventoryCount {
  id: string;
  items: InventoryCountItem[];
  counted_by?: string;
  status: string;
  created_at: string;
}

export interface DashboardStats {
  today_sales: number;
  today_sales_count: number;
  monthly_sales: number;
  monthly_sales_count: number;
  monthly_profit: number;
  monthly_expenses: number;
  low_stock_count: number;
  low_stock_products: { id: string; name: string; stock: number; min_stock: number }[];
  total_products: number;
}
