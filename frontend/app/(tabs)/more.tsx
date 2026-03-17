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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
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
  getExpenses,
  createExpense,
  deleteExpense,
} from '../../src/services/api';
import { Settings, Customer, Supplier, Category, ExpenseCategory, Expense } from '../../src/types';
import { formatCurrency, formatDate } from '../../src/utils/formatters';

type ModalType = 'customers' | 'suppliers' | 'categories' | 'expenses' | 'settings' | null;

export default function More() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  // Forms
  const [customerForm, setCustomerForm] = useState({ name: '', email: '', phone: '', address: '' });
  const [supplierForm, setSupplierForm] = useState({ name: '', email: '', phone: '', contact_person: '' });
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '', color: '#3B82F6' });
  const [expenseForm, setExpenseForm] = useState({ category_id: '', amount: '', description: '' });
  const [settingsForm, setSettingsForm] = useState({ business_name: '', tax_rate: '', currency: 'USD', phone: '', email: '', address: '' });

  const fetchAllData = async () => {
    try {
      const [settingsData, customersData, suppliersData, categoriesData, expCategoriesData, expensesData] = await Promise.all([
        getSettings(),
        getCustomers(),
        getSuppliers(),
        getCategories(),
        getExpenseCategories(),
        getExpenses(),
      ]);
      setSettings(settingsData);
      setCustomers(customersData);
      setSuppliers(suppliersData);
      setCategories(categoriesData);
      setExpenseCategories(expCategoriesData);
      setExpenses(expensesData);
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
  }, []);

  useEffect(() => {
    fetchAllData();
  }, []);

  // Customer handlers
  const handleSaveCustomer = async () => {
    if (!customerForm.name) {
      Alert.alert('Error', 'El nombre es requerido');
      return;
    }
    setSaving(true);
    try {
      if (editingItem) {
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
      if (editingItem) {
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
      if (editingItem) {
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
      setActiveModal(null);
      setExpenseForm({ category_id: '', amount: '', description: '' });
      const updatedExpenses = await getExpenses();
      setExpenses(updatedExpenses);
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

  const openCustomersModal = () => {
    setActiveModal('customers');
    setEditingItem(null);
    setCustomerForm({ name: '', email: '', phone: '', address: '' });
  };

  const openSuppliersModal = () => {
    setActiveModal('suppliers');
    setEditingItem(null);
    setSupplierForm({ name: '', email: '', phone: '', contact_person: '' });
  };

  const openCategoriesModal = () => {
    setActiveModal('categories');
    setEditingItem(null);
    setCategoryForm({ name: '', description: '', color: '#3B82F6' });
  };

  const openExpensesModal = () => {
    setActiveModal('expenses');
    setExpenseForm({ category_id: expenseCategories[0]?.id || '', amount: '', description: '' });
  };

  const openSettingsModal = () => {
    setActiveModal('settings');
    setSettingsForm({
      business_name: settings?.business_name || '',
      tax_rate: settings?.tax_rate?.toString() || '0',
      currency: settings?.currency || 'USD',
      phone: settings?.phone || '',
      email: settings?.email || '',
      address: settings?.address || '',
    });
  };

  const menuItems = [
    { id: 'customers', title: 'Clientes', subtitle: 'Gestionar base de datos de clientes', icon: 'people', color: '#3B82F6', count: customers.length, action: openCustomersModal },
    { id: 'suppliers', title: 'Proveedores', subtitle: 'Gestionar base de datos de proveedores', icon: 'business', color: '#8B5CF6', count: suppliers.length, action: openSuppliersModal },
    { id: 'categories', title: 'Categorías', subtitle: 'Gestionar categorías de productos', icon: 'grid', color: '#06B6D4', count: categories.length, action: openCategoriesModal },
    { id: 'expenses', title: 'Gastos', subtitle: 'Registrar gastos del negocio', icon: 'receipt', color: '#EF4444', count: expenses.length, action: openExpensesModal },
    { id: 'settings', title: 'Configuración', subtitle: 'Ajustes de la aplicación', icon: 'settings', color: '#64748B', action: openSettingsModal },
  ];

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

        {/* Business Card */}
        <View style={styles.businessCard}>
          <View style={styles.businessIconContainer}>
            <Ionicons name="storefront" size={32} color="#3B82F6" />
          </View>
          <View style={styles.businessInfo}>
            <Text style={styles.businessName}>{settings?.business_name || 'Mi Negocio'}</Text>
            <Text style={styles.businessDetails}>
              {settings?.currency || 'USD'} • IVA: {settings?.tax_rate || 0}%
            </Text>
          </View>
        </View>

        {/* Quick Stats */}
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

        {/* Menu Items */}
        <View style={styles.menuSection}>
          <Text style={styles.menuSectionTitle}>Gestión</Text>
          {menuItems.map((item) => (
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
                <View style={styles.menuItemBadge}>
                  <Text style={styles.menuItemBadgeText}>{item.count}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={20} color="#64748B" />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Gestor de Negocios v1.0.0</Text>
          <Text style={styles.versionSubtext}>Creado con Expo</Text>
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
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSettings} disabled={saving}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Guardar Configuración</Text>}
              </TouchableOpacity>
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
  versionSubtext: { fontSize: 12, color: '#475569', marginTop: 4 },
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
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#334155', alignItems: 'center' },
  cancelBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  saveBtn: { flex: 2, paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981', alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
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
});
