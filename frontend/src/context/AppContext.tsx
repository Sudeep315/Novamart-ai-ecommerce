import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../api/client';
import { CartSummary, User } from '../types';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  cart: CartSummary | null;
  viewedIds: string[];
  toasts: Toast[];
  showToast: (message: string, type?: Toast['type']) => void;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
  refreshCart: () => Promise<void>;
  addToCart: (productId: string, quantity?: number) => Promise<void>;
  updateCartItem: (productId: string, quantity: number) => Promise<void>;
  removeCartItem: (productId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  trackViewed: (productId: string) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [viewedIds, setViewedIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const data = await apiRequest<CartSummary>('/api/cart');
      setCart(data);
    } catch {
      // Ignore initial load error if backend starting
    }
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      if (getAuthToken()) {
        try {
          const data = await apiRequest<{ user: User }>('/api/auth/me');
          setUser(data.user);
        } catch {
          setAuthToken(null);
        }
      }
      await refreshCart();
    };
    bootstrap();
  }, [refreshCart]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    await refreshCart();
    showToast(`Welcome back, ${data.user.name.split(' ')[0]}!`, 'success');
    return data.user;
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    await refreshCart();
    showToast(`Account created! Welcome to NovaMart AI.`, 'success');
    return data.user;
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    refreshCart();
    showToast('Signed out cleanly.', 'info');
  };

  const addToCart = async (productId: string, quantity = 1) => {
    try {
      const updated = await apiRequest<CartSummary>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity }),
      });
      setCart(updated);
      showToast('Added to cart', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const updateCartItem = async (productId: string, quantity: number) => {
    try {
      const updated = await apiRequest<CartSummary>(`/api/cart/items/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      setCart(updated);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const removeCartItem = async (productId: string) => {
    try {
      const updated = await apiRequest<CartSummary>(`/api/cart/items/${productId}`, {
        method: 'DELETE',
      });
      setCart(updated);
      showToast('Item removed from cart', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const applyCoupon = async (code: string) => {
    try {
      const updated = await apiRequest<CartSummary>('/api/cart/coupon', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setCart(updated);
      if (code) showToast(`Promo code ${code.toUpperCase()} applied!`, 'success');
      else showToast('Promo code removed.', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const trackViewed = useCallback((productId: string) => {
    setViewedIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        cart,
        viewedIds,
        toasts,
        showToast,
        login,
        register,
        logout,
        refreshCart,
        addToCart,
        updateCartItem,
        removeCartItem,
        applyCoupon,
        trackViewed,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
