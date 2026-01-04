// Global state
let buyers = [];
let sellers = [];
let orders = [];
let currentEditingBuyerId = null;
let currentEditingSellerId = null;
let sites = []; // Current sites being edited for a buyer

// DOM elements - Tabs
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// DOM elements - Orders
const orderForm = document.getElementById('orderForm');
const buyerSelect = document.getElementById('buyerSelect');
const buyerSiteSelect = document.getElementById('buyerSite');
const sellerSelect = document.getElementById('sellerSelect');
const productInput = document.getElementById('product');
const unitInput = document.getElementById('unit');
const buyingPriceInput = document.getElementById('buyingPrice');
const sellingPriceInput = document.getElementById('sellingPrice');
const quantityInput = document.getElementById('quantity');
const profitInput = document.getElementById('profit');
const deliveryStatusSelect = document.getElementById('deliveryStatus');
const ordersTableBody = document.getElementById('ordersTableBody');

// DOM elements - Buyers
const buyerForm = document.getElementById('buyerForm');
const buyerIdInput = document.getElementById('buyerId');
const buyerNameInput = document.getElementById('buyerName');
const buyerContactInput = document.getElementById('buyerContact');
const sitesList = document.getElementById('sitesList');
const addSiteBtn = document.getElementById('addSiteBtn');
const buyerSubmitBtn = document.getElementById('buyerSubmitBtn');
const buyerCancelBtn = document.getElementById('buyerCancelBtn');
const buyerFormTitle = document.getElementById('buyerFormTitle');
const buyersTableBody = document.getElementById('buyersTableBody');

// DOM elements - Sellers
const sellerForm = document.getElementById('sellerForm');
const sellerIdInput = document.getElementById('sellerId');
const sellerNameInput = document.getElementById('sellerName');
const sellerVehiclesInput = document.getElementById('sellerVehicles');
const sellerContactInput = document.getElementById('sellerContact');
const sellerSubmitBtn = document.getElementById('sellerSubmitBtn');
const sellerCancelBtn = document.getElementById('sellerCancelBtn');
const sellerFormTitle = document.getElementById('sellerFormTitle');
const sellersTableBody = document.getElementById('sellersTableBody');

// DOM elements - Backup
const lastBackupDate = document.getElementById('lastBackupDate');
const downloadBackupBtn = document.getElementById('downloadBackupBtn');
const restoreBackupBtn = document.getElementById('restoreBackupBtn');
const exportForm = document.getElementById('exportForm');
const exportStartDate = document.getElementById('exportStartDate');
const exportEndDate = document.getElementById('exportEndDate');

// DOM elements - Buyer Detail View
const buyerDetailView = document.getElementById('buyerDetailView');
const backToBuyersBtn = document.getElementById('backToBuyersBtn');
const buyerDetailName = document.getElementById('buyerDetailName');
const buyerDetailStartDate = document.getElementById('buyerDetailStartDate');
const buyerDetailEndDate = document.getElementById('buyerDetailEndDate');
const buyerDetailRefreshBtn = document.getElementById('buyerDetailRefreshBtn');
const buyerPendingAmount = document.getElementById('buyerPendingAmount');
const buyerDetailOrdersBody = document.getElementById('buyerDetailOrdersBody');

// DOM elements - Seller Detail View
const sellerDetailView = document.getElementById('sellerDetailView');
const backToSellersBtn = document.getElementById('backToSellersBtn');
const sellerDetailName = document.getElementById('sellerDetailName');
const sellerDetailStartDate = document.getElementById('sellerDetailStartDate');
const sellerDetailEndDate = document.getElementById('sellerDetailEndDate');
const sellerDetailRefreshBtn = document.getElementById('sellerDetailRefreshBtn');
const sellerPendingAmount = document.getElementById('sellerPendingAmount');
const sellerDetailOrdersBody = document.getElementById('sellerDetailOrdersBody');

// Current detail view state
let currentBuyerId = null;
let currentSellerId = null;

// Initialize app
async function init() {
  if (!window.electronAPI) {
    console.error('electronAPI is not available. Preload script may not have loaded correctly.');
    alert('Error: electronAPI is not available. Please check the console for details.');
    return;
  }
  
  console.log('electronAPI loaded:', window.electronAPI);
  
  setupTabNavigation();
  setupEventListeners();
  await loadAllData();
  await loadLastBackupDate();
}

