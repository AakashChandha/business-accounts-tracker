import { ipcMain, dialog, shell } from 'electron';
import {
  createBuyer,
  updateBuyer,
  deleteBuyer,
  fetchBuyers,
  createSeller,
  updateSeller,
  deleteSeller,
  fetchSellers,
  createOrder,
  fetchOrders,
  updateOrderPayment,
  fetchOrdersByBuyer,
  fetchOrdersBySeller,
  calculateBuyerPendingAmount,
  calculateSellerPendingAmount,
  getConsolidatedReport,
  fetchOrdersByDateRange,
  getLastBackupDate,
  fetchWeekOrders,
  getArchiveConsolidatedReport,
  getArchiveDirForUser,
  syncWeeklyArchives,
  getStorageInfoPayload,
  updateArchiveOrderForWeek,
  updateArchiveOrderPaymentForWeek,
  deleteArchiveOrderForWeek,
  deleteWeeklyDataForWeek,
  deleteAllApplicationData
} from './database.js';
import { resolveOrderDateTime } from './storage/week-utils.js';
import { logInfo } from './storage/logger.js';
import XLSX from 'xlsx';

export function setupIPC() {
  ipcMain.handle('createBuyer', async (event, { name, sites, contact }) => {
    try {
      return { success: true, data: createBuyer(name, sites, contact) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchBuyers', async () => {
    try {
      return { success: true, data: fetchBuyers() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('updateBuyer', async (event, { id, name, sites, contact }) => {
    try {
      return { success: true, data: updateBuyer(id, name, sites, contact) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('deleteBuyer', async (event, id) => {
    try {
      deleteBuyer(id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('createSeller', async (event, { name, vehicles, contact }) => {
    try {
      return { success: true, data: createSeller(name, vehicles, contact) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchSellers', async () => {
    try {
      return { success: true, data: fetchSellers() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('updateSeller', async (event, { id, name, vehicles, contact }) => {
    try {
      return { success: true, data: updateSeller(id, name, vehicles, contact) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('deleteSeller', async (event, id) => {
    try {
      deleteSeller(id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('createOrder', async (event, orderData) => {
    try {
      const date_time = resolveOrderDateTime(orderData);
      logInfo('createOrder', {
        order_date: orderData?.order_date,
        date_time
      });
      return { success: true, data: createOrder({ ...orderData, date_time }) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchOrders', async () => {
    try {
      return { success: true, data: fetchOrders() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('updateOrderPayment', async (event, { orderId, paidByBuyer, paidToSeller }) => {
    try {
      updateOrderPayment(orderId, paidByBuyer, paidToSeller);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchOrdersByBuyer', async (event, { buyerId, startDate, endDate }) => {
    try {
      return { success: true, data: fetchOrdersByBuyer(buyerId, startDate, endDate) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchOrdersBySeller', async (event, { sellerId, startDate, endDate }) => {
    try {
      return { success: true, data: fetchOrdersBySeller(sellerId, startDate, endDate) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('calculateBuyerPendingAmount', async (event, { buyerId, startDate, endDate }) => {
    try {
      return { success: true, data: calculateBuyerPendingAmount(buyerId, startDate, endDate) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('calculateSellerPendingAmount', async (event, { sellerId, startDate, endDate }) => {
    try {
      return { success: true, data: calculateSellerPendingAmount(sellerId, startDate, endDate) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('getConsolidatedReport', async (event, { startDate, endDate }) => {
    try {
      return { success: true, data: getConsolidatedReport(startDate, endDate) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('getStorageInfo', async () => {
    try {
      return { success: true, data: getStorageInfoPayload() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('getLastBackupDate', async () => {
    try {
      return { success: true, data: getLastBackupDate() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('syncWeeklyArchives', async () => {
    try {
      return { success: true, data: syncWeeklyArchives() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('openArchiveFolder', async () => {
    try {
      const folder = getArchiveDirForUser();
      await shell.openPath(folder);
      return { success: true, data: { folder } };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('listArchives', async () => {
    try {
      return { success: true, data: getStorageInfoPayload().archives };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchArchiveOrders', async (event, { weekKey }) => {
    try {
      return { success: true, data: fetchWeekOrders(weekKey) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('updateArchiveOrder', async (event, { weekKey, orderId, orderData }) => {
    try {
      return { success: true, data: updateArchiveOrderForWeek(weekKey, orderId, orderData) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('updateArchiveOrderPayment', async (event, { weekKey, orderId, paidByBuyer, paidToSeller }) => {
    try {
      updateArchiveOrderPaymentForWeek(weekKey, orderId, paidByBuyer, paidToSeller);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('deleteArchiveOrder', async (event, { weekKey, orderId }) => {
    try {
      deleteArchiveOrderForWeek(weekKey, orderId);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('deleteWeeklyData', async (event, { weekKey }) => {
    try {
      return { success: true, data: deleteWeeklyDataForWeek(weekKey) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('deleteAllData', async () => {
    try {
      return { success: true, data: deleteAllApplicationData() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('getArchiveConsolidatedReport', async (event, { weekKey, startDate, endDate }) => {
    try {
      return { success: true, data: getArchiveConsolidatedReport(weekKey, startDate, endDate) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('exportToExcel', async (event, { startDate, endDate }) => {
    try {
      const orders = fetchOrdersByDateRange(startDate, endDate);

      const excelData = orders.map((order) => ({
        Date: new Date(order.date_time).toLocaleString(),
        Product: order.product || '',
        Buyer: order.buyer_name || '',
        Site: order.buyer_site || '',
        Seller: order.seller_name || '',
        'Buying Price': order.buying_price,
        'Selling Price': order.selling_price,
        Quantity: order.quantity,
        Profit: order.profit,
        Status: order.delivery_status
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(excelData);
      XLSX.utils.book_append_sheet(wb, ws, 'Orders');

      const startDateStr = startDate.split('T')[0];
      const endDateStr = endDate.split('T')[0];
      const filename = `orders_export_${startDateStr}_to_${endDateStr}.xlsx`;

      const result = await dialog.showSaveDialog({
        title: 'Save Excel File',
        defaultPath: filename,
        filters: [
          { name: 'Excel Files', extensions: ['xlsx'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      if (result.canceled) {
        return { success: false, error: 'Export cancelled' };
      }

      XLSX.writeFile(wb, result.filePath);
      return { success: true, data: { filePath: result.filePath, ordersCount: orders.length } };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}
