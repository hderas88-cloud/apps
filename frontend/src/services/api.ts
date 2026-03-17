import axios from 'axios';
import Constants from 'expo-constants';
import {
  Category,
  Product,
  Customer,
  Supplier,
  Sale,
  Invoice,
  Purchase,
  ExpenseCategory,
  Expense,
  InventoryMovement,
  Settings,
  DashboardStats,
  CartItem,
  PaymentMethod,
  InvoiceStatus,
  PurchaseItem,
  PurchasePaymentStatus,
} from '../types';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Categories
export const getCategories = () => api.get<Category[]>('/categories').then(res => res.data);
export const createCategory = (data: Omit<Category, 'id' | 'created_at'>) =>
  api.post<Category>('/categories', data).then(res => res.data);
export const updateCategory = (id: string, data: Partial<Category>) =>
  api.put<Category>(`/categories/${id}`, data).then(res => res.data);
export const deleteCategory = (id: string) => api.delete(`/categories/${id}`);

// Products
export const getProducts = (params?: {
  category_id?: string;
  search?: string;
  low_stock?: boolean;
  active_only?: boolean;
}) => api.get<Product[]>('/products', { params }).then(res => res.data);

export const getProduct = (id: string) => api.get<Product>(`/products/${id}`).then(res => res.data);
export const getProductByBarcode = (barcode: string) =>
  api.get<Product>(`/products/barcode/${barcode}`).then(res => res.data);
export const createProduct = (data: Omit<Product, 'id' | 'created_at' | 'updated_at'>) =>
  api.post<Product>('/products', data).then(res => res.data);
export const updateProduct = (id: string, data: Partial<Product>) =>
  api.put<Product>(`/products/${id}`, data).then(res => res.data);
export const deleteProduct = (id: string) => api.delete(`/products/${id}`);
export const adjustStock = (id: string, quantity: number, notes?: string) =>
  api.post(`/products/${id}/adjust-stock`, null, { params: { quantity, notes } });

// Customers
export const getCustomers = (search?: string) =>
  api.get<Customer[]>('/customers', { params: { search } }).then(res => res.data);
export const getCustomer = (id: string) => api.get<Customer>(`/customers/${id}`).then(res => res.data);
export const createCustomer = (data: Omit<Customer, 'id' | 'created_at' | 'total_purchases' | 'purchase_count'>) =>
  api.post<Customer>('/customers', data).then(res => res.data);
export const updateCustomer = (id: string, data: Partial<Customer>) =>
  api.put<Customer>(`/customers/${id}`, data).then(res => res.data);
export const deleteCustomer = (id: string) => api.delete(`/customers/${id}`);

// Suppliers
export const getSuppliers = (search?: string) =>
  api.get<Supplier[]>('/suppliers', { params: { search } }).then(res => res.data);
export const createSupplier = (data: Omit<Supplier, 'id' | 'created_at' | 'total_purchases'>) =>
  api.post<Supplier>('/suppliers', data).then(res => res.data);
export const updateSupplier = (id: string, data: Partial<Supplier>) =>
  api.put<Supplier>(`/suppliers/${id}`, data).then(res => res.data);
export const deleteSupplier = (id: string) => api.delete(`/suppliers/${id}`);

// Sales
export const getSales = (params?: { start_date?: string; end_date?: string; customer_id?: string }) =>
  api.get<Sale[]>('/sales', { params }).then(res => res.data);
export const getSale = (id: string) => api.get<Sale>(`/sales/${id}`).then(res => res.data);
export const createSale = (data: {
  items: CartItem[];
  customer_id?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  notes?: string;
}) => api.post<Sale>('/sales', data).then(res => res.data);

// Invoices
export const getInvoices = (params?: { status?: InvoiceStatus; customer_id?: string }) =>
  api.get<Invoice[]>('/invoices', { params }).then(res => res.data);
export const getInvoice = (id: string) => api.get<Invoice>(`/invoices/${id}`).then(res => res.data);
export const createInvoice = (data: Omit<Invoice, 'id' | 'invoice_number' | 'created_at' | 'paid_at'>) =>
  api.post<Invoice>('/invoices', data).then(res => res.data);
