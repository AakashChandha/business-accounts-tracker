import React, { useState, useEffect } from 'react';
import SellerDetail from './SellerDetail';

function SellersTab() {
  const [sellers, setSellers] = useState([]);
  const [selectedSellerId, setSelectedSellerId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    vehicles: '',
    contact: ''
  });
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    loadSellers();
  }, []);

  const loadSellers = async () => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available');
      return;
    }
    try {
      const response = await window.electronAPI.fetchSellers();
      if (response.success) setSellers(response.data);
    } catch (error) {
      console.error('Error loading sellers:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = editingId
        ? await window.electronAPI.updateSeller({
            id: editingId,
            ...formData
          })
        : await window.electronAPI.createSeller(formData);

      if (response.success) {
        alert('Seller saved successfully!');
        resetForm();
        loadSellers();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', vehicles: '', contact: '' });
    setEditingId(null);
  };

  const handleSellerClick = (sellerId) => {
    setSelectedSellerId(sellerId);
  };

  const handleBack = () => {
    setSelectedSellerId(null);
  };

  if (selectedSellerId) {
    return <SellerDetail sellerId={selectedSellerId} onBack={handleBack} />;
  }

  return (
    <div className="sellers-layout">
      <section className="form-section">
        <h2>{editingId ? 'Edit Seller' : 'Add New Seller'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Name *</label>
            <input type="text" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label>Vehicles</label>
            <input type="text" value={formData.vehicles} onChange={(e) => setFormData(prev => ({ ...prev, vehicles: e.target.value }))} placeholder="Comma-separated list" />
          </div>
          <div className="form-group">
            <label>Contact</label>
            <input type="text" value={formData.contact} onChange={(e) => setFormData(prev => ({ ...prev, contact: e.target.value }))} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">Save Seller</button>
            {editingId && (
              <button type="button" className="btn-secondary" onClick={resetForm}>Cancel</button>
            )}
          </div>
        </form>
      </section>

      <section className="list-section">
        <h2>All Sellers</h2>
        <p style={{ marginBottom: '15px', color: '#666', fontSize: '14px' }}>
          Click on a seller to view their orders and payment details
        </p>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Vehicles</th>
                <th>Contact</th>
              </tr>
            </thead>
            <tbody>
              {sellers.length === 0 ? (
                <tr>
                  <td colSpan="3" style={{ textAlign: 'center', padding: '20px' }}>No sellers found</td>
                </tr>
              ) : (
                sellers.map(seller => (
                  <tr key={seller.id} style={{ cursor: 'pointer' }} onClick={() => handleSellerClick(seller.id)}>
                    <td>{seller.name}</td>
                    <td>{seller.vehicles || '-'}</td>
                    <td>{seller.contact || '-'}</td>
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

export default SellersTab;