// Tab navigation
function setupTabNavigation() {
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabName = btn.dataset.tab;
      
      // Update active tab button
      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      // Update active tab content
      tabContents.forEach(content => content.classList.remove('active'));
      document.getElementById(`${tabName}Tab`).classList.add('active');
      
      // Initialize buyers form with one site field if switching to buyers tab
      if (tabName === 'buyers' && sitesList.children.length === 0 && !currentEditingBuyerId) {
        addSiteField();
      }
      
      // Set default date range for export (last 30 days to today)
      if (tabName === 'backup') {
        const today = new Date();
        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(today.getDate() - 30);
        
        // Format for datetime-local input (YYYY-MM-DDTHH:mm)
        const formatDate = (date) => {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const day = String(date.getDate()).padStart(2, '0');
          const hours = String(date.getHours()).padStart(2, '0');
          const minutes = String(date.getMinutes()).padStart(2, '0');
          return `${year}-${month}-${day}T${hours}:${minutes}`;
        };
        
        if (!exportStartDate.value) {
          exportStartDate.value = formatDate(thirtyDaysAgo);
        }
        if (!exportEndDate.value) {
          exportEndDate.value = formatDate(today);
        }
      }
    });
  });
}

// Event listeners
function setupEventListeners() {
  // Orders
  buyingPriceInput.addEventListener('input', calculateProfit);
  sellingPriceInput.addEventListener('input', calculateProfit);
  quantityInput.addEventListener('input', calculateProfit);
  buyerSelect.addEventListener('change', updateBuyerSites);
  orderForm.addEventListener('submit', handleOrderSubmit);

  // Buyers
  buyerForm.addEventListener('submit', handleBuyerSubmit);
  addSiteBtn.addEventListener('click', addSiteField);
  buyerCancelBtn.addEventListener('click', resetBuyerForm);

  // Sellers
  sellerForm.addEventListener('submit', handleSellerSubmit);
  sellerCancelBtn.addEventListener('click', resetSellerForm);

  // Backup
  downloadBackupBtn.addEventListener('click', handleDownloadBackup);
  restoreBackupBtn.addEventListener('click', handleRestoreBackup);
  exportForm.addEventListener('submit', handleExportToExcel);

  // Detail views
  backToBuyersBtn.addEventListener('click', () => {
    buyerDetailView.style.display = 'none';
    document.getElementById('buyersTab').style.display = 'block';
  });
  backToSellersBtn.addEventListener('click', () => {
    sellerDetailView.style.display = 'none';
    document.getElementById('sellersTab').style.display = 'block';
  });
  buyerDetailRefreshBtn.addEventListener('click', loadBuyerDetail);
  sellerDetailRefreshBtn.addEventListener('click', loadSellerDetail);
}

// Calculate profit
function calculateProfit() {
  const buyingPrice = parseFloat(buyingPriceInput.value) || 0;
  const sellingPrice = parseFloat(sellingPriceInput.value) || 0;
  const quantity = parseFloat(quantityInput.value) || 0;
  const profit = (sellingPrice - buyingPrice) * quantity;
  profitInput.value = profit.toFixed(2);
}

// Load all data
async function loadAllData() {
  await loadBuyers();
  await loadSellers();
  await loadOrders();
}

// Load buyers
async function loadBuyers() {
  try {
    const response = await window.electronAPI.fetchBuyers();
    if (response.success) {
      buyers = response.data;
      populateBuyerSelect();
      renderBuyers();
    } else {
      console.error('Error loading buyers:', response.error);
    }
  } catch (error) {
    console.error('Error loading buyers:', error);
  }
}

// Load sellers
async function loadSellers() {
  try {
    const response = await window.electronAPI.fetchSellers();
    if (response.success) {
      sellers = response.data;
      populateSellerSelect();
      renderSellers();
    } else {
      console.error('Error loading sellers:', response.error);
    }
  } catch (error) {
    console.error('Error loading sellers:', error);
  }
}

// Load orders
async function loadOrders() {
  try {
    const response = await window.electronAPI.fetchOrders();
    if (response.success) {
      orders = response.data;
      renderOrders();
    } else {
      console.error('Error loading orders:', response.error);
    }
  } catch (error) {
    console.error('Error loading orders:', error);
  }
}

