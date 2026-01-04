import React, { useState, useEffect } from 'react';
import ReportDetail from './ReportDetail';

function ReportsTab() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState({
    total_bought: 0,
    total_sold: 0,
    total_to_pay: 0,
    total_to_receive: 0,
    total_profit: 0
  });
  const [loading, setLoading] = useState(false);
  const [selectedReportType, setSelectedReportType] = useState(null);

  useEffect(() => {
    // Set default date range (last 30 days)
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

    setStartDate(formatDate(thirtyDaysAgo));
    setEndDate(formatDate(today));
  }, []);

  useEffect(() => {
    if (startDate && endDate) {
      loadReport();
    }
  }, [startDate, endDate]);

  const loadReport = async () => {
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

      const response = await window.electronAPI.getConsolidatedReport({
        startDate: startDateTime,
        endDate: endDateTime
      });

      if (response.success) {
        setReport(response.data);
      }
    } catch (error) {
      console.error('Error loading report:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCardClick = (reportType) => {
    setSelectedReportType(reportType);
  };

  const handleBack = () => {
    setSelectedReportType(null);
  };

  if (selectedReportType) {
    return (
      <ReportDetail
        reportType={selectedReportType}
        startDate={startDate}
        endDate={endDate}
        onBack={handleBack}
      />
    );
  }

  return (
    <div className="reports-layout">
      <section className="reports-section">
        <h2>Consolidated Report</h2>
        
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
              <button className="btn-primary" onClick={loadReport} style={{ marginTop: '25px' }}>
                {loading ? 'Loading...' : 'Refresh'}
              </button>
            </div>
          </div>
        </div>

        <div className="report-cards">
          <div 
            className="report-card clickable" 
            onClick={() => handleCardClick('bought')}
            style={{ cursor: 'pointer' }}
          >
            <h3>Total Bought</h3>
            <div className="report-amount">₹{parseFloat(report.total_bought).toFixed(2)}</div>
            <p>Total amount spent on buying materials</p>
            <p style={{ fontSize: '12px', color: '#3498db', marginTop: '10px' }}>Click to view details →</p>
          </div>

          <div 
            className="report-card clickable" 
            onClick={() => handleCardClick('sold')}
            style={{ cursor: 'pointer' }}
          >
            <h3>Total Sold</h3>
            <div className="report-amount">₹{parseFloat(report.total_sold).toFixed(2)}</div>
            <p>Total amount received from sales</p>
            <p style={{ fontSize: '12px', color: '#3498db', marginTop: '10px' }}>Click to view details →</p>
          </div>

          <div 
            className="report-card warning clickable" 
            onClick={() => handleCardClick('to_pay')}
            style={{ cursor: 'pointer' }}
          >
            <h3>Amount to Pay</h3>
            <div className="report-amount">₹{parseFloat(report.total_to_pay).toFixed(2)}</div>
            <p>Pending payments to sellers</p>
            <p style={{ fontSize: '12px', color: '#3498db', marginTop: '10px' }}>Click to view details →</p>
          </div>

          <div 
            className="report-card warning clickable" 
            onClick={() => handleCardClick('to_receive')}
            style={{ cursor: 'pointer' }}
          >
            <h3>Amount to Receive</h3>
            <div className="report-amount">₹{parseFloat(report.total_to_receive).toFixed(2)}</div>
            <p>Pending payments from buyers</p>
            <p style={{ fontSize: '12px', color: '#3498db', marginTop: '10px' }}>Click to view details →</p>
          </div>

          <div 
            className="report-card profit clickable" 
            onClick={() => handleCardClick('profit')}
            style={{ cursor: 'pointer' }}
          >
            <h3>Total Profit</h3>
            <div className="report-amount">₹{parseFloat(report.total_profit).toFixed(2)}</div>
            <p>Net profit (Sold - Bought)</p>
            <p style={{ fontSize: '12px', color: '#3498db', marginTop: '10px' }}>Click to view details →</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default ReportsTab;

