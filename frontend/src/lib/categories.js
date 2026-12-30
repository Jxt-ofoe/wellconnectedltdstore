export const FEATURED_CATEGORIES = [
  {
    name: 'Foodstuffs',
    slug: 'Foodstuffs',
    image: '/images/cat-foodstuffs.jpg',
    mappedCategories: [
      'Foodstuffs',
      'Rice',
      'Cooking Oil',
      'Noodles & Pasta',
      'Sugar & Sweeteners',
      'Dairy & Beverages',
      'Seasoning & Spices',
      'Canned & Packaged Foods',
      'Flour & Baking',
    ],
  },
  {
    name: 'Frozen Foods',
    slug: 'Frozen Foods',
    image: '/images/cat-frozen-foods.jpg',
    mappedCategories: ['Frozen Foods'],
  },
  {
    name: 'Meat & Poultry',
    slug: 'Meat & Poultry',
    image: '/images/cat-meat-poultry.jpg',
    mappedCategories: ['Meat & Poultry', 'Meat', 'Poultry'],
  },
  {
    name: 'Fish & Seafood',
    slug: 'Fish & Seafood',
    image: '/images/cat-fish-seafood.jpg',
    mappedCategories: ['Fish & Seafood', 'Fish', 'Seafood'],
  },
  {
    name: 'Fruits & Vegetables',
    slug: 'Fruits & Vegetables',
    image: '/images/cat-fruits-veg.jpg',
    mappedCategories: ['Fruits & Vegetables', 'Fruits', 'Vegetables', 'Fresh Produce'],
  },
];

export const CATEGORY_IMAGE_MAP = {
  Foodstuffs: '/images/cat-foodstuffs.jpg',
  'Frozen Foods': '/images/cat-frozen-foods.jpg',
  'Meat & Poultry': '/images/cat-meat-poultry.jpg',
  'Fish & Seafood': '/images/cat-fish-seafood.jpg',
  'Fruits & Vegetables': '/images/cat-fruits-veg.jpg',
  Rice: '/rice.jpg',
  'Cooking Oil': '/oil.jpg',
  'Noodles & Pasta': '/pasta.jpg',
  'Sugar & Sweeteners': '/sugar.jpg',
  'Dairy & Beverages': '/diary.jpg',
  'Household & Cleaning': '/household.jpg',
  'Seasoning & Spices': '/spice.jpg',
  'Canned & Packaged Foods': '/cannedfood.jpg',
  'Flour & Baking': '/floor.png',
  Toiletries: '/toiletries.jpg',
};

export function matchesCategoryFilter(product, selectedCategory) {
  if (!selectedCategory || selectedCategory === 'All') return true;
  const prodCat = (product?.category || '').trim().toLowerCase();
  const target = selectedCategory.trim().toLowerCase();

  const featured = FEATURED_CATEGORIES.find(
    (c) => c.name.toLowerCase() === target || c.slug.toLowerCase() === target
  );

  if (featured) {
    return featured.mappedCategories.some((m) => m.toLowerCase() === prodCat);
  }

  return prodCat === target;
}

export function formatPrice(amount) {
  return `GHS ${Number(amount || 0).toFixed(2)}`;
}