// Populate buyer select
function populateBuyerSelect() {
  buyerSelect.innerHTML = '<option value="">Select Buyer</option>';
  buyers.forEach(buyer => {
    const option = document.createElement('option');
    option.value = buyer.id;
    option.textContent = buyer.name;
    buyerSelect.appendChild(option);
  });
}

// Update buyer sites dropdown
function updateBuyerSites() {
  const buyerId = parseInt(buyerSelect.value);
  buyerSiteSelect.innerHTML = '<option value="">Select Site</option>';
  
  if (!buyerId) return;
  
  const buyer = buyers.find(b => b.id === buyerId);
  if (buyer && buyer.sites) {
    try {
      const sitesArray = JSON.parse(buyer.sites);
      if (Array.isArray(sitesArray)) {
        sitesArray.forEach(site => {
          const option = document.createElement('option');
          option.value = site;
          option.textContent = site;
          buyerSiteSelect.appendChild(option);
        });
      }
    } catch (e) {
      // If not JSON, treat as comma-separated
      const sitesArray = buyer.sites.split(',').map(s => s.trim()).filter(s => s);
      sitesArray.forEach(site => {
        const option = document.createElement('option');
        option.value = site;
        option.textContent = site;
        buyerSiteSelect.appendChild(option);
      });
    }
  }
}

// Populate seller select
function populateSellerSelect() {
  sellerSelect.innerHTML = '<option value="">Select Seller</option>';
  sellers.forEach(seller => {
    const option = document.createElement('option');
    option.value = seller.id;
    option.textContent = seller.name;
    sellerSelect.appendChild(option);
  });
}

// Render orders
function renderOrders() {
  ordersTableBody.innerHTML = '';
  
  if (orders.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="13" style="text-align: center; padding: 20px;">No orders found</td>';
    ordersTableBody.appendChild(row);
    return;
  }

  orders.forEach(order => {
    const row = document.createElement('tr');
    const date = new Date(order.date_time).toLocaleString();
    const paidByBuyer = order.paid_by_buyer === 1 || order.paid_by_buyer === true;
    const paidToSeller = order.paid_to_seller === 1 || order.paid_to_seller === true;
    
    row.innerHTML = `
      <td>${date}</td>
      <td>${order.product || '-'}</td>
      <td>${order.unit || '-'}</td>
      <td>${order.buyer_name || 'N/A'}</td>
      <td>${order.buyer_site || '-'}</td>
      <td>${order.seller_name || 'N/A'}</td>
      <td>${parseFloat(order.buying_price).toFixed(2)}</td>
      <td>${parseFloat(order.selling_price).toFixed(2)}</td>
      <td>${parseFloat(order.quantity).toFixed(2)}</td>
      <td style="font-weight: bold; color: ${order.profit >= 0 ? '#27ae60' : '#e74c3c'}">${parseFloat(order.profit).toFixed(2)}</td>
      <td><span style="padding: 4px 8px; border-radius: 4px; background: ${order.delivery_status === 'Delivered' ? '#27ae60' : '#f39c12'}; color: white; font-size: 12px;">${order.delivery_status}</span></td>
      <td><input type="checkbox" class="payment-checkbox" data-order-id="${order.id}" data-type="buyer" ${paidByBuyer ? 'checked' : ''}></td>
      <td><input type="checkbox" class="payment-checkbox" data-order-id="${order.id}" data-type="seller" ${paidToSeller ? 'checked' : ''}></td>
    `;
    
    // Add event listeners for payment checkboxes
    const buyerCheckbox = row.querySelector('[data-type="buyer"]');
    const sellerCheckbox = row.querySelector('[data-type="seller"]');
    buyerCheckbox.addEventListener('change', (e) => handlePaymentChange(order.id, 'buyer', e.target.checked));
    sellerCheckbox.addEventListener('change', (e) => handlePaymentChange(order.id, 'seller', e.target.checked));
    
    ordersTableBody.appendChild(row);
  });
}

