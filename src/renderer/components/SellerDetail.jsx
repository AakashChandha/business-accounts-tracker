import React, { useState, useEffect } from 'react';

function SellerDetail({ sellerId, onBack }) {
  const [seller, setSeller] = useState(null);
  const [orders, setOrders] = useState([]);
  const [pendingAmount, setPendingAmount] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    const today = new Date();
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(today.getDate() - 7);
    
    const formatDate = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    };

    setStartDate(formatDate(sevenDaysAgo));
    setEndDate(formatDate(today));
  }, []);

  useEffect(() => {
    if (startDate && endDate) {
      loadData();
    }
  }, [sellerId, startDate, endDate]);

  const loadData = async () => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available');
      return;
    }
    try {
      const [sellersRes] = await Promise.all([
        window.electronAPI.fetchSellers()
      ]);

      if (sellersRes.success) {
        const foundSeller = sellersRes.data.find(s => s.id === sellerId);
        setSeller(foundSeller);
      }

      const parseLocalDateTime = (dateTimeString) => {
        const [datePart, timePart] = dateTimeString.split('T');
        const [year, month, day] = datePart.split('-').map(Number);
        const [hours, minutes] = timePart.split(':').map(Number);
        return new Date(year, month - 1, day, hours, minutes).toISOString();
      };

      const startDateTime = parseLocalDateTime(startDate);
      const endDateTime = new Date(parseLocalDateTime(endDate)).setHours(23, 59, 59, 999);
      const endDateTimeISO = new Date(endDateTime).toISOString();

      const [ordersRes, pendingRes] = await Promise.all([
        window.electronAPI.fetchOrdersBySeller({ sellerId, startDate: startDateTime, endDate: endDateTimeISO }),
        window.electronAPI.calculateSellerPendingAmount({ sellerId, startDate: startDateTime, endDate: endDateTimeISO })
      ]);

      if (ordersRes.success) setOrders(ordersRes.data);
      if (pendingRes.success) setPendingAmount(pendingRes.data);
    } catch (error) {
      console.error('Error loading seller detail:', error);
    }
  };

  const handlePaymentChange = async (orderId, checked) => {
    try {
      const order = orders.find(o => o.id === orderId);
      const response = await window.electronAPI.updateOrderPayment({
        orderId,
        paidByBuyer: order?.paid_by_buyer === 1,
        paidToSeller: checked
      });

      if (response.success) {
        loadData();
      }
    } catch (error) {
      console.error('Error updating payment:', error);
    }
  };

  return (
    <div className="detail-view">
      <div className="detail-header">
        <button className="btn-secondary" onClick={onBack}>← Back to Sellers</button>
        <h2>{seller?.name || 'Seller Details'}</h2>
      </div>

      <div className="detail-content">
        <div className="date-range-section">
          <h3>Date Range</h3>
          <div className="form-row">
            <div className="form-group">
              <label>Start Date</label>
              <input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="form-group">
              <label>End Date</label>
              <input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            <div className="form-group">
              <button className="btn-primary" onClick={loadData} style={{ marginTop: '25px' }}>Refresh</button>
            </div>
          </div>
        </div>

        <div className="pending-amount-section">
          <h3>Pending Amount</h3>
          <div className={`amount-display-small ${pendingAmount > 0 ? '' : 'paid'}`}>
            ₹{parseFloat(pendingAmount).toFixed(2)}
          </div>
        </div>

        <div className="orders-section">
          <h3>Orders</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Buyer</th>
                  <th>Site</th>
                  <th>Buying Price</th>
                  <th>Quantity</th>
                  <th>Total</th>
                  <th>Paid to Seller</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '20px' }}>No orders found</td>
                  </tr>
                ) : (
                  orders.map(order => {
                    const total = parseFloat(order.buying_price) * parseFloat(order.quantity);
                    return (
                      <tr key={order.id}>
                        <td>{new Date(order.date_time).toLocaleString()}</td>
                        <td>{order.product || '-'}</td>
                        <td>{order.buyer_name || 'N/A'}</td>
                        <td>{order.buyer_site || '-'}</td>
                        <td>{parseFloat(order.buying_price).toFixed(2)}</td>
                        <td>{parseFloat(order.quantity).toFixed(2)}</td>
                        <td>{total.toFixed(2)}</td>
                        <td>
                          <input
                            type="checkbox"
                            checked={order.paid_to_seller === 1}
                            onChange={(e) => handlePaymentChange(order.id, e.target.checked)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SellerDetail;

