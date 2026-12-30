'use client';

import { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext();

function getCartKey(item) {
  if (item.cartKey) return item.cartKey;
  const prodId = item.product_id ?? item.id;
  const pType = item.purchase_type === 'unit' ? 'unit' : 'pack';
  return `${prodId}:${pType}`;
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('wc_cart');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCart(parsed.map((item) => ({ ...item, cartKey: getCartKey(item) })));
        }
      } catch {
        localStorage.removeItem('wc_cart');
      }
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('wc_cart', JSON.stringify(cart));
    }
  }, [cart, isLoaded]);

  const addToCart = (product, quantity = 1) => {
    const normalized = {
      ...product,
      product_id: product.product_id ?? product.id,
      purchase_type: product.purchase_type === 'unit' ? 'unit' : 'pack',
    };
    const key = getCartKey(normalized);
    normalized.cartKey = key;

    setCart((prev) => {
      const existing = prev.find((item) => getCartKey(item) === key);
      if (existing) {
        return prev.map((item) =>
          getCartKey(item) === key
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { ...normalized, quantity }];
    });
  };

  const removeFromCart = (cartKeyOrId) => {
    setCart((prev) =>
      prev.filter((item) => getCartKey(item) !== cartKeyOrId && item.id !== cartKeyOrId)
    );
  };

  const updateQuantity = (cartKeyOrId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(cartKeyOrId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        getCartKey(item) === cartKeyOrId || item.id === cartKeyOrId
          ? { ...item, quantity }
          : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{ cart, addToCart, removeFromCart, updateQuantity, clearCart, cartCount, cartTotal, isLoaded }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}
