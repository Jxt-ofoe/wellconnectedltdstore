export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { checkRateLimit } from '../../../lib/server/rateLimit';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const security = require('../../../lib/server/security');

let _mod = null;
function getDB() {
  if (!_mod) _mod = require('../../../lib/server/db');
  return _mod;
}

let dbReady = false;
async function ensureDB() {
  if (!dbReady) {
    await getDB().initDB();
    dbReady = true;
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s-]{7,20}$/;
const PAYSTACK_REF_REGEX = /^[A-Za-z0-9._-]{4,100}$/;

function json(data, status = 200, extraHeaders = {}) {
  return NextResponse.json(data, { status, headers: extraHeaders });
}

function generateOrderReference() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `WC-${y}${m}${day}-${rand}`;
}

async function verifyAdmin(request, db) {
  const token = security.extractAuthToken(request);
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, security.getJwtSecret(), { algorithms: ['HS256'] });
    if (!decoded || decoded.role !== 'admin' || !decoded.id) return null;

    const result = await db.execute({
      sql: 'SELECT id, email, role, COALESCE(token_version, 0) AS token_version FROM users WHERE id = ?',
      args: [decoded.id],
    });
    if (result.rows.length === 0) return null;

    const user = result.rows[0];
    if (user.role !== 'admin') return null;
    if (Number(user.token_version) !== Number(decoded.tokenVersion ?? 0)) return null;

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      token_version: user.token_version,
    };
  } catch {
    return null;
  }
}

