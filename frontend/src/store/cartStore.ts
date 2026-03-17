import { create } from 'zustand';
import { CartItem, Product } from '../types';

interface CartState {
  items: CartItem[];
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getTaxAmount: (taxRate: number) => number;
  getTotal: (taxRate: number, discount?: number) => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],

  addItem: (product: Product, quantity = 1) => {
    set((state) => {
      const existingItem = state.items.find((item) => item.product_id === product.id);

      if (existingItem) {
        return {
          items: state.items.map((item) =>
            item.product_id === product.id
              ? {
                  ...item,
                  quantity: item.quantity + quantity,
                  subtotal: (item.quantity + quantity) * item.price,
                }
              : item
          ),
        };
      }

      return {
        items: [
          ...state.items,
          {
            product_id: product.id,
            product_name: product.name,
            quantity,
            price: product.price,
            cost: product.cost,
            subtotal: quantity * product.price,
          },
        ],
      };
    });
  },

  removeItem: (productId: string) => {
    set((state) => ({
      items: state.items.filter((item) => item.product_id !== productId),
    }));
  },

  updateQuantity: (productId: string, quantity: number) => {
    if (quantity <= 0) {
      get().removeItem(productId);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.product_id === productId
          ? { ...item, quantity, subtotal: quantity * item.price }
          : item
      ),
    }));
  },

  clearCart: () => set({ items: [] }),

  getSubtotal: () => {
    return get().items.reduce((sum, item) => sum + item.subtotal, 0);
  },

  getTaxAmount: (taxRate: number) => {
    return get().getSubtotal() * (taxRate / 100);
  },

  getTotal: (taxRate: number, discount = 0) => {
    const subtotal = get().getSubtotal();
    const tax = get().getTaxAmount(taxRate);
    return subtotal + tax - discount;
  },
}));
