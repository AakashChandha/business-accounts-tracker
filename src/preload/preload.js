const { contextBridge, ipcRenderer } = require('electron');

console.log('Preload script loaded');

contextBridge.exposeInMainWorld('electronAPI', {
  // Buyers
  createBuyer: (data) => ipcRenderer.invoke('createBuyer', data),
  updateBuyer: (data) => ipcRenderer.invoke('updateBuyer', data),
  deleteBuyer: (id) => ipcRenderer.invoke('deleteBuyer', id),
  fetchBuyers: () => ipcRenderer.invoke('fetchBuyers'),
  
  // Sellers
  createSeller: (data) => ipcRenderer.invoke('createSeller', data),
  updateSeller: (data) => ipcRenderer.invoke('updateSeller', data),
  deleteSeller: (id) => ipcRenderer.invoke('deleteSeller', id),
  fetchSellers: () => ipcRenderer.invoke('fetchSellers'),
  
  // Orders
  createOrder: (data) => ipcRenderer.invoke('createOrder', data),
  fetchOrders: () => ipcRenderer.invoke('fetchOrders'),
  updateOrderPayment: (data) => ipcRenderer.invoke('updateOrderPayment', data),
  fetchOrdersByBuyer: (data) => ipcRenderer.invoke('fetchOrdersByBuyer', data),
  fetchOrdersBySeller: (data) => ipcRenderer.invoke('fetchOrdersBySeller', data),
  calculateBuyerPendingAmount: (data) => ipcRenderer.invoke('calculateBuyerPendingAmount', data),
  calculateSellerPendingAmount: (data) => ipcRenderer.invoke('calculateSellerPendingAmount', data),
  getConsolidatedReport: (data) => ipcRenderer.invoke('getConsolidatedReport', data),
  
  // Backup
  getLastBackupDate: () => ipcRenderer.invoke('getLastBackupDate'),
  createBackup: () => ipcRenderer.invoke('createBackup'),
  restoreBackup: () => ipcRenderer.invoke('restoreBackup'),
  exportToExcel: (data) => ipcRenderer.invoke('exportToExcel', data),
});

console.log('electronAPI exposed to window');

