'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ProductCard from '@/components/ProductCard';
import { apiFetch } from '@/lib/api';
import { FEATURED_CATEGORIES, matchesCategoryFilter } from '@/lib/categories';
import { FiSearch } from 'react-icons/fi';

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const urlCategory = searchParams.get('category') || 'All';
  const urlSearch = searchParams.get('search') || '';

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);

  useEffect(() => {
    setSelectedCategory(urlCategory);
  }, [urlCategory]);

  useEffect(() => {
    setSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    apiFetch('/products')
      .then((data) => setProducts(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const categoryPills = useMemo(() => {
    const featuredNames = FEATURED_CATEGORIES.map((c) => c.name);
    const covered = new Set(
      FEATURED_CATEGORIES.flatMap((c) => c.mappedCategories.map((m) => m.toLowerCase()))
    );
    const extras = [];
    products.forEach((p) => {
      if (p.category && !covered.has(p.category.trim().toLowerCase())) {
        if (!extras.includes(p.category)) {
          extras.push(p.category);
        }
      }
    });
    return ['All', ...featuredNames, ...extras.sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((product) => {
      const catMatch = matchesCategoryFilter(product, selectedCategory);
      if (!catMatch) return false;
      if (!q) return true;
      return (
        (product.name || '').toLowerCase().includes(q) ||
        (product.description || '').toLowerCase().includes(q) ||
        (product.category || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, search]);

  const handleSelectCategory = (cat) => {
    setSelectedCategory(cat);
    const params = new URLSearchParams();
    if (cat !== 'All') params.set('category', cat);
    if (search.trim()) params.set('search', search.trim());
    const qs = params.toString();
    router.replace(qs ? `/products?${qs}` : '/products', { scroll: false });
  };

  return (
    <div className="page container">
      <div className="page-header animate-fade-in">
        <h1>{selectedCategory === 'All' ? 'Shop All Products' : selectedCategory}</h1>
        <p>
          {loading
            ? 'Loading fresh foodstuffs and frozen favorites...'
            : `${filteredProducts.length} product${filteredProducts.length !== 1 ? 's' : ''} available`}
        </p>
      </div>

      <div className="filter-bar">
        <div className="search-wrapper">
          <FiSearch />
          <input
            type="text"
            id="products-search-input"
            className="search-input"
            placeholder="Search products or categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="category-pills-row" role="tablist" aria-label="Filter by category">
        {categoryPills.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={selectedCategory === cat}
            className={`category-pill-btn ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => handleSelectCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="product-grid" aria-busy="true">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="product-skeleton">
              <div className="skeleton-box skeleton-img" />
              <div className="skeleton-box skeleton-title" />
              <div className="skeleton-box skeleton-price" />
              <div className="skeleton-box skeleton-btn" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="empty-state">
          <h3>No products found</h3>
          <p style={{ marginBottom: '1.25rem' }}>
            Try another category or clear your search filter.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setSearch('');
              handleSelectCategory('All');
            }}
          >
            View All Products
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <>
      <Navbar />
      <Suspense
        fallback={
          <div className="page container">
            <div className="spinner" />
          </div>
        }
      >
        <ProductsContent />
      </Suspense>
      <Footer />
    </>
  );
}
