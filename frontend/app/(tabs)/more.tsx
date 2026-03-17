import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Image,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  getSettings,
  updateSettings,
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getExpenseCategories,
  createExpenseCategory,
  updateExpenseCategory,
  deleteExpenseCategory,
  getExpenses,
  createExpense,
  deleteExpense,
  getProducts,
  createPurchase,
  getPurchases,
  payPurchase,
  getInvoices,
  payInvoice,
  cancelInvoice,
  getSales,
  getSale,
  getPurchase,
} from '../../src/services/api';
import { Settings, Customer, Supplier, Category, ExpenseCategory, Expense, Product, Purchase, Invoice, PaymentMethod, PurchasePaymentStatus, Sale } from '../../src/types';
import { formatCurrency, formatDate, formatDateTime } from '../../src/utils/formatters';
import { useAuth, UserRole } from '../../src/context/AuthContext';
import api from '../../src/services/api';

type ModalType = 'customers' | 'suppliers' | 'categories' | 'expenses' | 'settings' | 'purchases' | 'invoices' | 'users' | 'expense-categories' | null;

interface AppUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  is_active: boolean;
}

export default function More() {
  const { user, logout, hasPermission } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  // Purchase form
  const [purchaseForm, setPurchaseForm] = useState<{
    supplier_id: string;
    items: { product_id: string; product_name: string; quantity: string; cost: string }[];
    notes: string;
    payment_status: PurchasePaymentStatus;
  }>({ supplier_id: '', items: [], notes: '', payment_status: 'pending' });
  const [showAddPurchaseItem, setShowAddPurchaseItem] = useState(false);
  const [newPurchaseItem, setNewPurchaseItem] = useState({ product_id: '', quantity: '', cost: '' });

  // Forms
  const [customerForm, setCustomerForm] = useState({ name: '', email: '', phone: '', address: '' });
  const [supplierForm, setSupplierForm] = useState({ name: '', email: '', phone: '', contact_person: '' });
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '', color: '#3B82F6' });
  const [expenseForm, setExpenseForm] = useState({ category_id: '', amount: '', description: '' });
  const [settingsForm, setSettingsForm] = useState({ 
    business_name: '', 
    tax_rate: '', 
    currency: 'USD', 
    phone: '', 
    email: '', 
    address: '',
    logo: '' as string | null,
    receipt_message: '¡Gracias por su compra!',
    auto_sku: false,
    sku_prefix: '',
  });

  // New user form
  const [showAddUserForm, setShowAddUserForm] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'vendedor' as UserRole,
  });

  const fetchAllData = async () => {
    try {
      const [settingsData, customersData, suppliersData, categoriesData, expCategoriesData, expensesData, productsData, purchasesData, invoicesData] = await Promise.all([
        getSettings(),
        getCustomers(),
        getSuppliers(),
        getCategories(),
        getExpenseCategories(),
        getExpenses(),
        getProducts({ active_only: true }),
        getPurchases(),
        getInvoices(),
      ]);
      setSettings(settingsData);
      setCustomers(customersData);
      setSuppliers(suppliersData);
      setCategories(categoriesData);
      setExpenseCategories(expCategoriesData);
      setExpenses(expensesData);
      setProducts(productsData);
      setPurchases(purchasesData);
      setInvoices(invoicesData);
      
      // Load users only for admin
      if (user?.role === 'admin') {
        try {
          const usersData = await api.get('/users');
          setUsers(usersData.data);
        } catch (e) {
          console.log('Error loading users:', e);
        }
      }
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAllData();
    setRefreshing(false);
  }, [user]);

  useEffect(() => {
    fetchAllData();
  }, [user]);

  // User handlers (admin only)
  const handleUpdateUserRole = async (userId: string, newRole: UserRole) => {
    if (user?.role !== 'admin') return;
    
    Alert.alert(
      'Cambiar Rol',
      `¿Cambiar el rol del usuario a ${newRole === 'admin' ? 'Administrador' : newRole === 'vendedor' ? 'Vendedor' : 'Cajero'}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            try {
              await api.put(`/users/${userId}`, null, { params: { role: newRole } });
              const usersData = await api.get('/users');
              setUsers(usersData.data);
              Alert.alert('Éxito', 'Rol actualizado');
            } catch (error) {
              Alert.alert('Error', 'Error al actualizar rol');
            }
          }
        }
      ]
    );
  };

  const handleToggleUserActive = async (userId: string, currentActive: boolean) => {
    if (user?.role !== 'admin') return;
    if (userId === user.id) {
      Alert.alert('Error', 'No puedes desactivar tu propia cuenta');
      return;
    }
    
    try {
      await api.put(`/users/${userId}`, null, { params: { is_active: !currentActive } });
      const usersData = await api.get('/users');
      setUsers(usersData.data);
      Alert.alert('Éxito', currentActive ? 'Usuario desactivado' : 'Usuario activado');
    } catch (error) {
      Alert.alert('Error', 'Error al actualizar usuario');
    }
  };

  const handleCreateUser = async () => {
    if (!newUserForm.name || !newUserForm.email || !newUserForm.password) {
      Alert.alert('Error', 'Completa todos los campos');
      return;
    }
    if (newUserForm.password.length < 6) {
      Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres');
      return;
    }
    
    setSaving(true);
    try {
      await api.post('/auth/register', {
        name: newUserForm.name,
        email: newUserForm.email,
        password: newUserForm.password,
        role: newUserForm.role,
      });
      
      // Reload users
      const usersData = await api.get('/users');
      setUsers(usersData.data);
      
      // Reset form
      setNewUserForm({ name: '', email: '', password: '', role: 'vendedor' });
      setShowAddUserForm(false);
      Alert.alert('Éxito', 'Usuario creado correctamente');
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Error al crear usuario';
      Alert.alert('Error', message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro que deseas cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar Sesión', style: 'destructive', onPress: logout }
      ]
    );
  };

  // Customer handlers
  const handleSaveCustomer = async () => {
    if (!customerForm.name) {
      Alert.alert('Error', 'El nombre es requerido');
      return;
    }
    setSaving(true);
    try {
      if (editingItem?.id) {
        await updateCustomer(editingItem.id, customerForm);
      } else {
        await createCustomer(customerForm);
      }
      setActiveModal(null);
      setEditingItem(null);
      setCustomerForm({ name: '', email: '', phone: '', address: '' });
      const updatedCustomers = await getCustomers();
      setCustomers(updatedCustomers);
    } catch (error) {
      Alert.alert('Error', 'Error al guardar cliente');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = (customer: Customer) => {
    Alert.alert('Eliminar Cliente', `¿Eliminar "${customer.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCustomer(customer.id);
            const updatedCustomers = await getCustomers();
            setCustomers(updatedCustomers);
          } catch (error) {
            Alert.alert('Error', 'Error al eliminar cliente');
          }
        },
      },
    ]);
  };

  // Supplier handlers
  const handleSaveSupplier = async () => {
    if (!supplierForm.name) {
      Alert.alert('Error', 'El nombre es requerido');
      return;
    }
    setSaving(true);
    try {
      if (editingItem?.id) {
        await updateSupplier(editingItem.id, supplierForm);
      } else {
        await createSupplier(supplierForm);
      }
      setActiveModal(null);
      setEditingItem(null);
      setSupplierForm({ name: '', email: '', phone: '', contact_person: '' });
      const updatedSuppliers = await getSuppliers();
      setSuppliers(updatedSuppliers);
    } catch (error) {
      Alert.alert('Error', 'Error al guardar proveedor');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSupplier = (supplier: Supplier) => {
    Alert.alert('Eliminar Proveedor', `¿Eliminar "${supplier.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSupplier(supplier.id);
            const updatedSuppliers = await getSuppliers();
            setSuppliers(updatedSuppliers);
          } catch (error) {
            Alert.alert('Error', 'Error al eliminar proveedor');
          }
        },
      },
    ]);
  };

  // Category handlers
  const handleSaveCategory = async () => {
    if (!categoryForm.name) {
      Alert.alert('Error', 'El nombre es requerido');
      return;
    }
    setSaving(true);
    try {
      if (editingItem?.id) {
        await updateCategory(editingItem.id, categoryForm);
      } else {
        await createCategory(categoryForm);
      }
      setActiveModal(null);
      setEditingItem(null);
      setCategoryForm({ name: '', description: '', color: '#3B82F6' });
      const updatedCategories = await getCategories();
      setCategories(updatedCategories);
    } catch (error) {
      Alert.alert('Error', 'Error al guardar categoría');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = (category: Category) => {
    Alert.alert('Eliminar Categoría', `¿Eliminar "${category.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCategory(category.id);
            const updatedCategories = await getCategories();
            setCategories(updatedCategories);
          } catch (error) {
            Alert.alert('Error', 'Error al eliminar categoría');
          }
        },
      },
    ]);
  };

  // Expense handlers
  const handleSaveExpense = async () => {
    if (!expenseForm.category_id || !expenseForm.amount || !expenseForm.description) {
      Alert.alert('Error', 'Todos los campos son requeridos');
      return;
    }
    setSaving(true);
    try {
      await createExpense({
        category_id: expenseForm.category_id,
        amount: parseFloat(expenseForm.amount),
        description: expenseForm.description,
        date: new Date().toISOString(),
      });
      setExpenseForm({ category_id: expenseCategories[0]?.id || '', amount: '', description: '' });
      const updatedExpenses = await getExpenses();
      setExpenses(updatedExpenses);
      Alert.alert('Éxito', 'Gasto registrado correctamente');
    } catch (error) {
      Alert.alert('Error', 'Error al guardar gasto');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = (expense: Expense) => {
    Alert.alert('Eliminar Gasto', `¿Eliminar este gasto de ${formatCurrency(expense.amount)}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteExpense(expense.id);
            const updatedExpenses = await getExpenses();
            setExpenses(updatedExpenses);
          } catch (error) {
            Alert.alert('Error', 'Error al eliminar gasto');
          }
        },
      },
    ]);
  };

  // Purchase handlers
  const handleAddPurchaseItem = () => {
    const product = products.find(p => p.id === newPurchaseItem.product_id);
    if (!product || !newPurchaseItem.quantity || !newPurchaseItem.cost) {
      Alert.alert('Error', 'Selecciona un producto y completa cantidad y costo');
      return;
    }
    setPurchaseForm({
      ...purchaseForm,
      items: [
        ...purchaseForm.items,
        {
          product_id: product.id,
          product_name: product.name,
          quantity: newPurchaseItem.quantity,
          cost: newPurchaseItem.cost,
        },
      ],
    });
    setNewPurchaseItem({ product_id: '', quantity: '', cost: '' });
    setShowAddPurchaseItem(false);
  };

  const handleRemovePurchaseItem = (index: number) => {
    setPurchaseForm({
      ...purchaseForm,
      items: purchaseForm.items.filter((_, i) => i !== index),
    });
  };

  const handleSavePurchase = async () => {
    if (!purchaseForm.supplier_id || purchaseForm.items.length === 0) {
      Alert.alert('Error', 'Selecciona un proveedor y agrega al menos un producto');
      return;
    }
    setSaving(true);
    try {
      const items = purchaseForm.items.map(item => ({
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: parseInt(item.quantity),
        cost: parseFloat(item.cost),
        subtotal: parseInt(item.quantity) * parseFloat(item.cost),
      }));
      const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
      
      await createPurchase({
        supplier_id: purchaseForm.supplier_id,
        items,
        subtotal,
        tax_amount: 0,
        total: subtotal,
        payment_status: purchaseForm.payment_status,
        notes: purchaseForm.notes,
      });
      
      setPurchaseForm({ supplier_id: '', items: [], notes: '', payment_status: 'pending' });
      const [updatedPurchases, updatedProducts] = await Promise.all([
        getPurchases(),
        getProducts({ active_only: true }),
      ]);
      setPurchases(updatedPurchases);
      setProducts(updatedProducts);
      Alert.alert('Éxito', 'Compra registrada y stock actualizado');
    } catch (error) {
      Alert.alert('Error', 'Error al guardar compra');
    } finally {
      setSaving(false);
    }
  };

  const handlePayPurchase = (purchase: Purchase) => {
    Alert.alert('Pagar Compra', `¿Marcar como pagada la compra ${purchase.purchase_number}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Efectivo',
        onPress: async () => {
          try {
            await payPurchase(purchase.id, 'cash');
            const updatedPurchases = await getPurchases();
            setPurchases(updatedPurchases);
            Alert.alert('Éxito', 'Compra marcada como pagada');
          } catch (error) {
            Alert.alert('Error', 'Error al procesar pago');
          }
        },
      },
      {
        text: 'Tarjeta/Transfer',
        onPress: async () => {
          try {
            await payPurchase(purchase.id, 'transfer');
            const updatedPurchases = await getPurchases();
            setPurchases(updatedPurchases);
            Alert.alert('Éxito', 'Compra marcada como pagada');
          } catch (error) {
            Alert.alert('Error', 'Error al procesar pago');
          }
        },
      },
    ]);
  };

  // Invoice handlers
  const handlePayInvoice = (invoice: Invoice) => {
    Alert.alert('Pagar Factura', `¿Marcar como pagada la factura ${invoice.invoice_number}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Efectivo',
        onPress: async () => {
          try {
            await payInvoice(invoice.id, 'cash');
            const updatedInvoices = await getInvoices();
            setInvoices(updatedInvoices);
            Alert.alert('Éxito', 'Factura marcada como pagada');
          } catch (error) {
            Alert.alert('Error', 'Error al procesar pago');
          }
        },
      },
      {
        text: 'Tarjeta',
        onPress: async () => {
          try {
            await payInvoice(invoice.id, 'card');
            const updatedInvoices = await getInvoices();
            setInvoices(updatedInvoices);
            Alert.alert('Éxito', 'Factura marcada como pagada');
          } catch (error) {
            Alert.alert('Error', 'Error al procesar pago');
          }
        },
      },
    ]);
  };

  const handleCancelInvoice = (invoice: Invoice) => {
    Alert.alert('Cancelar Factura', `¿Cancelar la factura ${invoice.invoice_number}?`, [
      { text: 'No', style: 'cancel' },
      {
        text: 'Sí, Cancelar',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelInvoice(invoice.id);
            const updatedInvoices = await getInvoices();
            setInvoices(updatedInvoices);
          } catch (error) {
            Alert.alert('Error', 'Error al cancelar factura');
          }
        },
      },
    ]);
  };

  // Settings handler
  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const updatedSettings = await updateSettings({
        id: 'settings',
        business_name: settingsForm.business_name,
        currency: settingsForm.currency,
        tax_rate: parseFloat(settingsForm.tax_rate) || 0,
        phone: settingsForm.phone,
        email: settingsForm.email,
        address: settingsForm.address,
        logo: settingsForm.logo,
        receipt_message: settingsForm.receipt_message,
        auto_sku: settingsForm.auto_sku,
        sku_prefix: settingsForm.sku_prefix,
      });
      setSettings(updatedSettings);
      setActiveModal(null);
      Alert.alert('Éxito', 'Configuración guardada');
    } catch (error) {
      Alert.alert('Error', 'Error al guardar configuración');
    } finally {
      setSaving(false);
    }
  };

  const pickLogo = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert('Permiso requerido', 'Se necesita permiso para acceder a la galería');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setSettingsForm({ ...settingsForm, logo: `data:image/jpeg;base64,${result.assets[0].base64}` });
    }
  };

  const openModal = (type: ModalType) => {
    setActiveModal(type);
    setEditingItem(null);
    if (type === 'customers') setCustomerForm({ name: '', email: '', phone: '', address: '' });
    if (type === 'suppliers') setSupplierForm({ name: '', email: '', phone: '', contact_person: '' });
    if (type === 'categories') setCategoryForm({ name: '', description: '', color: '#3B82F6' });
    if (type === 'expenses') setExpenseForm({ category_id: expenseCategories[0]?.id || '', amount: '', description: '' });
    if (type === 'purchases') setPurchaseForm({ supplier_id: suppliers[0]?.id || '', items: [], notes: '', payment_status: 'pending' });
    if (type === 'settings') setSettingsForm({
      business_name: settings?.business_name || '',
      tax_rate: settings?.tax_rate?.toString() || '0',
      currency: settings?.currency || 'USD',
      phone: settings?.phone || '',
      email: settings?.email || '',
      address: settings?.address || '',
      logo: settings?.logo || null,
      receipt_message: settings?.receipt_message || '¡Gracias por su compra!',
      auto_sku: settings?.auto_sku || false,
      sku_prefix: settings?.sku_prefix || '',
    });
  };

  const pendingInvoices = invoices.filter(inv => inv.status === 'pending');
  const pendingPurchases = purchases.filter(pur => pur.payment_status === 'pending');

  const menuItems = [
    { id: 'customers', title: 'Clientes', subtitle: 'Gestionar base de datos de clientes', icon: 'people', color: '#3B82F6', count: customers.length, action: () => openModal('customers'), permission: 'customers' },
    { id: 'suppliers', title: 'Proveedores', subtitle: 'Gestionar base de datos de proveedores', icon: 'business', color: '#8B5CF6', count: suppliers.length, action: () => openModal('suppliers'), permission: 'suppliers' },
    { id: 'purchases', title: 'Compras', subtitle: 'Registrar compras a proveedores', icon: 'cart', color: '#10B981', count: pendingPurchases.length, isPending: pendingPurchases.length > 0, action: () => openModal('purchases'), permission: 'purchases' },
    { id: 'invoices', title: 'Facturas Pendientes', subtitle: 'Gestionar facturas por cobrar', icon: 'document-text', color: '#F59E0B', count: pendingInvoices.length, isPending: pendingInvoices.length > 0, action: () => openModal('invoices'), permission: 'customers' },
    { id: 'categories', title: 'Categorías', subtitle: 'Gestionar categorías de productos', icon: 'grid', color: '#06B6D4', count: categories.length, action: () => openModal('categories'), permission: 'categories' },
    { id: 'expense-categories', title: 'Categorías de Gastos', subtitle: 'Gestionar tipos de gastos', icon: 'pricetags', color: '#EC4899', count: expenseCategories.length, action: () => openModal('expense-categories'), permission: 'expenses' },
    { id: 'expenses', title: 'Gastos', subtitle: 'Registrar gastos del negocio', icon: 'receipt', color: '#EF4444', count: expenses.length, action: () => openModal('expenses'), permission: 'expenses' },
    { id: 'users', title: 'Usuarios', subtitle: 'Gestionar usuarios y permisos', icon: 'people-circle', color: '#6366F1', count: users.length, action: () => openModal('users'), permission: 'users' },
    { id: 'settings', title: 'Configuración', subtitle: 'Ajustes de la aplicación', icon: 'settings', color: '#64748B', action: () => openModal('settings'), permission: 'settings' },
  ];

  // Filter menu items based on permissions
  const filteredMenuItems = menuItems.filter(item => hasPermission(item.permission));

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Más</Text>
        </View>

        {/* User Profile Card */}
        <View style={styles.userCard}>
          <View style={styles.userAvatar}>
            <Ionicons name="person" size={28} color="#fff" />
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name || 'Usuario'}</Text>
            <Text style={styles.userRole}>
              {user?.role === 'admin' ? 'Administrador' : user?.role === 'vendedor' ? 'Vendedor' : 'Cajero'}
            </Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={22} color="#EF4444" />
          </TouchableOpacity>
        </View>

        <View style={styles.businessCard}>
          <View style={styles.businessIconContainer}>
            {settings?.logo ? (
              <Image source={{ uri: settings.logo }} style={styles.businessLogo} />
            ) : (
              <Ionicons name="storefront" size={32} color="#3B82F6" />
            )}
          </View>
          <View style={styles.businessInfo}>
            <Text style={styles.businessName}>{settings?.business_name || 'Mi Negocio'}</Text>
            <Text style={styles.businessDetails}>
              {settings?.currency || 'USD'} • IVA: {settings?.tax_rate || 0}%
            </Text>
          </View>
        </View>

        <View style={styles.quickStats}>
          <View style={styles.quickStatItem}>
            <Ionicons name="cube" size={20} color="#3B82F6" />
            <Text style={styles.quickStatValue}>{categories.length}</Text>
            <Text style={styles.quickStatLabel}>Categorías</Text>
          </View>
          <View style={styles.quickStatDivider} />
          <View style={styles.quickStatItem}>
            <Ionicons name="people" size={20} color="#10B981" />
            <Text style={styles.quickStatValue}>{customers.length}</Text>
            <Text style={styles.quickStatLabel}>Clientes</Text>
          </View>
          <View style={styles.quickStatDivider} />
          <View style={styles.quickStatItem}>
            <Ionicons name="business" size={20} color="#8B5CF6" />
            <Text style={styles.quickStatValue}>{suppliers.length}</Text>
            <Text style={styles.quickStatLabel}>Proveedores</Text>
          </View>
        </View>

        <View style={styles.menuSection}>
          <Text style={styles.menuSectionTitle}>Gestión</Text>
          {filteredMenuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.menuItem}
              onPress={item.action}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIconContainer, { backgroundColor: `${item.color}22` }]}>
                <Ionicons name={item.icon as any} size={24} color={item.color} />
              </View>
              <View style={styles.menuItemContent}>
                <Text style={styles.menuItemTitle}>{item.title}</Text>
                <Text style={styles.menuItemSubtitle}>{item.subtitle}</Text>
              </View>
              {item.count !== undefined && (
                <View style={[styles.menuItemBadge, item.isPending && { backgroundColor: '#F59E0B22' }]}>
                  <Text style={[styles.menuItemBadgeText, item.isPending && { color: '#F59E0B' }]}>{item.count}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={20} color="#64748B" />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Gestor de Negocios v1.0.0</Text>
        </View>
      </ScrollView>

      {/* Customers Modal */}
      <Modal visible={activeModal === 'customers'} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Editar Cliente' : 'Clientes'}</Text>
              <TouchableOpacity onPress={() => { setActiveModal(null); setEditingItem(null); }}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            {!editingItem ? (
              <>
                <TouchableOpacity style={styles.addItemBtn} onPress={() => setEditingItem({})}>
                  <Ionicons name="add" size={20} color="#fff" />
                  <Text style={styles.addItemBtnText}>Agregar Cliente</Text>
                </TouchableOpacity>
                <FlatList
                  data={customers}
                  keyExtractor={(item) => item.id}
                  style={styles.listContainer}
                  renderItem={({ item }) => (
                    <View style={styles.listItem}>
                      <View style={styles.listItemInfo}>
                        <Text style={styles.listItemName}>{item.name}</Text>
                        <Text style={styles.listItemSubtext}>{item.phone || item.email || 'Sin contacto'}</Text>
                      </View>
                      <TouchableOpacity style={styles.editBtn} onPress={() => { setEditingItem(item); setCustomerForm({ name: item.name, email: item.email || '', phone: item.phone || '', address: item.address || '' }); }}>
                        <Ionicons name="create-outline" size={18} color="#3B82F6" />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteCustomer(item)}>
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  )}
                  ListEmptyComponent={<Text style={styles.emptyText}>No hay clientes registrados</Text>}
                />
              </>
            ) : (
              <ScrollView style={styles.formContainer}>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Nombre *</Text>
                  <TextInput style={styles.formInput} placeholder="Nombre del cliente" placeholderTextColor="#64748B" value={customerForm.name} onChangeText={(t) => setCustomerForm({ ...customerForm, name: t })} />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Teléfono</Text>
                  <TextInput style={styles.formInput} placeholder="Teléfono" placeholderTextColor="#64748B" value={customerForm.phone} onChangeText={(t) => setCustomerForm({ ...customerForm, phone: t })} keyboardType="phone-pad" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Email</Text>
                  <TextInput style={styles.formInput} placeholder="Email" placeholderTextColor="#64748B" value={customerForm.email} onChangeText={(t) => setCustomerForm({ ...customerForm, email: t })} keyboardType="email-address" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Dirección</Text>
                  <TextInput style={styles.formInput} placeholder="Dirección" placeholderTextColor="#64748B" value={customerForm.address} onChangeText={(t) => setCustomerForm({ ...customerForm, address: t })} />
                </View>
                <View style={styles.formActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingItem(null)}>
                    <Text style={styles.cancelBtnText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={handleSaveCustomer} disabled={saving}>
                    {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Guardar</Text>}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Suppliers Modal */}
      <Modal visible={activeModal === 'suppliers'} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Editar Proveedor' : 'Proveedores'}</Text>
              <TouchableOpacity onPress={() => { setActiveModal(null); setEditingItem(null); }}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            {!editingItem ? (
              <>
                <TouchableOpacity style={styles.addItemBtn} onPress={() => setEditingItem({})}>
                  <Ionicons name="add" size={20} color="#fff" />
                  <Text style={styles.addItemBtnText}>Agregar Proveedor</Text>
                </TouchableOpacity>
                <FlatList
                  data={suppliers}
                  keyExtractor={(item) => item.id}
                  style={styles.listContainer}
                  renderItem={({ item }) => (
                    <View style={styles.listItem}>
                      <View style={styles.listItemInfo}>
                        <Text style={styles.listItemName}>{item.name}</Text>
                        <Text style={styles.listItemSubtext}>{item.contact_person || item.phone || 'Sin contacto'}</Text>
                      </View>
                      <TouchableOpacity style={styles.editBtn} onPress={() => { setEditingItem(item); setSupplierForm({ name: item.name, email: item.email || '', phone: item.phone || '', contact_person: item.contact_person || '' }); }}>
                        <Ionicons name="create-outline" size={18} color="#3B82F6" />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteSupplier(item)}>
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  )}
                  ListEmptyComponent={<Text style={styles.emptyText}>No hay proveedores registrados</Text>}
                />
              </>
            ) : (
              <ScrollView style={styles.formContainer}>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Nombre *</Text>
                  <TextInput style={styles.formInput} placeholder="Nombre del proveedor" placeholderTextColor="#64748B" value={supplierForm.name} onChangeText={(t) => setSupplierForm({ ...supplierForm, name: t })} />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Persona de Contacto</Text>
                  <TextInput style={styles.formInput} placeholder="Contacto" placeholderTextColor="#64748B" value={supplierForm.contact_person} onChangeText={(t) => setSupplierForm({ ...supplierForm, contact_person: t })} />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Teléfono</Text>
                  <TextInput style={styles.formInput} placeholder="Teléfono" placeholderTextColor="#64748B" value={supplierForm.phone} onChangeText={(t) => setSupplierForm({ ...supplierForm, phone: t })} keyboardType="phone-pad" />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Email</Text>
                  <TextInput style={styles.formInput} placeholder="Email" placeholderTextColor="#64748B" value={supplierForm.email} onChangeText={(t) => setSupplierForm({ ...supplierForm, email: t })} keyboardType="email-address" />
                </View>
                <View style={styles.formActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingItem(null)}>
                    <Text style={styles.cancelBtnText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSupplier} disabled={saving}>
                    {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Guardar</Text>}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Purchases Modal */}
      <Modal visible={activeModal === 'purchases'} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Compras a Proveedores</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.formContainer}>
              {/* Pending Purchases Section */}
              {pendingPurchases.length > 0 && (
                <>
                  <Text style={styles.sectionTitle}>Compras Pendientes de Pago ({pendingPurchases.length})</Text>
                  {pendingPurchases.map((purchase) => (
                    <View key={purchase.id} style={styles.pendingPurchaseItem}>
                      <View style={styles.pendingPurchaseHeader}>
                        <Text style={styles.pendingPurchaseNumber}>{purchase.purchase_number}</Text>
                        <View style={styles.pendingBadge}>
                          <Text style={styles.pendingBadgeText}>Pendiente</Text>
                        </View>
                      </View>
                      <Text style={styles.pendingPurchaseSupplier}>{purchase.supplier_name}</Text>
                      <Text style={styles.pendingPurchaseDate}>{formatDate(purchase.created_at)}</Text>
                      <View style={styles.pendingPurchaseFooter}>
                        <Text style={styles.pendingPurchaseTotal}>{formatCurrency(purchase.total)}</Text>
                        <TouchableOpacity style={styles.payPurchaseBtn} onPress={() => handlePayPurchase(purchase)}>
                          <Ionicons name="checkmark" size={16} color="#fff" />
                          <Text style={styles.payPurchaseBtnText}>Pagar</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                  <View style={styles.sectionDivider} />
                </>
              )}

              <Text style={styles.sectionTitle}>Nueva Compra</Text>
              
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Proveedor *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {suppliers.map((sup) => (
                    <TouchableOpacity
                      key={sup.id}
                      style={[styles.categoryChip, purchaseForm.supplier_id === sup.id && styles.categoryChipActive]}
                      onPress={() => setPurchaseForm({ ...purchaseForm, supplier_id: sup.id })}
                    >
                      <Text style={[styles.categoryChipText, purchaseForm.supplier_id === sup.id && styles.categoryChipTextActive]}>{sup.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.formGroup}>
                <View style={styles.rowBetween}>
                  <Text style={styles.formLabel}>Productos</Text>
                  <TouchableOpacity style={styles.smallAddBtn} onPress={() => setShowAddPurchaseItem(true)}>
                    <Ionicons name="add" size={16} color="#fff" />
                    <Text style={styles.smallAddBtnText}>Agregar</Text>
                  </TouchableOpacity>
                </View>
                {purchaseForm.items.length === 0 ? (
                  <Text style={styles.emptyItemsText}>No hay productos agregados</Text>
                ) : (
                  purchaseForm.items.map((item, index) => (
                    <View key={index} style={styles.purchaseItem}>
                      <View style={styles.purchaseItemInfo}>
                        <Text style={styles.purchaseItemName}>{item.product_name}</Text>
                        <Text style={styles.purchaseItemDetails}>
                          {item.quantity} x {formatCurrency(parseFloat(item.cost))} = {formatCurrency(parseInt(item.quantity) * parseFloat(item.cost))}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => handleRemovePurchaseItem(index)}>
                        <Ionicons name="close-circle" size={24} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>

              {purchaseForm.items.length > 0 && (
                <View style={styles.purchaseTotal}>
                  <Text style={styles.purchaseTotalLabel}>Total:</Text>
                  <Text style={styles.purchaseTotalValue}>
                    {formatCurrency(purchaseForm.items.reduce((sum, item) => sum + parseInt(item.quantity) * parseFloat(item.cost), 0))}
                  </Text>
                </View>
              )}

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Estado de Pago</Text>
                <View style={styles.paymentStatusSelector}>
                  <TouchableOpacity
                    style={[styles.paymentStatusOption, purchaseForm.payment_status === 'pending' && styles.paymentStatusOptionPending]}
                    onPress={() => setPurchaseForm({ ...purchaseForm, payment_status: 'pending' })}
                  >
                    <Ionicons name="time-outline" size={18} color={purchaseForm.payment_status === 'pending' ? '#F59E0B' : '#64748B'} />
                    <Text style={[styles.paymentStatusText, purchaseForm.payment_status === 'pending' && { color: '#F59E0B' }]}>Pendiente</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.paymentStatusOption, purchaseForm.payment_status === 'paid' && styles.paymentStatusOptionPaid]}
                    onPress={() => setPurchaseForm({ ...purchaseForm, payment_status: 'paid' })}
                  >
                    <Ionicons name="checkmark-circle-outline" size={18} color={purchaseForm.payment_status === 'paid' ? '#10B981' : '#64748B'} />
                    <Text style={[styles.paymentStatusText, purchaseForm.payment_status === 'paid' && { color: '#10B981' }]}>Pagado</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Notas</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Notas opcionales"
                  placeholderTextColor="#64748B"
                  value={purchaseForm.notes}
                  onChangeText={(t) => setPurchaseForm({ ...purchaseForm, notes: t })}
                />
              </View>

              <TouchableOpacity
                style={[styles.saveBtn, { marginBottom: 20 }, (purchaseForm.items.length === 0 || !purchaseForm.supplier_id) && styles.disabledBtn]}
                onPress={handleSavePurchase}
                disabled={saving || purchaseForm.items.length === 0 || !purchaseForm.supplier_id}
              >
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Registrar Compra</Text>}
              </TouchableOpacity>

              <Text style={styles.sectionTitle}>Historial de Compras</Text>
              {purchases.slice(0, 10).map((purchase) => (
                <View key={purchase.id} style={styles.historyItem}>
                  <View style={styles.historyItemHeader}>
                    <Text style={styles.historyItemNumber}>{purchase.purchase_number}</Text>
                    <View style={[styles.historyStatusBadge, purchase.payment_status === 'paid' ? styles.paidBadge : styles.pendingHistoryBadge]}>
                      <Text style={[styles.historyStatusText, purchase.payment_status === 'paid' ? styles.paidText : styles.pendingText]}>
                        {purchase.payment_status === 'paid' ? 'Pagado' : 'Pendiente'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.historyItemSupplier}>{purchase.supplier_name}</Text>
                  <View style={styles.historyItemFooter}>
                    <Text style={styles.historyItemDate}>{formatDate(purchase.created_at)}</Text>
                    <Text style={styles.historyItemTotal}>{formatCurrency(purchase.total)}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Purchase Item Modal */}
      <Modal visible={showAddPurchaseItem} animationType="fade" transparent>
        <View style={styles.smallModalOverlay}>
          <View style={styles.smallModalContent}>
            <Text style={styles.smallModalTitle}>Agregar Producto</Text>
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Producto</Text>
              <ScrollView style={{ maxHeight: 150 }}>
                {products.map((prod) => (
                  <TouchableOpacity
                    key={prod.id}
                    style={[styles.productSelectItem, newPurchaseItem.product_id === prod.id && styles.productSelectItemActive]}
                    onPress={() => setNewPurchaseItem({ ...newPurchaseItem, product_id: prod.id, cost: prod.cost.toString() })}
                  >
                    <Text style={styles.productSelectName}>{prod.name}</Text>
                    <Text style={styles.productSelectSku}>{prod.sku}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            <View style={styles.formRow}>
              <View style={[styles.formGroup, { flex: 1 }]}>
                <Text style={styles.formLabel}>Cantidad</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="0"
                  placeholderTextColor="#64748B"
                  value={newPurchaseItem.quantity}
                  onChangeText={(t) => setNewPurchaseItem({ ...newPurchaseItem, quantity: t })}
                  keyboardType="number-pad"
                />
              </View>
              <View style={[styles.formGroup, { flex: 1, marginLeft: 12 }]}>
                <Text style={styles.formLabel}>Costo Unitario</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="0.00"
                  placeholderTextColor="#64748B"
                  value={newPurchaseItem.cost}
                  onChangeText={(t) => setNewPurchaseItem({ ...newPurchaseItem, cost: t })}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <View style={styles.formActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAddPurchaseItem(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleAddPurchaseItem}>
                <Text style={styles.saveBtnText}>Agregar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Invoices Modal */}
      <Modal visible={activeModal === 'invoices'} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Facturas Pendientes</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={pendingInvoices}
              keyExtractor={(item) => item.id}
              style={styles.listContainer}
              renderItem={({ item }) => (
                <View style={styles.invoiceItem}>
                  <View style={styles.invoiceHeader}>
                    <Text style={styles.invoiceNumber}>{item.invoice_number}</Text>
                    <View style={styles.invoiceStatusBadge}>
                      <Text style={styles.invoiceStatusText}>Pendiente</Text>
                    </View>
                  </View>
                  <Text style={styles.invoiceCustomer}>{item.customer_name || 'Cliente General'}</Text>
                  <Text style={styles.invoiceDate}>{formatDateTime(item.created_at)}</Text>
                  <View style={styles.invoiceFooter}>
                    <Text style={styles.invoiceTotal}>{formatCurrency(item.total)}</Text>
                    <View style={styles.invoiceActions}>
                      <TouchableOpacity style={styles.payBtn} onPress={() => handlePayInvoice(item)}>
                        <Ionicons name="checkmark" size={16} color="#fff" />
                        <Text style={styles.payBtnText}>Cobrar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.cancelInvoiceBtn} onPress={() => handleCancelInvoice(item)}>
                        <Ionicons name="close" size={16} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.emptyInvoices}>
                  <Ionicons name="checkmark-circle" size={64} color="#10B981" />
                  <Text style={styles.emptyInvoicesText}>No hay facturas pendientes</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Categories Modal */}
      <Modal visible={activeModal === 'categories'} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Editar Categoría' : 'Categorías'}</Text>
              <TouchableOpacity onPress={() => { setActiveModal(null); setEditingItem(null); }}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            {!editingItem ? (
              <>
                <TouchableOpacity style={styles.addItemBtn} onPress={() => setEditingItem({})}>
                  <Ionicons name="add" size={20} color="#fff" />
                  <Text style={styles.addItemBtnText}>Agregar Categoría</Text>
                </TouchableOpacity>
                <FlatList
                  data={categories}
                  keyExtractor={(item) => item.id}
                  style={styles.listContainer}
                  renderItem={({ item }) => (
                    <View style={[styles.listItem, { borderLeftWidth: 4, borderLeftColor: item.color }]}>
                      <View style={styles.listItemInfo}>
                        <Text style={styles.listItemName}>{item.name}</Text>
                        <Text style={styles.listItemSubtext}>{item.description || 'Sin descripción'}</Text>
                      </View>
                      <TouchableOpacity style={styles.editBtn} onPress={() => { setEditingItem(item); setCategoryForm({ name: item.name, description: item.description || '', color: item.color || '#3B82F6' }); }}>
                        <Ionicons name="create-outline" size={18} color="#3B82F6" />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteCategory(item)}>
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  )}
                  ListEmptyComponent={<Text style={styles.emptyText}>No hay categorías</Text>}
                />
              </>
            ) : (
              <ScrollView style={styles.formContainer}>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Nombre *</Text>
                  <TextInput style={styles.formInput} placeholder="Nombre de la categoría" placeholderTextColor="#64748B" value={categoryForm.name} onChangeText={(t) => setCategoryForm({ ...categoryForm, name: t })} />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Descripción</Text>
                  <TextInput style={styles.formInput} placeholder="Descripción" placeholderTextColor="#64748B" value={categoryForm.description} onChangeText={(t) => setCategoryForm({ ...categoryForm, description: t })} />
                </View>
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Color</Text>
                  <View style={styles.colorPicker}>
                    {['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'].map((color) => (
                      <TouchableOpacity key={color} style={[styles.colorOption, { backgroundColor: color }, categoryForm.color === color && styles.colorOptionSelected]} onPress={() => setCategoryForm({ ...categoryForm, color })} />
                    ))}
                  </View>
                </View>
                <View style={styles.formActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingItem(null)}>
                    <Text style={styles.cancelBtnText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={handleSaveCategory} disabled={saving}>
                    {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Guardar</Text>}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Expenses Modal */}
      <Modal visible={activeModal === 'expenses'} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Gastos</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.formContainer}>
              <Text style={styles.sectionTitle}>Registrar Nuevo Gasto</Text>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Categoría *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {expenseCategories.map((cat) => (
                    <TouchableOpacity key={cat.id} style={[styles.categoryChip, expenseForm.category_id === cat.id && styles.categoryChipActive]} onPress={() => setExpenseForm({ ...expenseForm, category_id: cat.id })}>
                      <Text style={[styles.categoryChipText, expenseForm.category_id === cat.id && styles.categoryChipTextActive]}>{cat.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Monto *</Text>
                <TextInput style={styles.formInput} placeholder="0.00" placeholderTextColor="#64748B" value={expenseForm.amount} onChangeText={(t) => setExpenseForm({ ...expenseForm, amount: t })} keyboardType="decimal-pad" />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Descripción *</Text>
                <TextInput style={styles.formInput} placeholder="Descripción del gasto" placeholderTextColor="#64748B" value={expenseForm.description} onChangeText={(t) => setExpenseForm({ ...expenseForm, description: t })} />
              </View>
              <TouchableOpacity style={[styles.saveBtn, { marginBottom: 20 }]} onPress={handleSaveExpense} disabled={saving}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Registrar Gasto</Text>}
              </TouchableOpacity>
              <Text style={styles.sectionTitle}>Gastos Recientes</Text>
              {expenses.slice(0, 10).map((expense) => (
                <View key={expense.id} style={styles.expenseItem}>
                  <View style={styles.expenseInfo}>
                    <Text style={styles.expenseName}>{expense.description}</Text>
                    <Text style={styles.expenseCategory}>{expense.category_name} • {formatDate(expense.date)}</Text>
                  </View>
                  <Text style={styles.expenseAmount}>{formatCurrency(expense.amount)}</Text>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteExpense(expense)}>
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Settings Modal */}
      <Modal visible={activeModal === 'settings'} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Configuración</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.formContainer}>
              {/* Logo Section */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Logo del Negocio</Text>
                <TouchableOpacity style={styles.logoSelector} onPress={pickLogo}>
                  {settingsForm.logo ? (
                    <Image source={{ uri: settingsForm.logo }} style={styles.logoPreview} />
                  ) : (
                    <View style={styles.logoPlaceholder}>
                      <Ionicons name="image-outline" size={40} color="#64748B" />
                      <Text style={styles.logoPlaceholderText}>Toca para seleccionar</Text>
                    </View>
                  )}
                </TouchableOpacity>
                {settingsForm.logo && (
                  <TouchableOpacity style={styles.removeLogo} onPress={() => setSettingsForm({ ...settingsForm, logo: null })}>
                    <Text style={styles.removeLogoText}>Quitar Logo</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nombre del Negocio</Text>
                <TextInput style={styles.formInput} placeholder="Mi Negocio" placeholderTextColor="#64748B" value={settingsForm.business_name} onChangeText={(t) => setSettingsForm({ ...settingsForm, business_name: t })} />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Tasa de Impuesto (%)</Text>
                <TextInput style={styles.formInput} placeholder="0" placeholderTextColor="#64748B" value={settingsForm.tax_rate} onChangeText={(t) => setSettingsForm({ ...settingsForm, tax_rate: t })} keyboardType="decimal-pad" />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Moneda</Text>
                <View style={styles.currencySelector}>
                  {['USD', 'MXN', 'EUR'].map((currency) => (
                    <TouchableOpacity key={currency} style={[styles.currencyOption, settingsForm.currency === currency && styles.currencyOptionActive]} onPress={() => setSettingsForm({ ...settingsForm, currency })}>
                      <Text style={[styles.currencyText, settingsForm.currency === currency && styles.currencyTextActive]}>{currency}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Teléfono</Text>
                <TextInput style={styles.formInput} placeholder="Teléfono del negocio" placeholderTextColor="#64748B" value={settingsForm.phone} onChangeText={(t) => setSettingsForm({ ...settingsForm, phone: t })} keyboardType="phone-pad" />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Email</Text>
                <TextInput style={styles.formInput} placeholder="Email del negocio" placeholderTextColor="#64748B" value={settingsForm.email} onChangeText={(t) => setSettingsForm({ ...settingsForm, email: t })} keyboardType="email-address" />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Dirección</Text>
                <TextInput style={styles.formInput} placeholder="Dirección del negocio" placeholderTextColor="#64748B" value={settingsForm.address} onChangeText={(t) => setSettingsForm({ ...settingsForm, address: t })} />
              </View>

              {/* Receipt Settings */}
              <Text style={styles.sectionTitle}>Configuración de Ticket</Text>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Mensaje en Ticket</Text>
                <TextInput style={styles.formInput} placeholder="¡Gracias por su compra!" placeholderTextColor="#64748B" value={settingsForm.receipt_message} onChangeText={(t) => setSettingsForm({ ...settingsForm, receipt_message: t })} />
              </View>

              {/* SKU Settings */}
              <Text style={styles.sectionTitle}>Configuración de SKU</Text>
              <View style={styles.formGroup}>
                <View style={styles.switchRow}>
                  <View style={styles.switchInfo}>
                    <Text style={styles.switchLabel}>SKU Automático</Text>
                    <Text style={styles.switchDescription}>Generar SKU numérico automático</Text>
                  </View>
                  <Switch
                    value={settingsForm.auto_sku}
                    onValueChange={(value) => setSettingsForm({ ...settingsForm, auto_sku: value })}
                    trackColor={{ false: '#334155', true: '#3B82F6' }}
                    thumbColor="#fff"
                  />
                </View>
              </View>
              {settingsForm.auto_sku && (
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Prefijo de SKU (opcional)</Text>
                  <TextInput style={styles.formInput} placeholder="Ej: PROD-" placeholderTextColor="#64748B" value={settingsForm.sku_prefix} onChangeText={(t) => setSettingsForm({ ...settingsForm, sku_prefix: t })} />
                </View>
              )}

              <TouchableOpacity style={[styles.saveBtn, { marginBottom: 30 }]} onPress={handleSaveSettings} disabled={saving}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Guardar Configuración</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Users Modal (Admin Only) */}
      <Modal visible={activeModal === 'users'} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Gestión de Usuarios</Text>
              <TouchableOpacity onPress={() => { setActiveModal(null); setShowAddUserForm(false); }}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.formContainer}>
              {/* Add User Button */}
              {!showAddUserForm && (
                <TouchableOpacity style={styles.addItemBtn} onPress={() => setShowAddUserForm(true)}>
                  <Ionicons name="person-add" size={20} color="#fff" />
                  <Text style={styles.addItemBtnText}>Agregar Usuario</Text>
                </TouchableOpacity>
              )}

              {/* Add User Form */}
              {showAddUserForm && (
                <View style={styles.addUserForm}>
                  <Text style={styles.addUserFormTitle}>Nuevo Usuario</Text>
                  <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Nombre *</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Nombre completo"
                      placeholderTextColor="#64748B"
                      value={newUserForm.name}
                      onChangeText={(t) => setNewUserForm({ ...newUserForm, name: t })}
                    />
                  </View>
                  <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Correo *</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="correo@ejemplo.com"
                      placeholderTextColor="#64748B"
                      value={newUserForm.email}
                      onChangeText={(t) => setNewUserForm({ ...newUserForm, email: t.toLowerCase() })}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Contraseña *</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Mínimo 6 caracteres"
                      placeholderTextColor="#64748B"
                      value={newUserForm.password}
                      onChangeText={(t) => setNewUserForm({ ...newUserForm, password: t })}
                      secureTextEntry
                    />
                  </View>
                  <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Rol</Text>
                    <View style={styles.roleSelector}>
                      {(['admin', 'vendedor', 'cajero'] as UserRole[]).map((role) => (
                        <TouchableOpacity
                          key={role}
                          style={[styles.roleSelectorOption, newUserForm.role === role && styles.roleSelectorOptionActive]}
                          onPress={() => setNewUserForm({ ...newUserForm, role })}
                        >
                          <Text style={[styles.roleSelectorText, newUserForm.role === role && styles.roleSelectorTextActive]}>
                            {role === 'admin' ? 'Admin' : role === 'vendedor' ? 'Vendedor' : 'Cajero'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                  <View style={styles.addUserFormActions}>
                    <TouchableOpacity style={styles.cancelUserBtn} onPress={() => { setShowAddUserForm(false); setNewUserForm({ name: '', email: '', password: '', role: 'vendedor' }); }}>
                      <Text style={styles.cancelUserBtnText}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.createUserBtn} onPress={handleCreateUser} disabled={saving}>
                      {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.createUserBtnText}>Crear Usuario</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Users List */}
              <Text style={styles.sectionTitle}>Usuarios Registrados ({users.length})</Text>
              {users.length === 0 ? (
                <Text style={styles.emptyText}>No hay usuarios registrados</Text>
              ) : (
                users.map((u) => (
                  <View key={u.id} style={styles.userItem}>
                    <View style={[styles.userItemAvatar, !u.is_active && { opacity: 0.5 }]}>
                      <Ionicons name="person" size={24} color="#fff" />
                    </View>
                    <View style={styles.userItemInfo}>
                      <View style={styles.userItemNameRow}>
                        <Text style={[styles.userItemName, !u.is_active && { color: '#64748B' }]}>{u.name}</Text>
                        {u.id === user?.id && (
                          <View style={styles.currentUserBadge}>
                            <Text style={styles.currentUserBadgeText}>Tú</Text>
                          </View>
                        )}
                        {!u.is_active && (
                          <View style={styles.inactiveBadge}>
                            <Text style={styles.inactiveBadgeText}>Inactivo</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.userItemEmail}>{u.email}</Text>
                      <View style={styles.userItemRoleRow}>
                        <TouchableOpacity
                          style={[styles.roleBadge, u.role === 'admin' && styles.roleBadgeActive]}
                          onPress={() => u.id !== user?.id && handleUpdateUserRole(u.id, 'admin')}
                          disabled={u.id === user?.id}
                        >
                          <Text style={[styles.roleBadgeText, u.role === 'admin' && styles.roleBadgeTextActive]}>Admin</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.roleBadge, u.role === 'vendedor' && styles.roleBadgeActive]}
                          onPress={() => u.id !== user?.id && handleUpdateUserRole(u.id, 'vendedor')}
                          disabled={u.id === user?.id}
                        >
                          <Text style={[styles.roleBadgeText, u.role === 'vendedor' && styles.roleBadgeTextActive]}>Vendedor</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.roleBadge, u.role === 'cajero' && styles.roleBadgeActive]}
                          onPress={() => u.id !== user?.id && handleUpdateUserRole(u.id, 'cajero')}
                          disabled={u.id === user?.id}
                        >
                          <Text style={[styles.roleBadgeText, u.role === 'cajero' && styles.roleBadgeTextActive]}>Cajero</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    {u.id !== user?.id && (
                      <TouchableOpacity
                        style={[styles.toggleActiveBtn, !u.is_active && styles.toggleActiveBtnActive]}
                        onPress={() => handleToggleUserActive(u.id, u.is_active)}
                      >
                        <Ionicons
                          name={u.is_active ? 'close-circle' : 'checkmark-circle'}
                          size={24}
                          color={u.is_active ? '#EF4444' : '#10B981'}
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                ))
              )}
              <View style={styles.userInfoNote}>
                <Ionicons name="information-circle" size={18} color="#64748B" />
                <Text style={styles.userInfoNoteText}>
                  Toca los badges de rol para cambiar permisos. El icono rojo desactiva el usuario.
                </Text>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollView: { flex: 1 },
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#fff' },
  businessCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', marginHorizontal: 16, padding: 20, borderRadius: 16, marginBottom: 16 },
  businessIconContainer: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#3B82F622', justifyContent: 'center', alignItems: 'center' },
  businessInfo: { flex: 1, marginLeft: 16 },
  businessName: { fontSize: 18, fontWeight: '700', color: '#fff' },
  businessDetails: { fontSize: 14, color: '#94A3B8', marginTop: 4 },
  quickStats: { flexDirection: 'row', backgroundColor: '#1E293B', marginHorizontal: 16, padding: 16, borderRadius: 16, marginBottom: 24 },
  quickStatItem: { flex: 1, alignItems: 'center' },
  quickStatValue: { fontSize: 20, fontWeight: '700', color: '#fff', marginTop: 8 },
  quickStatLabel: { fontSize: 12, color: '#64748B', marginTop: 4 },
  quickStatDivider: { width: 1, backgroundColor: '#334155' },
  menuSection: { marginBottom: 24 },
  menuSectionTitle: { fontSize: 13, fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: 1, marginHorizontal: 16, marginBottom: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', marginHorizontal: 16, padding: 16, borderRadius: 12, marginBottom: 8 },
  menuIconContainer: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  menuItemContent: { flex: 1, marginLeft: 14 },
  menuItemTitle: { fontSize: 16, fontWeight: '600', color: '#fff' },
  menuItemSubtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  menuItemBadge: { backgroundColor: '#3B82F622', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginRight: 8 },
  menuItemBadgeText: { color: '#3B82F6', fontSize: 12, fontWeight: '600' },
  versionContainer: { alignItems: 'center', paddingVertical: 32 },
  versionText: { fontSize: 14, color: '#64748B' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#fff' },
  addItemBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#10B981', marginHorizontal: 20, marginVertical: 16, padding: 14, borderRadius: 12 },
  addItemBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  listContainer: { paddingHorizontal: 20, maxHeight: 400 },
  listItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0F172A', padding: 14, borderRadius: 12, marginBottom: 8 },
  listItemInfo: { flex: 1 },
  listItemName: { fontSize: 15, fontWeight: '600', color: '#fff' },
  listItemSubtext: { fontSize: 13, color: '#64748B', marginTop: 2 },
  editBtn: { width: 36, height: 36, borderRadius: 8, backgroundColor: '#3B82F622', justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  deleteBtn: { width: 36, height: 36, borderRadius: 8, backgroundColor: '#EF444422', justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: '#64748B', textAlign: 'center', paddingVertical: 40 },
  formContainer: { padding: 20 },
  formGroup: { marginBottom: 16 },
  formLabel: { fontSize: 14, color: '#94A3B8', marginBottom: 8 },
  formInput: { backgroundColor: '#0F172A', borderRadius: 12, padding: 14, color: '#fff', fontSize: 16, borderWidth: 1, borderColor: '#334155' },
  formActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  formRow: { flexDirection: 'row' },
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#334155', alignItems: 'center' },
  cancelBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  saveBtn: { flex: 2, paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981', alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  disabledBtn: { opacity: 0.5 },
  colorPicker: { flexDirection: 'row', gap: 12 },
  colorOption: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: 'transparent' },
  colorOptionSelected: { borderColor: '#fff' },
  categoryChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#0F172A', marginRight: 8, borderWidth: 1, borderColor: '#334155' },
  categoryChipActive: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  categoryChipText: { color: '#94A3B8', fontSize: 14 },
  categoryChipTextActive: { color: '#fff' },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 16 },
  expenseItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0F172A', padding: 14, borderRadius: 12, marginBottom: 8 },
  expenseInfo: { flex: 1 },
  expenseName: { fontSize: 14, fontWeight: '500', color: '#fff' },
  expenseCategory: { fontSize: 12, color: '#64748B', marginTop: 2 },
  expenseAmount: { fontSize: 16, fontWeight: '600', color: '#EF4444', marginRight: 12 },
  currencySelector: { flexDirection: 'row', gap: 12 },
  currencyOption: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#0F172A', alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  currencyOptionActive: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  currencyText: { color: '#94A3B8', fontSize: 16, fontWeight: '600' },
  currencyTextActive: { color: '#fff' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  smallAddBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#3B82F6', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  smallAddBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  emptyItemsText: { color: '#64748B', fontSize: 14, textAlign: 'center', paddingVertical: 20 },
  purchaseItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0F172A', padding: 12, borderRadius: 10, marginBottom: 8 },
  purchaseItemInfo: { flex: 1 },
  purchaseItemName: { fontSize: 14, fontWeight: '500', color: '#fff' },
  purchaseItemDetails: { fontSize: 12, color: '#64748B', marginTop: 2 },
  purchaseTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#10B98122', padding: 14, borderRadius: 12, marginBottom: 16 },
  purchaseTotalLabel: { fontSize: 16, fontWeight: '600', color: '#10B981' },
  purchaseTotalValue: { fontSize: 20, fontWeight: '700', color: '#10B981' },
  historyItem: { backgroundColor: '#0F172A', padding: 14, borderRadius: 12, marginBottom: 8 },
  historyItemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  historyItemNumber: { fontSize: 14, fontWeight: '600', color: '#3B82F6' },
  historyItemDate: { fontSize: 12, color: '#64748B' },
  historyItemSupplier: { fontSize: 14, color: '#fff' },
  historyItemTotal: { fontSize: 16, fontWeight: '600', color: '#10B981', marginTop: 4 },
  smallModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  smallModalContent: { backgroundColor: '#1E293B', borderRadius: 16, padding: 20, width: '100%', maxHeight: '80%' },
  smallModalTitle: { fontSize: 18, fontWeight: '700', color: '#fff', marginBottom: 16, textAlign: 'center' },
  productSelectItem: { backgroundColor: '#0F172A', padding: 12, borderRadius: 10, marginBottom: 6, borderWidth: 1, borderColor: '#334155' },
  productSelectItemActive: { borderColor: '#3B82F6', backgroundColor: '#3B82F622' },
  productSelectName: { fontSize: 14, fontWeight: '500', color: '#fff' },
  productSelectSku: { fontSize: 12, color: '#64748B' },
  invoiceItem: { backgroundColor: '#0F172A', padding: 14, borderRadius: 12, marginBottom: 8 },
  invoiceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  invoiceNumber: { fontSize: 16, fontWeight: '600', color: '#3B82F6' },
  invoiceStatusBadge: { backgroundColor: '#F59E0B22', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  invoiceStatusText: { color: '#F59E0B', fontSize: 12, fontWeight: '600' },
  invoiceCustomer: { fontSize: 14, color: '#fff', marginBottom: 2 },
  invoiceDate: { fontSize: 12, color: '#64748B' },
  invoiceFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#334155' },
  invoiceTotal: { fontSize: 20, fontWeight: '700', color: '#10B981' },
  invoiceActions: { flexDirection: 'row', gap: 8 },
  payBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#10B981', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  payBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  cancelInvoiceBtn: { width: 36, height: 36, borderRadius: 8, backgroundColor: '#EF444422', justifyContent: 'center', alignItems: 'center' },
  emptyInvoices: { alignItems: 'center', paddingVertical: 60 },
  emptyInvoicesText: { fontSize: 16, color: '#10B981', marginTop: 16 },
  // Payment Status Selector
  paymentStatusSelector: { flexDirection: 'row', gap: 12 },
  paymentStatusOption: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155' },
  paymentStatusOptionPending: { backgroundColor: '#F59E0B22', borderColor: '#F59E0B' },
  paymentStatusOptionPaid: { backgroundColor: '#10B98122', borderColor: '#10B981' },
  paymentStatusText: { color: '#94A3B8', fontSize: 14, fontWeight: '500' },
  // Pending Purchases
  pendingPurchaseItem: { backgroundColor: '#0F172A', padding: 14, borderRadius: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: '#F59E0B' },
  pendingPurchaseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  pendingPurchaseNumber: { fontSize: 15, fontWeight: '600', color: '#3B82F6' },
  pendingBadge: { backgroundColor: '#F59E0B22', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  pendingBadgeText: { color: '#F59E0B', fontSize: 11, fontWeight: '600' },
  pendingPurchaseSupplier: { fontSize: 14, color: '#fff', marginBottom: 2 },
  pendingPurchaseDate: { fontSize: 12, color: '#64748B' },
  pendingPurchaseFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#334155' },
  pendingPurchaseTotal: { fontSize: 18, fontWeight: '700', color: '#F59E0B' },
  payPurchaseBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#10B981', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  payPurchaseBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  sectionDivider: { height: 1, backgroundColor: '#334155', marginVertical: 20 },
  // History status badges
  historyStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  paidBadge: { backgroundColor: '#10B98122' },
  pendingHistoryBadge: { backgroundColor: '#F59E0B22' },
  historyStatusText: { fontSize: 11, fontWeight: '600' },
  paidText: { color: '#10B981' },
  pendingText: { color: '#F59E0B' },
  historyItemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  // Logo styles
  logoSelector: { backgroundColor: '#0F172A', borderRadius: 12, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  logoPreview: { width: 100, height: 100, borderRadius: 12 },
  logoPlaceholder: { alignItems: 'center', paddingVertical: 20 },
  logoPlaceholderText: { color: '#64748B', fontSize: 14, marginTop: 8 },
  removeLogo: { marginTop: 10, alignItems: 'center' },
  removeLogoText: { color: '#EF4444', fontSize: 14, fontWeight: '500' },
  // Switch row styles
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0F172A', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  switchInfo: { flex: 1 },
  switchLabel: { fontSize: 16, color: '#fff', fontWeight: '500' },
  switchDescription: { fontSize: 12, color: '#64748B', marginTop: 2 },
  // User Profile Card
  userCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', marginHorizontal: 16, padding: 16, borderRadius: 16, marginBottom: 16 },
  userAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#3B82F6', justifyContent: 'center', alignItems: 'center' },
  userInfo: { flex: 1, marginLeft: 14 },
  userName: { fontSize: 18, fontWeight: '600', color: '#fff' },
  userRole: { fontSize: 14, color: '#10B981', marginTop: 2 },
  logoutBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EF444422', justifyContent: 'center', alignItems: 'center' },
  businessLogo: { width: 56, height: 56, borderRadius: 16 },
  // Users Modal
  userItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0F172A', padding: 14, borderRadius: 12, marginBottom: 12 },
  userItemAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6366F1', justifyContent: 'center', alignItems: 'center' },
  userItemInfo: { flex: 1, marginLeft: 12 },
  userItemNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  userItemName: { fontSize: 16, fontWeight: '600', color: '#fff' },
  currentUserBadge: { backgroundColor: '#3B82F622', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  currentUserBadgeText: { color: '#3B82F6', fontSize: 11, fontWeight: '600' },
  userItemEmail: { fontSize: 13, color: '#64748B', marginTop: 2 },
  userItemRoleRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  roleBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#334155' },
  roleBadgeActive: { backgroundColor: '#6366F6' },
  roleBadgeText: { color: '#94A3B8', fontSize: 12, fontWeight: '500' },
  roleBadgeTextActive: { color: '#fff' },
  toggleActiveBtn: { padding: 8 },
  toggleActiveBtnActive: {},
  userInfoNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#0F172A', padding: 14, borderRadius: 12, marginTop: 16 },
  userInfoNoteText: { flex: 1, color: '#64748B', fontSize: 13, lineHeight: 18 },
  // Add User Form
  addUserForm: { backgroundColor: '#0F172A', padding: 16, borderRadius: 12, marginBottom: 16 },
  addUserFormTitle: { fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 16 },
  roleSelector: { flexDirection: 'row', gap: 8 },
  roleSelectorOption: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#1E293B', alignItems: 'center' },
  roleSelectorOptionActive: { backgroundColor: '#6366F1' },
  roleSelectorText: { color: '#94A3B8', fontSize: 13, fontWeight: '500' },
  roleSelectorTextActive: { color: '#fff' },
  addUserFormActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  cancelUserBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: '#334155', alignItems: 'center' },
  cancelUserBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  createUserBtn: { flex: 2, paddingVertical: 12, borderRadius: 10, backgroundColor: '#10B981', alignItems: 'center' },
  createUserBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  inactiveBadge: { backgroundColor: '#EF444422', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginLeft: 4 },
  inactiveBadgeText: { color: '#EF4444', fontSize: 11, fontWeight: '600' },
});
