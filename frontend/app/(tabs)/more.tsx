import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { getSettings } from '../../src/services/api';
import { Settings } from '../../src/types';

interface MenuItem {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  route?: string;
  action?: () => void;
}

export default function More() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const data = await getSettings();
      setSettings(data);
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const menuItems: MenuItem[] = [
    {
      id: 'customers',
      title: 'Customers',
      subtitle: 'Manage customer database',
      icon: 'people',
      color: '#3B82F6',
      action: () => Alert.alert('Coming Soon', 'Customer management will be available in the next update.'),
    },
    {
      id: 'suppliers',
      title: 'Suppliers',
      subtitle: 'Manage supplier database',
      icon: 'business',
      color: '#8B5CF6',
      action: () => Alert.alert('Coming Soon', 'Supplier management will be available in the next update.'),
    },
    {
      id: 'purchases',
      title: 'Purchases',
      subtitle: 'Record supplier purchases',
      icon: 'cart',
      color: '#10B981',
      action: () => Alert.alert('Coming Soon', 'Purchase management will be available in the next update.'),
    },
    {
      id: 'expenses',
      title: 'Expenses',
      subtitle: 'Track business expenses',
      icon: 'receipt',
      color: '#EF4444',
      action: () => Alert.alert('Coming Soon', 'Expense tracking will be available in the next update.'),
    },
    {
      id: 'invoices',
      title: 'Invoices',
      subtitle: 'Manage invoices and billing',
      icon: 'document-text',
      color: '#F59E0B',
      action: () => Alert.alert('Coming Soon', 'Invoice management will be available in the next update.'),
    },
    {
      id: 'categories',
      title: 'Categories',
      subtitle: 'Manage product categories',
      icon: 'grid',
      color: '#06B6D4',
      action: () => Alert.alert('Coming Soon', 'Category management will be available in the next update.'),
    },
    {
      id: 'settings',
      title: 'Settings',
      subtitle: 'App configuration',
      icon: 'settings',
      color: '#64748B',
      action: () => Alert.alert('Coming Soon', 'Settings will be available in the next update.'),
    },
  ];

  const renderMenuItem = (item: MenuItem) => (
    <TouchableOpacity
      key={item.id}
      style={styles.menuItem}
      onPress={item.action || (() => item.route && router.push(item.route as any))}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIconContainer, { backgroundColor: `${item.color}22` }]}>
        <Ionicons name={item.icon} size={24} color={item.color} />
      </View>
      <View style={styles.menuItemContent}>
        <Text style={styles.menuItemTitle}>{item.title}</Text>
        <Text style={styles.menuItemSubtitle}>{item.subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#64748B" />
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
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>More</Text>
        </View>

        {/* Business Info Card */}
        <View style={styles.businessCard}>
          <View style={styles.businessIconContainer}>
            <Ionicons name="storefront" size={32} color="#3B82F6" />
          </View>
          <View style={styles.businessInfo}>
            <Text style={styles.businessName}>{settings?.business_name || 'My Business'}</Text>
            <Text style={styles.businessDetails}>
              {settings?.currency || 'USD'} • Tax: {settings?.tax_rate || 0}%
            </Text>
          </View>
        </View>

        {/* Quick Stats */}
        <View style={styles.quickStats}>
          <View style={styles.quickStatItem}>
            <Ionicons name="cube" size={20} color="#3B82F6" />
            <Text style={styles.quickStatValue}>20</Text>
            <Text style={styles.quickStatLabel}>Products</Text>
          </View>
          <View style={styles.quickStatDivider} />
          <View style={styles.quickStatItem}>
            <Ionicons name="people" size={20} color="#10B981" />
            <Text style={styles.quickStatValue}>5</Text>
            <Text style={styles.quickStatLabel}>Customers</Text>
          </View>
          <View style={styles.quickStatDivider} />
          <View style={styles.quickStatItem}>
            <Ionicons name="business" size={20} color="#8B5CF6" />
            <Text style={styles.quickStatValue}>4</Text>
            <Text style={styles.quickStatLabel}>Suppliers</Text>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.menuSection}>
          <Text style={styles.menuSectionTitle}>Management</Text>
          {menuItems.slice(0, 4).map(renderMenuItem)}
        </View>

        <View style={styles.menuSection}>
          <Text style={styles.menuSectionTitle}>Configuration</Text>
          {menuItems.slice(4).map(renderMenuItem)}
        </View>

        {/* App Version */}
        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Business Manager v1.0.0</Text>
          <Text style={styles.versionSubtext}>Made with Expo</Text>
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
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  businessCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
  },
  businessIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#3B82F622',
    justifyContent: 'center',
    alignItems: 'center',
  },
  businessInfo: {
    flex: 1,
    marginLeft: 16,
  },
  businessName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  businessDetails: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  quickStats: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
  },
  quickStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  quickStatValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginTop: 8,
  },
  quickStatLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  quickStatDivider: {
    width: 1,
    backgroundColor: '#334155',
  },
  menuSection: {
    marginBottom: 24,
  },
  menuSectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  menuIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuItemContent: {
    flex: 1,
    marginLeft: 14,
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  menuItemSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  versionContainer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  versionText: {
    fontSize: 14,
    color: '#64748B',
  },
  versionSubtext: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
  },
});