// Render buyers
function renderBuyers() {
  buyersTableBody.innerHTML = '';
  
  if (buyers.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="3" style="text-align: center; padding: 20px;">No buyers found</td>';
    buyersTableBody.appendChild(row);
    return;
  }

  buyers.forEach(buyer => {
    const row = document.createElement('tr');
    row.style.cursor = 'pointer';
    let sitesDisplay = '-';
    if (buyer.sites) {
      try {
        const sitesArray = JSON.parse(buyer.sites);
        if (Array.isArray(sitesArray)) {
          sitesDisplay = sitesArray.join(', ');
        }
      } catch (e) {
        sitesDisplay = buyer.sites;
      }
    }
    
    row.innerHTML = `
      <td>${buyer.name}</td>
      <td>${sitesDisplay}</td>
      <td>${buyer.contact || '-'}</td>
    `;
    row.addEventListener('click', () => showBuyerDetail(buyer.id));
    buyersTableBody.appendChild(row);
  });
}

// Render sellers
function renderSellers() {
  sellersTableBody.innerHTML = '';
  
  if (sellers.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="3" style="text-align: center; padding: 20px;">No sellers found</td>';
    sellersTableBody.appendChild(row);
    return;
  }

  sellers.forEach(seller => {
    const row = document.createElement('tr');
    row.style.cursor = 'pointer';
    row.innerHTML = `
      <td>${seller.name}</td>
      <td>${seller.vehicles || '-'}</td>
      <td>${seller.contact || '-'}</td>
    `;
    row.addEventListener('click', () => showSellerDetail(seller.id));
    sellersTableBody.appendChild(row);
  });
}

// Handle order form submission
async function handleOrderSubmit(e) {
  e.preventDefault();

  const orderData = {
    buyer_id: parseInt(buyerSelect.value),
    seller_id: parseInt(sellerSelect.value),
    buyer_site: buyerSiteSelect.value.trim(),
    product: productInput.value.trim(),
    unit: unitInput.value.trim(),
    buying_price: parseFloat(buyingPriceInput.value),
    selling_price: parseFloat(sellingPriceInput.value),
    quantity: parseFloat(quantityInput.value),
    delivery_status: deliveryStatusSelect.value,
    paid_by_buyer: false,
    paid_to_seller: false
  };

  try {
    const response = await window.electronAPI.createOrder(orderData);
    if (response.success) {
      alert('Order saved successfully!');
      orderForm.reset();
      profitInput.value = '';
      await loadOrders();
    } else {
      alert('Error saving order: ' + response.error);
    }
  } catch (error) {
    console.error('Error saving order:', error);
    alert('Error saving order: ' + error.message);
  }
}

// Buyer form - Add site field
function addSiteField() {
  const siteItem = document.createElement('div');
  siteItem.className = 'site-item';
  siteItem.innerHTML = `
    <input type="text" class="site-input" placeholder="Site name">
    <button type="button" class="btn-danger" onclick="this.parentElement.remove()">Remove</button>
  `;
  sitesList.appendChild(siteItem);
}

// Buyer form - Reset
function resetBuyerForm() {
  buyerForm.reset();
  sitesList.innerHTML = '';
  sites = [];
  currentEditingBuyerId = null;
  buyerFormTitle.textContent = 'Add New Buyer';
  buyerCancelBtn.style.display = 'none';
  addSiteField(); // Add one empty site field
}

// Buyer form - Edit
window.editBuyer = async function(id) {
  const buyer = buyers.find(b => b.id === id);
  if (!buyer) return;

  currentEditingBuyerId = id;
  buyerIdInput.value = id;
  buyerNameInput.value = buyer.name;
  buyerContactInput.value = buyer.contact || '';
  
  sitesList.innerHTML = '';
  sites = [];
  
  if (buyer.sites) {
    try {
      const sitesArray = JSON.parse(buyer.sites);
      if (Array.isArray(sitesArray)) {
        sites = sitesArray;
        sites.forEach(site => {
          const siteItem = document.createElement('div');
          siteItem.className = 'site-item';
          siteItem.innerHTML = `
            <input type="text" class="site-input" value="${site}" placeholder="Site name">
            <button type="button" class="btn-danger" onclick="this.parentElement.remove()">Remove</button>
          `;
          sitesList.appendChild(siteItem);
        });
      }
    } catch (e) {
      // If not JSON, treat as comma-separated
      const sitesArray = buyer.sites.split(',').map(s => s.trim()).filter(s => s);
      sites = sitesArray;
      sites.forEach(site => {
        const siteItem = document.createElement('div');
        siteItem.className = 'site-item';
        siteItem.innerHTML = `
          <input type="text" class="site-input" value="${site}" placeholder="Site name">
          <button type="button" class="btn-danger" onclick="this.parentElement.remove()">Remove</button>
        `;
        sitesList.appendChild(siteItem);
      });
    }
  }
  
  if (sites.length === 0) {
    addSiteField();
  }
  
  buyerFormTitle.textContent = 'Edit Buyer';
  buyerCancelBtn.style.display = 'inline-block';
  
  // Switch to buyers tab
  document.querySelector('[data-tab="buyers"]').click();
};

