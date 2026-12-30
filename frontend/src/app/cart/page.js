'use client';

import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useCart } from '@/context/CartContext';
import toast from 'react-hot-toast';
import { FiMinus, FiPlus, FiTrash2, FiShoppingBag } from 'react-icons/fi';

export default function CartPage() {
  const { cart, updateQuantity, removeFromCart, clearCart, cartTotal, cartCount } = useCart();

  if (cart.length === 0) {
    return (
      <>
        <Navbar />
        <div className="page container">
          <div className="empty-state" style={{ paddingTop: '4rem' }}>
            <FiShoppingBag style={{ fontSize: '4rem', color: 'var(--color-text-muted)' }} />
            <h3 style={{ marginTop: '1rem' }}>Your cart is empty</h3>
            <p style={{ marginBottom: '2rem' }}>Add some products to get started</p>
            <Link href="/products" className="btn btn-primary">
              Browse Products
            </Link>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="page container">
        <div className="page-header cart-page-header">
          <div>
            <h1>Shopping Cart</h1>
            <p>{cartCount} item{cartCount !== 1 ? 's' : ''} in your cart</p>
          </div>
          <button
            type="button"
            id="clear-cart-btn"
            className="btn btn-danger btn-sm"
            onClick={() => {
              clearCart();
              toast.success('Cart cleared');
            }}
          >
            <FiTrash2 /> Clear Cart
          </button>
        </div>

        <div className="checkout-layout">
          <div>
            {cart.map((item) => {
              const itemKey = item.cartKey || `${item.product_id ?? item.id}:${item.purchase_type || 'pack'}`;
              return (
                <div key={itemKey} className="cart-item animate-fade-in">
                  <img
                    src={item.image || '/images/cat-foodstuffs.jpg'}
                    alt={item.name}
                    className="cart-item-image"
                  />
                  <div className="cart-item-info">
                    <div className="cart-item-name">{item.name}</div>
                    <div className="cart-item-price">
                      GHS {Number(item.price).toFixed(2)}
                    </div>
                  </div>
                  <div className="cart-item-actions">
                    <div className="cart-item-controls">
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateQuantity(itemKey, item.quantity - 1)}
                      >
                        <FiMinus />
                      </button>
                      <span style={{ minWidth: '2rem', textAlign: 'center', fontWeight: 600 }}>
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateQuantity(itemKey, item.quantity + 1)}
                      >
                        <FiPlus />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeFromCart(itemKey)}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cart-summary">
            <h3>Order Summary</h3>
            {cart.map((item) => (
              <div key={item.cartKey || `${item.product_id ?? item.id}:${item.purchase_type || 'pack'}`} className="cart-summary-row">
                <span>{item.name} × {item.quantity}</span>
                <span>GHS {(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
            <div className="cart-summary-total">
              <span>Total</span>
              <span>GHS {cartTotal.toFixed(2)}</span>
            </div>
            <Link
              href="/checkout"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: '1.5rem', justifyContent: 'center' }}
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
