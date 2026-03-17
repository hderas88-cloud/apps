import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getSalesReport, getProfitLossReport, getInventoryReport } from '../../src/services/api';
import { formatCurrency, formatNumber, formatPercentage } from '../../src/utils/formatters';

const { width } = Dimensions.get('window');

type ReportTab = 'sales' | 'profit' | 'inventory';

export default function Reports() {
  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [salesData, setSalesData] = useState<any>(null);
  const [profitData, setProfitData] = useState<any>(null);
  const [inventoryData, setInventoryData] = useState<any>(null);

  const fetchReports = async () => {
    try {
      const [sales, profit, inventory] = await Promise.all([
        getSalesReport(),
        getProfitLossReport(),
        getInventoryReport(),
      ]);
      setSalesData(sales);
      setProfitData(profit);
      setInventoryData(inventory);
    } catch (error) {
      console.error('Failed to fetch reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReports();
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchReports();
  }, []);

  const renderSalesReport = () => {
    if (!salesData) return null;

    return (
      <View style={styles.reportContent}>
        {/* Summary Cards */}
        <View style={styles.summaryCards}>
          <View style={[styles.summaryCard, { backgroundColor: '#3B82F622' }]}>
            <Text style={styles.summaryLabel}>Total Sales</Text>
            <Text style={[styles.summaryValue, { color: '#3B82F6' }]}>
              {formatCurrency(salesData.total_sales)}
            </Text>
            <Text style={styles.summarySubtext}>{salesData.total_transactions} transactions</Text>
          </View>
        </View>

        {/* Best Sellers */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Best Selling Products</Text>
          {salesData.best_sellers?.map((item: any, index: number) => (
            <View key={index} style={styles.listItem}>
              <View style={styles.rankBadge}>
                <Text style={styles.rankText}>{index + 1}</Text>
              </View>
              <View style={styles.listItemInfo}>
                <Text style={styles.listItemName}>{item.name}</Text>
                <Text style={styles.listItemSubtext}>{item.quantity} units sold</Text>
              </View>
              <Text style={styles.listItemValue}>{formatCurrency(item.revenue)}</Text>
            </View>
          ))}
          {(!salesData.best_sellers || salesData.best_sellers.length === 0) && (
            <Text style={styles.emptyText}>No sales data available</Text>
          )}
        </View>

        {/* Daily Sales */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Sales by Date</Text>
          {salesData.sales_by_date?.slice(-7).reverse().map((item: any, index: number) => (
            <View key={index} style={styles.dateItem}>
              <View style={styles.dateInfo}>
                <Text style={styles.dateText}>{item.date}</Text>
                <Text style={styles.dateCount}>{item.count} sales</Text>
              </View>
              <View style={styles.dateValues}>
                <Text style={styles.dateTotal}>{formatCurrency(item.total)}</Text>
                <Text style={styles.dateProfit}>Profit: {formatCurrency(item.profit)}</Text>
              </View>
            </View>
          ))}
          {(!salesData.sales_by_date || salesData.sales_by_date.length === 0) && (
            <Text style={styles.emptyText}>No sales data available</Text>
          )}
        </View>
      </View>
    );
  };

  const renderProfitReport = () => {
    if (!profitData) return null;

    return (
      <View style={styles.reportContent}>
        {/* P&L Summary */}
        <View style={styles.plSummary}>
          <View style={styles.plRow}>
            <Text style={styles.plLabel}>Revenue</Text>
            <Text style={[styles.plValue, { color: '#10B981' }]}>
              {formatCurrency(profitData.revenue)}
            </Text>
          </View>
          <View style={styles.plRow}>
            <Text style={styles.plLabel}>Cost of Goods</Text>
            <Text style={[styles.plValue, { color: '#EF4444' }]}>
              -{formatCurrency(profitData.cost_of_goods)}
            </Text>
          </View>
          <View style={[styles.plRow, styles.plSubtotal]}>
            <Text style={styles.plSubtotalLabel}>Gross Profit</Text>
            <Text style={styles.plSubtotalValue}>{formatCurrency(profitData.gross_profit)}</Text>
          </View>
          <View style={styles.plRow}>
            <Text style={styles.plLabel}>Operating Expenses</Text>
            <Text style={[styles.plValue, { color: '#EF4444' }]}>
              -{formatCurrency(profitData.expenses)}
            </Text>
          </View>
          <View style={[styles.plRow, styles.plTotal]}>
            <Text style={styles.plTotalLabel}>Net Profit</Text>
            <Text style={[styles.plTotalValue, profitData.net_profit < 0 && { color: '#EF4444' }]}>
              {formatCurrency(profitData.net_profit)}
            </Text>
          </View>
          <View style={styles.marginBadge}>
            <Text style={styles.marginLabel}>Profit Margin</Text>
            <Text style={styles.marginValue}>{formatPercentage(profitData.profit_margin)}</Text>
          </View>
        </View>

        {/* Expenses by Category */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Expenses by Category</Text>
          {Object.entries(profitData.expenses_by_category || {}).map(([category, amount], index) => (
            <View key={index} style={styles.expenseItem}>
              <View style={styles.expenseInfo}>
                <View style={[styles.expenseDot, { backgroundColor: getExpenseColor(index) }]} />
                <Text style={styles.expenseName}>{category}</Text>
              </View>
              <Text style={styles.expenseAmount}>{formatCurrency(amount as number)}</Text>
            </View>
          ))}
          {Object.keys(profitData.expenses_by_category || {}).length === 0 && (
            <Text style={styles.emptyText}>No expenses recorded</Text>
          )}
        </View>
      </View>
    );
  };

  const renderInventoryReport = () => {
    if (!inventoryData) return null;

    return (
      <View style={styles.reportContent}>
        {/* Inventory Summary */}
        <View style={styles.inventorySummary}>
          <View style={styles.inventoryCard}>
            <Ionicons name="cube" size={24} color="#3B82F6" />
            <Text style={styles.inventoryCardValue}>{formatNumber(inventoryData.total_products)}</Text>
            <Text style={styles.inventoryCardLabel}>Total Products</Text>
          </View>
          <View style={styles.inventoryCard}>
            <Ionicons name="cash" size={24} color="#10B981" />
            <Text style={styles.inventoryCardValue}>{formatCurrency(inventoryData.total_stock_value)}</Text>
            <Text style={styles.inventoryCardLabel}>Stock Value</Text>
          </View>
          <View style={styles.inventoryCard}>
            <Ionicons name="trending-up" size={24} color="#8B5CF6" />
            <Text style={styles.inventoryCardValue}>{formatCurrency(inventoryData.total_retail_value)}</Text>
            <Text style={styles.inventoryCardLabel}>Retail Value</Text>
          </View>
          <View style={styles.inventoryCard}>
            <Ionicons name="wallet" size={24} color="#F59E0B" />
            <Text style={styles.inventoryCardValue}>{formatCurrency(inventoryData.potential_profit)}</Text>
            <Text style={styles.inventoryCardLabel}>Potential Profit</Text>
          </View>
        </View>

        {/* Low Stock Items */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Low Stock Items</Text>
            <View style={styles.alertBadge}>
              <Text style={styles.alertBadgeText}>{inventoryData.low_stock_count}</Text>
            </View>
          </View>
          {inventoryData.low_stock_items?.map((item: any, index: number) => (
            <View key={index} style={styles.stockItem}>
              <View style={styles.stockItemInfo}>
                <Text style={styles.stockItemName}>{item.name}</Text>
                <Text style={styles.stockItemSku}>{item.sku}</Text>
              </View>
              <View style={styles.stockItemValues}>
                <Text style={styles.stockItemStock}>{item.stock} / {item.min_stock}</Text>
                <Text style={styles.stockItemLabel}>Current / Min</Text>
              </View>
            </View>
          ))}
          {inventoryData.low_stock_count === 0 && (
            <View style={styles.allGoodContainer}>
              <Ionicons name="checkmark-circle" size={48} color="#10B981" />
              <Text style={styles.allGoodText}>All items are well stocked!</Text>
            </View>
          )}
        </View>

        {/* Out of Stock */}
        {inventoryData.out_of_stock_count > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: '#EF4444' }]}>Out of Stock</Text>
              <View style={[styles.alertBadge, { backgroundColor: '#EF4444' }]}>
                <Text style={styles.alertBadgeText}>{inventoryData.out_of_stock_count}</Text>
              </View>
            </View>
            {inventoryData.out_of_stock_items?.map((item: any, index: number) => (
              <View key={index} style={[styles.stockItem, { borderLeftColor: '#EF4444' }]}>
                <View style={styles.stockItemInfo}>
                  <Text style={styles.stockItemName}>{item.name}</Text>
                  <Text style={styles.stockItemSku}>{item.sku}</Text>
                </View>
                <TouchableOpacity style={styles.reorderBtn}>
                  <Text style={styles.reorderBtnText}>Reorder</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  const getExpenseColor = (index: number) => {
    const colors = ['#EF4444', '#F59E0B', '#3B82F6', '#8B5CF6', '#10B981', '#6B7280'];
    return colors[index % colors.length];
  };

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
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Reports</Text>
        <TouchableOpacity style={styles.exportBtn}>
          <Ionicons name="download-outline" size={20} color="#fff" />
          <Text style={styles.exportBtnText}>Export</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'sales' && styles.tabActive]}
          onPress={() => setActiveTab('sales')}
        >
          <Ionicons
            name="trending-up"
            size={20}
            color={activeTab === 'sales' ? '#3B82F6' : '#64748B'}
          />
          <Text style={[styles.tabText, activeTab === 'sales' && styles.tabTextActive]}>Sales</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'profit' && styles.tabActive]}
          onPress={() => setActiveTab('profit')}
        >
          <Ionicons
            name="wallet"
            size={20}
            color={activeTab === 'profit' ? '#3B82F6' : '#64748B'}
          />
          <Text style={[styles.tabText, activeTab === 'profit' && styles.tabTextActive]}>Profit/Loss</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'inventory' && styles.tabActive]}
          onPress={() => setActiveTab('inventory')}
        >
          <Ionicons
            name="cube"
            size={20}
            color={activeTab === 'inventory' ? '#3B82F6' : '#64748B'}
          />
          <Text style={[styles.tabText, activeTab === 'inventory' && styles.tabTextActive]}>Inventory</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />
        }
      >
        {activeTab === 'sales' && renderSalesReport()}
        {activeTab === 'profit' && renderProfitReport()}
        {activeTab === 'inventory' && renderInventoryReport()}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#3B82F6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  exportBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: '#0F172A',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#3B82F6',
  },
  scrollView: {
    flex: 1,
  },
  reportContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  summaryCards: {
    marginBottom: 24,
  },
  summaryCard: {
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 32,
    fontWeight: '700',
  },
  summarySubtext: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  section: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#3B82F622',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    color: '#3B82F6',
    fontSize: 12,
    fontWeight: '700',
  },
  listItemInfo: {
    flex: 1,
  },
  listItemName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
  },
  listItemSubtext: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  listItemValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
  },
  dateItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  dateInfo: {
    flex: 1,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
  },
  dateCount: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  dateValues: {
    alignItems: 'flex-end',
  },
  dateTotal: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  dateProfit: {
    fontSize: 12,
    color: '#10B981',
    marginTop: 2,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  plSummary: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  plRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  plLabel: {
    fontSize: 14,
    color: '#94A3B8',
  },
  plValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  plSubtotal: {
    borderTopWidth: 1,
    borderTopColor: '#334155',
    marginTop: 8,
    paddingTop: 12,
  },
  plSubtotalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  plSubtotalValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  plTotal: {
    borderTopWidth: 2,
    borderTopColor: '#334155',
    marginTop: 8,
    paddingTop: 12,
  },
  plTotalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  plTotalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#10B981',
  },
  marginBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B98122',
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 16,
    gap: 8,
  },
  marginLabel: {
    fontSize: 14,
    color: '#10B981',
  },
  marginValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10B981',
  },
  expenseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  expenseInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  expenseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 12,
  },
  expenseName: {
    fontSize: 14,
    color: '#fff',
  },
  expenseAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
  },
  inventorySummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  inventoryCard: {
    width: (width - 44) / 2,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  inventoryCardValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginTop: 8,
  },
  inventoryCardLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  alertBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 8,
  },
  alertBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  stockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingLeft: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
    backgroundColor: '#0F172A',
    borderRadius: 8,
    marginBottom: 8,
  },
  stockItemInfo: {
    flex: 1,
  },
  stockItemName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
  },
  stockItemSku: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  stockItemValues: {
    alignItems: 'flex-end',
    marginRight: 12,
  },
  stockItemStock: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F59E0B',
  },
  stockItemLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  reorderBtn: {
    backgroundColor: '#EF444422',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 12,
  },
  reorderBtnText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  allGoodContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  allGoodText: {
    fontSize: 16,
    color: '#10B981',
    marginTop: 12,
  },
});
