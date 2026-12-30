import Link from 'next/link';
import { FiPhone, FiMapPin, FiTruck } from 'react-icons/fi';
import BrandLogo from '@/components/BrandLogo';

export default function Footer() {
  return (
    <footer className="store-footer">
      <div className="container">
        <div className="store-footer-main">
          <Link href="/" aria-label="Well Connected Store Home">
            <BrandLogo variant="dark" showTagline />
          </Link>

          <a href="tel:+233501234567" className="store-footer-info-item">
            <span className="store-footer-icon">
              <FiPhone />
            </span>
            <span className="store-footer-info-text">
              <strong>+233 50 123 4567</strong>
              <span>Call Us</span>
            </span>
          </a>

          <div className="store-footer-info-item">
            <span className="store-footer-icon">
              <FiMapPin />
            </span>
            <span className="store-footer-info-text">
              <strong>Accra, Ghana</strong>
              <span>Our Location</span>
            </span>
          </div>

          <div className="store-footer-info-item">
            <span className="store-footer-icon">
              <FiTruck />
            </span>
            <span className="store-footer-info-text">
              <strong>Fast Delivery</strong>
              <span>Across Ghana</span>
            </span>
          </div>

          <div className="store-footer-social-wrap">
            <span className="store-footer-social-label">Follow Us</span>
            <div className="store-footer-socials">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="store-social-circle"
                aria-label="Facebook"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                </svg>
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="store-social-circle"
                aria-label="Instagram"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href="https://tiktok.com"
                target="_blank"
                rel="noopener noreferrer"
                className="store-social-circle"
                aria-label="TikTok"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                className="store-social-circle"
                aria-label="YouTube"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.07 0 12 0 12s0 3.93.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.87.5-5.8.5-5.8s0-3.93-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="store-footer-bottom">
          <div>© {new Date().getFullYear()} Well Connected Store. All rights reserved.</div>
          <div className="store-footer-quicklinks">
            <Link href="/products">Shop</Link>
            <Link href="/about">About</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/cart">Cart</Link>
          </div>
          <div className="store-footer-tagline">Fresh. Convenient. Always Connected.</div>
        </div>
      </div>
    </footer>
  );
}
