const crypto = require('crypto');
const axios = require('axios');
const { db } = require('../db');

const PAYSTACK_REF_REGEX = /^[A-Za-z0-9._-]{4,100}$/;

function generateOrderReference() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `WC-${year}${month}${day}-${rand}`;
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const createOrder = async (req, res) => {
  const { customerName, email, phone, address, items } = req.body;

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({ error: 'Order must contain between 1 and 50 items.' });
  }

  // Aggregate duplicate (product_id, purchase_type) items and validate quantities
  const mergedLines = new Map();
  for (const raw of items) {
    const productId = Number(raw?.product_id);
    const quantity = Number(raw?.quantity);
    const purchaseType = raw?.purchase_type === 'unit' ? 'unit' : 'pack';
    if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity <= 0 || quantity > 1000) {
      return res.status(400).json({ error: 'Invalid item product ID or quantity.' });
    }
    const key = `${productId}:${purchaseType}`;
    const prev = mergedLines.get(key) || { product_id: productId, purchase_type: purchaseType, quantity: 0 };
    prev.quantity += quantity;
    if (prev.quantity > 1000) {
      return res.status(400).json({ error: 'Maximum quantity per line item exceeded.' });
    }
    mergedLines.set(key, prev);
  }

  let tx;
  try {
    tx = await db.transaction('write');

    let totalPrice = 0;
    const preparedItems = [];
    const packDeductions = new Map();

    for (const line of mergedLines.values()) {
      const result = await tx.execute({
        sql: 'SELECT id, name, price, stock, pack_size, unit_price, sell_individually FROM products WHERE id = ?',
        args: [line.product_id],
      });
      if (result.rows.length === 0) {
        await tx.rollback();
        return res.status(400).json({ error: `Product with ID ${line.product_id} not found.` });
      }
      const product = result.rows[0];
      const packSize = Math.max(1, Number(product.pack_size || 1));

      let lineUnitPrice = Number(product.price);
      let packsNeeded = line.quantity;

      if (line.purchase_type === 'unit') {
        if (!product.sell_individually || packSize <= 1 || !product.unit_price || Number(product.unit_price) <= 0) {
          await tx.rollback();
          return res.status(400).json({ error: `"${product.name}" is not sold as single units.` });
        }
        lineUnitPrice = Number(product.unit_price);
        packsNeeded = Math.ceil(line.quantity / packSize);
      }

      totalPrice += lineUnitPrice * line.quantity;
      preparedItems.push({ ...line, unit_price: lineUnitPrice });
      packDeductions.set(line.product_id, {
        name: product.name,
        packs: (packDeductions.get(line.product_id)?.packs || 0) + packsNeeded,
      });
    }

    // Atomically check and deduct stock for each unique product
    for (const [productId, info] of packDeductions.entries()) {
      const stockUpdate = await tx.execute({
        sql: 'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
        args: [info.packs, productId, info.packs],
      });
      if (!stockUpdate || stockUpdate.rowsAffected === 0) {
        await tx.rollback();
        return res.status(400).json({ error: `Insufficient stock for "${info.name}".` });
      }
    }

    const orderReference = generateOrderReference();
    const receiptToken = crypto.randomBytes(24).toString('hex');
    const roundedTotal = Math.round(totalPrice * 100) / 100;

    const orderResult = await tx.execute({
      sql: 'INSERT INTO orders (orderReference, customerName, email, phone, address, totalPrice, status, paymentReference, receiptToken) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      args: [
        orderReference,
        String(customerName).trim().slice(0, 100),
        email ? String(email).trim().slice(0, 100) : null,
        String(phone).trim().slice(0, 25),
        String(address).trim().slice(0, 300),
        roundedTotal,
        'pending',
        null,
        receiptToken,
      ],
    });

    const orderId = Number(orderResult.lastInsertRowid);

    for (const line of preparedItems) {
      await tx.execute({
        sql: 'INSERT INTO order_items (order_id, product_id, quantity, unit_price, purchase_type) VALUES (?, ?, ?, ?, ?)',
        args: [orderId, line.product_id, line.quantity, line.unit_price, line.purchase_type],
      });
    }

    await tx.commit();

    return res.status(201).json({
      message: 'Order placed successfully',
      orderId,
      orderReference,
      totalPrice: roundedTotal,
      receiptToken,
    });
  } catch (error) {
    if (tx) {
      try { await tx.rollback(); } catch {}
    }
    console.error('Create order error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

const confirmPayment = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { reference } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }
    if (!reference || typeof reference !== 'string') {
      return res.status(400).json({ error: 'Payment reference is required' });
    }
    const trimmedRef = reference.trim();
    if (!PAYSTACK_REF_REGEX.test(trimmedRef)) {
      return res.status(400).json({ error: 'Invalid payment reference format' });
    }

    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecretKey) {
      console.error('PAYSTACK_SECRET_KEY not configured');
      return res.status(500).json({ error: 'Payment verification not configured' });
    }

    const existing = await db.execute({
      sql: 'SELECT id, orderReference, totalPrice, status, paymentReference FROM orders WHERE id = ?',
      args: [id],
    });
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = existing.rows[0];
    if (order.status === 'paid' && order.paymentReference === trimmedRef) {
      return res.json({ message: 'Payment already confirmed', verified: true });
    }
    if (order.status !== 'pending') {
      return res.status(409).json({ error: 'Order is no longer awaiting payment' });
    }

    const replayCheck = await db.execute({
      sql: 'SELECT id FROM orders WHERE paymentReference = ? AND id != ?',
      args: [trimmedRef, id],
    });
    if (replayCheck.rows.length > 0) {
      return res.status(409).json({ error: 'Payment reference has already been used.' });
    }

    let response;
    try {
      response = await axios.get(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(trimmedRef)}`,
        {
          headers: { Authorization: `Bearer ${paystackSecretKey}` },
          timeout: 10000,
        }
      );
    } catch (paystackError) {
      console.error('Paystack API error:', paystackError.response?.data || paystackError.message);
      return res.status(500).json({ error: 'Failed to verify payment with Paystack' });
    }

    const txData = response.data?.data;
    if (response.data?.status !== true || !txData || txData.status !== 'success') {
      return res.status(400).json({ error: 'Payment verification failed. Please contact support.' });
    }
    if (String(txData.currency || '').toUpperCase() !== 'GHS') {
      return res.status(400).json({ error: 'Invalid payment currency' });
    }
    if (txData.metadata?.orderId !== undefined && Number(txData.metadata.orderId) !== Number(order.id)) {
      return res.status(400).json({ error: 'Payment does not match this order' });
    }
    if (txData.metadata?.orderReference && String(txData.metadata.orderReference) !== String(order.orderReference)) {
      return res.status(400).json({ error: 'Payment reference does not match this order' });
    }

    const expectedPesewas = Math.round(Number(order.totalPrice) * 100);
    if (Math.abs(Number(txData.amount) - expectedPesewas) > 1) {
      return res.status(400).json({ error: 'Payment amount does not match order total' });
    }

    let updateResult;
    try {
      updateResult = await db.execute({
        sql: "UPDATE orders SET status = 'paid', paymentReference = ? WHERE id = ? AND status = 'pending'",
        args: [trimmedRef, id],
      });
    } catch (err) {
      if (String(err?.message || '').toLowerCase().includes('unique')) {
        return res.status(409).json({ error: 'Payment reference has already been used.' });
      }
      throw err;
    }

    if (!updateResult || updateResult.rowsAffected === 0) {
      return res.status(409).json({ error: 'Order is no longer awaiting payment' });
    }

    return res.json({ message: 'Payment confirmed successfully', verified: true });
  } catch (error) {
    console.error('Confirm payment error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

const handlePaystackWebhook = async (req, res) => {
  try {
    const paystackKey = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackKey) return res.status(500).json({ error: 'Webhook not configured' });

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || ''));
    const signature = req.headers['x-paystack-signature'] || '';
    const expected = crypto.createHmac('sha512', paystackKey).update(rawBody).digest('hex');

    if (!timingSafeEqualStr(signature, expected)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    const eventPayload = JSON.parse(rawBody.toString('utf8'));
    if (eventPayload?.event === 'charge.success' && eventPayload?.data) {
      const txData = eventPayload.data;
      const ref = typeof txData.reference === 'string' ? txData.reference.trim() : '';
      const currency = String(txData.currency || '').toUpperCase();
      if (!PAYSTACK_REF_REGEX.test(ref) || currency !== 'GHS') {
        return res.json({ received: true, ignored: true });
      }

      const metaOrderId = txData.metadata?.orderId ? Number(txData.metadata.orderId) : null;
      const metaOrderRef = txData.metadata?.orderReference ? String(txData.metadata.orderReference) : ref;
      const orderRes = metaOrderId
        ? await db.execute({ sql: 'SELECT id, orderReference, totalPrice, status, paymentReference FROM orders WHERE id = ?', args: [metaOrderId] })
        : await db.execute({ sql: 'SELECT id, orderReference, totalPrice, status, paymentReference FROM orders WHERE orderReference = ?', args: [metaOrderRef] });

      if (orderRes.rows.length === 0) return res.json({ received: true, ignored: true });
      const order = orderRes.rows[0];
      if (metaOrderRef && String(order.orderReference) !== String(metaOrderRef)) {
        return res.json({ received: true, ignored: true });
      }
      if (order.status === 'paid' && order.paymentReference === ref) {
        return res.json({ received: true, duplicate: true });
      }
      if (order.status !== 'pending') return res.json({ received: true, ignored: true });

      const expectedPesewas = Math.round(Number(order.totalPrice) * 100);
      if (Math.abs(Number(txData.amount) - expectedPesewas) > 1) {
        return res.status(400).json({ error: 'Webhook amount mismatch' });
      }

      const replayCheck = await db.execute({
        sql: 'SELECT id FROM orders WHERE paymentReference = ? AND id != ?',
        args: [ref, order.id],
      });
      if (replayCheck.rows.length > 0) return res.status(409).json({ error: 'Payment reference already used' });

      await db.execute({
        sql: "UPDATE orders SET status = 'paid', paymentReference = ? WHERE id = ? AND status = 'pending'",
        args: [ref, order.id],
      });
    }

    return res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

const getOrderReceipt = async (req, res) => {
  try {
    const ref = typeof req.query.ref === 'string' ? req.query.ref.trim() : '';
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (!ref || !token) return res.status(400).json({ error: 'Receipt reference and token are required' });

    const orderRes = await db.execute({
      sql: 'SELECT id, orderReference, customerName, email, phone, address, totalPrice, status, paymentReference, receiptToken, createdAt FROM orders WHERE orderReference = ?',
      args: [ref],
    });
    if (orderRes.rows.length === 0) return res.status(404).json({ error: 'Receipt not found' });
    const order = orderRes.rows[0];
    if (!order.receiptToken || !timingSafeEqualStr(order.receiptToken, token)) {
      return res.status(404).json({ error: 'Receipt not found' });
    }

    const items = await db.execute({
      sql: `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.purchase_type, p.name as productName, p.price as productPrice, p.image as productImage
            FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?`,
      args: [order.id],
    });

    const { receiptToken: _hidden, ...publicOrder } = order;
    return res.json({ ...publicOrder, items: items.rows });
  } catch (error) {
    console.error('Get receipt error:', error);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};

const getAllOrders = async (req, res) => {
  try {
    const orders = await db.execute(
      'SELECT id, orderReference, customerName, email, phone, address, totalPrice, status, paymentReference, createdAt FROM orders ORDER BY createdAt DESC'
    );

    const ordersWithItems = await Promise.all(
      orders.rows.map(async (order) => {
        const items = await db.execute({
          sql: `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.purchase_type, p.name as productName, p.price as productPrice, p.image as productImage
                FROM order_items oi
                JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id = ?`,
          args: [order.id],
        });
        return { ...order, items: items.rows };
      })
    );

    res.json(ordersWithItems);
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const existing = await db.execute({
      sql: 'SELECT id FROM orders WHERE id = ?',
      args: [id],
    });

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    await db.execute({
      sql: 'UPDATE orders SET status = ? WHERE id = ?',
      args: [status, id],
    });

    res.json({ message: 'Order status updated successfully' });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

const deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await db.execute({
      sql: 'SELECT id FROM orders WHERE id = ?',
      args: [id],
    });

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const items = await db.execute({
      sql: 'SELECT oi.product_id, oi.quantity, oi.purchase_type, p.pack_size FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?',
      args: [id],
    });

    for (const item of items.rows) {
      const packSize = Math.max(1, Number(item.pack_size || 1));
      const packsToRestore =
        item.purchase_type === 'unit' ? Math.ceil(Number(item.quantity) / packSize) : Number(item.quantity);
      await db.execute({
        sql: 'UPDATE products SET stock = stock + ? WHERE id = ?',
        args: [packsToRestore, item.product_id],
      });
    }

    await db.execute({ sql: 'DELETE FROM order_items WHERE order_id = ?', args: [id] });
    await db.execute({ sql: 'DELETE FROM orders WHERE id = ?', args: [id] });

    res.json({ message: 'Order deleted successfully and stock restored' });
  } catch (error) {
    console.error('Delete order error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

module.exports = {
  createOrder,
  getAllOrders,
  getOrderReceipt,
  updateOrderStatus,
  deleteOrder,
  confirmPayment,
  handlePaystackWebhook,
};
