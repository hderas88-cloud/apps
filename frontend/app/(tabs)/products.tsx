import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  getProducts,
  getCategories,
  createProduct,
  updateProduct,
  deleteProduct,
  countSingleProduct,
  generateSku,
  getSettings,
} from '../../src/services/api';
import { Product, Category, Settings } from '../../src/types';
import { formatCurrency } from '../../src/utils/formatters';

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showLowStock, setShowLowStock] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showCountModal, setShowCountModal] = useState(false);
  const [countingProduct, setCountingProduct] = useState<Product | null>(null);
  const [countedStock, setCountedStock] = useState('');
  const [countNotes, setCountNotes] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category_id: '',
    price: '',
    cost: '',
    stock: '',
    min_stock: '5',
    barcode: '',
    description: '',
    image: '' as string | null,
  });

  const fetchData = async () => {
    try {
      const [productsData, categoriesData, settingsData] = await Promise.all([
        getProducts({ low_stock: showLowStock, active_only: false }),
        getCategories(),
        getSettings(),
      ]);
      setProducts(productsData);
      setCategories(categoriesData);
      setSettings(settingsData);
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [showLowStock]);

  useEffect(() => {
    fetchData();
  }, [showLowStock]);

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.sku.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || product.category_id === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (permissionResult.granted === false) {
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
      setFormData({ ...formData, image: `data:image/jpeg;base64,${result.assets[0].base64}` });
    }
  };

  const takePhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    
    if (permissionResult.granted === false) {
      Alert.alert('Permiso requerido', 'Se necesita permiso para acceder a la cámara');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setFormData({ ...formData, image: `data:image/jpeg;base64,${result.assets[0].base64}` });
    }
  };

  const showImageOptions = () => {
    Alert.alert(
      'Agregar Imagen',
      'Selecciona una opción',
      [
        { text: 'Tomar Foto', onPress: takePhoto },
        { text: 'Elegir de Galería', onPress: pickImage },
        { text: 'Cancelar', style: 'cancel' },
      ]
    );
  };

  const openAddModal = async () => {
    setEditingProduct(null);
    
    // Don't generate SKU here - it will be generated on save if auto_sku is enabled
    setFormData({
      name: '',
      sku: '',
      category_id: categories[0]?.id || '',
      price: '',
      cost: '',
      stock: '0',
      min_stock: '5',
      barcode: '',
      description: '',
      image: null,
    });
    setShowModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      sku: product.sku,
      category_id: product.category_id || '',
      price: product.price.toString(),
      cost: product.cost.toString(),
      stock: product.stock.toString(),
      min_stock: product.min_stock.toString(),
      barcode: product.barcode || '',
      description: product.description || '',
      image: product.image || null,
    });
    setShowModal(true);
  };

  const openCountModal = (product: Product) => {
    setCountingProduct(product);
    setCountedStock(product.stock.toString());
    setCountNotes('');
    setShowCountModal(true);
  };

  const handleSaveCount = async () => {
    if (!countingProduct) return;
    
    const counted = parseInt(countedStock);
    if (isNaN(counted) || counted < 0) {
      Alert.alert('Error', 'Ingresa una cantidad válida');
      return;
    }

    setSaving(true);
    try {
      const result = await countSingleProduct(countingProduct.id, counted, countNotes);
      
      Alert.alert(
        'Conteo Completado',
        `Producto: ${result.product_name}\n` +
        `Stock anterior: ${result.previous_stock}\n` +
        `Stock nuevo: ${result.new_stock}\n` +
        `Diferencia: ${result.difference > 0 ? '+' : ''}${result.difference}`
      );
      
      setShowCountModal(false);
      await fetchData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Error al guardar conteo');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.sku || !formData.price || !formData.cost) {
      Alert.alert('Error', 'Por favor completa todos los campos requeridos');
      return;
    }

    setSaving(true);
    try {
      const productData = {
        name: formData.name,
        sku: formData.sku,
        category_id: formData.category_id || undefined,
        price: parseFloat(formData.price),
        cost: parseFloat(formData.cost),
        stock: parseInt(formData.stock) || 0,
        min_stock: parseInt(formData.min_stock) || 5,
        barcode: formData.barcode || undefined,
        description: formData.description || undefined,
        image: formData.image || undefined,
        is_active: true,
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, productData);
      } else {
        await createProduct(productData);
      }

      setShowModal(false);
      await fetchData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Error al guardar producto');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (product: Product) => {
    Alert.alert(
      'Eliminar Producto',
      `¿Estás seguro de eliminar "${product.name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProduct(product.id);
              await fetchData();
            } catch (error) {
              Alert.alert('Error', 'Error al eliminar producto');
            }
          },
        },
      ]
    );
  };

  const getCategoryName = (categoryId?: string) => {
    if (!categoryId) return 'Sin categoría';
    const category = categories.find((c) => c.id === categoryId);
    return category?.name || 'Sin categoría';
  };

  const getCategoryColor = (categoryId?: string) => {
    const category = categories.find((c) => c.id === categoryId);
    return category?.color || '#3B82F6';
  };

  const renderProductItem = ({ item: product }: { item: Product }) => (
    <TouchableOpacity
      style={[styles.productCard, { borderLeftColor: getCategoryColor(product.category_id) }]}
      onPress={() => openEditModal(product)}
      activeOpacity={0.7}
    >
      <View style={styles.productHeader}>
        {product.image ? (
          <Image source={{ uri: product.image }} style={styles.productImage} />
        ) : (
          <View style={styles.productImagePlaceholder}>
            <Ionicons name="cube-outline" size={28} color="#64748B" />
          </View>
        )}
        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={1}>
            {product.name}
          </Text>
          <Text style={styles.productSku}>{product.sku}</Text>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryBadgeText}>{getCategoryName(product.category_id)}</Text>
          </View>
        </View>
      </View>
      <View style={styles.productDetails}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Precio</Text>
          <Text style={styles.detailValue}>{formatCurrency(product.price)}</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Costo</Text>
          <Text style={styles.detailValue}>{formatCurrency(product.cost)}</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Stock</Text>
          <Text
            style={[
              styles.detailValue,
              product.stock <= product.min_stock && styles.lowStockText,
            ]}
          >
            {product.stock}
          </Text>
        </View>
      </View>
      <View style={styles.productActions}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => openCountModal(product)}
        >
          <Ionicons name="calculator-outline" size={18} color="#10B981" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => openEditModal(product)}
        >
          <Ionicons name="create-outline" size={18} color="#3B82F6" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => handleDelete(product)}
        >
          <Ionicons name="trash-outline" size={18} color="#EF4444" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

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
      <View style={styles.header}>
        <Text style={styles.title}>Productos</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#64748B" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar productos..."
          placeholderTextColor="#64748B"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#64748B" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filtersContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersContent}
        >
          <TouchableOpacity
            style={[styles.filterChip, !selectedCategory && !showLowStock && styles.filterChipActive]}
            onPress={() => {
              setSelectedCategory(null);
              setShowLowStock(false);
            }}
          >
            <Text style={[styles.filterChipText, !selectedCategory && !showLowStock && styles.filterChipTextActive]}>
              Todos ({products.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, showLowStock && styles.filterChipWarning]}
            onPress={() => {
              setShowLowStock(!showLowStock);
              setSelectedCategory(null);
            }}
          >
            <Ionicons
              name="warning"
              size={14}
              color={showLowStock ? '#F59E0B' : '#64748B'}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.filterChipText, showLowStock && { color: '#F59E0B' }]}>
              Stock Bajo
            </Text>
          </TouchableOpacity>
          {categories.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.filterChip,
                selectedCategory === category.id && styles.filterChipActive,
              ]}
              onPress={() => {
                setSelectedCategory(selectedCategory === category.id ? null : category.id);
                setShowLowStock(false);
              }}
            >
              <View
                style={[styles.categoryDot, { backgroundColor: category.color }]}
              />
              <Text
                style={[
                  styles.filterChipText,
                  selectedCategory === category.id && styles.filterChipTextActive,
                ]}
              >
                {category.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filteredProducts}
        renderItem={renderProductItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="cube-outline" size={64} color="#64748B" />
            <Text style={styles.emptyText}>No se encontraron productos</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={openAddModal}>
              <Ionicons name="add" size={20} color="#fff" />
              <Text style={styles.emptyBtnText}>Agregar Producto</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <Modal visible={showModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingProduct ? 'Editar Producto' : 'Agregar Producto'}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
              {/* Image Picker */}
              <View style={styles.imageSection}>
                <Text style={styles.formLabel}>Imagen del Producto</Text>
                <TouchableOpacity style={styles.imagePickerBtn} onPress={showImageOptions}>
                  {formData.image ? (
                    <Image source={{ uri: formData.image }} style={styles.previewImage} />
                  ) : (
                    <View style={styles.imagePickerPlaceholder}>
                      <Ionicons name="camera" size={32} color="#64748B" />
                      <Text style={styles.imagePickerText}>Agregar Imagen</Text>
                    </View>
                  )}
                </TouchableOpacity>
                {formData.image && (
                  <TouchableOpacity 
                    style={styles.removeImageBtn}
                    onPress={() => setFormData({ ...formData, image: null })}
                  >
                    <Ionicons name="trash" size={16} color="#EF4444" />
                    <Text style={styles.removeImageText}>Eliminar imagen</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nombre del Producto *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Ingresa el nombre"
                  placeholderTextColor="#64748B"
                  value={formData.name}
                  onChangeText={(text) => setFormData({ ...formData, name: text })}
                />
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>SKU {!settings?.auto_sku && '*'}</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder={settings?.auto_sku && !editingProduct ? "Se generará automáticamente" : "SKU"}
                    placeholderTextColor="#64748B"
                    value={formData.sku}
                    onChangeText={(text) => setFormData({ ...formData, sku: text })}
                    editable={!editingProduct}
                  />
                  {settings?.auto_sku && !editingProduct && !formData.sku && (
                    <Text style={styles.autoSkuHint}>Deja vacío para generar código automático</Text>
                  )}
                </View>
                <View style={[styles.formGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.formLabel}>Código de Barras</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Código"
                    placeholderTextColor="#64748B"
                    value={formData.barcode}
                    onChangeText={(text) => setFormData({ ...formData, barcode: text })}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Categoría</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.categorySelector}
                >
                  {categories.map((category) => (
                    <TouchableOpacity
                      key={category.id}
                      style={[
                        styles.categorySelectorItem,
                        formData.category_id === category.id && styles.categorySelectorItemActive,
                        { borderColor: category.color },
                      ]}
                      onPress={() => setFormData({ ...formData, category_id: category.id })}
                    >
                      <Text
                        style={[
                          styles.categorySelectorText,
                          formData.category_id === category.id && { color: '#fff' },
                        ]}
                      >
                        {category.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Precio *</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="0.00"
                    placeholderTextColor="#64748B"
                    value={formData.price}
                    onChangeText={(text) => setFormData({ ...formData, price: text })}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.formLabel}>Costo *</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="0.00"
                    placeholderTextColor="#64748B"
                    value={formData.cost}
                    onChangeText={(text) => setFormData({ ...formData, cost: text })}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Stock</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="0"
                    placeholderTextColor="#64748B"
                    value={formData.stock}
                    onChangeText={(text) => setFormData({ ...formData, stock: text })}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.formLabel}>Stock Mínimo</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="5"
                    placeholderTextColor="#64748B"
                    value={formData.min_stock}
                    onChangeText={(text) => setFormData({ ...formData, min_stock: text })}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Descripción</Text>
                <TextInput
                  style={[styles.formInput, styles.formTextarea]}
                  placeholder="Descripción del producto"
                  placeholderTextColor="#64748B"
                  value={formData.description}
                  onChangeText={(text) => setFormData({ ...formData, description: text })}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, saving && styles.savingBtn]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editingProduct ? 'Actualizar' : 'Agregar'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Count Modal */}
      <Modal visible={showCountModal} animationType="fade" transparent>
        <View style={styles.countModalOverlay}>
          <View style={styles.countModal}>
            <View style={styles.countModalHeader}>
              <Ionicons name="calculator" size={32} color="#10B981" />
              <Text style={styles.countModalTitle}>Conteo Físico</Text>
            </View>

            {countingProduct && (
              <>
                <View style={styles.countProductInfo}>
                  <Text style={styles.countProductName}>{countingProduct.name}</Text>
                  <Text style={styles.countProductSku}>{countingProduct.sku}</Text>
                </View>

                <View style={styles.countStockInfo}>
                  <View style={styles.countStockItem}>
                    <Text style={styles.countStockLabel}>Stock en Sistema</Text>
                    <Text style={styles.countStockValue}>{countingProduct.stock}</Text>
                  </View>
                  <View style={styles.countStockDivider}>
                    <Ionicons name="arrow-forward" size={24} color="#64748B" />
                  </View>
                  <View style={styles.countStockItem}>
                    <Text style={styles.countStockLabel}>Stock Físico</Text>
                    <TextInput
                      style={styles.countStockInput}
                      value={countedStock}
                      onChangeText={setCountedStock}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor="#64748B"
                    />
                  </View>
                </View>

                {countedStock && parseInt(countedStock) !== countingProduct.stock && (
                  <View style={[
                    styles.countDifference,
                    parseInt(countedStock) > countingProduct.stock ? styles.countDifferencePositive : styles.countDifferenceNegative
                  ]}>
                    <Text style={styles.countDifferenceLabel}>Diferencia:</Text>
                    <Text style={[
                      styles.countDifferenceValue,
                      parseInt(countedStock) > countingProduct.stock ? styles.positiveText : styles.negativeText
                    ]}>
                      {parseInt(countedStock) - countingProduct.stock > 0 ? '+' : ''}{parseInt(countedStock) - countingProduct.stock}
                    </Text>
                  </View>
                )}

                <View style={styles.countNotesGroup}>
                  <Text style={styles.countNotesLabel}>Notas (opcional)</Text>
                  <TextInput
                    style={styles.countNotesInput}
                    value={countNotes}
                    onChangeText={setCountNotes}
                    placeholder="Ej: Ajuste por inventario dañado"
                    placeholderTextColor="#64748B"
                    multiline
                  />
                </View>
              </>
            )}

            <View style={styles.countModalActions}>
              <TouchableOpacity
                style={styles.countCancelBtn}
                onPress={() => setShowCountModal(false)}
              >
                <Text style={styles.countCancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.countSaveBtn, saving && styles.savingBtn]}
                onPress={handleSaveCount}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.countSaveBtnText}>Guardar Conteo</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#fff' },
  addBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#10B981', justifyContent: 'center', alignItems: 'center' },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', marginHorizontal: 16, marginBottom: 12, borderRadius: 12, paddingHorizontal: 12 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, height: 48, color: '#fff', fontSize: 16 },
  filtersContainer: { marginBottom: 12 },
  filtersContent: { paddingHorizontal: 16 },
  filterChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#1E293B', marginRight: 8 },
  filterChipActive: { backgroundColor: '#3B82F6' },
  filterChipWarning: { backgroundColor: '#F59E0B22', borderWidth: 1, borderColor: '#F59E0B' },
  filterChipText: { color: '#94A3B8', fontSize: 13, fontWeight: '500' },
  filterChipTextActive: { color: '#fff' },
  categoryDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  listContainer: { paddingHorizontal: 16, paddingBottom: 20 },
  productCard: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16, marginBottom: 12, borderLeftWidth: 4 },
  productHeader: { flexDirection: 'row', marginBottom: 12 },
  productImage: { width: 56, height: 56, borderRadius: 12 },
  productImagePlaceholder: { width: 56, height: 56, backgroundColor: '#0F172A', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  productInfo: { flex: 1, marginLeft: 12 },
  productName: { fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 2 },
  productSku: { fontSize: 13, color: '#64748B', marginBottom: 6 },
  categoryBadge: { backgroundColor: '#0F172A', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start' },
  categoryBadgeText: { fontSize: 11, color: '#94A3B8' },
  productDetails: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#334155', paddingTop: 12 },
  detailItem: { alignItems: 'center' },
  detailLabel: { fontSize: 11, color: '#64748B', marginBottom: 4 },
  detailValue: { fontSize: 15, fontWeight: '600', color: '#fff' },
  lowStockText: { color: '#F59E0B' },
  productActions: { position: 'absolute', top: 16, right: 16, flexDirection: 'row', gap: 8 },
  actionBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyText: { color: '#64748B', fontSize: 16, marginTop: 16, marginBottom: 20 },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#10B981', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  emptyBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#fff' },
  formContainer: { padding: 20 },
  formGroup: { marginBottom: 16 },
  formRow: { flexDirection: 'row' },
  formLabel: { fontSize: 14, color: '#94A3B8', marginBottom: 8 },
  formInput: { backgroundColor: '#0F172A', borderRadius: 12, padding: 14, color: '#fff', fontSize: 16, borderWidth: 1, borderColor: '#334155' },
  formTextarea: { height: 80, textAlignVertical: 'top' },
  categorySelector: { flexDirection: 'row' },
  categorySelectorItem: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#0F172A', marginRight: 8, borderWidth: 1, borderColor: '#334155' },
  categorySelectorItemActive: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  categorySelectorText: { color: '#94A3B8', fontSize: 13, fontWeight: '500' },
  modalActions: { flexDirection: 'row', padding: 20, gap: 12, borderTopWidth: 1, borderTopColor: '#334155' },
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#334155', alignItems: 'center' },
  cancelBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  saveBtn: { flex: 2, paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981', alignItems: 'center' },
  savingBtn: { opacity: 0.7 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  // Image picker styles
  imageSection: { marginBottom: 20, alignItems: 'center' },
  imagePickerBtn: { width: 150, height: 150, borderRadius: 16, overflow: 'hidden', backgroundColor: '#0F172A', borderWidth: 2, borderColor: '#334155', borderStyle: 'dashed' },
  imagePickerPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  imagePickerText: { color: '#64748B', fontSize: 14, marginTop: 8 },
  previewImage: { width: '100%', height: '100%' },
  removeImageBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#EF444422', borderRadius: 8 },
  removeImageText: { color: '#EF4444', fontSize: 14 },
  // Count Modal Styles
  countModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  countModal: { backgroundColor: '#1E293B', borderRadius: 24, padding: 24, width: '100%', maxWidth: 400 },
  countModalHeader: { alignItems: 'center', marginBottom: 20 },
  countModalTitle: { fontSize: 22, fontWeight: '700', color: '#fff', marginTop: 12 },
  countProductInfo: { alignItems: 'center', marginBottom: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  countProductName: { fontSize: 18, fontWeight: '600', color: '#fff', textAlign: 'center' },
  countProductSku: { fontSize: 14, color: '#64748B', marginTop: 4 },
  countStockInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  countStockItem: { alignItems: 'center', flex: 1 },
  countStockLabel: { fontSize: 12, color: '#64748B', marginBottom: 8 },
  countStockValue: { fontSize: 32, fontWeight: '700', color: '#fff' },
  countStockInput: { fontSize: 32, fontWeight: '700', color: '#10B981', backgroundColor: '#0F172A', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8, textAlign: 'center', minWidth: 100, borderWidth: 2, borderColor: '#10B981' },
  countStockDivider: { paddingHorizontal: 16 },
  countDifference: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, marginBottom: 16 },
  countDifferencePositive: { backgroundColor: '#10B98122' },
  countDifferenceNegative: { backgroundColor: '#EF444422' },
  countDifferenceLabel: { fontSize: 14, color: '#94A3B8' },
  countDifferenceValue: { fontSize: 20, fontWeight: '700' },
  positiveText: { color: '#10B981' },
  negativeText: { color: '#EF4444' },
  countNotesGroup: { marginBottom: 20 },
  countNotesLabel: { fontSize: 14, color: '#94A3B8', marginBottom: 8 },
  countNotesInput: { backgroundColor: '#0F172A', borderRadius: 12, padding: 14, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#334155', minHeight: 60, textAlignVertical: 'top' },
  countModalActions: { flexDirection: 'row', gap: 12 },
  countCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#334155', alignItems: 'center' },
  countCancelBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  countSaveBtn: { flex: 2, paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981', alignItems: 'center' },
  countSaveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  autoSkuHint: { color: '#10B981', fontSize: 11, marginTop: 4 },
});
