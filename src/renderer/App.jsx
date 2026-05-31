import React, { useState } from 'react';
import OrdersTab from './components/OrdersTab';
import BuyersTab from './components/BuyersTab';
import SellersTab from './components/SellersTab';
import BackupTab from './components/BackupTab';
import ReportsTab from './components/ReportsTab';

function App() {
  const [activeTab, setActiveTab] = useState('orders');

  return (
    <div className="container">
      <header>
        <h1>Construction Material Orders</h1>
      </header>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          Orders
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'buyers' ? 'active' : ''}`}
          onClick={() => setActiveTab('buyers')}
        >
          Buyers
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'sellers' ? 'active' : ''}`}
          onClick={() => setActiveTab('sellers')}
        >
          Sellers
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'backup' ? 'active' : ''}`}
          onClick={() => setActiveTab('backup')}
        >
          Storage
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          Reports
        </button>
      </div>

      <div className="tab-content-wrapper">
        {activeTab === 'orders' && <OrdersTab />}
        {activeTab === 'buyers' && <BuyersTab />}
        {activeTab === 'sellers' && <SellersTab />}
        {activeTab === 'backup' && <BackupTab />}
        {activeTab === 'reports' && <ReportsTab />}
      </div>
    </div>
  );
}

export default App;