async function routeRequest(request, params) {
  await ensureDB();
  const db = getDB().db;

  const { path } = await params;
  const route = path.join('/');
  const method = request.method;
  const clientIp = security.getClientIp(request);
  const sensitiveHeaders =
    route.startsWith('admin') || route.startsWith('orders') ? { 'Cache-Control': 'no-store' } : {};

  // POST /api/webhooks/paystack — must read raw text BEFORE JSON parsing
  if (route === 'webhooks/paystack' && method === 'POST') {
    const paystackKey = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackKey) return json({ error: 'Payment webhook not configured' }, 500, sensitiveHeaders);

    const rawBody = await request.text();
    const signature = request.headers.get('x-paystack-signature') || '';
    const expected = crypto.createHmac('sha512', paystackKey).update(rawBody).digest('hex');

    if (!security.timingSafeEqualStr(signature, expected)) {
      security.logSecurityEvent('webhook_invalid_signature', { ip: clientIp });
      return json({ error: 'Invalid webhook signature' }, 401, sensitiveHeaders);
    }

    let eventPayload;
    try {
      eventPayload = JSON.parse(rawBody);
    } catch {
      return json({ error: 'Invalid JSON payload' }, 400, sensitiveHeaders);
    }

    if (eventPayload?.event === 'charge.success' && eventPayload?.data) {
      const txData = eventPayload.data;
      const ref = typeof txData.reference === 'string' ? txData.reference.trim() : '';
      const currency = String(txData.currency || '').toUpperCase();
      if (!PAYSTACK_REF_REGEX.test(ref) || currency !== 'GHS') {
        return json({ received: true, ignored: true });
      }

      const metaOrderId = txData.metadata?.orderId ? Number(txData.metadata.orderId) : null;
      const metaOrderRef = txData.metadata?.orderReference ? String(txData.metadata.orderReference) : ref;

      const orderRes = metaOrderId
        ? await db.execute({
            sql: 'SELECT id, orderReference, totalPrice, status, paymentReference FROM orders WHERE id = ?',
            args: [metaOrderId],
          })
        : await db.execute({
            sql: 'SELECT id, orderReference, totalPrice, status, paymentReference FROM orders WHERE orderReference = ?',
            args: [metaOrderRef],
          });

      if (orderRes.rows.length === 0) return json({ received: true, ignored: true });
      const order = orderRes.rows[0];
      if (metaOrderRef && String(order.orderReference) !== String(metaOrderRef)) {
        return json({ received: true, ignored: true });
      }
      if (order.status === 'paid' && order.paymentReference === ref) {
        return json({ received: true, duplicate: true });
      }
      if (order.status !== 'pending') {
        return json({ received: true, ignored: true });
      }

      const expectedPesewas = Math.round(Number(order.totalPrice) * 100);
      if (Math.abs(Number(txData.amount) - expectedPesewas) > 1) {
        security.logSecurityEvent('webhook_amount_mismatch', { orderId: order.id, ref });
        return json({ error: 'Webhook amount mismatch' }, 400);
      }

      const replayCheck = await db.execute({
        sql: 'SELECT id FROM orders WHERE paymentReference = ? AND id != ?',
        args: [ref, order.id],
      });
      if (replayCheck.rows.length > 0) {
        security.logSecurityEvent('webhook_replay_blocked', { orderId: order.id, ref });
        return json({ error: 'Payment reference already used' }, 409);
      }

      await db.execute({
        sql: "UPDATE orders SET status = 'paid', paymentReference = ? WHERE id = ? AND status = 'pending'",
        args: [ref, order.id],
      });
      security.logSecurityEvent('order_paid_webhook', { orderId: order.id, orderReference: order.orderReference });
    }

    return json({ received: true });
  }

  let body = {};
  if (method !== 'GET' && method !== 'DELETE') {
    try {
      body = await request.json();
    } catch {
      body = {};
    }
  }

  // POST /api/admin/login
  if (route === 'admin/login' && method === 'POST') {
    const ipLimit = await checkRateLimit(db, `login:ip:${clientIp}`, { limit: 5, windowMs: 15 * 60 * 1000 });
    if (!ipLimit.allowed) {
      return json(
        { error: `Too many login attempts. Please try again in ${ipLimit.retryAfterSeconds} seconds.` },
        429,
        sensitiveHeaders
      );
    }

    const { email, password } = body;
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return json({ error: 'Valid email and password required' }, 400, sensitiveHeaders);
    }

    const trimmedEmail = email.trim().toLowerCase();
    const emailLimit = await checkRateLimit(db, `login:email:${trimmedEmail}`, { limit: 5, windowMs: 15 * 60 * 1000 });
    if (!emailLimit.allowed) {
      return json(
        { error: `Too many login attempts for this account. Please try again in ${emailLimit.retryAfterSeconds} seconds.` },
        429,
        sensitiveHeaders
      );
    }

    const result = await db.execute({
      sql: 'SELECT id, email, password, role, COALESCE(token_version, 0) AS token_version FROM users WHERE email = ?',
      args: [trimmedEmail],
    });

    if (!result.rows.length) {
      security.logSecurityEvent('admin_login_failed', { ip: clientIp, reason: 'unknown_user' });
      return json({ error: 'Invalid email or password.' }, 401, sensitiveHeaders);
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      security.logSecurityEvent('admin_login_failed', { ip: clientIp, userId: user.id, reason: 'bad_password' });
      return json({ error: 'Invalid email or password.' }, 401, sensitiveHeaders);
    }

    const token = security.signAdminToken(user);
    security.logSecurityEvent('admin_login_success', { ip: clientIp, userId: user.id });

    return json(
      {
        message: 'Login successful',
        user: { id: user.id, email: user.email, role: user.role },
      },
      200,
      {
        ...sensitiveHeaders,
        'Set-Cookie': security.buildSessionCookie(token),
      }
    );
  }

  // GET /api/admin/me
  if (route === 'admin/me' && method === 'GET') {
    const user = await verifyAdmin(request, db);
    if (!user) return json({ error: 'Unauthorized' }, 401, sensitiveHeaders);
    return json({ user: { id: user.id, email: user.email, role: user.role } }, 200, sensitiveHeaders);
  }

  // POST /api/admin/logout
  if (route === 'admin/logout' && method === 'POST') {
    security.logSecurityEvent('admin_logout', { ip: clientIp });
    return json(
      { message: 'Logged out' },
      200,
      { ...sensitiveHeaders, 'Set-Cookie': security.buildClearSessionCookie() }
    );
  }

  // POST /api/admin/change-password
  if (route === 'admin/change-password' && method === 'POST') {
    const user = await verifyAdmin(request, db);
    if (!user) return json({ error: 'Unauthorized' }, 401, sensitiveHeaders);

    const rl = await checkRateLimit(db, `pwchange:${user.id}:${clientIp}`, { limit: 5, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) {
      return json(
        { error: `Too many password change attempts. Please try again in ${rl.retryAfterSeconds} seconds.` },
        429,
        sensitiveHeaders
      );
    }

    const { currentPassword, newPassword } = body;
    if (!currentPassword || !newPassword || typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return json({ error: 'Both passwords required' }, 400, sensitiveHeaders);
    }
    if (newPassword.length < 12) {
      return json({ error: 'New password must be at least 12 characters' }, 400, sensitiveHeaders);
    }

    const result = await db.execute({
      sql: 'SELECT id, email, role, password, COALESCE(token_version, 0) AS token_version FROM users WHERE id = ?',
      args: [user.id],
    });
    if (!result.rows.length) return json({ error: 'User not found' }, 404, sensitiveHeaders);

    const valid = await bcrypt.compare(currentPassword, result.rows[0].password);
    if (!valid) {
      security.logSecurityEvent('admin_password_change_failed', { ip: clientIp, userId: user.id });
      return json({ error: 'Current password is incorrect' }, 401, sensitiveHeaders);
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    const nextVersion = Number(result.rows[0].token_version || 0) + 1;
    await db.execute({
      sql: 'UPDATE users SET password = ?, token_version = ? WHERE id = ?',
      args: [hashed, nextVersion, user.id],
    });

    const newToken = security.signAdminToken({
      id: result.rows[0].id,
      email: result.rows[0].email,
      role: result.rows[0].role,
      token_version: nextVersion,
    });

    security.logSecurityEvent('admin_password_changed', { ip: clientIp, userId: user.id });
    return json(
      { message: 'Password changed successfully' },
      200,
      { ...sensitiveHeaders, 'Set-Cookie': security.buildSessionCookie(newToken) }
    );
  }

  // GET /api/products
  if (route === 'products' && method === 'GET') {
    const result = await db.execute('SELECT * FROM products ORDER BY id DESC');
    return json(result.rows);
  }

  // GET /api/products/:id
  if (route.match(/^products\/\d+$/) && method === 'GET') {
    const id = Number(route.split('/')[1]);
    const result = await db.execute({ sql: 'SELECT * FROM products WHERE id = ?', args: [id] });
    if (!result.rows.length) return json({ error: 'Product not found.' }, 404);
    return json(result.rows[0]);
  }

  // POST /api/products
  if (route === 'products' && method === 'POST') {
    const admin = await verifyAdmin(request, db);
    if (!admin) return json({ error: 'Unauthorized' }, 401, { 'Cache-Control': 'no-store' });

    const { name, price, description, image, stock, category, pack_size, unit_price, sell_individually } = body;
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return json({ error: 'Product name is required' }, 400);
    }
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice < 0) return json({ error: 'Price must be non-negative' }, 400);
    const numStock = Number(stock ?? 0);
    if (!Number.isInteger(numStock) || numStock < 0) return json({ error: 'Stock must be a non-negative integer' }, 400);
    const safeImage = security.validateImageUrl(image || '');
    if (safeImage === null) {
      return json({ error: 'Image URL must be a relative path (/...) or an https:// URL.' }, 400);
    }
    const numPackSize = Math.max(1, parseInt(pack_size, 10) || 1);
    const numUnitPrice = unit_price !== '' && unit_price !== null && unit_price !== undefined ? Number(unit_price) : null;
    if (numUnitPrice !== null && (!Number.isFinite(numUnitPrice) || numUnitPrice < 0)) {
      return json({ error: 'Unit price must be non-negative' }, 400);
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
    security.logSecurityEvent('product_created', { userId: admin.id, productId: Number(result.lastInsertRowid) });
    return json({ message: 'Product created successfully', id: Number(result.lastInsertRowid) }, 201);
  }

  // PUT /api/products/:id
  if (route.match(/^products\/\d+$/) && method === 'PUT') {
    const admin = await verifyAdmin(request, db);
    if (!admin) return json({ error: 'Unauthorized' }, 401, { 'Cache-Control': 'no-store' });

    const id = Number(route.split('/')[1]);
    const { name, price, description, image, stock, category, pack_size, unit_price, sell_individually } = body;
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return json({ error: 'Product name is required' }, 400);
    }
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice < 0) return json({ error: 'Price must be non-negative' }, 400);
    const numStock = Number(stock ?? 0);
    if (!Number.isInteger(numStock) || numStock < 0) return json({ error: 'Stock must be a non-negative integer' }, 400);
    const safeImage = security.validateImageUrl(image || '');
    if (safeImage === null) {
      return json({ error: 'Image URL must be a relative path (/...) or an https:// URL.' }, 400);
    }
    const numPackSize = Math.max(1, parseInt(pack_size, 10) || 1);
    const numUnitPrice = unit_price !== '' && unit_price !== null && unit_price !== undefined ? Number(unit_price) : null;
    if (numUnitPrice !== null && (!Number.isFinite(numUnitPrice) || numUnitPrice < 0)) {
      return json({ error: 'Unit price must be non-negative' }, 400);
    }

    const existing = await db.execute({ sql: 'SELECT id FROM products WHERE id = ?', args: [id] });
    if (!existing.rows.length) return json({ error: 'Product not found.' }, 404);

    await db.execute({
      sql: 'UPDATE products SET name=?, price=?, description=?, image=?, stock=?, category=?, pack_size=?, unit_price=?, sell_individually=? WHERE id=?',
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
    security.logSecurityEvent('product_updated', { userId: admin.id, productId: id });
    return json({ message: 'Product updated successfully' });
  }

  // DELETE /api/products/:id
  if (route.match(/^products\/\d+$/) && method === 'DELETE') {
    const admin = await verifyAdmin(request, db);
    if (!admin) return json({ error: 'Unauthorized' }, 401, { 'Cache-Control': 'no-store' });

    const id = Number(route.split('/')[1]);
    const existing = await db.execute({ sql: 'SELECT id FROM products WHERE id = ?', args: [id] });
    if (!existing.rows.length) return json({ error: 'Product not found.' }, 404);
    await db.execute({ sql: 'DELETE FROM products WHERE id = ?', args: [id] });
    security.logSecurityEvent('product_deleted', { userId: admin.id, productId: id });
    return json({ message: 'Product deleted successfully' });
  }

  // GET /api/orders/receipt?ref=...&token=... (scoped customer receipt lookup)
  if (route === 'orders/receipt' && method === 'GET') {
    const rl = await checkRateLimit(db, `receipt:${clientIp}`, { limit: 20, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) {
      return json({ error: 'Too many requests. Please try again later.' }, 429, sensitiveHeaders);
    }

    const url = new URL(request.url);
    const ref = (url.searchParams.get('ref') || '').trim();
    const token = (url.searchParams.get('token') || '').trim();
    if (!ref || !token) {
      return json({ error: 'Receipt reference and token are required' }, 400, sensitiveHeaders);
    }

    const orderRes = await db.execute({
      sql: 'SELECT id, orderReference, customerName, email, phone, address, totalPrice, status, paymentReference, receiptToken, createdAt FROM orders WHERE orderReference = ?',
      args: [ref],
    });
    if (!orderRes.rows.length) return json({ error: 'Receipt not found' }, 404, sensitiveHeaders);

    const order = orderRes.rows[0];
    if (!order.receiptToken || !security.timingSafeEqualStr(order.receiptToken, token)) {
      return json({ error: 'Receipt not found' }, 404, sensitiveHeaders);
    }

    const items = await db.execute({
      sql: `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.purchase_type, p.name as productName, p.price as productPrice, p.image as productImage
            FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`,
      args: [order.id],
    });

    const { receiptToken: _hidden, ...publicOrder } = order;
    return json({ ...publicOrder, items: items.rows }, 200, sensitiveHeaders);
  }

  // POST /api/orders (transactional + duplicate aggregation + unit/pack pricing)
  if (route === 'orders' && method === 'POST') {
    const rl = await checkRateLimit(db, `order:${clientIp}`, { limit: 10, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) {
      return json(
        { error: `Too many order attempts. Please try again in ${rl.retryAfterSeconds} seconds.` },
        429,
        sensitiveHeaders
      );
    }

    const { customerName, email, phone, address, items, website_verification } = body;
    if (website_verification) {
      return json({ error: 'Invalid submission detected' }, 400, sensitiveHeaders);
    }

    if (!customerName || !phone || !address || !Array.isArray(items) || items.length === 0 || items.length > 50) {
      return json({ error: 'Missing required customer fields or invalid items list (1–50 items).' }, 400, sensitiveHeaders);
    }

    const trimmedName = String(customerName).trim().slice(0, 100);
    const trimmedPhone = String(phone).trim().slice(0, 25);
    const trimmedAddress = String(address).trim().slice(0, 300);
    const trimmedEmail = email ? String(email).trim().slice(0, 100) : null;

    if (trimmedName.length < 2) return json({ error: 'Valid customer name is required' }, 400, sensitiveHeaders);
    if (!PHONE_REGEX.test(trimmedPhone)) return json({ error: 'Valid phone number is required' }, 400, sensitiveHeaders);
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) return json({ error: 'Valid email format required' }, 400, sensitiveHeaders);

    // Aggregate duplicate (product_id, purchase_type) rows to prevent bypasses
    const mergedLines = new Map();
    for (const raw of items) {
      const pId = Number(raw?.product_id);
      const qty = Number(raw?.quantity);
      const purchaseType = raw?.purchase_type === 'unit' ? 'unit' : 'pack';
      if (!Number.isInteger(pId) || pId <= 0 || !Number.isInteger(qty) || qty <= 0 || qty > 1000) {
        return json({ error: 'Invalid item quantity or product ID.' }, 400, sensitiveHeaders);
      }
      const key = `${pId}:${purchaseType}`;
      const prev = mergedLines.get(key) || { product_id: pId, purchase_type: purchaseType, quantity: 0 };
      prev.quantity += qty;
      if (prev.quantity > 1000) {
        return json({ error: 'Maximum quantity per line item exceeded.' }, 400, sensitiveHeaders);
      }
      mergedLines.set(key, prev);
    }

    const tx = await db.transaction('write');
    try {
      let totalPrice = 0;
      const preparedItems = [];
      const packDeductions = new Map();

      for (const line of mergedLines.values()) {
        const result = await tx.execute({
          sql: 'SELECT id, name, price, stock, pack_size, unit_price, sell_individually FROM products WHERE id = ?',
          args: [line.product_id],
        });
        if (!result.rows.length) {
          await tx.rollback();
          return json({ error: `Product ${line.product_id} not found.` }, 400, sensitiveHeaders);
        }

        const product = result.rows[0];
        const packSize = Math.max(1, Number(product.pack_size || 1));
        let lineUnitPrice = Number(product.price);
        let packsNeeded = line.quantity;

        if (line.purchase_type === 'unit') {
          if (!product.sell_individually || packSize <= 1 || !product.unit_price || Number(product.unit_price) <= 0) {
            await tx.rollback();
            return json({ error: `"${product.name}" is not sold as single units.` }, 400, sensitiveHeaders);
          }
          lineUnitPrice = Number(product.unit_price);
          packsNeeded = Math.ceil(line.quantity / packSize);
        }

        totalPrice += lineUnitPrice * line.quantity;
        preparedItems.push({ ...line, unit_price: lineUnitPrice });

        const prevPack = packDeductions.get(line.product_id) || { name: product.name, packs: 0 };
        prevPack.packs += packsNeeded;
        packDeductions.set(line.product_id, prevPack);
      }

      for (const [productId, info] of packDeductions.entries()) {
        const stockUpdate = await tx.execute({
          sql: 'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
          args: [info.packs, productId, info.packs],
        });
        if (!stockUpdate || stockUpdate.rowsAffected === 0) {
          await tx.rollback();
          return json({ error: `Insufficient stock for "${info.name}".` }, 400, sensitiveHeaders);
        }
      }

      const orderReference = generateOrderReference();
      const receiptToken = crypto.randomBytes(24).toString('hex');
      const roundedTotal = Math.round(totalPrice * 100) / 100;

      const orderResult = await tx.execute({
        sql: 'INSERT INTO orders (orderReference, customerName, email, phone, address, totalPrice, status, paymentReference, receiptToken) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        args: [orderReference, trimmedName, trimmedEmail, trimmedPhone, trimmedAddress, roundedTotal, 'pending', null, receiptToken],
      });
      const orderId = Number(orderResult.lastInsertRowid);

      for (const line of preparedItems) {
        await tx.execute({
          sql: 'INSERT INTO order_items (order_id, product_id, quantity, unit_price, purchase_type) VALUES (?, ?, ?, ?, ?)',
          args: [orderId, line.product_id, line.quantity, line.unit_price, line.purchase_type],
        });
      }

      await tx.commit();
      return json(
        { message: 'Order placed successfully', orderId, orderReference, totalPrice: roundedTotal, receiptToken },
        201,
        sensitiveHeaders
      );
    } catch (err) {
      try {
        await tx.rollback();
      } catch {
        // Transaction may already be rolled back
      }
      throw err;
    }
  }

  // GET /api/orders (admin only)
  if (route === 'orders' && method === 'GET') {
    const admin = await verifyAdmin(request, db);
    if (!admin) return json({ error: 'Unauthorized' }, 401, sensitiveHeaders);

    const orders = await db.execute(
      'SELECT id, orderReference, customerName, email, phone, address, totalPrice, status, paymentReference, createdAt FROM orders ORDER BY createdAt DESC'
    );
    const ordersWithItems = await Promise.all(
      orders.rows.map(async (order) => {
        const items = await db.execute({
          sql: `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.purchase_type, p.name as productName, p.price as productPrice, p.image as productImage
                FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`,
          args: [order.id],
        });
        return { ...order, items: items.rows };
      })
    );
    return json(ordersWithItems, 200, sensitiveHeaders);
  }

  // PUT /api/orders/:id (admin only)
  if (route.match(/^orders\/\d+$/) && method === 'PUT') {
    const admin = await verifyAdmin(request, db);
    if (!admin) return json({ error: 'Unauthorized' }, 401, sensitiveHeaders);

    const id = Number(route.split('/')[1]);
    const { status } = body;
    if (!['pending', 'paid', 'delivered'].includes(status)) return json({ error: 'Invalid status' }, 400, sensitiveHeaders);
    const existing = await db.execute({ sql: 'SELECT id FROM orders WHERE id = ?', args: [id] });
    if (!existing.rows.length) return json({ error: 'Order not found.' }, 404, sensitiveHeaders);
    await db.execute({ sql: 'UPDATE orders SET status = ? WHERE id = ?', args: [status, id] });
    security.logSecurityEvent('order_status_updated', { userId: admin.id, orderId: id, status });
    return json({ message: 'Order status updated successfully' }, 200, sensitiveHeaders);
  }

  // DELETE /api/orders/:id (admin only)
  if (route.match(/^orders\/\d+$/) && method === 'DELETE') {
    const admin = await verifyAdmin(request, db);
    if (!admin) return json({ error: 'Unauthorized' }, 401, sensitiveHeaders);

    const id = Number(route.split('/')[1]);
    const existing = await db.execute({ sql: 'SELECT id FROM orders WHERE id = ?', args: [id] });
    if (!existing.rows.length) return json({ error: 'Order not found.' }, 404, sensitiveHeaders);

    const items = await db.execute({
      sql: 'SELECT oi.product_id, oi.quantity, oi.purchase_type, p.pack_size FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?',
      args: [id],
    });
    for (const item of items.rows) {
      const packSize = Math.max(1, Number(item.pack_size || 1));
      const packsToRestore =
        item.purchase_type === 'unit' ? Math.ceil(Number(item.quantity) / packSize) : Number(item.quantity);
      await db.execute({ sql: 'UPDATE products SET stock = stock + ? WHERE id = ?', args: [packsToRestore, item.product_id] });
    }
    await db.execute({ sql: 'DELETE FROM order_items WHERE order_id = ?', args: [id] });
    await db.execute({ sql: 'DELETE FROM orders WHERE id = ?', args: [id] });
    security.logSecurityEvent('order_deleted', { userId: admin.id, orderId: id });
    return json({ message: 'Order deleted successfully and stock restored' }, 200, sensitiveHeaders);
  }

  // POST /api/orders/:id/confirm-payment
  if (route.match(/^orders\/\d+\/confirm-payment$/) && method === 'POST') {
    const rl = await checkRateLimit(db, `payment:${clientIp}`, { limit: 20, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) {
      return json({ error: 'Too many verification attempts. Please try again later.' }, 429, sensitiveHeaders);
    }

    const id = Number(route.split('/')[1]);
    const { reference } = body;
    if (!reference || typeof reference !== 'string') {
      return json({ error: 'Payment reference is required' }, 400, sensitiveHeaders);
    }
    const trimmedRef = reference.trim();
    if (!PAYSTACK_REF_REGEX.test(trimmedRef)) {
      return json({ error: 'Invalid payment reference format' }, 400, sensitiveHeaders);
    }

    const paystackKey = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackKey) return json({ error: 'Payment verification not configured' }, 500, sensitiveHeaders);

    const existing = await db.execute({
      sql: 'SELECT id, orderReference, totalPrice, status, paymentReference FROM orders WHERE id = ?',
      args: [id],
    });
    if (!existing.rows.length) return json({ error: 'Order not found.' }, 404, sensitiveHeaders);
    const order = existing.rows[0];

    if (order.status === 'paid' && order.paymentReference === trimmedRef) {
      return json({ message: 'Payment already confirmed', verified: true }, 200, sensitiveHeaders);
    }
    if (order.status !== 'pending') {
      return json({ error: 'Order is no longer awaiting payment' }, 409, sensitiveHeaders);
    }

    const replayCheck = await db.execute({
      sql: 'SELECT id FROM orders WHERE paymentReference = ? AND id != ?',
      args: [trimmedRef, id],
    });
    if (replayCheck.rows.length > 0) {
      security.logSecurityEvent('payment_replay_blocked', { ip: clientIp, orderId: id, ref: trimmedRef });
      return json({ error: 'Payment reference has already been used.' }, 409, sensitiveHeaders);
    }

    const verifyRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(trimmedRef)}`, {
      headers: { Authorization: `Bearer ${paystackKey}` },
      signal: AbortSignal.timeout(10000),
    });
    const verifyJson = await verifyRes.json().catch(() => null);
    const txData = verifyJson?.data;

    if (!verifyRes.ok || verifyJson?.status !== true || !txData || txData.status !== 'success') {
      return json({ error: 'Payment verification failed.' }, 400, sensitiveHeaders);
    }
    if (String(txData.currency || '').toUpperCase() !== 'GHS') {
      return json({ error: 'Invalid payment currency' }, 400, sensitiveHeaders);
    }
    if (txData.metadata?.orderId !== undefined && Number(txData.metadata.orderId) !== Number(order.id)) {
      return json({ error: 'Payment does not match this order' }, 400, sensitiveHeaders);
    }
    if (txData.metadata?.orderReference && String(txData.metadata.orderReference) !== String(order.orderReference)) {
      return json({ error: 'Payment reference does not match this order' }, 400, sensitiveHeaders);
    }

    const expectedPesewas = Math.round(Number(order.totalPrice) * 100);
    if (Math.abs(Number(txData.amount) - expectedPesewas) > 1) {
      return json({ error: 'Payment amount mismatch' }, 400, sensitiveHeaders);
    }

    let updateResult;
    try {
      updateResult = await db.execute({
        sql: "UPDATE orders SET status = 'paid', paymentReference = ? WHERE id = ? AND status = 'pending'",
        args: [trimmedRef, id],
      });
    } catch (err) {
      if (String(err?.message || '').toLowerCase().includes('unique')) {
        return json({ error: 'Payment reference has already been used.' }, 409, sensitiveHeaders);
      }
      throw err;
    }

    if (!updateResult || updateResult.rowsAffected === 0) {
      return json({ error: 'Order is no longer awaiting payment' }, 409, sensitiveHeaders);
    }

    security.logSecurityEvent('order_paid_verified', { orderId: id, orderReference: order.orderReference });
    return json({ message: 'Payment confirmed successfully', verified: true }, 200, sensitiveHeaders);
  }

  // GET /api/categories
  if (route === 'categories' && method === 'GET') {
    return json([]);
  }

  // GET /api/health
  if (route === 'health' && method === 'GET') {
    return json({ status: 'OK', timestamp: new Date().toISOString() });
  }

  return json({ error: 'Not found' }, 404, sensitiveHeaders);
}

export async function GET(request, { params }) {
  try { return await routeRequest(request, params); }
  catch (e) {
    console.error('Route error:', e?.message || e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
export async function POST(request, { params }) {
  try { return await routeRequest(request, params); }
  catch (e) {
    console.error('Route error:', e?.message || e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
export async function PUT(request, { params }) {
  try { return await routeRequest(request, params); }
  catch (e) {
    console.error('Route error:', e?.message || e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
export async function DELETE(request, { params }) {
  try { return await routeRequest(request, params); }
  catch (e) {
    console.error('Route error:', e?.message || e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
