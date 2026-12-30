'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useCart } from '@/context/CartContext';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';
import Link from 'next/link';
import Script from 'next/script';

export default function CheckoutPage() {
  const { cart, cartTotal, clearCart } = useCart();
  const router = useRouter();
  const [form, setForm] = useState({ customerName: '', phone: '', address: '', email: '' });
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [paystackLoaded, setPaystackLoaded] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (honeypot) {
      return;
    }

    if (cart.length === 0) {
      toast.error('Your cart is empty');
      return;
    }

    if (!paystackLoaded || !window.PaystackPop) {
      toast.error('Payment system is still loading. Please try again in a moment.');
      return;
    }

    const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
    if (!publicKey || publicKey === 'pk_test_your_key_here') {
      toast.error('Payment system not configured. Please contact support.');
      console.error('Paystack public key not set in environment variables');
      return;
    }

    setLoading(true);
    try {
      // 1. Create pending order first so the server calculates authoritative pricing and reference
      const orderResult = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: form.customerName,
          phone: form.phone,
          address: form.address,
          email: form.email,
          website_verification: honeypot,
          items: cart.map((item) => ({
            product_id: item.product_id ?? item.id,
            quantity: item.quantity,
            purchase_type: item.purchase_type === 'unit' ? 'unit' : 'pack',
          })),
        }),
      });

      const { orderId, orderReference, totalPrice, receiptToken } = orderResult;

      // 2. Launch Paystack using the server-calculated total, unique order reference, and bound metadata
      const handler = window.PaystackPop.setup({
        key: publicKey,
        email: form.email,
        amount: Math.round(Number(totalPrice) * 100),
        currency: 'GHS',
        ref: orderReference,
        metadata: {
          orderId,
          orderReference,
        },
        callback: (response) => {
          apiFetch(`/orders/${orderId}/confirm-payment`, {
            method: 'POST',
            body: JSON.stringify({ reference: response.reference }),
          })
            .then(() => {
              clearCart();
              router.push(
                `/order-confirmation?orderReference=${encodeURIComponent(orderReference)}&total=${encodeURIComponent(totalPrice)}&paid=true&token=${encodeURIComponent(receiptToken)}`
              );
            })
            .catch((error) => {
              toast.error(error.message || 'Payment verification failed. Please contact support.');
            })
            .finally(() => {
              setLoading(false);
            });
        },
        onClose: () => {
          setLoading(false);
          toast.error('Payment cancelled');
        },
      });

      handler.openIframe();
    } catch (error) {
      console.error('Checkout error:', error);
      toast.error(error.message || 'Failed to initialize payment. Please try again.');
      setLoading(false);
    }
  };

  if (cart.length === 0) {
    return (
      <>
        <Navbar />
        <div className="page container">
          <div className="empty-state" style={{ paddingTop: '4rem' }}>
            <h3>Your cart is empty</h3>
            <p style={{ marginBottom: '2rem' }}>Add products before checking out</p>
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
      <Script
        src="https://js.paystack.co/v1/inline.js"
        onLoad={() => setPaystackLoaded(true)}
      />
      <Navbar />
      <div className="page container">
        <div className="page-header">
          <h1>Checkout</h1>
          <p>Complete your order</p>
        </div>

        <div className="checkout-layout">
          <form onSubmit={handleSubmit}>
            {/* Honeypot field for bot mitigation */}
            <div style={{ display: 'none', position: 'absolute', left: '-9999px' }} aria-hidden="true">
              <input
                type="text"
                name="website_verification"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex="-1"
                autoComplete="off"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                name="customerName"
                className="form-input"
                placeholder="Enter your full name"
                value={form.customerName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                name="email"
                className="form-input"
                placeholder="Enter your email address"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="tel"
                name="phone"
                className="form-input"
                placeholder="Enter your phone number"
                value={form.phone}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Delivery Address</label>
              <textarea
                name="address"
                className="form-input"
                placeholder="Enter your full delivery address"
                value={form.address}
                onChange={handleChange}
                required
                rows={3}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={loading}
              style={{ width: '100%' }}
            >
              {loading ? 'Processing...' : `Pay GHS ${cartTotal.toFixed(2)} with Paystack`}
            </button>
            <p style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: '1rem' }}>
              Secure payment powered by Paystack
            </p>
          </form>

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
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
