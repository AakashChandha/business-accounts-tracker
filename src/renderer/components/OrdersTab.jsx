import React, { useState, useEffect } from 'react';
import OrdersListView from './OrdersListView';
import { parseOrderDateInput, todayDateInputValue } from '../../main/storage/week-utils.js';

function formatSavedDate(isoDateTime) {
  const d = new Date(isoDateTime);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function OrdersTab() {
  const [view, setView] = useState('form');
  const [buyers, setBuyers] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [formData, setFormData] = useState({
    order_date: todayDateInputValue(),
    buyer_id: '',
    buyer_site: '',
    seller_id: '',
    product: '',
    buying_price: '',
    selling_price: '',
    quantity: '',
    delivery_status: 'Delivered'
  });
  const [profit, setProfit] = useState(0);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (window.electronAPI) {
      loadMasterData();
    }
  }, []);

  useEffect(() => {
    const buying = parseFloat(formData.buying_price) || 0;
    const selling = parseFloat(formData.selling_price) || 0;
    const qty = parseFloat(formData.quantity) || 0;
    setProfit((selling - buying) * qty);
  }, [formData.buying_price, formData.selling_price, formData.quantity]);

  const loadMasterData = async () => {
    if (!window.electronAPI) return;
    try {
      const [buyersRes, sellersRes] = await Promise.all([
        window.electronAPI.fetchBuyers(),
        window.electronAPI.fetchSellers()
      ]);
      if (buyersRes.success) setBuyers(buyersRes.data);
      if (sellersRes.success) setSellers(sellersRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const handleBuyerChange = (e) => {
    const buyerId = e.target.value;
    setFormData((prev) => ({ ...prev, buyer_id: buyerId, buyer_site: '' }));

    const buyer = buyers.find((b) => String(b.id) === buyerId);
    if (buyer?.sites) {
      try {
        const sites = JSON.parse(buyer.sites);
        if (Array.isArray(sites) && sites.length > 0) {
          setFormData((prev) => ({ ...prev, buyer_site: sites[0] }));
        }
      } catch {
        // not JSON
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!window.electronAPI) {
      alert('Application not ready. Please wait...');
      return;
    }
    try {
      if (!formData.order_date) {
        alert('Please select an order date.');
        return;
      }

      const date_time = parseOrderDateInput(formData.order_date, { required: true });

      const response = await window.electronAPI.createOrder({
        buyer_id: parseInt(formData.buyer_id, 10),
        seller_id: parseInt(formData.seller_id, 10),
        buyer_site: formData.buyer_site,
        product: formData.product,
        buying_price: parseFloat(formData.buying_price),
        selling_price: parseFloat(formData.selling_price),
        quantity: parseFloat(formData.quantity),
        delivery_status: formData.delivery_status,
        order_date: formData.order_date,
        date_time,
        paid_by_buyer: false,
        paid_to_seller: false
      });

      if (response.success) {
        setSaveMessage(`Order saved for ${formatSavedDate(response.data.date_time)}.`);
        setTimeout(() => setSaveMessage(''), 4000);
        setFormData({
          order_date: todayDateInputValue(),
          buyer_id: '',
          buyer_site: '',
          seller_id: '',
          product: '',
          buying_price: '',
          selling_price: '',
          quantity: '',
          delivery_status: 'Delivered'
        });
        setProfit(0);
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const buyerSites = () => {
    if (!formData.buyer_id) return [];
    const buyer = buyers.find((b) => String(b.id) === formData.buyer_id);
    if (!buyer?.sites) return [];
    try {
      return JSON.parse(buyer.sites);
    } catch {
      return buyer.sites.split(',').map((s) => s.trim());
    }
  };

  if (view === 'list') {
    return <OrdersListView onBack={() => setView('form')} />;
  }

  return (
    <div className="order-create-page">
      <div className="order-create-toolbar">
        <div className="order-create-heading">
          <h2>New Order</h2>
          <p>Record a construction material order for the current week</p>
          {saveMessage && <p className="save-toast">{saveMessage}</p>}
        </div>
        <button
          type="button"
          className="btn-view-orders"
          onClick={() => setView('list')}
        >
          View Orders
        </button>
      </div>

      <form className="order-create-form" onSubmit={handleSubmit}>
        <div className="order-form-grid">
          <section className="order-form-card">
            <h3>Buyer &amp; Seller</h3>
            <div className="form-group">
              <label htmlFor="order-date">Order date *</label>
              <input
                id="order-date"
                type="date"
                value={formData.order_date}
                onChange={(e) => setFormData((p) => ({ ...p, order_date: e.target.value }))}
                required
              />
            </div>
            <div className="form-row form-row-2">
              <div className="form-group">
                <label htmlFor="order-buyer">Buyer *</label>
                <select
                  id="order-buyer"
                  value={formData.buyer_id}
                  onChange={handleBuyerChange}
                  required
                >
                  <option value="">Select buyer</option>
                  {buyers.map((buyer) => (
                    <option key={buyer.id} value={buyer.id}>{buyer.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="order-site">Delivery site</label>
                <select
                  id="order-site"
                  value={formData.buyer_site}
                  onChange={(e) => setFormData((p) => ({ ...p, buyer_site: e.target.value }))}
                >
                  <option value="">Select site</option>
                  {buyerSites().map((site, idx) => (
                    <option key={idx} value={site}>{site}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="order-seller">Seller *</label>
              <select
                id="order-seller"
                value={formData.seller_id}
                onChange={(e) => setFormData((p) => ({ ...p, seller_id: e.target.value }))}
                required
              >
                <option value="">Select seller</option>
                {sellers.map((seller) => (
                  <option key={seller.id} value={seller.id}>{seller.name}</option>
                ))}
              </select>
            </div>
          </section>

          <section className="order-form-card">
            <h3>Product &amp; pricing</h3>
            <div className="form-group">
              <label htmlFor="order-product">Product *</label>
              <input
                id="order-product"
                type="text"
                value={formData.product}
                onChange={(e) => setFormData((p) => ({ ...p, product: e.target.value }))}
                placeholder="e.g. Cement, Sand, Steel rods"
                autoComplete="off"
                required
              />
            </div>
            <div className="form-row form-row-3">
              <div className="form-group">
                <label htmlFor="order-buying">Buying price (₹) *</label>
                <input
                  id="order-buying"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.buying_price}
                  onChange={(e) => setFormData((p) => ({ ...p, buying_price: e.target.value }))}
                  placeholder="0.00"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="order-selling">Selling price (₹) *</label>
                <input
                  id="order-selling"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.selling_price}
                  onChange={(e) => setFormData((p) => ({ ...p, selling_price: e.target.value }))}
                  placeholder="0.00"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="order-qty">Quantity *</label>
                <input
                  id="order-qty"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.quantity}
                  onChange={(e) => setFormData((p) => ({ ...p, quantity: e.target.value }))}
                  placeholder="0"
                  required
                />
              </div>
            </div>
          </section>

          <section className="order-form-card order-form-card-summary">
            <h3>Summary</h3>
            <div className="profit-display">
              <span className="profit-label">Estimated profit</span>
              <span className={`profit-value ${profit >= 0 ? 'positive' : 'negative'}`}>
                ₹{profit.toFixed(2)}
              </span>
            </div>
            <div className="form-group">
              <label htmlFor="order-status">Delivery status *</label>
              <select
                id="order-status"
                value={formData.delivery_status}
                onChange={(e) => setFormData((p) => ({ ...p, delivery_status: e.target.value }))}
                required
              >
                <option value="Delivered">Delivered</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <button type="submit" className="btn-primary btn-save-order">
              Save Order
            </button>
          </section>
        </div>
      </form>
    </div>
  );
}

export default OrdersTab;
