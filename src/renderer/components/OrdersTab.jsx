import React, { useState, useEffect } from 'react';

function OrdersTab() {
  const [buyers, setBuyers] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [formData, setFormData] = useState({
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

  useEffect(() => {
    if (window.electronAPI) {
      loadData();
    } else {
      console.warn('electronAPI not available yet');
    }
  }, []);

  const loadData = async () => {
    if (!window.electronAPI) {
      console.error('electronAPI is not available');
      return;
    }
    try {
      const [buyersRes, sellersRes, ordersRes] = await Promise.all([
        window.electronAPI.fetchBuyers(),
        window.electronAPI.fetchSellers(),
        window.electronAPI.fetchOrders()
      ]);

      if (buyersRes.success) setBuyers(buyersRes.data);
      if (sellersRes.success) setSellers(sellersRes.data);
      if (ordersRes.success) setOrders(ordersRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const calculateProfit = () => {
    const buying = parseFloat(formData.buying_price) || 0;
    const selling = parseFloat(formData.selling_price) || 0;
    const qty = parseFloat(formData.quantity) || 0;
    setProfit((selling - buying) * qty);
  };

  useEffect(() => {
    calculateProfit();
  }, [formData.buying_price, formData.selling_price, formData.quantity]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleBuyerChange = (e) => {
    const buyerId = parseInt(e.target.value);
    setFormData(prev => ({ ...prev, buyer_id: buyerId, buyer_site: '' }));
    
    const buyer = buyers.find(b => b.id === buyerId);
    if (buyer && buyer.sites) {
      try {
        const sites = JSON.parse(buyer.sites);
        if (Array.isArray(sites) && sites.length > 0) {
          setFormData(prev => ({ ...prev, buyer_site: sites[0] }));
        }
      } catch (e) {
        // Not JSON, ignore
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
      const response = await window.electronAPI.createOrder({
        ...formData,
        buyer_id: parseInt(formData.buyer_id),
        seller_id: parseInt(formData.seller_id),
        buying_price: parseFloat(formData.buying_price),
        selling_price: parseFloat(formData.selling_price),
        quantity: parseFloat(formData.quantity),
        paid_by_buyer: false,
        paid_to_seller: false
      });

      if (response.success) {
        alert('Order saved successfully!');
        setFormData({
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
        loadData();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handlePaymentChange = async (orderId, type, checked) => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available');
      return;
    }
    try {
      const order = orders.find(o => o.id === orderId);
      const paidByBuyer = type === 'buyer' ? checked : (order?.paid_by_buyer === 1);
      const paidToSeller = type === 'seller' ? checked : (order?.paid_to_seller === 1);

      const response = await window.electronAPI.updateOrderPayment({
        orderId,
        paidByBuyer,
        paidToSeller
      });

      if (response.success) {
        loadData();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const buyerSites = () => {
    if (!formData.buyer_id) return [];
    const buyer = buyers.find(b => b.id === parseInt(formData.buyer_id));
    if (!buyer || !buyer.sites) return [];
    try {
      return JSON.parse(buyer.sites);
    } catch {
      return buyer.sites.split(',').map(s => s.trim());
    }
  };

  return (
    <div className="orders-layout">
      <section className="form-section">
        <h2>Add New Order</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Buyer *</label>
            <select name="buyer_id" value={formData.buyer_id} onChange={handleBuyerChange} required>
              <option value="">Select Buyer</option>
              {buyers.map(buyer => (
                <option key={buyer.id} value={buyer.id}>{buyer.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Buyer Site</label>
            <select name="buyer_site" value={formData.buyer_site} onChange={handleInputChange}>
              <option value="">Select Site</option>
              {buyerSites().map((site, idx) => (
                <option key={idx} value={site}>{site}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Seller *</label>
            <select name="seller_id" value={formData.seller_id} onChange={handleInputChange} required>
              <option value="">Select Seller</option>
              {sellers.map(seller => (
                <option key={seller.id} value={seller.id}>{seller.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Product *</label>
            <input type="text" name="product" value={formData.product} onChange={handleInputChange} required />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Buying Price</label>
              <input type="number" step="0.01" name="buying_price" value={formData.buying_price} onChange={handleInputChange} required />
            </div>
            <div className="form-group">
              <label>Selling Price</label>
              <input type="number" step="0.01" name="selling_price" value={formData.selling_price} onChange={handleInputChange} required />
            </div>
            <div className="form-group">
              <label>Quantity</label>
              <input type="number" step="0.01" name="quantity" value={formData.quantity} onChange={handleInputChange} required />
            </div>
          </div>

          <div className="form-group">
            <label>Profit (Auto-calculated)</label>
            <input type="number" value={profit.toFixed(2)} readOnly />
          </div>

          <div className="form-group">
            <label>Delivery Status *</label>
            <select name="delivery_status" value={formData.delivery_status} onChange={handleInputChange} required>
              <option value="Delivered">Delivered</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          <button type="submit" className="btn-primary">Save Order</button>
        </form>
      </section>

      <section className="orders-section">
        <h2>All Orders</h2>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>Buyer</th>
                <th>Site</th>
                <th>Seller</th>
                <th>Buying Price</th>
                <th>Selling Price</th>
                <th>Quantity</th>
                <th>Profit</th>
                <th>Status</th>
                <th>Paid by Buyer</th>
                <th>Paid to Seller</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan="12" style={{ textAlign: 'center', padding: '20px' }}>No orders found</td>
                </tr>
              ) : (
                orders.map(order => (
                  <tr key={order.id}>
                    <td>{new Date(order.date_time).toLocaleString()}</td>
                    <td>{order.product || '-'}</td>
                    <td>{order.buyer_name || 'N/A'}</td>
                    <td>{order.buyer_site || '-'}</td>
                    <td>{order.seller_name || 'N/A'}</td>
                    <td>{parseFloat(order.buying_price).toFixed(2)}</td>
                    <td>{parseFloat(order.selling_price).toFixed(2)}</td>
                    <td>{parseFloat(order.quantity).toFixed(2)}</td>
                    <td style={{ fontWeight: 'bold', color: order.profit >= 0 ? '#27ae60' : '#e74c3c' }}>
                      {parseFloat(order.profit).toFixed(2)}
                    </td>
                    <td>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        background: order.delivery_status === 'Delivered' ? '#27ae60' : '#f39c12',
                        color: 'white',
                        fontSize: '12px'
                      }}>
                        {order.delivery_status}
                      </span>
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={order.paid_by_buyer === 1}
                        onChange={(e) => handlePaymentChange(order.id, 'buyer', e.target.checked)}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={order.paid_to_seller === 1}
                        onChange={(e) => handlePaymentChange(order.id, 'seller', e.target.checked)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default OrdersTab;

