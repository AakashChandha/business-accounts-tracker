import React, { useState, useEffect } from 'react';
import BuyerDetail from './BuyerDetail';

function BuyersTab() {
  const [buyers, setBuyers] = useState([]);
  const [selectedBuyerId, setSelectedBuyerId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    contact: '',
    sites: ['']
  });
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    loadBuyers();
  }, []);

  const loadBuyers = async () => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available');
      return;
    }
    try {
      const response = await window.electronAPI.fetchBuyers();
      if (response.success) setBuyers(response.data);
    } catch (error) {
      console.error('Error loading buyers:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSiteChange = (index, value) => {
    const newSites = [...formData.sites];
    newSites[index] = value;
    setFormData(prev => ({ ...prev, sites: newSites }));
  };

  const addSiteField = () => {
    setFormData(prev => ({ ...prev, sites: [...prev.sites, ''] }));
  };

  const removeSiteField = (index) => {
    setFormData(prev => ({
      ...prev,
      sites: prev.sites.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validSites = formData.sites.filter(s => s.trim());
    if (validSites.length === 0) {
      alert('Please add at least one site');
      return;
    }

    try {
      const response = editingId
        ? await window.electronAPI.updateBuyer({
            id: editingId,
            name: formData.name,
            sites: validSites,
            contact: formData.contact
          })
        : await window.electronAPI.createBuyer({
            name: formData.name,
            sites: validSites,
            contact: formData.contact
          });

      if (response.success) {
        alert('Buyer saved successfully!');
        resetForm();
        loadBuyers();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', contact: '', sites: [''] });
    setEditingId(null);
  };

  const handleBuyerClick = (buyerId) => {
    setSelectedBuyerId(buyerId);
  };

  const handleBack = () => {
    setSelectedBuyerId(null);
  };

  if (selectedBuyerId) {
    return <BuyerDetail buyerId={selectedBuyerId} onBack={handleBack} />;
  }

  return (
    <div className="buyers-layout">
      <section className="form-section">
        <h2>{editingId ? 'Edit Buyer' : 'Add New Buyer'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Name *</label>
            <input type="text" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label>Contact</label>
            <input type="text" value={formData.contact} onChange={(e) => setFormData(prev => ({ ...prev, contact: e.target.value }))} />
          </div>
          <div className="form-group">
            <label>Sites *</label>
            {formData.sites.map((site, index) => (
              <div key={index} className="site-item">
                <input
                  type="text"
                  value={site}
                  onChange={(e) => handleSiteChange(index, e.target.value)}
                  placeholder="Site name"
                />
                <button type="button" className="btn-danger" onClick={() => removeSiteField(index)}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn-secondary" onClick={addSiteField}>+ Add Site</button>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">Save Buyer</button>
            {editingId && (
              <button type="button" className="btn-secondary" onClick={resetForm}>Cancel</button>
            )}
          </div>
        </form>
      </section>

      <section className="list-section">
        <h2>All Buyers</h2>
        <p style={{ marginBottom: '15px', color: '#666', fontSize: '14px' }}>
          Click on a buyer to view their orders and payment details
        </p>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Sites</th>
                <th>Contact</th>
              </tr>
            </thead>
            <tbody>
              {buyers.length === 0 ? (
                <tr>
                  <td colSpan="3" style={{ textAlign: 'center', padding: '20px' }}>No buyers found</td>
                </tr>
              ) : (
                buyers.map(buyer => {
                  let sitesDisplay = '-';
                  if (buyer.sites) {
                    try {
                      const sites = JSON.parse(buyer.sites);
                      sitesDisplay = Array.isArray(sites) ? sites.join(', ') : buyer.sites;
                    } catch {
                      sitesDisplay = buyer.sites;
                    }
                  }
                  return (
                    <tr key={buyer.id} style={{ cursor: 'pointer' }} onClick={() => handleBuyerClick(buyer.id)}>
                      <td>{buyer.name}</td>
                      <td>{sitesDisplay}</td>
                      <td>{buyer.contact || '-'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default BuyersTab;