// Buyer form - Delete
window.deleteBuyer = async function(id) {
  if (!confirm('Are you sure you want to delete this buyer?')) return;
  
  try {
    const response = await window.electronAPI.deleteBuyer(id);
    if (response.success) {
      await loadBuyers();
      populateBuyerSelect();
    } else {
      alert('Error deleting buyer: ' + response.error);
    }
  } catch (error) {
    console.error('Error deleting buyer:', error);
    alert('Error deleting buyer: ' + error.message);
  }
};

// Buyer form - Submit
async function handleBuyerSubmit(e) {
  e.preventDefault();

  const name = buyerNameInput.value.trim();
  const contact = buyerContactInput.value.trim();
  
  // Collect sites
  const siteInputs = sitesList.querySelectorAll('.site-input');
  const sitesArray = Array.from(siteInputs)
    .map(input => input.value.trim())
    .filter(site => site.length > 0);

  if (sitesArray.length === 0) {
    alert('Please add at least one site');
    return;
  }

  try {
    let response;
    if (currentEditingBuyerId) {
      response = await window.electronAPI.updateBuyer({
        id: currentEditingBuyerId,
        name,
        sites: sitesArray,
        contact
      });
    } else {
      response = await window.electronAPI.createBuyer({
        name,
        sites: sitesArray,
        contact
      });
    }

    if (response.success) {
      alert('Buyer saved successfully!');
      resetBuyerForm();
      await loadBuyers();
      populateBuyerSelect();
    } else {
      alert('Error saving buyer: ' + response.error);
    }
  } catch (error) {
    console.error('Error saving buyer:', error);
    alert('Error saving buyer: ' + error.message);
  }
}

// Seller form - Reset
function resetSellerForm() {
  sellerForm.reset();
  currentEditingSellerId = null;
  sellerFormTitle.textContent = 'Add New Seller';
  sellerCancelBtn.style.display = 'none';
}

// Seller form - Edit
window.editSeller = async function(id) {
  const seller = sellers.find(s => s.id === id);
  if (!seller) return;

  currentEditingSellerId = id;
  sellerIdInput.value = id;
  sellerNameInput.value = seller.name;
  sellerVehiclesInput.value = seller.vehicles || '';
  sellerContactInput.value = seller.contact || '';
  
  sellerFormTitle.textContent = 'Edit Seller';
  sellerCancelBtn.style.display = 'inline-block';
  
  // Switch to sellers tab
  document.querySelector('[data-tab="sellers"]').click();
};

// Seller form - Delete
window.deleteSeller = async function(id) {
  if (!confirm('Are you sure you want to delete this seller?')) return;
  
  try {
    const response = await window.electronAPI.deleteSeller(id);
    if (response.success) {
      await loadSellers();
      populateSellerSelect();
    } else {
      alert('Error deleting seller: ' + response.error);
    }
  } catch (error) {
    console.error('Error deleting seller:', error);
    alert('Error deleting seller: ' + error.message);
  }
};

// Seller form - Submit
async function handleSellerSubmit(e) {
  e.preventDefault();

  const name = sellerNameInput.value.trim();
  const vehicles = sellerVehiclesInput.value.trim();
  const contact = sellerContactInput.value.trim();

  try {
    let response;
    if (currentEditingSellerId) {
      response = await window.electronAPI.updateSeller({
        id: currentEditingSellerId,
        name,
        vehicles,
        contact
      });
    } else {
      response = await window.electronAPI.createSeller({
        name,
        vehicles,
        contact
      });
    }

    if (response.success) {
      alert('Seller saved successfully!');
      resetSellerForm();
      await loadSellers();
      populateSellerSelect();
    } else {
      alert('Error saving seller: ' + response.error);
    }
  } catch (error) {
    console.error('Error saving seller:', error);
    alert('Error saving seller: ' + error.message);
  }
}

