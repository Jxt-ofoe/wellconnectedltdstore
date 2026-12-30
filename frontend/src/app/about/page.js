import Link from 'next/link';
import { FiTruck, FiShield, FiHeadphones, FiShoppingBag, FiArrowRight } from 'react-icons/fi';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'About Us — Well Connected Store',
  description: 'Learn about Well Connected Store — delivering fresh foodstuffs, frozen foods, and kitchen essentials across Ghana.',
};

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main className="page container">
        <div className="page-header animate-fade-in">
          <span className="hero-badge" style={{ marginBottom: '0.75rem' }}>
            Good Food. Better Life.
          </span>
          <h1>About Well Connected Store</h1>
          <p>Fresh foodstuffs and frozen foods delivered reliably to kitchens across Ghana.</p>
        </div>

        <div className="story-banner animate-fade-in-up">
          <div className="story-banner-content">
            <h2>Fresh. Convenient. Always Connected.</h2>
            <p>
              At Well Connected Store, we make stocking your kitchen simple and stress-free.
              From everyday pantry foodstuffs and premium rice to chilled frozen foods, fresh
              poultry, whole fish, and market produce, we carefully source every item for quality
              and value.
            </p>
            <p>
              Based in Accra with fast doorstep delivery across Ghana, we support busy households,
              families, and kitchens with transparent GHS pricing, secure Paystack payments, and
              hassle-free guest checkout — no account required.
            </p>
            <div style={{ marginTop: '0.5rem' }}>
              <Link href="/products" className="btn btn-primary">
                Explore Our Store <FiArrowRight size={16} />
              </Link>
            </div>
          </div>
          <img
            src="/images/hero-food-spread.jpg"
            alt="Fresh kitchen foodstuffs and produce"
            className="story-banner-img"
          />
        </div>

        <div className="info-grid">
          <div className="info-card">
            <span className="info-card-icon"><FiShield /></span>
            <h3>Secure Payments</h3>
            <p>Checkout confidently with encrypted Paystack transactions in Ghana Cedis (GHS).</p>
          </div>
          <div className="info-card">
            <span className="info-card-icon"><FiTruck /></span>
            <h3>Fast Delivery Across Ghana</h3>
            <p>Prompt doorstep fulfillment from our Accra hub directly to your home or business.</p>
          </div>
          <div className="info-card">
            <span className="info-card-icon"><FiHeadphones /></span>
            <h3>Reliable Support</h3>
            <p>Reach our team anytime by phone for help with orders, stock availability, or delivery.</p>
          </div>
          <div className="info-card">
            <span className="info-card-icon"><FiShoppingBag /></span>
            <h3>Guest Checkout</h3>
            <p>Order your groceries in minutes — no account signup or passwords needed.</p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
