'use client';

import Link from 'next/link';
import toast from 'react-hot-toast';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/categories';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const isOutOfStock = product.stock !== undefined && Number(product.stock) <= 0;

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, 1);
    toast.success(`${product.name} added to cart!`);
  };

  return (
    <article className="product-card animate-fade-in-up">
      <Link href={`/products/${product.id}`} className="product-card-link">
        <div className="product-card-image-wrapper">
          <img
            src={product.image || '/images/cat-foodstuffs.jpg'}
            alt={product.name}
            className="product-card-image"
            loading="lazy"
          />
        </div>
        <div className="product-card-body">
          <h3 className="product-card-name">{product.name}</h3>
          <div className="product-card-price">{formatPrice(product.price)}</div>
          {product.pack_size > 1 && (
            <div className="product-card-pack-note">
              Pack of {product.pack_size}
            </div>
          )}
        </div>
      </Link>

      <button
        type="button"
        id={`add-to-cart-${product.id}`}
        className="product-card-cart-btn"
        onClick={handleAddToCart}
        disabled={isOutOfStock}
      >
        {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
      </button>
    </article>
  );
}
