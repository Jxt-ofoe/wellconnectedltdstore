const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

function validateBundleInput(body) {
  const { name, description, price, discount, productIds } = body || {};
  if (!name || typeof name !== 'string' || name.trim() === '') {
    return { error: 'Bundle name is required' };
  }
  if (!Array.isArray(productIds) || productIds.length === 0 || productIds.length > 50) {
    return { error: 'productIds must contain between 1 and 50 product IDs' };
  }
  const cleanIds = [];
  for (const rawId of productIds) {
    const pid = Number(rawId);
    if (!Number.isInteger(pid) || pid <= 0) {
      return { error: 'All productIds must be positive integers' };
    }
    if (!cleanIds.includes(pid)) cleanIds.push(pid);
  }

  let cleanPrice = null;
  if (price !== undefined && price !== null && price !== '') {
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      return { error: 'Bundle price must be non-negative' };
    }
    cleanPrice = numPrice;
  }

  let cleanDiscount = null;
  if (discount !== undefined && discount !== null && discount !== '') {
    const numDiscount = Number(discount);
    if (!Number.isFinite(numDiscount) || numDiscount < 0 || numDiscount > 100) {
      return { error: 'Discount must be between 0 and 100' };
    }
    cleanDiscount = numDiscount;
  }

  return {
    data: {
      name: name.trim().slice(0, 200),
      description: String(description || '').slice(0, 1000),
      price: cleanPrice,
      discount: cleanDiscount,
      productIds: cleanIds,
    },
  };
}

// Create bundle (admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { data, error } = validateBundleInput(req.body);
    if (error) return res.status(400).json({ error });

    const bundleResult = await db.execute({
      sql: 'INSERT INTO bundles (name, description, price, discount) VALUES (?, ?, ?, ?)',
      args: [data.name, data.description, data.price, data.discount],
    });
    const bundleId = Number(bundleResult.lastInsertRowid);
    for (const pid of data.productIds) {
      await db.execute({
        sql: 'INSERT INTO bundle_products (bundle_id, product_id) VALUES (?, ?)',
        args: [bundleId, pid],
      });
    }
    return res.status(201).json({ message: 'Bundle created', id: bundleId });
  } catch (err) {
    console.error('Create bundle error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get all bundles
router.get('/', async (req, res) => {
  try {
    const bundles = (await db.execute('SELECT * FROM bundles WHERE is_active = 1')).rows;
    for (const bundle of bundles) {
      bundle.products = (
        await db.execute({
          sql: 'SELECT p.* FROM products p JOIN bundle_products bp ON p.id = bp.product_id WHERE bp.bundle_id = ?',
          args: [bundle.id],
        })
      ).rows;
    }
    return res.json(bundles);
  } catch (err) {
    console.error('Get bundles error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// Get bundle by id
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid bundle ID' });
    const rows = (await db.execute({ sql: 'SELECT * FROM bundles WHERE id = ?', args: [id] })).rows;
    if (!rows.length) return res.status(404).json({ error: 'Bundle not found' });
    const bundle = rows[0];
    bundle.products = (
      await db.execute({
        sql: 'SELECT p.* FROM products p JOIN bundle_products bp ON p.id = bp.product_id WHERE bp.bundle_id = ?',
        args: [id],
      })
    ).rows;
    return res.json(bundle);
  } catch (err) {
    console.error('Get bundle error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// Update bundle (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid bundle ID' });
    const { data, error } = validateBundleInput(req.body);
    if (error) return res.status(400).json({ error });

    const existing = await db.execute({ sql: 'SELECT id FROM bundles WHERE id = ?', args: [id] });
    if (!existing.rows.length) return res.status(404).json({ error: 'Bundle not found' });

    await db.execute({
      sql: 'UPDATE bundles SET name = ?, description = ?, price = ?, discount = ? WHERE id = ?',
      args: [data.name, data.description, data.price, data.discount, id],
    });
    await db.execute({ sql: 'DELETE FROM bundle_products WHERE bundle_id = ?', args: [id] });
    for (const pid of data.productIds) {
      await db.execute({
        sql: 'INSERT INTO bundle_products (bundle_id, product_id) VALUES (?, ?)',
        args: [id, pid],
      });
    }
    return res.json({ message: 'Bundle updated' });
  } catch (err) {
    console.error('Update bundle error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// Delete bundle (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid bundle ID' });
    await db.execute({ sql: 'DELETE FROM bundle_products WHERE bundle_id = ?', args: [id] });
    await db.execute({ sql: 'DELETE FROM bundles WHERE id = ?', args: [id] });
    return res.json({ message: 'Bundle deleted' });
  } catch (err) {
    console.error('Delete bundle error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
