const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  createBuyer: (data) => ipcRenderer.invoke('createBuyer', data),
  updateBuyer: (data) => ipcRenderer.invoke('updateBuyer', data),
  deleteBuyer: (id) => ipcRenderer.invoke('deleteBuyer', id),
  fetchBuyers: () => ipcRenderer.invoke('fetchBuyers'),

  createSeller: (data) => ipcRenderer.invoke('createSeller', data),
  updateSeller: (data) => ipcRenderer.invoke('updateSeller', data),
  deleteSeller: (id) => ipcRenderer.invoke('deleteSeller', id),
  fetchSellers: () => ipcRenderer.invoke('fetchSellers'),

  createOrder: (data) => ipcRenderer.invoke('createOrder', data),
  fetchOrders: () => ipcRenderer.invoke('fetchOrders'),
  updateOrderPayment: (data) => ipcRenderer.invoke('updateOrderPayment', data),
  fetchOrdersByBuyer: (data) => ipcRenderer.invoke('fetchOrdersByBuyer', data),
  fetchOrdersBySeller: (data) => ipcRenderer.invoke('fetchOrdersBySeller', data),
  calculateBuyerPendingAmount: (data) => ipcRenderer.invoke('calculateBuyerPendingAmount', data),
  calculateSellerPendingAmount: (data) => ipcRenderer.invoke('calculateSellerPendingAmount', data),
  getConsolidatedReport: (data) => ipcRenderer.invoke('getConsolidatedReport', data),

  getStorageInfo: () => ipcRenderer.invoke('getStorageInfo'),
  getLastBackupDate: () => ipcRenderer.invoke('getLastBackupDate'),
  syncWeeklyArchives: () => ipcRenderer.invoke('syncWeeklyArchives'),
  openArchiveFolder: () => ipcRenderer.invoke('openArchiveFolder'),
  listArchives: () => ipcRenderer.invoke('listArchives'),
  fetchArchiveOrders: (data) => ipcRenderer.invoke('fetchArchiveOrders', data),
  updateArchiveOrder: (data) => ipcRenderer.invoke('updateArchiveOrder', data),
  updateArchiveOrderPayment: (data) => ipcRenderer.invoke('updateArchiveOrderPayment', data),
  deleteArchiveOrder: (data) => ipcRenderer.invoke('deleteArchiveOrder', data),
  deleteWeeklyData: (data) => ipcRenderer.invoke('deleteWeeklyData', data),
  deleteAllData: () => ipcRenderer.invoke('deleteAllData'),
  getArchiveConsolidatedReport: (data) => ipcRenderer.invoke('getArchiveConsolidatedReport', data),
  exportToExcel: (data) => ipcRenderer.invoke('exportToExcel', data),
});
