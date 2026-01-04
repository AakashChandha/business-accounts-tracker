import React, { useState, useEffect } from 'react';

function BackupTab() {
  const [lastBackupDate, setLastBackupDate] = useState('Never');
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');

  useEffect(() => {
    loadLastBackupDate();
    setDefaultDateRange();
  }, []);

  const setDefaultDateRange = () => {
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);
    
    const formatDate = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    };
    
    setExportStartDate(formatDate(thirtyDaysAgo));
    setExportEndDate(formatDate(today));
  };

  const loadLastBackupDate = async () => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available');
      return;
    }
    try {
      const response = await window.electronAPI.getLastBackupDate();
      if (response.success && response.data) {
        setLastBackupDate(new Date(response.data).toLocaleString());
      }
    } catch (error) {
      console.error('Error loading last backup date:', error);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const response = await window.electronAPI.createBackup();
      if (response.success) {
        alert(`Backup created successfully!\n\nFile: ${response.data.filePath}\nOrders: ${response.data.ordersCount}`);
        loadLastBackupDate();
      } else if (response.error !== 'Save cancelled') {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleRestoreBackup = async () => {
    if (!confirm('Are you sure you want to restore from backup? This will replace all current orders.')) {
      return;
    }

    try {
      const response = await window.electronAPI.restoreBackup();
      if (response.success) {
        alert(`Backup restored successfully!\n\nRestored ${response.data.restored} orders.`);
      } else if (response.error !== 'Restore cancelled') {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleExportToExcel = async (e) => {
    e.preventDefault();
    
    const parseLocalDateTime = (dateTimeString) => {
      const [datePart, timePart] = dateTimeString.split('T');
      const [year, month, day] = datePart.split('-').map(Number);
      const [hours, minutes] = timePart.split(':').map(Number);
      return new Date(year, month - 1, day, hours, minutes).toISOString();
    };

    const startDateTime = parseLocalDateTime(exportStartDate);
    const [datePart, timePart] = exportEndDate.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const endDateTime = new Date(year, month - 1, day, 23, 59, 59).toISOString();

    try {
      const response = await window.electronAPI.exportToExcel({
        startDate: startDateTime,
        endDate: endDateTime
      });
      
      if (response.success) {
        alert(`Excel file exported successfully!\n\nFile: ${response.data.filePath}\nOrders: ${response.data.ordersCount}`);
      } else if (response.error !== 'Export cancelled') {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  return (
    <div className="backup-layout">
      <section className="backup-section">
        <h2>Backup & Restore</h2>
        <div className="backup-info">
          <p><strong>Last Backup:</strong> {lastBackupDate}</p>
        </div>
        <div className="backup-actions">
          <button className="btn-primary" onClick={handleDownloadBackup}>Download Backup</button>
          <button className="btn-secondary" onClick={handleRestoreBackup}>Restore from Backup</button>
        </div>
        <div className="backup-note">
          <p><strong>Note:</strong> Backup includes all orders from the beginning. Save the backup file to external storage (USB, HDD) for safety.</p>
        </div>
      </section>

      <section className="export-section">
        <h2>Export to Excel</h2>
        <form onSubmit={handleExportToExcel}>
          <div className="form-group">
            <label>Start Date *</label>
            <input type="datetime-local" value={exportStartDate} onChange={(e) => setExportStartDate(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>End Date *</label>
            <input type="datetime-local" value={exportEndDate} onChange={(e) => setExportEndDate(e.target.value)} required />
          </div>
          <button type="submit" className="btn-primary">Export to Excel</button>
        </form>
        <div className="export-note">
          <p><strong>Note:</strong> Export orders within the selected date range to Excel format for reporting and analysis.</p>
        </div>
      </section>
    </div>
  );
}

export default BackupTab;

