import React, { useState, useEffect } from 'react';

function ReportDetail({ reportType, startDate, endDate, onBack }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, [reportType, startDate, endDate]);

  const loadOrders = async () => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available');
      return;
    }

    setLoading(true);
    try {
      const parseLocalDateTime = (dateTimeString) => {
        const [datePart, timePart] = dateTimeString.split('T');
        const [year, month, day] = datePart.split('-').map(Number);
        const [hours, minutes] = timePart.split(':').map(Number);
        return new Date(year, month - 1, day, hours, minutes).toISOString();
      };

      const startDateTime = parseLocalDateTime(startDate);
      const [datePart, timePart] = endDate.split('T');
      const [year, month, day] = datePart.split('-').map(Number);
      const endDateTime = new Date(year, month - 1, day, 23, 59, 59).toISOString();

      const response = await window.electronAPI.fetchOrders();
      
      if (response.success) {
        let filteredOrders = response.data.filter(order => {
          const orderDate = new Date(order.date_time);
          const start = new Date(startDateTime);
          const end = new Date(endDateTime);
          return orderDate >= start && orderDate <= end;
        });

        // Filter based on report type
        switch (reportType) {
          case 'bought':
            // All orders (showing buying details)
            break;
          case 'sold':
            // All orders (showing selling details)
            break;
          case 'to_pay':
            // Orders not paid to seller
            filteredOrders = filteredOrders.filter(order => order.paid_to_seller !== 1);
            break;
          case 'to_receive':
            // Orders not paid by buyer
            filteredOrders = filteredOrders.filter(order => order.paid_by_buyer !== 1);
            break;
          case 'profit':
            // All orders (showing profit)
            break;
          default:
            break;
        }

        setOrders(filteredOrders);
      }
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    switch (reportType) {
      case 'bought':
        return 'Total Bought - Order Details';
      case 'sold':
        return 'Total Sold - Order Details';
      case 'to_pay':
        return 'Amount to Pay - Order Details';
      case 'to_receive':
        return 'Amount to Receive - Order Details';
      case 'profit':
        return 'Total Profit - Order Details';
      default:
        return 'Order Details';
    }
  };

  const getTotalAmount = () => {
    switch (reportType) {
      case 'bought':
        return orders.reduce((sum, order) => sum + (parseFloat(order.buying_price) * parseFloat(order.quantity)), 0);
      case 'sold':
        return orders.reduce((sum, order) => sum + (parseFloat(order.selling_price) * parseFloat(order.quantity)), 0);
      case 'to_pay':
        return orders
          .filter(order => order.paid_to_seller !== 1)
          .reduce((sum, order) => sum + (parseFloat(order.buying_price) * parseFloat(order.quantity)), 0);
      case 'to_receive':
        return orders
          .filter(order => order.paid_by_buyer !== 1)
          .reduce((sum, order) => sum + (parseFloat(order.selling_price) * parseFloat(order.quantity)), 0);
      case 'profit':
        return orders.reduce((sum, order) => sum + parseFloat(order.profit), 0);
      default:
        return 0;
    }
  };

  if (loading) {
    return (
      <div className="detail-view">
        <div className="detail-header">
          <button className="btn-secondary" onClick={onBack}>← Back to Reports</button>
          <h2>{getTitle()}</h2>
        </div>
        <div style={{ textAlign: 'center', padding: '40px' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div className="detail-view">
      <div className="detail-header">
        <button className="btn-secondary" onClick={onBack}>← Back to Reports</button>
        <h2>{getTitle()}</h2>
      </div>

      <div className="detail-content">
        <div className="pending-amount-section">
          <h3>Total Amount</h3>
          <div className={`amount-display-small ${getTotalAmount() > 0 ? '' : 'paid'}`}>
            ₹{parseFloat(getTotalAmount()).toFixed(2)}
          </div>
        </div>

        <div className="orders-section">
          <h3>Orders ({orders.length})</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Buyer</th>
                  <th>Site</th>
                  <th>Seller</th>
                  {reportType === 'bought' || reportType === 'to_pay' || reportType === 'profit' ? (
                    <>
                      <th>Buying Price</th>
                      <th>Quantity</th>
                      <th>Total Bought</th>
                    </>
                  ) : null}
                  {reportType === 'sold' || reportType === 'to_receive' || reportType === 'profit' ? (
                    <>
                      <th>Selling Price</th>
                      <th>Quantity</th>
                      <th>Total Sold</th>
                    </>
                  ) : null}
                  {reportType === 'profit' ? (
                    <th>Profit</th>
                  ) : null}
                  <th>Status</th>
                  <th>Paid by Buyer</th>
                  <th>Paid to Seller</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan="15" style={{ textAlign: 'center', padding: '20px' }}>No orders found</td>
                  </tr>
                ) : (
                  orders.map(order => {
                    const totalBought = parseFloat(order.buying_price) * parseFloat(order.quantity);
                    const totalSold = parseFloat(order.selling_price) * parseFloat(order.quantity);
                    
                    return (
                      <tr key={order.id}>
                        <td>{new Date(order.date_time).toLocaleString()}</td>
                        <td>{order.product || '-'}</td>
                        <td>{order.buyer_name || 'N/A'}</td>
                        <td>{order.buyer_site || '-'}</td>
                        <td>{order.seller_name || 'N/A'}</td>
                        {(reportType === 'bought' || reportType === 'to_pay' || reportType === 'profit') && (
                          <>
                            <td>{parseFloat(order.buying_price).toFixed(2)}</td>
                            <td>{parseFloat(order.quantity).toFixed(2)}</td>
                            <td>{totalBought.toFixed(2)}</td>
                          </>
                        )}
                        {(reportType === 'sold' || reportType === 'to_receive' || reportType === 'profit') && (
                          <>
                            <td>{parseFloat(order.selling_price).toFixed(2)}</td>
                            <td>{parseFloat(order.quantity).toFixed(2)}</td>
                            <td>{totalSold.toFixed(2)}</td>
                          </>
                        )}
                        {reportType === 'profit' && (
                          <td style={{ fontWeight: 'bold', color: order.profit >= 0 ? '#27ae60' : '#e74c3c' }}>
                            {parseFloat(order.profit).toFixed(2)}
                          </td>
                        )}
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
                            readOnly
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={order.paid_to_seller === 1}
                            readOnly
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

export default ReportDetail;

