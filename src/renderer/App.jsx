import React, { useState, useEffect } from 'react';
import OrdersTab from './components/OrdersTab';
import BuyersTab from './components/BuyersTab';
import SellersTab from './components/SellersTab';
import BackupTab from './components/BackupTab';
import ReportsTab from './components/ReportsTab';

function App() {
  const [activeTab, setActiveTab] = useState('orders');
  const [key, setKey] = useState(0); // Force re-render on tab change

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setKey(prev => prev + 1); // Force fresh render
  };

  return (
    <div className="container">
      <header>
        <h1>Construction Material Orders</h1>
      </header>

      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => handleTabChange('orders')}
        >
          Orders
        </button>
        <button
          className={`tab-btn ${activeTab === 'buyers' ? 'active' : ''}`}
          onClick={() => handleTabChange('buyers')}
        >
          Buyers
        </button>
        <button
          className={`tab-btn ${activeTab === 'sellers' ? 'active' : ''}`}
          onClick={() => handleTabChange('sellers')}
        >
          Sellers
        </button>
        <button
          className={`tab-btn ${activeTab === 'backup' ? 'active' : ''}`}
          onClick={() => handleTabChange('backup')}
        >
          Backup
        </button>
        <button
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => handleTabChange('reports')}
        >
          Reports
        </button>
      </div>

      <div className="tab-content-wrapper">
        {activeTab === 'orders' && <OrdersTab key={`orders-${key}`} />}
        {activeTab === 'buyers' && <BuyersTab key={`buyers-${key}`} />}
        {activeTab === 'sellers' && <SellersTab key={`sellers-${key}`} />}
        {activeTab === 'backup' && <BackupTab key={`backup-${key}`} />}
        {activeTab === 'reports' && <ReportsTab key={`reports-${key}`} />}
      </div>
    </div>
  );
}

export default App;