export const payInvoice = (id: string, payment_method: PaymentMethod) =>
  api.put(`/invoices/${id}/pay`, null, { params: { payment_method } });
export const cancelInvoice = (id: string) => api.delete(`/invoices/${id}`);

// Purchases
export const getPurchases = (params?: { supplier_id?: string; payment_status?: PurchasePaymentStatus }) =>
  api.get<Purchase[]>('/purchases', { params }).then(res => res.data);
export const getPurchase = (id: string) => api.get<Purchase>(`/purchases/${id}`).then(res => res.data);
export const createPurchase = (data: {
  supplier_id: string;
  items: PurchaseItem[];
  subtotal: number;
  tax_amount: number;
  total: number;
  payment_status?: PurchasePaymentStatus;
  payment_method?: PaymentMethod;
  notes?: string;
}) => api.post<Purchase>('/purchases', data).then(res => res.data);
export const payPurchase = (id: string, payment_method: PaymentMethod) =>
  api.put(`/purchases/${id}/pay`, null, { params: { payment_method } });
export const deletePurchase = (id: string) => api.delete(`/purchases/${id}`);

// Expense Categories
export const getExpenseCategories = () => api.get<ExpenseCategory[]>('/expense-categories').then(res => res.data);
export const createExpenseCategory = (data: Omit<ExpenseCategory, 'id'>) =>
  api.post<ExpenseCategory>('/expense-categories', data).then(res => res.data);
export const updateExpenseCategory = (id: string, data: Omit<ExpenseCategory, 'id'>) =>
  api.put<ExpenseCategory>(`/expense-categories/${id}`, data).then(res => res.data);
export const deleteExpenseCategory = (id: string) => api.delete(`/expense-categories/${id}`);

// Expenses
export const getExpenses = (params?: { category_id?: string; start_date?: string; end_date?: string }) =>
  api.get<Expense[]>('/expenses', { params }).then(res => res.data);
export const createExpense = (data: Omit<Expense, 'id' | 'created_at' | 'category_name'>) =>
  api.post<Expense>('/expenses', data).then(res => res.data);
export const deleteExpense = (id: string) => api.delete(`/expenses/${id}`);

// Inventory Movements
export const getInventoryMovements = (product_id?: string, limit?: number) =>
  api.get<InventoryMovement[]>('/inventory-movements', { params: { product_id, limit } }).then(res => res.data);

// Inventory Count
export const getInventoryCounts = () => api.get('/inventory-counts').then(res => res.data);
export const createInventoryCount = (data: {
  items: { product_id: string; product_name: string; system_stock: number; counted_stock: number; difference: number; notes?: string }[];
  counted_by?: string;
  apply_adjustments?: boolean;
}) => api.post('/inventory-counts', data).then(res => res.data);
export const countSingleProduct = (product_id: string, counted_stock: number, notes?: string) =>
  api.post('/inventory-counts/single', null, { params: { product_id, counted_stock, notes } }).then(res => res.data);

// SKU Generation
export const generateSku = () => api.get<{ sku: string }>('/generate-sku').then(res => res.data);

// Settings
export const getSettings = () => api.get<Settings>('/settings').then(res => res.data);
export const updateSettings = (data: Settings) => api.put<Settings>('/settings', data).then(res => res.data);

// Dashboard
export const getDashboardStats = () => api.get<DashboardStats>('/dashboard/stats').then(res => res.data);

// Reports
export const getSalesReport = (params?: { start_date?: string; end_date?: string; group_by?: string }) =>
  api.get('/reports/sales', { params }).then(res => res.data);
export const getProfitLossReport = (params?: { start_date?: string; end_date?: string }) =>
  api.get('/reports/profit-loss', { params }).then(res => res.data);
export const getInventoryReport = () => api.get('/reports/inventory').then(res => res.data);

// Seed Data
export const seedData = () => api.post('/seed-data').then(res => res.data);

export default api;
