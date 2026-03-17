import { create } from 'zustand';
import { Settings } from '../types';
import * as api from '../services/api';

interface SettingsState {
  settings: Settings | null;
  loading: boolean;
  error: string | null;
  fetchSettings: () => Promise<void>;
  updateSettings: (data: Settings) => Promise<void>;
}

const defaultSettings: Settings = {
  id: 'settings',
  business_name: 'My Business',
  currency: 'USD',
  tax_rate: 0,
  address: '',
  phone: '',
  email: '',
};

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: defaultSettings,
  loading: false,
  error: null,

  fetchSettings: async () => {
    set({ loading: true, error: null });
    try {
      const settings = await api.getSettings();
      set({ settings, loading: false });
    } catch (error) {
      set({ error: 'Failed to fetch settings', loading: false });
    }
  },

  updateSettings: async (data: Settings) => {
    set({ loading: true, error: null });
    try {
      const settings = await api.updateSettings(data);
      set({ settings, loading: false });
    } catch (error) {
      set({ error: 'Failed to update settings', loading: false });
    }
  },
}));
