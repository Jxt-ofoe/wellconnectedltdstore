'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FiArrowRight,
  FiShield,
  FiTruck,
  FiHeadphones,
  FiShoppingBag,
} from 'react-icons/fi';
import Navbar from '@/components/Navbar';
import ProductCard from '@/components/ProductCard';
import Footer from '@/components/Footer';
import { apiFetch } from '@/lib/api';
import { FEATURED_CATEGORIES } from '@/lib/categories';

function SnowflakeIcon({ className }) {
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      <path d="M12 2l-2 2.5M12 2l2 2.5M12 22l-2-2.5M12 22l2-2.5M2 12l2.5-2M2 12l2.5 2M22 12l-2.5-2M22 12l-2.5 2" />
    </svg>
  );
}

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/products')
      .then((data) => setProducts(Array.isArray(data) ? data.slice(0, 4) : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Navbar />

      <main>
        {/* Hero Banner */}
        <section className="hero-banner">
          <div className="hero-banner-inner">
            <div className="hero-banner-copy animate-fade-in-up">
              <h1>Good Food For Every Kitchen</h1>
              <p>Fresh foodstuffs and frozen foods delivered to your door.</p>
              <Link href="/products" id="hero-shop-now" className="hero-cta-btn">
                Shop Now <FiArrowRight size={18} />
              </Link>
            </div>
          </div>
        </section>

        {/* Circular Categories Strip */}
        <section className="categories-strip-section" aria-label="Shop by category">
          <div className="container">
            <div className="categories-strip">
              {FEATURED_CATEGORIES.map((category) => (
                <Link
                  key={category.slug}
                  href={`/products?category=${encodeURIComponent(category.slug)}`}
                  className="category-circle-item"
                >
                  <span className="category-circle-img-wrap">
                    <img
                      src={category.image}
                      alt={category.name}
                      className="category-circle-img"
                    />
                  </span>
                  <span className="category-circle-label">{category.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Best Sellers Section */}
        <section className="bestsellers-section">
          <div className="container">
            <div className="section-header-row">
              <h2 className="section-heading">Best Sellers</h2>
              <Link href="/products" className="section-view-all">
                <span className="view-all-full">View All Products</span>
                <span className="view-all-short">View All</span>
                <FiArrowRight size={16} />
              </Link>
            </div>

            {loading ? (
              <div className="product-grid" aria-busy="true">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="product-skeleton">
                    <div className="skeleton-box skeleton-img" />
                    <div className="skeleton-box skeleton-title" />
                    <div className="skeleton-box skeleton-price" />
                    <div className="skeleton-box skeleton-btn" />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="empty-state">
                <h3>Fresh stock coming soon</h3>
                <p>Check back shortly or browse our categories above.</p>
              </div>
            ) : (
              <div className="product-grid">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Fill Your Freezer Promo Banner */}
        <section className="freezer-banner-section">
          <div className="container">
            <div className="freezer-banner">
              <img
                src="/images/freezer-packs.jpg"
                alt="Assorted quality frozen food packs"
                className="freezer-banner-bg"
              />
              <SnowflakeIcon className="freezer-snowflake freezer-snowflake-left" />
              <div className="freezer-banner-content">
                <div className="freezer-banner-text">
                  <h2>Fill Your Freezer</h2>
                  <p>with quality frozen foods</p>
                </div>
                <Link
                  href="/products?category=Frozen%20Foods"
                  id="promo-shop-frozen"
                  className="freezer-cta-btn"
                >
                  Shop Frozen <FiArrowRight size={16} />
                </Link>
              </div>
              <SnowflakeIcon className="freezer-snowflake freezer-snowflake-right" />
            </div>
          </div>
        </section>

        {/* Trust Strip */}
        <section className="trust-strip-section" aria-label="Why shop with us">
          <div className="container">
            <div className="trust-strip-grid">
              <div className="trust-item">
                <span className="trust-icon">
                  <FiShield />
                </span>
                <div className="trust-text">
                  <strong>Secure</strong>
                  <span>Payments</span>
                </div>
              </div>
              <div className="trust-item">
                <span className="trust-icon">
                  <FiTruck />
                </span>
                <div className="trust-text">
                  <strong>Fast Delivery</strong>
                  <span>Across Ghana</span>
                </div>
              </div>
              <div className="trust-item">
                <span className="trust-icon">
                  <FiHeadphones />
                </span>
                <div className="trust-text">
                  <strong>Reliable</strong>
                  <span>Support</span>
                </div>
              </div>
              <div className="trust-item">
                <span className="trust-icon">
                  <FiShoppingBag />
                </span>
                <div className="trust-text">
                  <strong>Guest Checkout</strong>
                  <span>No Account Needed</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
