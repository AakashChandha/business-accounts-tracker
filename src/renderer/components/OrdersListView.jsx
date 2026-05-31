import React, { useState, useEffect, useMemo } from 'react';

const emptyEditForm = {
  buyer_id: '',
  buyer_site: '',
  seller_id: '',
  product: '',
  buying_price: '',
  selling_price: '',
  quantity: '',
  delivery_status: 'Delivered',
  date_time: ''
};

function pickDefaultWeek(weeksWithData, currentWeekKey) {
  if (!weeksWithData?.length) return currentWeekKey || '';
  if (currentWeekKey && weeksWithData.some((w) => w.weekKey === currentWeekKey)) {
    return currentWeekKey;
  }
  return weeksWithData[weeksWithData.length - 1].weekKey;
}

function OrdersListView({ onBack }) {
  const [weeksWithData, setWeeksWithData] = useState([]);
  const [currentWeekKey, setCurrentWeekKey] = useState('');
  const [selectedWeekKey, setSelectedWeekKey] = useState('');
  const [orders, setOrders] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState(null);
  const [editForm, setEditForm] = useState(emptyEditForm);
  const [editProfit, setEditProfit] = useState(0);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedWeekKey) {
      loadWeekOrders(selectedWeekKey);
    }
  }, [selectedWeekKey]);

  useEffect(() => {
    const buying = parseFloat(editForm.buying_price) || 0;
    const selling = parseFloat(editForm.selling_price) || 0;
    const qty = parseFloat(editForm.quantity) || 0;
    setEditProfit((selling - buying) * qty);
  }, [editForm.buying_price, editForm.selling_price, editForm.quantity]);

  const loadInitialData = async () => {
    if (!window.electronAPI) return;
    try {
      const [storageRes, buyersRes, sellersRes] = await Promise.all([
        window.electronAPI.getStorageInfo(),
        window.electronAPI.fetchBuyers(),
        window.electronAPI.fetchSellers()
      ]);

      if (buyersRes.success) setBuyers(buyersRes.data);
      if (sellersRes.success) setSellers(sellersRes.data);

      if (storageRes.success) {
        const weeks = storageRes.data.weeksWithData || [];
        const current = storageRes.data.currentWeekKey || '';
        setWeeksWithData(weeks);
        setCurrentWeekKey(current);
        setSelectedWeekKey(pickDefaultWeek(weeks, current));
      }
    } catch (error) {
      console.error('Error loading orders view:', error);
    }
  };

  const loadWeekOrders = async (weekKey) => {
    if (!window.electronAPI || !weekKey) return;
    setLoading(true);
    try {
      const response = await window.electronAPI.fetchArchiveOrders({ weekKey });
      if (response.success) {
        setOrders(response.data);
      }
    } catch (error) {
      console.error('Error loading week orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const totals = useMemo(() => {
    return orders.reduce(
      (acc, o) => ({
        count: acc.count + 1,
        totalBought: acc.totalBought + o.buying_price * o.quantity,
        totalSold: acc.totalSold + o.selling_price * o.quantity,
        totalProfit: acc.totalProfit + o.profit,
        pendingPay: acc.pendingPay + (o.paid_to_seller ? 0 : o.buying_price * o.quantity),
        pendingReceive: acc.pendingReceive + (o.paid_by_buyer ? 0 : o.selling_price * o.quantity)
      }),
      { count: 0, totalBought: 0, totalSold: 0, totalProfit: 0, pendingPay: 0, pendingReceive: 0 }
    );
  }, [orders]);

  const selectedLabel = weeksWithData.find((w) => w.weekKey === selectedWeekKey)?.label
    || (selectedWeekKey === currentWeekKey ? 'Current week' : selectedWeekKey);

  const parseLocalDateTime = (dateTimeString) => {
    const [datePart, timePart] = dateTimeString.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hours, minutes] = timePart.split(':').map(Number);
    return new Date(year, month - 1, day, hours, minutes).toISOString();
  };

  const formatLocalInput = (iso) => {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const resetEdit = () => {
    setEditingOrderId(null);
    setEditForm(emptyEditForm);
    setEditProfit(0);
  };

  const buyerSitesFor = (buyerId) => {
    const buyer = buyers.find((b) => String(b.id) === String(buyerId));
    if (!buyer?.sites) return [];
    try {
      return JSON.parse(buyer.sites);
    } catch {
      return buyer.sites.split(',').map((s) => s.trim());
    }
  };

  const handleEdit = (order) => {
    setEditingOrderId(order.id);
    setEditForm({
      buyer_id: String(order.buyer_id),
      buyer_site: order.buyer_site || '',
      seller_id: String(order.seller_id),
      product: order.product || '',
      buying_price: String(order.buying_price),
      selling_price: String(order.selling_price),
      quantity: String(order.quantity),
      delivery_status: order.delivery_status || 'Delivered',
      date_time: formatLocalInput(order.date_time)
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedWeekKey || !editingOrderId) return;

    const payload = {
      buyer_id: parseInt(editForm.buyer_id, 10),
      seller_id: parseInt(editForm.seller_id, 10),
      buyer_site: editForm.buyer_site,
      product: editForm.product,
      buying_price: parseFloat(editForm.buying_price),
      selling_price: parseFloat(editForm.selling_price),
      quantity: parseFloat(editForm.quantity),
      delivery_status: editForm.delivery_status,
      date_time: parseLocalDateTime(editForm.date_time)
    };

    try {
      const response = await window.electronAPI.updateArchiveOrder({
        weekKey: selectedWeekKey,
        orderId: editingOrderId,
        orderData: payload
      });
      if (response.success) {
        resetEdit();
        loadWeekOrders(selectedWeekKey);
        loadInitialData();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleDelete = async (orderId) => {
    if (!confirm('Delete this order permanently?')) return;
    try {
      const response = await window.electronAPI.deleteArchiveOrder({
        weekKey: selectedWeekKey,
        orderId
      });
      if (response.success) {
        resetEdit();
        loadWeekOrders(selectedWeekKey);
        loadInitialData();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handlePaymentChange = async (orderId, type, checked) => {
    const order = orders.find((o) => o.id === orderId);
    const paidByBuyer = type === 'buyer' ? checked : order?.paid_by_buyer === 1;
    const paidToSeller = type === 'seller' ? checked : order?.paid_to_seller === 1;

    try {
      const response = await window.electronAPI.updateArchiveOrderPayment({
        weekKey: selectedWeekKey,
        orderId,
        paidByBuyer,
        paidToSeller
      });
      if (response.success) {
        loadWeekOrders(selectedWeekKey);
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const weekOptions = useMemo(() => {
    const keys = new Set(weeksWithData.map((w) => w.weekKey));
    if (currentWeekKey) keys.add(currentWeekKey);
    const merged = [...keys].sort();
    return merged.map((weekKey) => {
      const found = weeksWithData.find((w) => w.weekKey === weekKey);
      return found || {
        weekKey,
        label: weekKey.replace('_', ' '),
        orders_count: weekKey === selectedWeekKey ? orders.length : 0
      };
    });
  }, [weeksWithData, currentWeekKey, orders.length, selectedWeekKey]);

  return (
    <div className="orders-list-view">
      <section className="orders-section">
        <div className="orders-list-header">
          <div>
            <button type="button" className="btn-secondary" onClick={onBack}>
              ← Back to Create Order
            </button>
            <h2>View Orders — {selectedLabel}</h2>
          </div>
          <div className="form-group week-select-group">
            <label htmlFor="week-select">Week</label>
            <select
              id="week-select"
              value={selectedWeekKey}
              onChange={(e) => {
                setSelectedWeekKey(e.target.value);
                resetEdit();
              }}
            >
              {weekOptions.map((w) => (
                <option key={w.weekKey} value={w.weekKey}>
                  {w.label} ({w.orders_count ?? 0} orders)
                  {w.weekKey === currentWeekKey ? ' — current' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="orders-summary-cards">
          <div className="summary-card">
            <span>Orders</span>
            <strong>{totals.count}</strong>
          </div>
          <div className="summary-card">
            <span>Total Bought</span>
            <strong>₹{totals.totalBought.toFixed(2)}</strong>
          </div>
          <div className="summary-card">
            <span>Total Sold</span>
            <strong>₹{totals.totalSold.toFixed(2)}</strong>
          </div>
          <div className="summary-card profit">
            <span>Total Profit</span>
            <strong>₹{totals.totalProfit.toFixed(2)}</strong>
          </div>
          <div className="summary-card warning">
            <span>To Pay</span>
            <strong>₹{totals.pendingPay.toFixed(2)}</strong>
          </div>
          <div className="summary-card warning">
            <span>To Receive</span>
            <strong>₹{totals.pendingReceive.toFixed(2)}</strong>
          </div>
        </div>

        {editingOrderId && (
          <div className="edit-order-panel">
            <h3>Edit Order #{editingOrderId}</h3>
            <form onSubmit={handleUpdate}>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="edit-date">Date & time *</label>
                  <input
                    id="edit-date"
                    type="datetime-local"
                    value={editForm.date_time}
                    onChange={(e) => setEditForm((p) => ({ ...p, date_time: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit-product">Product *</label>
                  <input
                    id="edit-product"
                    type="text"
                    value={editForm.product}
                    onChange={(e) => setEditForm((p) => ({ ...p, product: e.target.value }))}
                    autoComplete="off"
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="edit-buyer">Buyer *</label>
                  <select
                    id="edit-buyer"
                    value={editForm.buyer_id}
                    onChange={(e) => setEditForm((p) => ({ ...p, buyer_id: e.target.value, buyer_site: '' }))}
                    required
                  >
                    <option value="">Select Buyer</option>
                    {buyers.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="edit-site">Site</label>
                  <select
                    id="edit-site"
                    value={editForm.buyer_site}
                    onChange={(e) => setEditForm((p) => ({ ...p, buyer_site: e.target.value }))}
                  >
                    <option value="">Select Site</option>
                    {buyerSitesFor(editForm.buyer_id).map((site, idx) => (
                      <option key={idx} value={site}>{site}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="edit-seller">Seller *</label>
                  <select
                    id="edit-seller"
                    value={editForm.seller_id}
                    onChange={(e) => setEditForm((p) => ({ ...p, seller_id: e.target.value }))}
                    required
                  >
                    <option value="">Select Seller</option>
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="edit-buy">Buying Price</label>
                  <input
                    id="edit-buy"
                    type="number"
                    step="0.01"
                    value={editForm.buying_price}
                    onChange={(e) => setEditForm((p) => ({ ...p, buying_price: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit-sell">Selling Price</label>
                  <input
                    id="edit-sell"
                    type="number"
                    step="0.01"
                    value={editForm.selling_price}
                    onChange={(e) => setEditForm((p) => ({ ...p, selling_price: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit-qty">Quantity</label>
                  <input
                    id="edit-qty"
                    type="number"
                    step="0.01"
                    value={editForm.quantity}
                    onChange={(e) => setEditForm((p) => ({ ...p, quantity: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit-profit">Profit</label>
                  <input id="edit-profit" type="text" readOnly value={editProfit.toFixed(2)} />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn-primary">Save Changes</button>
                <button type="button" className="btn-secondary" onClick={resetEdit}>Cancel</button>
              </div>
            </form>
          </div>
        )}

        {loading ? (
          <p>Loading orders…</p>
        ) : (
          <div className="table-container">
            <table className="orders-detail-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Buyer</th>
                  <th>Site</th>
                  <th>Seller</th>
                  <th>Buy Price</th>
                  <th>Sell Price</th>
                  <th>Qty</th>
                  <th>Profit</th>
                  <th>Status</th>
                  <th>Paid Buyer</th>
                  <th>Paid Seller</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="empty-cell">No orders for this week.</td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.id} className={editingOrderId === order.id ? 'row-editing' : ''}>
                      <td>{new Date(order.date_time).toLocaleString()}</td>
                      <td>{order.product || '—'}</td>
                      <td>{order.buyer_name || '—'}</td>
                      <td>{order.buyer_site || '—'}</td>
                      <td>{order.seller_name || '—'}</td>
                      <td>₹{parseFloat(order.buying_price).toFixed(2)}</td>
                      <td>₹{parseFloat(order.selling_price).toFixed(2)}</td>
                      <td>{parseFloat(order.quantity).toFixed(2)}</td>
                      <td className={order.profit >= 0 ? 'profit-positive' : 'profit-negative'}>
                        ₹{parseFloat(order.profit).toFixed(2)}
                      </td>
                      <td>{order.delivery_status}</td>
                      <td>
                        <input
                          type="checkbox"
                          className="payment-checkbox"
                          checked={order.paid_by_buyer === 1}
                          onChange={(e) => handlePaymentChange(order.id, 'buyer', e.target.checked)}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="payment-checkbox"
                          checked={order.paid_to_seller === 1}
                          onChange={(e) => handlePaymentChange(order.id, 'seller', e.target.checked)}
                        />
                      </td>
                      <td className="actions-cell">
                        <button type="button" className="btn-link" onClick={() => handleEdit(order)}>Edit</button>
                        <button type="button" className="btn-link btn-link-danger" onClick={() => handleDelete(order.id)}>Delete</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {orders.length > 0 && (
                <tfoot>
                  <tr className="totals-row">
                    <td colSpan={5}><strong>Week totals ({totals.count} orders)</strong></td>
                    <td><strong>₹{totals.totalBought.toFixed(2)}</strong></td>
                    <td><strong>₹{totals.totalSold.toFixed(2)}</strong></td>
                    <td />
                    <td><strong>₹{totals.totalProfit.toFixed(2)}</strong></td>
                    <td colSpan={5} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default OrdersListView;
