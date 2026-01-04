import { ipcMain, dialog } from 'electron';
import { writeFileSync, readFileSync } from 'fs';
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
  updateLastBackupDate,
  exportAllOrders,
  restoreOrders,
  getDatabase
} from './database.js';
import XLSX from 'xlsx';

export function setupIPC() {
  // Buyers
  ipcMain.handle('createBuyer', async (event, { name, sites, contact }) => {
    try {
      const buyer = createBuyer(name, sites, contact);
      return { success: true, data: buyer };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchBuyers', async () => {
    try {
      const buyers = fetchBuyers();
      return { success: true, data: buyers };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('updateBuyer', async (event, { id, name, sites, contact }) => {
    try {
      const buyer = updateBuyer(id, name, sites, contact);
      return { success: true, data: buyer };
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

  // Sellers
  ipcMain.handle('createSeller', async (event, { name, vehicles, contact }) => {
    try {
      const seller = createSeller(name, vehicles, contact);
      return { success: true, data: seller };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchSellers', async () => {
    try {
      const sellers = fetchSellers();
      return { success: true, data: sellers };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('updateSeller', async (event, { id, name, vehicles, contact }) => {
    try {
      const seller = updateSeller(id, name, vehicles, contact);
      return { success: true, data: seller };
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

  // Orders
  ipcMain.handle('createOrder', async (event, orderData) => {
    try {
      const order = createOrder(orderData);
      return { success: true, data: order };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchOrders', async () => {
    try {
      const orders = fetchOrders();
      return { success: true, data: orders };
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
      const orders = fetchOrdersByBuyer(buyerId, startDate, endDate);
      return { success: true, data: orders };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fetchOrdersBySeller', async (event, { sellerId, startDate, endDate }) => {
    try {
      const orders = fetchOrdersBySeller(sellerId, startDate, endDate);
      return { success: true, data: orders };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('calculateBuyerPendingAmount', async (event, { buyerId, startDate, endDate }) => {
    try {
      const amount = calculateBuyerPendingAmount(buyerId, startDate, endDate);
      return { success: true, data: amount };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('calculateSellerPendingAmount', async (event, { sellerId, startDate, endDate }) => {
    try {
      const amount = calculateSellerPendingAmount(sellerId, startDate, endDate);
      return { success: true, data: amount };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('getConsolidatedReport', async (event, { startDate, endDate }) => {
    try {
      const report = getConsolidatedReport(startDate, endDate);
      return { success: true, data: report };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Backup functions
  ipcMain.handle('getLastBackupDate', async () => {
    try {
      const date = getLastBackupDate();
      return { success: true, data: date };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('createBackup', async (event) => {
    try {
      const orders = exportAllOrders();
      const backupDate = new Date().toISOString();
      
      const backupData = {
        backup_date: backupDate,
        last_backup_date: getLastBackupDate(),
        orders_count: orders.length,
        orders: orders
      };

      // Show save dialog
      const result = await dialog.showSaveDialog({
        title: 'Save Backup File',
        defaultPath: `orders_backup_${backupDate.replace(/[:.]/g, '-').split('T')[0]}_${backupDate.split('T')[1].split('.')[0].replace(/:/g, '')}.json`,
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      if (result.canceled) {
        return { success: false, error: 'Save cancelled' };
      }

      // Write backup file
      writeFileSync(result.filePath, JSON.stringify(backupData, null, 2), 'utf8');
      
      // Update last backup date
      updateLastBackupDate(backupDate);

      return { success: true, data: { filePath: result.filePath, ordersCount: orders.length } };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('restoreBackup', async (event) => {
    try {
      // Show open dialog
      const result = await dialog.showOpenDialog({
        title: 'Select Backup File to Restore',
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled) {
        return { success: false, error: 'Restore cancelled' };
      }

      // Read backup file
      const fileContent = readFileSync(result.filePaths[0], 'utf8');
      const backupData = JSON.parse(fileContent);

      if (!backupData.orders || !Array.isArray(backupData.orders)) {
        return { success: false, error: 'Invalid backup file format' };
      }

      // Restore orders
      const restoreResult = restoreOrders(backupData.orders);

      return { success: true, data: restoreResult };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('exportToExcel', async (event, { startDate, endDate }) => {
    try {
      const orders = fetchOrdersByDateRange(startDate, endDate);
      
      // Prepare data for Excel
      const excelData = orders.map(order => ({
        'Date': new Date(order.date_time).toLocaleString(),
        'Product': order.product || '',
        'Buyer': order.buyer_name || '',
        'Site': order.buyer_site || '',
        'Seller': order.seller_name || '',
        'Buying Price': order.buying_price,
        'Selling Price': order.selling_price,
        'Quantity': order.quantity,
        'Profit': order.profit,
        'Status': order.delivery_status
      }));

      // Create workbook
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(excelData);
      XLSX.utils.book_append_sheet(wb, ws, 'Orders');

      // Generate filename
      const startDateStr = startDate.split('T')[0];
      const endDateStr = endDate.split('T')[0];
      const filename = `orders_export_${startDateStr}_to_${endDateStr}.xlsx`;

      // Show save dialog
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

      // Write Excel file
      XLSX.writeFile(wb, result.filePath);

      return { success: true, data: { filePath: result.filePath, ordersCount: orders.length } };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });
}

