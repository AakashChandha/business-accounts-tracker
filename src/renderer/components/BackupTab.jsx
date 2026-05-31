import React, { useState, useEffect } from 'react';

function BackupTab() {
  const [lastExportDate, setLastExportDate] = useState('Never');
  const [archiveDir, setArchiveDir] = useState('');
  const [archives, setArchives] = useState([]);
  const [weeksWithData, setWeeksWithData] = useState([]);
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [deleteWeekKey, setDeleteWeekKey] = useState('');
  const [confirmDeleteAll, setConfirmDeleteAll] = useState('');

  useEffect(() => {
    loadStorageInfo();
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

  const loadStorageInfo = async () => {
    if (!window.electronAPI) return;
    try {
      const response = await window.electronAPI.getStorageInfo();
      if (response.success) {
        setArchiveDir(response.data.archiveDir || '');
        setArchives(response.data.archives || []);
        setWeeksWithData(response.data.weeksWithData || []);
        if (response.data.weeksWithData?.length && !deleteWeekKey) {
          setDeleteWeekKey(response.data.weeksWithData[response.data.weeksWithData.length - 1].weekKey);
        }
        const exported = response.data.metadata?.last_export_at;
        if (exported) {
          setLastExportDate(new Date(exported).toLocaleString());
        } else {
          setLastExportDate('Never');
        }
      }
    } catch (error) {
      console.error('Error loading storage info:', error);
    }
  };

  const handleSyncArchives = async () => {
    setSyncing(true);
    try {
      const response = await window.electronAPI.syncWeeklyArchives();
      if (response.success) {
        alert(
          `Weekly archives updated.\n\nArchives written: ${response.data.exportResults?.length ?? 0}\nTotal orders: ${response.data.totalOrders ?? 0}`
        );
        loadStorageInfo();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenArchiveFolder = async () => {
    try {
      await window.electronAPI.openArchiveFolder();
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleDeleteWeek = async () => {
    if (!deleteWeekKey) {
      alert('Select a week to delete.');
      return;
    }
    const label = weeksWithData.find((a) => a.weekKey === deleteWeekKey)?.label || deleteWeekKey;
    if (!confirm(
      `Delete all data for ${label}?\n\nThis removes the weekly archive file and all orders from that ISO week in the working database. Buyers and sellers are kept.`
    )) {
      return;
    }

    try {
      const response = await window.electronAPI.deleteWeeklyData({ weekKey: deleteWeekKey });
      if (response.success) {
        alert(`Deleted ${response.data.ordersRemoved} order(s) for ${label}.`);
        loadStorageInfo();
      } else {
        alert('Error: ' + response.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleDeleteAll = async () => {
    if (confirmDeleteAll !== 'DELETE') {
      alert('Type DELETE in the confirmation box to proceed.');
      return;
    }
    if (!confirm(
      'This permanently removes ALL orders, buyers, sellers, and weekly archive files. This cannot be undone.'
    )) {
      return;
    }

    try {
      const response = await window.electronAPI.deleteAllData();
      if (response.success) {
        alert('All data has been deleted. The application is now a clean slate.');
        setConfirmDeleteAll('');
        loadStorageInfo();
      } else {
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
    const [datePart] = exportEndDate.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const endDateTime = new Date(year, month - 1, day, 23, 59, 59).toISOString();

    try {
      const response = await window.electronAPI.exportToExcel({
        startDate: startDateTime,
        endDate: endDateTime
      });

      if (response.success) {
        alert(`Excel file exported.\n\nFile: ${response.data.filePath}\nOrders: ${response.data.ordersCount}`);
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
        <h2>Weekly Archive Storage</h2>
        <div className="backup-info">
          <p><strong>Last archive sync:</strong> {lastExportDate}</p>
          <p><strong>Archive folder:</strong></p>
          <p className="archive-path">{archiveDir || '—'}</p>
        </div>
        <div className="backup-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={handleSyncArchives}
            disabled={syncing}
          >
            {syncing ? 'Syncing…' : 'Sync Weekly Archives Now'}
          </button>
          <button type="button" className="btn-secondary" onClick={handleOpenArchiveFolder}>
            Open Archive Folder
          </button>
        </div>
        <div className="backup-note">
          <p>
            On app close, data is exported into weekly SQLite files and <code>app.db</code> is removed.
            Sync the archive folder to Google Drive for cloud backup.
          </p>
        </div>
      </section>

      <section className="export-section danger-section">
        <h2>Delete Data</h2>
        <p className="backup-note">Remove data at the level you need. These actions are permanent.</p>

        <div className="delete-tier">
          <h3>Delete one week</h3>
          <p className="backup-note-inline">
            Removes the weekly archive file and all orders dated in that ISO week. Master data (buyers/sellers) is kept.
          </p>
          {weeksWithData.length === 0 ? (
            <p>No weekly data to delete.</p>
          ) : (
            <div className="form-row delete-week-row">
              <div className="form-group">
                <label>Week</label>
                <select value={deleteWeekKey} onChange={(e) => setDeleteWeekKey(e.target.value)}>
                  {weeksWithData.map((a) => (
                    <option key={a.weekKey} value={a.weekKey}>
                      {a.label} ({a.orders_count} orders{a.hasArchiveFile ? '' : ', not archived yet'})
                    </option>
                  ))}
                </select>
              </div>
              <button type="button" className="btn-danger" onClick={handleDeleteWeek}>
                Delete Week
              </button>
            </div>
          )}
        </div>

        <div className="delete-tier delete-tier-all">
          <h3>Delete everything (clean slate)</h3>
          <p className="backup-note-inline">
            Clears all buyers, sellers, orders, and weekly archive files.
          </p>
          <div className="form-group">
            <label htmlFor="confirm-delete-all">Type DELETE to confirm</label>
            <input
              id="confirm-delete-all"
              type="text"
              value={confirmDeleteAll}
              onChange={(e) => setConfirmDeleteAll(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </div>
          <button
            type="button"
            className="btn-danger"
            onClick={handleDeleteAll}
            disabled={confirmDeleteAll !== 'DELETE'}
          >
            Delete All Data
          </button>
        </div>
      </section>

      <section className="export-section">
        <h2>Export to Excel</h2>
        <form onSubmit={handleExportToExcel}>
          <div className="form-group">
            <label>Start Date *</label>
            <input
              type="datetime-local"
              value={exportStartDate}
              onChange={(e) => setExportStartDate(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>End Date *</label>
            <input
              type="datetime-local"
              value={exportEndDate}
              onChange={(e) => setExportEndDate(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn-primary">Export to Excel</button>
        </form>
      </section>
    </div>
  );
}

export default BackupTab;