// Load last backup date
async function loadLastBackupDate() {
  try {
    const response = await window.electronAPI.getLastBackupDate();
    if (response.success && response.data) {
      const date = new Date(response.data);
      lastBackupDate.textContent = date.toLocaleString();
    } else {
      lastBackupDate.textContent = 'Never';
    }
  } catch (error) {
    console.error('Error loading last backup date:', error);
    lastBackupDate.textContent = 'Never';
  }
}

// Handle download backup
async function handleDownloadBackup() {
  try {
    downloadBackupBtn.disabled = true;
    downloadBackupBtn.textContent = 'Creating Backup...';
    
    const response = await window.electronAPI.createBackup();
    
    if (response.success) {
      alert(`Backup created successfully!\n\nFile: ${response.data.filePath}\nOrders: ${response.data.ordersCount}`);
      await loadLastBackupDate();
    } else {
      if (response.error !== 'Save cancelled') {
        alert('Error creating backup: ' + response.error);
      }
    }
  } catch (error) {
    console.error('Error creating backup:', error);
    alert('Error creating backup: ' + error.message);
  } finally {
    downloadBackupBtn.disabled = false;
    downloadBackupBtn.textContent = 'Download Backup';
  }
}

// Handle restore backup
async function handleRestoreBackup() {
  if (!confirm('Are you sure you want to restore from backup? This will replace all current orders with the backup data.')) {
    return;
  }

  try {
    restoreBackupBtn.disabled = true;
    restoreBackupBtn.textContent = 'Restoring...';
    
    const response = await window.electronAPI.restoreBackup();
    
    if (response.success) {
      alert(`Backup restored successfully!\n\nRestored ${response.data.restored} orders.`);
      await loadOrders();
    } else {
      if (response.error !== 'Restore cancelled') {
        alert('Error restoring backup: ' + response.error);
      }
    }
  } catch (error) {
    console.error('Error restoring backup:', error);
    alert('Error restoring backup: ' + error.message);
  } finally {
    restoreBackupBtn.disabled = false;
    restoreBackupBtn.textContent = 'Restore from Backup';
  }
}

// Handle export to Excel
async function handleExportToExcel(e) {
  e.preventDefault();

  const startDate = exportStartDate.value;
  const endDate = exportEndDate.value;

  if (!startDate || !endDate) {
    alert('Please select both start and end dates');
    return;
  }

  // Convert to ISO format with time
  // datetime-local gives us YYYY-MM-DDTHH:mm format
  // We need to parse it correctly and convert to ISO
  const parseLocalDateTime = (dateTimeString) => {
    // datetime-local format: YYYY-MM-DDTHH:mm
    const [datePart, timePart] = dateTimeString.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hours, minutes] = timePart.split(':').map(Number);
    const date = new Date(year, month - 1, day, hours, minutes);
    return date.toISOString();
  };
  
  const startDateTime = parseLocalDateTime(startDate);
  // For end date, set to end of the selected day (23:59:59)
  const [datePart, timePart] = endDate.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const endDateTime = new Date(year, month - 1, day, 23, 59, 59).toISOString();

  if (startDateTime > endDateTime) {
    alert('Start date must be before end date');
    return;
  }

  try {
    const submitBtn = exportForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Exporting...';
    
    const response = await window.electronAPI.exportToExcel({
      startDate: startDateTime,
      endDate: endDateTime
    });
    
    if (response.success) {
      alert(`Excel file exported successfully!\n\nFile: ${response.data.filePath}\nOrders: ${response.data.ordersCount}`);
      exportForm.reset();
    } else {
      if (response.error !== 'Export cancelled') {
        alert('Error exporting to Excel: ' + response.error);
      }
    }
  } catch (error) {
    console.error('Error exporting to Excel:', error);
    alert('Error exporting to Excel: ' + error.message);
  } finally {
    const submitBtn = exportForm.querySelector('button[type="submit"]');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Export to Excel';
  }
}

// Show buyer detail view
async function showBuyerDetail(buyerId) {
  currentBuyerId = buyerId;
  const buyer = buyers.find(b => b.id === buyerId);
  if (!buyer) return;

  buyerDetailName.textContent = buyer.name;
  
  // Hide buyers tab, show detail view
  document.getElementById('buyersTab').style.display = 'none';
  buyerDetailView.style.display = 'block';

  // Set default date range (last 7 days)
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  
  const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  buyerDetailStartDate.value = formatDate(sevenDaysAgo);
  buyerDetailEndDate.value = formatDate(today);

  await loadBuyerDetail();
}

