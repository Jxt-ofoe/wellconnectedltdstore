'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { FiPhone, FiMapPin, FiTruck, FiSend } from 'react-icons/fi';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      toast.success('Thank you! Your message has been received. We will reach out shortly.');
      setForm({ name: '', email: '', phone: '', message: '' });
      setSubmitting(false);
    }, 350);
  };

  return (
    <>
      <Navbar />
      <main className="page container">
        <div className="page-header animate-fade-in">
          <span className="hero-badge" style={{ marginBottom: '0.75rem' }}>
            We&apos;re Here To Help
          </span>
          <h1>Contact Us</h1>
          <p>Questions about an order, bulk foodstuffs, or delivery across Ghana? Reach out anytime.</p>
        </div>

        <div className="checkout-layout animate-fade-in-up">
          <form onSubmit={handleSubmit} className="info-card" style={{ padding: '2rem' }}>
            <h2
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.5rem',
                color: 'var(--color-espresso)',
                marginBottom: '1.25rem',
              }}
            >
              Send Us a Message
            </h2>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-name">Full Name</label>
              <input
                id="contact-name"
                type="text"
                name="name"
                className="form-input"
                placeholder="Your name"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-email">Email Address</label>
              <input
                id="contact-email"
                type="email"
                name="email"
                className="form-input"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-phone">Phone Number</label>
              <input
                id="contact-phone"
                type="tel"
                name="phone"
                className="form-input"
                placeholder="+233 50 123 4567"
                value={form.phone}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                name="message"
                className="form-input"
                placeholder="Tell us how we can help..."
                value={form.message}
                onChange={handleChange}
                rows={4}
                required
              />
            </div>

            <button
              type="submit"
              id="contact-submit-btn"
              className="btn btn-primary btn-lg"
              disabled={submitting}
              style={{ width: '100%' }}
            >
              <FiSend size={16} />
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="info-card">
              <span className="info-card-icon"><FiPhone /></span>
              <h3>Call Us</h3>
              <p style={{ fontWeight: 700, color: 'var(--color-espresso)', marginBottom: '0.25rem' }}>
                +233 50 123 4567
              </p>
              <p>Monday – Saturday, 8:00 AM – 7:00 PM GMT</p>
            </div>

            <div className="info-card">
              <span className="info-card-icon"><FiMapPin /></span>
              <h3>Our Location</h3>
              <p style={{ fontWeight: 700, color: 'var(--color-espresso)', marginBottom: '0.25rem' }}>
                Accra, Ghana
              </p>
              <p>Serving homes, kitchens, and stores across Greater Accra and nationwide.</p>
            </div>

            <div className="info-card">
              <span className="info-card-icon"><FiTruck /></span>
              <h3>Fast Delivery</h3>
              <p>
                Same-day dispatch within Accra and reliable courier partnerships for deliveries
                across Ghana.
              </p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
