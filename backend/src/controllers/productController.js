const { db } = require('../db');

function validateImageUrl(url) {
  if (!url) return '';
  if (typeof url !== 'string') return null;
  const trimmed = url.trim().slice(0, 500);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) return null;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const getAllProducts = async (req, res) => {
  try {
    const result = await db.execute('SELECT * FROM products ORDER BY id DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

const getProductById = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const result = await db.execute({
      sql: 'SELECT * FROM products WHERE id = ?',
      args: [id],
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

const createProduct = async (req, res) => {
  try {
    const { name, price, description, image, stock, category, pack_size, unit_price, sell_individually } = req.body;

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Product name is required' });
    }
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      return res.status(400).json({ error: 'Price must be non-negative' });
    }
    const numStock = Number(stock ?? 0);
    if (!Number.isInteger(numStock) || numStock < 0) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer' });
    }
    const numPackSize = Math.max(1, parseInt(pack_size, 10) || 1);
    const numUnitPrice = unit_price !== '' && unit_price !== null && unit_price !== undefined ? Number(unit_price) : null;
    if (numUnitPrice !== null && (!Number.isFinite(numUnitPrice) || numUnitPrice < 0)) {
      return res.status(400).json({ error: 'Unit price must be non-negative' });
    }
    if (sell_individually && numPackSize > 1 && !numUnitPrice) {
      return res.status(400).json({ error: 'Unit price is required when selling individually' });
    }
    const safeImage = validateImageUrl(image || '');
    if (safeImage === null) {
      return res.status(400).json({ error: 'Image URL must be a relative path (/...) or an https:// URL.' });
    }

    const result = await db.execute({
      sql: 'INSERT INTO products (name, price, description, image, stock, category, pack_size, unit_price, sell_individually) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      args: [
        name.trim().slice(0, 200),
        numPrice,
        String(description || '').slice(0, 1000),
        safeImage,
        numStock,
        String(category || '').slice(0, 100),
        numPackSize,
        numUnitPrice,
        sell_individually ? 1 : 0,
      ],
    });

    res.status(201).json({
      message: 'Product created successfully',
      id: Number(result.lastInsertRowid),
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

const updateProduct = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const { name, price, description, image, stock, category, pack_size, unit_price, sell_individually } = req.body;

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Product name is required' });
    }
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      return res.status(400).json({ error: 'Price must be non-negative' });
    }
    const numStock = Number(stock ?? 0);
    if (!Number.isInteger(numStock) || numStock < 0) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer' });
    }
    const numPackSize = Math.max(1, parseInt(pack_size, 10) || 1);
    const numUnitPrice = unit_price !== '' && unit_price !== null && unit_price !== undefined ? Number(unit_price) : null;
    if (numUnitPrice !== null && (!Number.isFinite(numUnitPrice) || numUnitPrice < 0)) {
      return res.status(400).json({ error: 'Unit price must be non-negative' });
    }
    if (sell_individually && numPackSize > 1 && !numUnitPrice) {
      return res.status(400).json({ error: 'Unit price is required when selling individually' });
    }
    const safeImage = validateImageUrl(image || '');
    if (safeImage === null) {
      return res.status(400).json({ error: 'Image URL must be a relative path (/...) or an https:// URL.' });
    }

    const existing = await db.execute({
      sql: 'SELECT id FROM products WHERE id = ?',
      args: [id],
    });

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    await db.execute({
      sql: 'UPDATE products SET name = ?, price = ?, description = ?, image = ?, stock = ?, category = ?, pack_size = ?, unit_price = ?, sell_individually = ? WHERE id = ?',
      args: [
        name.trim().slice(0, 200),
        numPrice,
        String(description || '').slice(0, 1000),
        safeImage,
        numStock,
        String(category || '').slice(0, 100),
        numPackSize,
        numUnitPrice,
        sell_individually ? 1 : 0,
        id,
      ],
    });

    res.json({ message: 'Product updated successfully' });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const existing = await db.execute({
      sql: 'SELECT id FROM products WHERE id = ?',
      args: [id],
    });

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    await db.execute({
      sql: 'DELETE FROM products WHERE id = ?',
      args: [id],
    });

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

module.exports = { getAllProducts, getProductById, createProduct, updateProduct, deleteProduct };