// Load buyer detail data
async function loadBuyerDetail() {
  if (!currentBuyerId) return;

  const startDate = buyerDetailStartDate.value;
  const endDate = buyerDetailEndDate.value;

  if (!startDate || !endDate) {
    alert('Please select both start and end dates');
    return;
  }

  const parseLocalDateTime = (dateTimeString) => {
    const [datePart, timePart] = dateTimeString.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hours, minutes] = timePart.split(':').map(Number);
    const date = new Date(year, month - 1, day, hours, minutes);
    return date.toISOString();
  };

  const startDateTime = parseLocalDateTime(startDate);
  const endDateTime = new Date(parseLocalDateTime(endDate)).setHours(23, 59, 59, 999);
  const endDateTimeISO = new Date(endDateTime).toISOString();

  try {
    // Load orders
    const ordersResponse = await window.electronAPI.fetchOrdersByBuyer({
      buyerId: currentBuyerId,
      startDate: startDateTime,
      endDate: endDateTimeISO
    });

    if (ordersResponse.success) {
      renderBuyerDetailOrders(ordersResponse.data);
    }

    // Load pending amount
    const pendingResponse = await window.electronAPI.calculateBuyerPendingAmount({
      buyerId: currentBuyerId,
      startDate: startDateTime,
      endDate: endDateTimeISO
    });

    if (pendingResponse.success) {
      buyerPendingAmount.textContent = `₹${parseFloat(pendingResponse.data).toFixed(2)}`;
      buyerPendingAmount.parentElement.className = parseFloat(pendingResponse.data) > 0 ? 'amount-display' : 'amount-display paid';
    }
  } catch (error) {
    console.error('Error loading buyer detail:', error);
    alert('Error loading buyer details: ' + error.message);
  }
}

// Render buyer detail orders
function renderBuyerDetailOrders(orders) {
  buyerDetailOrdersBody.innerHTML = '';

  if (orders.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="9" style="text-align: center; padding: 20px;">No orders found in this date range</td>';
    buyerDetailOrdersBody.appendChild(row);
    return;
  }

  orders.forEach(order => {
    const row = document.createElement('tr');
    const date = new Date(order.date_time).toLocaleString();
    const total = parseFloat(order.selling_price) * parseFloat(order.quantity);
    const paidByBuyer = order.paid_by_buyer === 1 || order.paid_by_buyer === true;

    row.innerHTML = `
      <td>${date}</td>
      <td>${order.product || '-'}</td>
      <td>${order.unit || '-'}</td>
      <td>${order.buyer_site || '-'}</td>
      <td>${order.seller_name || 'N/A'}</td>
      <td>${parseFloat(order.selling_price).toFixed(2)}</td>
      <td>${parseFloat(order.quantity).toFixed(2)}</td>
      <td>${total.toFixed(2)}</td>
      <td><input type="checkbox" class="payment-checkbox" data-order-id="${order.id}" data-type="buyer" ${paidByBuyer ? 'checked' : ''}></td>
    `;

    const checkbox = row.querySelector('[data-type="buyer"]');
    checkbox.addEventListener('change', async (e) => {
      await handlePaymentChange(order.id, 'buyer', e.target.checked);
      await loadBuyerDetail(); // Refresh to update pending amount
    });

    buyerDetailOrdersBody.appendChild(row);
  });
}

// Show seller detail view
async function showSellerDetail(sellerId) {
  currentSellerId = sellerId;
  const seller = sellers.find(s => s.id === sellerId);
  if (!seller) return;

  sellerDetailName.textContent = seller.name;
  
  // Hide sellers tab, show detail view
  document.getElementById('sellersTab').style.display = 'none';
  sellerDetailView.style.display = 'block';

  // Set default date range (last 7 days)
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  
  const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  sellerDetailStartDate.value = formatDate(sevenDaysAgo);
  sellerDetailEndDate.value = formatDate(today);

  await loadSellerDetail();
}

