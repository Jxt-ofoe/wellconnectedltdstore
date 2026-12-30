'use client';

import { Fragment, useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { escapeHtml, openSafePrintWindow } from '@/lib/sanitize';
import toast from 'react-hot-toast';
import { FiTrash2, FiPrinter } from 'react-icons/fi';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState(null);

  const fetchOrders = async () => {
    try {
      const data = await apiFetch('/orders');
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error('Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateStatus = async (orderId, status) => {
    try {
      await apiFetch(`/orders/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      toast.success(`Order marked as ${status}`);
      fetchOrders();
    } catch (error) {
      toast.error('Failed to update order status');
    }
  };

  const deleteOrder = async (orderId, orderRef) => {
    if (!confirm(`Delete order ${orderRef}? This action cannot be undone.`)) return;

    try {
      await apiFetch(`/orders/${orderId}`, { method: 'DELETE' });
      toast.success('Order deleted!');
      fetchOrders();
    } catch (error) {
      toast.error('Failed to delete order');
    }
  };

  const generatePDF = (order) => {
    if (order.status === 'pending') {
      toast.error('PDF receipt only available after payment is confirmed');
      return;
    }

    const styles = `
      body { font-family: Arial, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; color: #3E1A08; }
      .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #E56A13; padding-bottom: 20px; }
      .header h1 { color: #4A210D; margin: 0; font-size: 28px; }
      .header p { margin: 5px 0; color: #5C3A26; }
      .info-section { margin: 20px 0; }
      .info-row { display: flex; justify-content: space-between; margin: 8px 0; gap: 16px; }
      .label { font-weight: bold; color: #4A210D; }
      .value { color: #5C3A26; }
      table { width: 100%; border-collapse: collapse; margin: 20px 0; }
      th { background: #FDF7EE; padding: 12px; text-align: left; border-bottom: 2px solid #E56A13; color: #4A210D; }
      td { padding: 12px; border-bottom: 1px solid #EADBC8; }
      .total-row { font-weight: bold; font-size: 18px; background: #FAF2E6; }
      .footer { margin-top: 40px; text-align: center; color: #84634E; font-size: 12px; border-top: 1px solid #EADBC8; padding-top: 20px; }
      @media print { body { padding: 20px; } }
    `;

    const orderRef = escapeHtml(order.orderReference || `#${order.id}`);
    const dateText = escapeHtml(order.createdAt ? new Date(order.createdAt).toLocaleString() : '—');
    const statusText = escapeHtml(String(order.status || '').toUpperCase());
    const customerName = escapeHtml(order.customerName);
    const phone = escapeHtml(order.phone);
    const address = escapeHtml(order.address);
    const items = Array.isArray(order.items) ? order.items : [];
    const itemRows = items
      .map((item) => {
        const unitPrice = Number(item.unit_price ?? item.productPrice ?? 0);
        const qty = Number(item.quantity || 0);
        const name = escapeHtml(item.productName || `Product #${item.product_id}`);
        return `
          <tr>
            <td>${name}</td>
            <td>${escapeHtml(qty)}</td>
            <td>GHS ${escapeHtml(unitPrice.toFixed(2))}</td>
            <td>GHS ${escapeHtml((unitPrice * qty).toFixed(2))}</td>
          </tr>`;
      })
      .join('');

    const bodyMarkup = `
      <div class="header">
        <h1>Well Connected Store</h1>
        <p>Good Food. Better Life.</p>
        <p>Order Receipt</p>
      </div>
      <div class="info-section">
        <div class="info-row">
          <span class="label">Order Reference:</span>
          <span class="value">${orderRef}</span>
        </div>
        <div class="info-row">
          <span class="label">Date:</span>
          <span class="value">${dateText}</span>
        </div>
        <div class="info-row">
          <span class="label">Status:</span>
          <span class="value" style="color: #2E8B57; font-weight: bold;">${statusText}</span>
        </div>
      </div>
      <div class="info-section">
        <h3 style="color: #E56A13; margin-bottom: 10px;">Customer Information</h3>
        <div class="info-row">
          <span class="label">Name:</span>
          <span class="value">${customerName}</span>
        </div>
        <div class="info-row">
          <span class="label">Phone:</span>
          <span class="value">${phone}</span>
        </div>
        <div class="info-row">
          <span class="label">Delivery Address:</span>
          <span class="value">${address}</span>
        </div>
      </div>
      <h3 style="color: #E56A13; margin-top: 30px;">Order Items</h3>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Quantity</th>
            <th>Unit Price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
          <tr class="total-row">
            <td colspan="3" style="text-align: right;">TOTAL:</td>
            <td style="color: #E56A13;">GHS ${escapeHtml(Number(order.totalPrice || 0).toFixed(2))}</td>
          </tr>
        </tbody>
      </table>
      <div class="footer">
        <p>Thank you for your business!</p>
        <p>For inquiries, contact us at +233 50 123 4567 or support@wellconnected.com</p>
      </div>
    `;

    openSafePrintWindow(`Receipt - ${order.orderReference || order.id}`, styles, bodyMarkup);
  };

  const getBadgeClass = (status) => {
    const classes = {
      pending: 'badge badge-pending',
      paid: 'badge badge-paid',
      delivered: 'badge badge-delivered',
    };
    return classes[status] || 'badge';
  };

  if (loading) return <div className="spinner" />;

  return (
    <div className="animate-fade-in">
      <div className="admin-header">
        <div className="admin-header-titles">
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.8rem', marginBottom: '0.25rem' }}>
            Orders
          </h1>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '0.25rem' }}>{orders.length} total orders</p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="empty-state">
          <h3>No orders yet</h3>
          <p>Orders from your customers will appear here</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Total</th>
                <th>Status</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <Fragment key={order.id}>
                  <tr
                    onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '0.9rem' }}>
                      {order.orderReference || `#${order.id}`}
                    </td>
                    <td>{order.customerName}</td>
                    <td>{order.phone}</td>
                    <td style={{ color: 'var(--color-gold)', fontWeight: 600 }}>
                      GHS {Number(order.totalPrice).toFixed(2)}
                    </td>
                    <td>
                      <span className={getBadgeClass(order.status)}>{order.status}</span>
                    </td>
                    <td style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <select
                          value={order.status}
                          onChange={(e) => updateStatus(order.id, e.target.value)}
                          className="filter-select"
                          style={{ minWidth: '90px', padding: '0.4rem 0.5rem', fontSize: '0.8rem', flex: 1 }}
                        >
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                          <option value="delivered">Delivered</option>
                        </select>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => generatePDF(order)}
                            title="Generate PDF Receipt"
                            disabled={order.status === 'pending'}
                            style={{ padding: '0.4rem 0.6rem' }}
                          >
                            <FiPrinter />
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => deleteOrder(order.id, order.orderReference || `#${order.id}`)}
                            title="Delete Order"
                            style={{ padding: '0.4rem 0.6rem' }}
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                  {expandedOrder === order.id && order.items && (
                    <tr>
                      <td colSpan={7} style={{ background: 'var(--color-bg-secondary)', padding: '1.5rem' }}>
                        <div style={{ maxWidth: '600px' }}>
                          <div style={{ fontSize: '0.9rem', marginBottom: '0.75rem', fontWeight: 600, color: 'var(--color-primary)' }}>
                            Order Details
                          </div>
                          <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1rem', background: 'var(--color-bg-card)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                            <strong>Delivery Address:</strong><br />
                            {order.address}
                          </div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.5rem' }}>Items:</div>
                          {order.items.map((item, idx) => {
                            const unitPrice = Number(item.unit_price ?? item.productPrice ?? 0);
                            return (
                              <div
                                key={idx}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  padding: '0.5rem 0',
                                  fontSize: '0.85rem',
                                  borderBottom: idx < order.items.length - 1 ? '1px solid var(--color-border)' : 'none',
                                }}
                              >
                                <span>
                                  {item.productName || `Product #${item.product_id}`}
                                  {item.purchase_type === 'unit' ? ' (Single)' : ''} × {item.quantity}
                                </span>
                                <span style={{ color: 'var(--color-gold)', fontWeight: 600 }}>
                                  GHS {(unitPrice * item.quantity).toFixed(2)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
