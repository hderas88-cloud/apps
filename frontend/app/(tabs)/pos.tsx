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
  Image,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as MailComposer from 'expo-mail-composer';
import { getProducts, getCategories, createSale, getCustomers, getSettings, getProductByBarcode } from '../../src/services/api';
import { Product, Category, Customer, PaymentMethod, Settings, Sale } from '../../src/types';
import { useCartStore } from '../../src/store/cartStore';
import { formatCurrency } from '../../src/utils/formatters';

export default function POS() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCartModal, setShowCartModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [discount, setDiscount] = useState(0);
  const [discountInput, setDiscountInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  const cart = useCartStore();

  const fetchData = async () => {
    try {
      const [productsData, categoriesData, customersData, settingsData] = await Promise.all([
        getProducts({ active_only: true }),
        getCategories(),
        getCustomers(),
        getSettings(),
      ]);
      setProducts(productsData);
      setCategories(categoriesData);
      setCustomers(customersData);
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
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (product.barcode && product.barcode.includes(searchQuery));
    const matchesCategory = !selectedCategory || product.category_id === selectedCategory;
    return matchesSearch && matchesCategory && product.stock > 0;
  });

  const handleAddToCart = (product: Product) => {
    const cartItem = cart.items.find((item) => item.product_id === product.id);
    const currentQty = cartItem ? cartItem.quantity : 0;

    if (currentQty >= product.stock) {
      Alert.alert('Sin Stock', `Solo hay ${product.stock} unidades disponibles`);
      return;
    }

    cart.addItem(product);
  };

  const handleBarCodeScanned = async ({ type, data }: { type: string; data: string }) => {
    if (scanned) return;
    setScanned(true);

    try {
      // Try to find product by barcode
      const product = await getProductByBarcode(data);
      if (product) {
        handleAddToCart(product);
        Alert.alert('Producto Encontrado', `${product.name} agregado al carrito`);
      }
    } catch (error) {
      // If not found by barcode, try to find in local products
      const localProduct = products.find(p => p.barcode === data || p.sku === data);
      if (localProduct) {
        handleAddToCart(localProduct);
        Alert.alert('Producto Encontrado', `${localProduct.name} agregado al carrito`);
      } else {
        Alert.alert('No Encontrado', `No se encontró producto con código: ${data}`);
      }
    }

    setShowScannerModal(false);
    setTimeout(() => setScanned(false), 1000);
  };

  const openScanner = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert('Permiso Requerido', 'Se necesita permiso de cámara para escanear códigos');
        return;
      }
    }
    setScanned(false);
    setShowScannerModal(true);
  };

  const handleCheckout = async (paymentMethod: PaymentMethod) => {
    if (cart.items.length === 0) return;

    setProcessing(true);
    try {
      const taxRate = settings?.tax_rate || 0;
      const subtotal = cart.getSubtotal();
      const taxAmount = cart.getTaxAmount(taxRate);
      const total = cart.getTotal(taxRate, discount);

      const sale = await createSale({
        items: cart.items,
        customer_id: selectedCustomer?.id,
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        discount,
        total,
        payment_method: paymentMethod,
      });

      setLastSale(sale);
      cart.clearCart();
      setDiscount(0);
      setDiscountInput('');
      setSelectedCustomer(null);
      setShowPaymentModal(false);
      setShowCartModal(false);
      setShowSuccessModal(true);

      const updatedProducts = await getProducts({ active_only: true });
      setProducts(updatedProducts);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Error al procesar la venta');
    } finally {
      setProcessing(false);
    }
  };

  const handleApplyDiscount = () => {
    const value = parseFloat(discountInput);
    if (isNaN(value) || value < 0) {
      Alert.alert('Error', 'Ingresa un valor de descuento válido');
      return;
    }
    const subtotal = cart.getSubtotal();
    if (value > subtotal) {
      Alert.alert('Error', 'El descuento no puede ser mayor al subtotal');
      return;
    }
    setDiscount(value);
  };

  const generateReceiptHTML = (sale: Sale) => {
    const logoHtml = settings?.logo 
      ? `<img src="${settings.logo}" style="width: 80px; height: 80px; object-fit: contain; margin-bottom: 10px;" />`
      : '';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: 'Courier New', monospace; max-width: 300px; margin: 0 auto; padding: 20px; font-size: 12px; }
            .header { text-align: center; margin-bottom: 20px; border-bottom: 1px dashed #000; padding-bottom: 15px; }
            .business-name { font-size: 18px; font-weight: bold; margin-bottom: 5px; }
            .business-info { font-size: 10px; color: #333; }
            .invoice-info { margin-bottom: 15px; font-size: 11px; }
            .items-header { display: flex; justify-content: space-between; border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 5px; font-weight: bold; }
            .item { display: flex; justify-content: space-between; margin-bottom: 5px; }
            .item-name { flex: 1; }
            .item-qty { width: 40px; text-align: center; }
            .item-price { width: 70px; text-align: right; }
            .totals { margin-top: 15px; border-top: 1px dashed #000; padding-top: 10px; }
            .total-row { display: flex; justify-content: space-between; margin-bottom: 5px; }
            .grand-total { font-size: 16px; font-weight: bold; border-top: 2px solid #000; padding-top: 10px; margin-top: 10px; }
            .footer { text-align: center; margin-top: 20px; border-top: 1px dashed #000; padding-top: 15px; font-size: 11px; }
            .thank-you { font-size: 14px; font-weight: bold; margin-bottom: 5px; }
          </style>
        </head>
        <body>
          <div class="header">
            ${logoHtml}
            <div class="business-name">${settings?.business_name || 'Mi Negocio'}</div>
            <div class="business-info">
              ${settings?.address ? `<div>${settings.address}</div>` : ''}
              ${settings?.phone ? `<div>Tel: ${settings.phone}</div>` : ''}
              ${settings?.email ? `<div>${settings.email}</div>` : ''}
            </div>
          </div>

          <div class="invoice-info">
            <div><strong>Ticket:</strong> ${sale.invoice_number}</div>
            <div><strong>Fecha:</strong> ${new Date(sale.created_at).toLocaleString('es-ES')}</div>
            ${selectedCustomer ? `<div><strong>Cliente:</strong> ${selectedCustomer.name}</div>` : ''}
            <div><strong>Pago:</strong> ${sale.payment_method === 'cash' ? 'Efectivo' : sale.payment_method === 'card' ? 'Tarjeta' : 'Transferencia'}</div>
          </div>

          <div class="items">
            <div class="items-header">
              <span class="item-name">Producto</span>
              <span class="item-qty">Cant</span>
              <span class="item-price">Total</span>
            </div>
            ${sale.items.map(item => `
              <div class="item">
                <span class="item-name">${item.product_name}</span>
                <span class="item-qty">${item.quantity}</span>
                <span class="item-price">${formatCurrency(item.subtotal)}</span>
              </div>
            `).join('')}
          </div>

          <div class="totals">
            <div class="total-row">
              <span>Subtotal:</span>
              <span>${formatCurrency(sale.subtotal)}</span>
            </div>
            ${sale.tax_amount > 0 ? `
              <div class="total-row">
                <span>IVA (${sale.tax_rate}%):</span>
                <span>${formatCurrency(sale.tax_amount)}</span>
              </div>
            ` : ''}
            ${sale.discount > 0 ? `
              <div class="total-row">
                <span>Descuento:</span>
                <span>-${formatCurrency(sale.discount)}</span>
              </div>
            ` : ''}
            <div class="total-row grand-total">
              <span>TOTAL:</span>
              <span>${formatCurrency(sale.total)}</span>
            </div>
          </div>

          <div class="footer">
            <div class="thank-you">${settings?.receipt_message || '¡Gracias por su compra!'}</div>
            <div>Conserve su ticket</div>
          </div>
        </body>
      </html>
    `;
  };

  const handlePrintReceipt = async () => {
    if (!lastSale) return;
    try {
      const html = generateReceiptHTML(lastSale);
      await Print.printAsync({ html });
    } catch (error) {
      Alert.alert('Error', 'No se pudo imprimir el ticket');
    }
  };

  const handleShareReceipt = async () => {
    if (!lastSale) return;
    try {
      const html = generateReceiptHTML(lastSale);
      const { uri } = await Print.printToFileAsync({ html });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Compartir Ticket',
        });
      } else {
        Alert.alert('Error', 'Compartir no está disponible en este dispositivo');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo compartir el ticket');
    }
  };

  const handleEmailReceipt = async () => {
    if (!lastSale) return;
    try {
      const isAvailable = await MailComposer.isAvailableAsync();
      if (!isAvailable) {
        Alert.alert('Error', 'El correo no está disponible en este dispositivo');
        return;
      }

      const html = generateReceiptHTML(lastSale);
      const { uri } = await Print.printToFileAsync({ html });

      await MailComposer.composeAsync({
        recipients: selectedCustomer?.email ? [selectedCustomer.email] : [],
        subject: `Ticket de Compra - ${lastSale.invoice_number}`,
        body: `Adjunto su ticket de compra.\n\nTotal: ${formatCurrency(lastSale.total)}\nFecha: ${new Date(lastSale.created_at).toLocaleString('es-ES')}\n\nGracias por su preferencia.`,
        attachments: [uri],
      });
    } catch (error) {
      Alert.alert('Error', 'No se pudo enviar el correo');
    }
  };

  const getCategoryColor = (categoryId?: string) => {
    const category = categories.find((c) => c.id === categoryId);
    return category?.color || '#3B82F6';
  };

  const renderProductCard = ({ item: product }: { item: Product }) => (
    <TouchableOpacity
      style={[styles.productCard, { borderLeftColor: getCategoryColor(product.category_id) }]}
      onPress={() => handleAddToCart(product)}
      activeOpacity={0.7}
    >
      {product.image ? (
        <Image source={{ uri: product.image }} style={styles.productImage} />
      ) : (
        <View style={styles.productImagePlaceholder}>
          <Ionicons name="cube-outline" size={32} color="#64748B" />
        </View>
      )}
      <View style={styles.productInfo}>
        <Text style={styles.productName} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.productSku}>{product.sku}</Text>
        <View style={styles.productFooter}>
          <Text style={styles.productPrice}>{formatCurrency(product.price)}</Text>
          <Text style={[styles.productStock, product.stock <= product.min_stock && styles.lowStock]}>
            Stock: {product.stock}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.addBtn}
        onPress={() => handleAddToCart(product)}
      >
        <Ionicons name="add" size={20} color="#fff" />
      </TouchableOpacity>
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

  const taxRate = settings?.tax_rate || 0;
  const subtotal = cart.getSubtotal();
  const taxAmount = cart.getTaxAmount(taxRate);
  const total = cart.getTotal(taxRate, discount);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Punto de Venta</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.scannerBtn} onPress={openScanner}>
            <Ionicons name="barcode-outline" size={24} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.cartBtn} onPress={() => setShowCartModal(true)}>
            <Ionicons name="cart" size={24} color="#fff" />
            {cart.items.length > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cart.items.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#64748B" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar productos, SKU o código..."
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

      {/* Categories */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesContainer}
        contentContainerStyle={styles.categoriesContent}
      >
        <TouchableOpacity
          style={[styles.categoryChip, !selectedCategory && styles.categoryChipActive]}
          onPress={() => setSelectedCategory(null)}
        >
          <Text style={[styles.categoryChipText, !selectedCategory && styles.categoryChipTextActive]}>
            Todos
          </Text>
        </TouchableOpacity>
        {categories.map((category) => (
          <TouchableOpacity
            key={category.id}
            style={[
              styles.categoryChip,
              selectedCategory === category.id && styles.categoryChipActive,
              { borderColor: category.color },
            ]}
            onPress={() => setSelectedCategory(category.id)}
          >
            <Text
              style={[
                styles.categoryChipText,
                selectedCategory === category.id && styles.categoryChipTextActive,
              ]}
            >
              {category.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Products Grid */}
      <FlatList
        data={filteredProducts}
        renderItem={renderProductCard}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.productsGrid}
        columnWrapperStyle={styles.productsRow}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="cube-outline" size={64} color="#64748B" />
            <Text style={styles.emptyText}>No se encontraron productos</Text>
          </View>
        }
      />

      {/* Bottom Cart Summary */}
      {cart.items.length > 0 && (
        <TouchableOpacity
          style={styles.bottomCartBar}
          onPress={() => setShowCartModal(true)}
        >
          <View style={styles.bottomCartLeft}>
            <View style={styles.bottomCartItems}>
              <Text style={styles.bottomCartItemsText}>{cart.items.length} productos</Text>
            </View>
            <Text style={styles.bottomCartTotal}>{formatCurrency(total)}</Text>
          </View>
          <View style={styles.bottomCartRight}>
            <Text style={styles.viewCartText}>Ver Carrito</Text>
            <Ionicons name="chevron-forward" size={20} color="#fff" />
          </View>
        </TouchableOpacity>
      )}

      {/* Scanner Modal */}
      <Modal visible={showScannerModal} animationType="slide" transparent>
        <View style={styles.scannerModalOverlay}>
          <View style={styles.scannerModal}>
            <View style={styles.scannerHeader}>
              <Text style={styles.scannerTitle}>Escanear Código de Barras</Text>
              <TouchableOpacity onPress={() => setShowScannerModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <View style={styles.scannerContainer}>
              {permission?.granted ? (
                <CameraView
                  style={styles.camera}
                  barcodeScannerSettings={{
                    barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'codabar', 'itf14', 'qr'],
                  }}
                  onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                >
                  <View style={styles.scannerOverlay}>
                    <View style={styles.scannerFrame} />
                  </View>
                </CameraView>
              ) : (
                <View style={styles.permissionContainer}>
                  <Ionicons name="camera-outline" size={64} color="#64748B" />
                  <Text style={styles.permissionText}>Se requiere permiso de cámara</Text>
                  <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
                    <Text style={styles.permissionBtnText}>Dar Permiso</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
            <Text style={styles.scannerHint}>Apunta la cámara al código de barras del producto</Text>
          </View>
        </View>
      </Modal>

      {/* Cart Modal */}
      <Modal visible={showCartModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.cartModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Carrito de Compras</Text>
              <TouchableOpacity onPress={() => setShowCartModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.cartItems}>
              {cart.items.map((item) => {
                const product = products.find(p => p.id === item.product_id);
                return (
                  <View key={item.product_id} style={styles.cartItem}>
                    {product?.image ? (
                      <Image source={{ uri: product.image }} style={styles.cartItemImage} />
                    ) : (
                      <View style={styles.cartItemImagePlaceholder}>
                        <Ionicons name="cube-outline" size={20} color="#64748B" />
                      </View>
                    )}
                    <View style={styles.cartItemInfo}>
                      <Text style={styles.cartItemName}>{item.product_name}</Text>
                      <Text style={styles.cartItemPrice}>{formatCurrency(item.price)} c/u</Text>
                    </View>
                    <View style={styles.cartItemQuantity}>
                      <TouchableOpacity
                        style={styles.qtyBtn}
                        onPress={() => cart.updateQuantity(item.product_id, item.quantity - 1)}
                      >
                        <Ionicons name="remove" size={18} color="#fff" />
                      </TouchableOpacity>
                      <Text style={styles.qtyText}>{item.quantity}</Text>
                      <TouchableOpacity
                        style={styles.qtyBtn}
                        onPress={() => {
                          const prod = products.find((p) => p.id === item.product_id);
                          if (prod && item.quantity < prod.stock) {
                            cart.updateQuantity(item.product_id, item.quantity + 1);
                          }
                        }}
                      >
                        <Ionicons name="add" size={18} color="#fff" />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.cartItemSubtotal}>{formatCurrency(item.subtotal)}</Text>
                  </View>
                );
              })}
            </ScrollView>

            {/* Customer Selector */}
            <TouchableOpacity style={styles.customerSelector} onPress={() => setShowCustomerModal(true)}>
              <Ionicons name="person" size={20} color={selectedCustomer ? '#10B981' : '#64748B'} />
              <Text style={[styles.customerText, selectedCustomer && styles.customerTextSelected]}>
                {selectedCustomer ? selectedCustomer.name : 'Seleccionar Cliente'}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#64748B" />
            </TouchableOpacity>

            {/* Discount Input */}
            <View style={styles.discountSection}>
              <View style={styles.discountInputContainer}>
                <Ionicons name="pricetag" size={18} color="#64748B" />
                <TextInput
                  style={styles.discountInput}
                  placeholder="Descuento ($)"
                  placeholderTextColor="#64748B"
                  keyboardType="decimal-pad"
                  value={discountInput}
                  onChangeText={setDiscountInput}
                />
                <TouchableOpacity 
                  style={styles.applyDiscountBtn}
                  onPress={handleApplyDiscount}
                >
                  <Text style={styles.applyDiscountText}>Aplicar</Text>
                </TouchableOpacity>
              </View>
              {discount > 0 && (
                <TouchableOpacity style={styles.removeDiscountBtn} onPress={() => { setDiscount(0); setDiscountInput(''); }}>
                  <Ionicons name="close-circle" size={16} color="#EF4444" />
                  <Text style={styles.removeDiscountText}>Quitar descuento</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.cartSummary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
              </View>
              {taxRate > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Impuesto ({taxRate}%)</Text>
                  <Text style={styles.summaryValue}>{formatCurrency(taxAmount)}</Text>
                </View>
              )}
              {discount > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Descuento</Text>
                  <Text style={[styles.summaryValue, { color: '#10B981' }]}>
                    -{formatCurrency(discount)}
                  </Text>
                </View>
              )}
              <View style={[styles.summaryRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
              </View>
            </View>

            <View style={styles.cartActions}>
              <TouchableOpacity
                style={styles.clearCartBtn}
                onPress={() => {
                  cart.clearCart();
                  setShowCartModal(false);
                }}
              >
                <Ionicons name="trash" size={20} color="#EF4444" />
                <Text style={styles.clearCartText}>Vaciar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.checkoutBtn, cart.items.length === 0 && styles.disabledBtn]}
                onPress={() => {
                  if (cart.items.length > 0) {
                    setShowPaymentModal(true);
                  }
                }}
                disabled={cart.items.length === 0}
              >
                <Ionicons name="card" size={20} color="#fff" />
                <Text style={styles.checkoutText}>Cobrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Payment Modal */}
      <Modal visible={showPaymentModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.paymentModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Método de Pago</Text>
              <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <View style={styles.paymentTotal}>
              <Text style={styles.paymentTotalLabel}>Total a Cobrar</Text>
              <Text style={styles.paymentTotalValue}>{formatCurrency(total)}</Text>
            </View>

            <View style={styles.paymentMethods}>
              <TouchableOpacity
                style={styles.paymentMethodBtn}
                onPress={() => handleCheckout('cash')}
                disabled={processing}
              >
                <View style={[styles.paymentMethodIcon, { backgroundColor: '#10B98122' }]}>
                  <Ionicons name="cash" size={32} color="#10B981" />
                </View>
                <Text style={styles.paymentMethodText}>Efectivo</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.paymentMethodBtn}
                onPress={() => handleCheckout('card')}
                disabled={processing}
              >
                <View style={[styles.paymentMethodIcon, { backgroundColor: '#3B82F622' }]}>
                  <Ionicons name="card" size={32} color="#3B82F6" />
                </View>
                <Text style={styles.paymentMethodText}>Tarjeta</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.paymentMethodBtn}
                onPress={() => handleCheckout('transfer')}
                disabled={processing}
              >
                <View style={[styles.paymentMethodIcon, { backgroundColor: '#8B5CF622' }]}>
                  <Ionicons name="swap-horizontal" size={32} color="#8B5CF6" />
                </View>
                <Text style={styles.paymentMethodText}>Transferencia</Text>
              </TouchableOpacity>
            </View>

            {processing && (
              <View style={styles.processingOverlay}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={styles.processingText}>Procesando...</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Success Modal */}
      <Modal visible={showSuccessModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.successModal}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={80} color="#10B981" />
            </View>
            <Text style={styles.successTitle}>¡Venta Completada!</Text>
            <Text style={styles.successInvoice}>
              Ticket: {lastSale?.invoice_number}
            </Text>
            <Text style={styles.successTotal}>
              Total: {formatCurrency(lastSale?.total || 0)}
            </Text>

            <View style={styles.successActions}>
              <TouchableOpacity style={styles.printBtn} onPress={handlePrintReceipt}>
                <Ionicons name="print" size={20} color="#3B82F6" />
                <Text style={styles.printBtnText}>Imprimir</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.shareBtn} onPress={handleShareReceipt}>
                <Ionicons name="share-outline" size={20} color="#8B5CF6" />
                <Text style={styles.shareBtnText}>Compartir</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.emailBtn} onPress={handleEmailReceipt}>
                <Ionicons name="mail" size={20} color="#F59E0B" />
                <Text style={styles.emailBtnText}>Email</Text>
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity
              style={styles.newSaleBtn}
              onPress={() => setShowSuccessModal(false)}
            >
              <Text style={styles.newSaleBtnText}>Nueva Venta</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Customer Selection Modal */}
      <Modal visible={showCustomerModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.customerModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Cliente</Text>
              <TouchableOpacity onPress={() => setShowCustomerModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <View style={styles.customerSearchContainer}>
              <Ionicons name="search" size={20} color="#64748B" />
              <TextInput
                style={styles.customerSearchInput}
                placeholder="Buscar cliente..."
                placeholderTextColor="#64748B"
                value={customerSearch}
                onChangeText={setCustomerSearch}
              />
            </View>

            <TouchableOpacity
              style={[styles.customerOption, !selectedCustomer && styles.customerOptionActive]}
              onPress={() => { setSelectedCustomer(null); setShowCustomerModal(false); }}
            >
              <View style={styles.customerOptionIcon}>
                <Ionicons name="person-outline" size={24} color="#64748B" />
              </View>
              <View style={styles.customerOptionInfo}>
                <Text style={styles.customerOptionName}>Cliente General</Text>
                <Text style={styles.customerOptionDetail}>Sin datos de contacto</Text>
              </View>
              {!selectedCustomer && <Ionicons name="checkmark-circle" size={24} color="#10B981" />}
            </TouchableOpacity>

            <ScrollView style={styles.customerList}>
              {customers
                .filter(c => c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
                            c.email?.toLowerCase().includes(customerSearch.toLowerCase()) ||
                            c.phone?.includes(customerSearch))
                .map(customer => (
                  <TouchableOpacity
                    key={customer.id}
                    style={[styles.customerOption, selectedCustomer?.id === customer.id && styles.customerOptionActive]}
                    onPress={() => { setSelectedCustomer(customer); setShowCustomerModal(false); }}
                  >
                    <View style={[styles.customerOptionIcon, { backgroundColor: '#3B82F622' }]}>
                      <Ionicons name="person" size={24} color="#3B82F6" />
                    </View>
                    <View style={styles.customerOptionInfo}>
                      <Text style={styles.customerOptionName}>{customer.name}</Text>
                      <Text style={styles.customerOptionDetail}>
                        {customer.phone || customer.email || 'Sin contacto'}
                      </Text>
                    </View>
                    {selectedCustomer?.id === customer.id && (
                      <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                    )}
                  </TouchableOpacity>
                ))}
            </ScrollView>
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
  headerActions: { flexDirection: 'row', gap: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#fff' },
  scannerBtn: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#8B5CF6', justifyContent: 'center', alignItems: 'center' },
  cartBtn: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#3B82F6', justifyContent: 'center', alignItems: 'center' },
  cartBadge: { position: 'absolute', top: 4, right: 4, backgroundColor: '#EF4444', borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center' },
  cartBadgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', marginHorizontal: 16, marginBottom: 12, borderRadius: 12, paddingHorizontal: 12 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, height: 48, color: '#fff', fontSize: 16 },
  categoriesContainer: { maxHeight: 48, marginBottom: 12 },
  categoriesContent: { paddingHorizontal: 16, gap: 8 },
  categoryChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155', marginRight: 8 },
  categoryChipActive: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  categoryChipText: { color: '#94A3B8', fontSize: 14, fontWeight: '500' },
  categoryChipTextActive: { color: '#fff' },
  productsGrid: { paddingHorizontal: 12, paddingBottom: 100 },
  productsRow: { justifyContent: 'space-between' },
  productCard: { width: '48%', backgroundColor: '#1E293B', borderRadius: 16, padding: 12, marginBottom: 12, borderLeftWidth: 4 },
  productImage: { width: '100%', height: 80, borderRadius: 12, marginBottom: 12 },
  productImagePlaceholder: { width: '100%', height: 80, backgroundColor: '#0F172A', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  productInfo: { flex: 1 },
  productName: { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 4 },
  productSku: { fontSize: 12, color: '#64748B', marginBottom: 8 },
  productFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  productPrice: { fontSize: 16, fontWeight: '700', color: '#10B981' },
  productStock: { fontSize: 11, color: '#64748B' },
  lowStock: { color: '#F59E0B' },
  addBtn: { position: 'absolute', top: 12, right: 12, width: 32, height: 32, borderRadius: 16, backgroundColor: '#3B82F6', justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 },
  emptyText: { color: '#64748B', fontSize: 16, marginTop: 16 },
  bottomCartBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#3B82F6', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  bottomCartLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bottomCartItems: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  bottomCartItemsText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  bottomCartTotal: { color: '#fff', fontSize: 20, fontWeight: '700' },
  bottomCartRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewCartText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  // Scanner Modal
  scannerModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  scannerModal: { width: '90%', backgroundColor: '#1E293B', borderRadius: 24, overflow: 'hidden' },
  scannerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#334155' },
  scannerTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  scannerContainer: { height: 300, backgroundColor: '#000' },
  camera: { flex: 1 },
  scannerOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scannerFrame: { width: 250, height: 150, borderWidth: 2, borderColor: '#10B981', borderRadius: 12, backgroundColor: 'transparent' },
  scannerHint: { color: '#94A3B8', fontSize: 14, textAlign: 'center', padding: 16 },
  permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F172A' },
  permissionText: { color: '#64748B', fontSize: 16, marginTop: 16 },
  permissionBtn: { backgroundColor: '#3B82F6', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 16 },
  permissionBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  // Cart Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  cartModal: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%', paddingBottom: 32 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#fff' },
  cartItems: { maxHeight: 300, paddingHorizontal: 20 },
  cartItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  cartItemImage: { width: 40, height: 40, borderRadius: 8 },
  cartItemImagePlaceholder: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  cartItemInfo: { flex: 1, marginLeft: 12 },
  cartItemName: { fontSize: 14, fontWeight: '600', color: '#fff' },
  cartItemPrice: { fontSize: 12, color: '#64748B', marginTop: 2 },
  cartItemQuantity: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' },
  qtyText: { color: '#fff', fontSize: 16, fontWeight: '600', minWidth: 24, textAlign: 'center' },
  cartItemSubtotal: { fontSize: 14, fontWeight: '600', color: '#fff', marginLeft: 16, minWidth: 70, textAlign: 'right' },
  customerSelector: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0F172A', marginHorizontal: 20, marginTop: 16, padding: 14, borderRadius: 12, gap: 10 },
  customerText: { flex: 1, color: '#fff', fontSize: 14 },
  cartSummary: { padding: 20, gap: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 14, color: '#94A3B8' },
  summaryValue: { fontSize: 14, color: '#fff' },
  totalRow: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#334155' },
  totalLabel: { fontSize: 18, fontWeight: '700', color: '#fff' },
  totalValue: { fontSize: 20, fontWeight: '700', color: '#10B981' },
  cartActions: { flexDirection: 'row', paddingHorizontal: 20, gap: 12 },
  clearCartBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, backgroundColor: '#EF444422' },
  clearCartText: { color: '#EF4444', fontSize: 16, fontWeight: '600' },
  checkoutBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, backgroundColor: '#3B82F6' },
  disabledBtn: { opacity: 0.5 },
  checkoutText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  // Payment Modal
  paymentModal: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  paymentTotal: { alignItems: 'center', padding: 24, borderBottomWidth: 1, borderBottomColor: '#334155' },
  paymentTotalLabel: { fontSize: 14, color: '#94A3B8', marginBottom: 8 },
  paymentTotalValue: { fontSize: 36, fontWeight: '700', color: '#10B981' },
  paymentMethods: { flexDirection: 'row', justifyContent: 'center', gap: 20, padding: 24 },
  paymentMethodBtn: { alignItems: 'center', gap: 8 },
  paymentMethodIcon: { width: 80, height: 80, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  paymentMethodText: { fontSize: 14, fontWeight: '600', color: '#fff' },
  processingOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.9)', justifyContent: 'center', alignItems: 'center', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  processingText: { color: '#fff', fontSize: 16, marginTop: 12 },
  // Success Modal
  successModal: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  successIcon: { marginBottom: 20 },
  successTitle: { fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 12 },
  successInvoice: { fontSize: 16, color: '#94A3B8', marginBottom: 8 },
  successTotal: { fontSize: 24, fontWeight: '700', color: '#10B981', marginBottom: 32 },
  successActions: { flexDirection: 'row', gap: 12, width: '100%', marginBottom: 16 },
  printBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: '#3B82F622', borderWidth: 1, borderColor: '#3B82F6' },
  printBtnText: { color: '#3B82F6', fontSize: 14, fontWeight: '600' },
  shareBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: '#8B5CF622', borderWidth: 1, borderColor: '#8B5CF6' },
  shareBtnText: { color: '#8B5CF6', fontSize: 14, fontWeight: '600' },
  emailBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: '#F59E0B22', borderWidth: 1, borderColor: '#F59E0B' },
  emailBtnText: { color: '#F59E0B', fontSize: 14, fontWeight: '600' },
  newSaleBtn: { width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981' },
  newSaleBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  // Customer Text
  customerTextSelected: { color: '#10B981', fontWeight: '600' },
  // Discount Section
  discountSection: { marginHorizontal: 20, marginTop: 12 },
  discountInputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0F172A', borderRadius: 12, paddingHorizontal: 12, gap: 8 },
  discountInput: { flex: 1, height: 44, color: '#fff', fontSize: 14 },
  applyDiscountBtn: { backgroundColor: '#10B981', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  applyDiscountText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  removeDiscountBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, alignSelf: 'flex-start' },
  removeDiscountText: { color: '#EF4444', fontSize: 12 },
  // Customer Modal
  customerModal: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%', paddingBottom: 32 },
  customerSearchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0F172A', marginHorizontal: 20, marginVertical: 16, borderRadius: 12, paddingHorizontal: 12, gap: 8 },
  customerSearchInput: { flex: 1, height: 44, color: '#fff', fontSize: 14 },
  customerList: { maxHeight: 400 },
  customerOption: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#334155', gap: 12 },
  customerOptionActive: { backgroundColor: '#10B98122' },
  customerOptionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  customerOptionInfo: { flex: 1 },
  customerOptionName: { fontSize: 16, fontWeight: '600', color: '#fff' },
  customerOptionDetail: { fontSize: 13, color: '#64748B', marginTop: 2 },
});
