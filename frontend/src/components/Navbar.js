'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import {
  FiSearch,
  FiShoppingCart,
  FiMenu,
  FiX,
  FiChevronDown,
  FiArrowRight,
} from 'react-icons/fi';
import { useCart } from '@/context/CartContext';
import BrandLogo from '@/components/BrandLogo';
import { FEATURED_CATEGORIES } from '@/lib/categories';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { cartCount } = useCart();

  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
    setDropdownOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    setMenuOpen(false);
    if (trimmed) {
      router.push(`/products?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/products');
    }
  };

  const isHome = pathname === '/';
  const isShop = pathname.startsWith('/products');
  const isAbout = pathname === '/about';
  const isContact = pathname === '/contact';

  return (
    <header className="store-navbar">
      <div className="store-navbar-inner">
        <Link href="/" aria-label="Well Connected Store Home">
          <BrandLogo variant="light" />
        </Link>

        <nav className="store-nav-links" aria-label="Main navigation">
          <Link
            href="/"
            className={`store-nav-link ${isHome ? 'nav-pill-active' : ''}`}
          >
            Home
          </Link>
          <Link
            href="/products"
            className={`store-nav-link ${isShop ? 'nav-pill-active' : ''}`}
          >
            Shop
          </Link>

          <div className="store-nav-dropdown" ref={dropdownRef}>
            <button
              type="button"
              id="nav-categories-btn"
              className="store-nav-link store-nav-dropdown-trigger"
              onClick={() => setDropdownOpen((prev) => !prev)}
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
            >
              Categories
              <FiChevronDown
                size={15}
                className={`store-nav-chevron ${dropdownOpen ? 'open' : ''}`}
              />
            </button>
            {dropdownOpen && (
              <div className="store-dropdown-menu" role="menu">
                {FEATURED_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    href={`/products?category=${encodeURIComponent(cat.slug)}`}
                    className="store-dropdown-item"
                    role="menuitem"
                    onClick={() => setDropdownOpen(false)}
                  >
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="store-dropdown-thumb"
                    />
                    <span>{cat.name}</span>
                  </Link>
                ))}
                <div className="store-dropdown-divider" />
                <Link
                  href="/products"
                  className="store-dropdown-item store-dropdown-all"
                  role="menuitem"
                  onClick={() => setDropdownOpen(false)}
                >
                  <span>All Products</span>
                  <FiArrowRight size={14} />
                </Link>
              </div>
            )}
          </div>

          <Link
            href="/about"
            className={`store-nav-link ${isAbout ? 'nav-pill-active' : ''}`}
          >
            About
          </Link>
          <Link
            href="/contact"
            className={`store-nav-link ${isContact ? 'nav-pill-active' : ''}`}
          >
            Contact
          </Link>
        </nav>

        <div className="store-nav-actions">
          <button
            type="button"
            id="nav-search-toggle"
            className="store-icon-btn"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label={searchOpen ? 'Close search' : 'Search products'}
          >
            {searchOpen ? <FiX /> : <FiSearch />}
          </button>

          <Link
            href="/cart"
            id="nav-cart-link"
            className="store-icon-btn store-cart-link"
            aria-label={`Shopping cart with ${cartCount} items`}
          >
            <FiShoppingCart />
            <span className="store-cart-badge" id="nav-cart-count">
              {cartCount}
            </span>
          </Link>

          <button
            type="button"
            id="nav-mobile-toggle"
            className="store-mobile-toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <FiX /> : <FiMenu />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="store-search-panel">
          <form onSubmit={handleSearchSubmit} className="store-search-form">
            <FiSearch className="store-search-input-icon" />
            <input
              ref={searchInputRef}
              id="nav-search-input"
              type="search"
              className="store-search-input"
              placeholder="Search foodstuffs, frozen foods, chicken, rice..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Search
            </button>
          </form>
        </div>
      )}

      {menuOpen && (
        <div className="store-mobile-drawer">
          <Link
            href="/"
            className={`store-mobile-link ${isHome ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            Home
          </Link>
          <Link
            href="/products"
            className={`store-mobile-link ${isShop ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            Shop All
          </Link>
          <div className="store-mobile-cats">
            <div className="store-mobile-cats-label">Categories</div>
            {FEATURED_CATEGORIES.map((cat) => (
              <Link
                key={cat.slug}
                href={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="store-mobile-cat-item"
                onClick={() => setMenuOpen(false)}
              >
                <img src={cat.image} alt={cat.name} />
                <span>{cat.name}</span>
              </Link>
            ))}
          </div>
          <Link
            href="/about"
            className={`store-mobile-link ${isAbout ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            About
          </Link>
          <Link
            href="/contact"
            className={`store-mobile-link ${isContact ? 'active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            Contact
          </Link>
        </div>
      )}
    </header>
  );
}
