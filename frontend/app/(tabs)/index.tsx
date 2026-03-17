import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { getDashboardStats } from '../../src/services/api';
import { DashboardStats } from '../../src/types';
import { formatCurrency, formatNumber } from '../../src/utils/formatters';

export default function Dashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const data = await getDashboardStats();
      setStats(data);
    } catch (error) {
      console.error('Error al cargar estadísticas:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchStats();
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchStats();
  }, []);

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
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Bienvenido</Text>
            <Text style={styles.title}>Panel de Control</Text>
          </View>
          <TouchableOpacity style={styles.notificationBtn}>
            <Ionicons name="notifications-outline" size={24} color="#fff" />
            {stats && stats.low_stock_count > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{stats.low_stock_count}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Acciones Rápidas */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.quickActionBtn, { backgroundColor: '#3B82F6' }]}
            onPress={() => router.push('/pos')}
          >
            <Ionicons name="cart" size={24} color="#fff" />
            <Text style={styles.quickActionText}>Nueva Venta</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.quickActionBtn, { backgroundColor: '#10B981' }]}
            onPress={() => router.push('/products')}
          >
            <Ionicons name="add-circle" size={24} color="#fff" />
            <Text style={styles.quickActionText}>Agregar Producto</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.quickActionBtn, { backgroundColor: '#8B5CF6' }]}
            onPress={() => router.push('/reports')}
          >
            <Ionicons name="bar-chart" size={24} color="#fff" />
            <Text style={styles.quickActionText}>Reportes</Text>
          </TouchableOpacity>
        </View>

        {/* Tarjetas de Estadísticas */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, styles.statCardPrimary]}>
            <View style={styles.statIconContainer}>
              <Ionicons name="trending-up" size={24} color="#3B82F6" />
            </View>
            <Text style={styles.statLabel}>Ventas de Hoy</Text>
            <Text style={styles.statValue}>{formatCurrency(stats?.today_sales || 0)}</Text>
            <Text style={styles.statSubtext}>{stats?.today_sales_count || 0} transacciones</Text>
          </View>

          <View style={[styles.statCard, styles.statCardSuccess]}>
            <View style={styles.statIconContainer}>
              <Ionicons name="calendar" size={24} color="#10B981" />
            </View>
            <Text style={styles.statLabel}>Ventas del Mes</Text>
            <Text style={styles.statValue}>{formatCurrency(stats?.monthly_sales || 0)}</Text>
            <Text style={styles.statSubtext}>{stats?.monthly_sales_count || 0} transacciones</Text>
          </View>

          <View style={[styles.statCard, styles.statCardWarning]}>
            <View style={styles.statIconContainer}>
              <Ionicons name="wallet" size={24} color="#F59E0B" />
            </View>
            <Text style={styles.statLabel}>Ganancia Mensual</Text>
            <Text style={styles.statValue}>{formatCurrency(stats?.monthly_profit || 0)}</Text>
            <Text style={styles.statSubtext}>Ganancia bruta</Text>
          </View>

          <View style={[styles.statCard, styles.statCardDanger]}>
            <View style={styles.statIconContainer}>
              <Ionicons name="receipt" size={24} color="#EF4444" />
            </View>
            <Text style={styles.statLabel}>Gastos del Mes</Text>
            <Text style={styles.statValue}>{formatCurrency(stats?.monthly_expenses || 0)}</Text>
            <Text style={styles.statSubtext}>Total gastos</Text>
          </View>
        </View>

        {/* Alerta de Stock Bajo */}
        {stats && stats.low_stock_count > 0 && (
          <View style={styles.alertSection}>
            <View style={styles.alertHeader}>
              <Ionicons name="warning" size={20} color="#F59E0B" />
              <Text style={styles.alertTitle}>Alerta de Stock Bajo</Text>
              <View style={styles.alertBadge}>
                <Text style={styles.alertBadgeText}>{stats.low_stock_count}</Text>
              </View>
            </View>
            {stats.low_stock_products.map((product) => (
              <View key={product.id} style={styles.alertItem}>
                <View style={styles.alertItemInfo}>
                  <Text style={styles.alertItemName}>{product.name}</Text>
                  <Text style={styles.alertItemStock}>
                    Stock: {product.stock} / Mín: {product.min_stock}
                  </Text>
                </View>
                <TouchableOpacity style={styles.reorderBtn}>
                  <Text style={styles.reorderBtnText}>Reabastecer</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Resumen de Inventario */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumen de Inventario</Text>
          <View style={styles.inventoryCard}>
            <View style={styles.inventoryItem}>
              <Ionicons name="cube" size={24} color="#3B82F6" />
              <Text style={styles.inventoryValue}>{formatNumber(stats?.total_products || 0)}</Text>
              <Text style={styles.inventoryLabel}>Total Productos</Text>
            </View>
            <View style={styles.inventoryDivider} />
            <View style={styles.inventoryItem}>
              <Ionicons name="alert-circle" size={24} color="#F59E0B" />
              <Text style={styles.inventoryValue}>{formatNumber(stats?.low_stock_count || 0)}</Text>
              <Text style={styles.inventoryLabel}>Stock Bajo</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  greeting: {
    fontSize: 14,
    color: '#94A3B8',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  quickActionText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
  },
  statCardPrimary: {
    borderLeftColor: '#3B82F6',
  },
  statCardSuccess: {
    borderLeftColor: '#10B981',
  },
  statCardWarning: {
    borderLeftColor: '#F59E0B',
  },
  statCardDanger: {
    borderLeftColor: '#EF4444',
  },
  statIconContainer: {
    marginBottom: 12,
  },
  statLabel: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  statSubtext: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  alertSection: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#F59E0B33',
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F59E0B',
    flex: 1,
  },
  alertBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  alertBadgeText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '600',
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  alertItemInfo: {
    flex: 1,
  },
  alertItemName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
  },
  alertItemStock: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  reorderBtn: {
    backgroundColor: '#F59E0B22',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  reorderBtnText: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 12,
  },
  inventoryCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inventoryItem: {
    flex: 1,
    alignItems: 'center',
  },
  inventoryDivider: {
    width: 1,
    height: 50,
    backgroundColor: '#334155',
  },
  inventoryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginTop: 8,
  },
  inventoryLabel: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
  },
});