// Load seller detail data
async function loadSellerDetail() {
  if (!currentSellerId) return;

  const startDate = sellerDetailStartDate.value;
  const endDate = sellerDetailEndDate.value;

  if (!startDate || !endDate) {
    alert('Please select both start and end dates');
    return;
  }

  const parseLocalDateTime = (dateTimeString) => {
    const [datePart, timePart] = dateTimeString.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hours, minutes] = timePart.split(':').map(Number);
    const date = new Date(year, month - 1, day, hours, minutes);
    return date.toISOString();
  };

  const startDateTime = parseLocalDateTime(startDate);
  const endDateTime = new Date(parseLocalDateTime(endDate)).setHours(23, 59, 59, 999);
  const endDateTimeISO = new Date(endDateTime).toISOString();

  try {
    // Load orders
    const ordersResponse = await window.electronAPI.fetchOrdersBySeller({
      sellerId: currentSellerId,
      startDate: startDateTime,
      endDate: endDateTimeISO
    });

    if (ordersResponse.success) {
      renderSellerDetailOrders(ordersResponse.data);
    }

    // Load pending amount
    const pendingResponse = await window.electronAPI.calculateSellerPendingAmount({
      sellerId: currentSellerId,
      startDate: startDateTime,
      endDate: endDateTimeISO
    });

    if (pendingResponse.success) {
      sellerPendingAmount.textContent = `₹${parseFloat(pendingResponse.data).toFixed(2)}`;
      sellerPendingAmount.parentElement.className = parseFloat(pendingResponse.data) > 0 ? 'amount-display' : 'amount-display paid';
    }
  } catch (error) {
    console.error('Error loading seller detail:', error);
    alert('Error loading seller details: ' + error.message);
  }
}

// Render seller detail orders
function renderSellerDetailOrders(orders) {
  sellerDetailOrdersBody.innerHTML = '';

  if (orders.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="9" style="text-align: center; padding: 20px;">No orders found in this date range</td>';
    sellerDetailOrdersBody.appendChild(row);
    return;
  }

  orders.forEach(order => {
    const row = document.createElement('tr');
    const date = new Date(order.date_time).toLocaleString();
    const total = parseFloat(order.buying_price) * parseFloat(order.quantity);
    const paidToSeller = order.paid_to_seller === 1 || order.paid_to_seller === true;

    row.innerHTML = `
      <td>${date}</td>
      <td>${order.product || '-'}</td>
      <td>${order.unit || '-'}</td>
      <td>${order.buyer_name || 'N/A'}</td>
      <td>${order.buyer_site || '-'}</td>
      <td>${parseFloat(order.buying_price).toFixed(2)}</td>
      <td>${parseFloat(order.quantity).toFixed(2)}</td>
      <td>${total.toFixed(2)}</td>
      <td><input type="checkbox" class="payment-checkbox" data-order-id="${order.id}" data-type="seller" ${paidToSeller ? 'checked' : ''}></td>
    `;

    const checkbox = row.querySelector('[data-type="seller"]');
    checkbox.addEventListener('change', async (e) => {
      await handlePaymentChange(order.id, 'seller', e.target.checked);
      await loadSellerDetail(); // Refresh to update pending amount
    });

    sellerDetailOrdersBody.appendChild(row);
  });
}

// Handle payment status change
async function handlePaymentChange(orderId, type, checked) {
  try {
    const order = orders.find(o => o.id === orderId);
    
    const paidByBuyer = type === 'buyer' ? checked : (order?.paid_by_buyer === 1 || order?.paid_by_buyer === true);
    const paidToSeller = type === 'seller' ? checked : (order?.paid_to_seller === 1 || order?.paid_to_seller === true);

    const response = await window.electronAPI.updateOrderPayment({
      orderId,
      paidByBuyer,
      paidToSeller
    });

    if (response.success) {
      // Update local order if it exists
      const localOrder = orders.find(o => o.id === orderId);
      if (localOrder) {
        localOrder.paid_by_buyer = paidByBuyer ? 1 : 0;
        localOrder.paid_to_seller = paidToSeller ? 1 : 0;
      }
      // Reload orders to refresh display
      await loadOrders();
    } else {
      alert('Error updating payment status: ' + response.error);
      // Revert checkbox
      const checkbox = document.querySelector(`[data-order-id="${orderId}"][data-type="${type}"]`);
      if (checkbox) checkbox.checked = !checked;
    }
  } catch (error) {
    console.error('Error updating payment status:', error);
    alert('Error updating payment status: ' + error.message);
    // Revert checkbox
    const checkbox = document.querySelector(`[data-order-id="${orderId}"][data-type="${type}"]`);
    if (checkbox) checkbox.checked = !checked;
  }
}

// Initialize on load
init();
