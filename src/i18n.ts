import type { Language } from './types';

export type DictKey =
  | 'appName'
  | 'tagline'
  | 'navHome'
  | 'navNewEntry'
  | 'navCustomers'
  | 'navStock'
  | 'navReports'
  | 'ownerLogin'
  | 'ownerDesc'
  | 'staffLogin'
  | 'staffDesc'
  | 'continueWithGoogle'
  | 'signOut'
  | 'roleOwner'
  | 'roleStaff'
  | 'setupWelcome'
  | 'createBunkTab'
  | 'joinBunkTab'
  | 'bunkNameLabel'
  | 'bunkNamePlaceholder'
  | 'petrolRateLabel'
  | 'dieselRateLabel'
  | 'startingPetrolLabel'
  | 'startingDieselLabel'
  | 'createBunkBtn'
  | 'enterBunkCodeLabel'
  | 'enterBunkCodeHint'
  | 'joinBunkBtn'
  | 'invalidCodeError'
  | 'todaySales'
  | 'collectedToday'
  | 'totalPendingAll'
  | 'fuelStockAvailable'
  | 'lowStockWarning'
  | 'stockHealthy'
  | 'quickActions'
  | 'addStock'
  | 'viewReports'
  | 'recentToday'
  | 'noEntriesToday'
  | 'topPendingCustomers'
  | 'noPendingCustomers'
  | 'loadSampleData'
  | 'sampleDataHint'
  | 'bunkCodeTitle'
  | 'copyCode'
  | 'copied'
  | 'shareWithStaff'
  | 'petrol'
  | 'diesel'
  | 'cash'
  | 'upi'
  | 'credit'
  | 'litres'
  | 'litresShort'
  | 'ratePerLitre'
  | 'totalAmount'
  | 'amountPaid'
  | 'balanceDue'
  | 'date'
  | 'paymentMode'
  | 'notesOptional'
  | 'dailyEntryTitle'
  | 'selectCustomer'
  | 'searchCustomerPlaceholder'
  | 'addNewCustomer'
  | 'customerName'
  | 'phoneOptional'
  | 'vehicleOptional'
  | 'saveCustomer'
  | 'cancel'
  | 'quickLitres'
  | 'enterByLitres'
  | 'enterByAmount'
  | 'fullPaid'
  | 'fullCredit'
  | 'saveEntry'
  | 'entrySavedMsg'
  | 'addAnotherEntry'
  | 'pleaseSelectCustomer'
  | 'enterValidLitres'
  | 'allCustomers'
  | 'pendingDue'
  | 'settled'
  | 'customersCount'
  | 'pendingLabel'
  | 'clearedLabel'
  | 'backToCustomers'
  | 'totalPending'
  | 'totalBilled'
  | 'totalPaid'
  | 'receivePayment'
  | 'newFuelEntry'
  | 'transactionHistory'
  | 'noTransactionsYet'
  | 'paymentReceivedLabel'
  | 'fuelSaleLabel'
  | 'receivePaymentTitle'
  | 'paymentAmountLabel'
  | 'payFullPending'
  | 'confirmPaymentBtn'
  | 'paymentSavedMsg'
  | 'editCustomer'
  | 'deleteEntry'
  | 'confirmDeleteEntry'
  | 'fuelStockTitle'
  | 'addTankerStock'
  | 'tankerLitresLabel'
  | 'tankerRefOptional'
  | 'saveStockBtn'
  | 'stockAddedMsg'
  | 'recentTankerLogs'
  | 'noStockLogsYet'
  | 'ratesAndSettings'
  | 'lowStockLimitLabel'
  | 'saveSettingsBtn'
  | 'settingsSavedMsg'
  | 'staffTeamTitle'
  | 'noStaffYet'
  | 'removeStaff'
  | 'capacityLabel'
  | 'reportsTitle'
  | 'dailyReport'
  | 'monthlyReport'
  | 'pendingListReport'
  | 'selectDate'
  | 'selectMonth'
  | 'petrolSold'
  | 'dieselSold'
  | 'cashCollected'
  | 'upiCollected'
  | 'creditGiven'
  | 'paymentsRecovered'
  | 'stockReceived'
  | 'exportPdf'
  | 'downloadPdfTitle'
  | 'masterReportPdf'
  | 'masterReportDesc'
  | 'customerReportPdf'
  | 'customerReportDesc'
  | 'selectCustomerForPdf'
  | 'allHistory'
  | 'currentPeriod'
  | 'generatePdfBtn'
  | 'copySummary'
  | 'summaryCopied'
  | 'entriesCount'
  | 'saving'
  | 'loading'
  | 'staffName'
  | 'allStaff'
  | 'staffReport'
  | 'myEntries'
  | 'myTotalSales'
  | 'myCollected'
  | 'myPending'
  | 'overallEntries'
  | 'editEntry'
  | 'saveChanges'
  | 'addStaff'
  | 'manageStaff'
  | 'onlyYourEntriesNote'
  | 'litresSold'
  | 'switchAccount';

export type Translations = Record<DictKey, string>;

const en: Translations = {
  appName: 'FuelKhata',
  tagline: 'Simple Petrol Bunk Credit & Fuel Stock Book',
  navHome: 'Home',
  navNewEntry: 'New Entry',
  navCustomers: 'Customers',
  navStock: 'Stock',
  navReports: 'Reports',
  ownerLogin: 'Owner Login',
  ownerDesc: 'Create your bunk, set fuel rates, manage staff & reports',
  staffLogin: 'Staff Login',
  staffDesc: 'Record daily fuel sales, customer credit, payments & stock',
  continueWithGoogle: 'Continue with Google',
  signOut: 'Sign Out',
  roleOwner: 'Owner',
  roleStaff: 'Staff',
  setupWelcome: 'Set up your Petrol Bunk',
  createBunkTab: 'Owner (New Bunk)',
  joinBunkTab: 'Staff (Enter Code)',
  bunkNameLabel: 'Petrol Bunk Name',
  bunkNamePlaceholder: 'e.g. Highway Fuels',
  petrolRateLabel: 'Petrol Rate (₹ / L)',
  dieselRateLabel: 'Diesel Rate (₹ / L)',
  startingPetrolLabel: 'Starting Petrol Stock (L)',
  startingDieselLabel: 'Starting Diesel Stock (L)',
  createBunkBtn: 'Create Bunk & Start',
  enterBunkCodeLabel: 'Owner Bunk Code',
  enterBunkCodeHint: 'Ask your owner for the 6-character code on their Home screen',
  joinBunkBtn: 'Join Bunk as Staff',
  invalidCodeError: 'Code not found or inactive. Check with the bunk owner.',
  todaySales: "Today's Sales",
  collectedToday: 'Cash & UPI Today',
  totalPendingAll: 'Total Pending',
  fuelStockAvailable: 'Fuel Stock Available',
  lowStockWarning: 'Low Stock Warning',
  stockHealthy: 'Good Stock',
  quickActions: 'Quick Actions',
  addStock: 'Add Stock',
  viewReports: 'Reports',
  recentToday: "Today's Entries",
  noEntriesToday: 'No entries recorded today yet.',
  topPendingCustomers: 'Pending Customers',
  noPendingCustomers: 'All customers are settled!',
  loadSampleData: 'Load Sample Data',
  sampleDataHint: 'Try the app quickly with sample customers, sales, and tanker logs.',
  bunkCodeTitle: 'Staff Join Code',
  copyCode: 'Copy Code',
  copied: 'Copied',
  shareWithStaff: 'Share this code with your bunk staff so they can join.',
  petrol: 'Petrol',
  diesel: 'Diesel',
  cash: 'Cash',
  upi: 'UPI',
  credit: 'Credit',
  litres: 'Litres',
  litresShort: 'L',
  ratePerLitre: 'Rate (₹/L)',
  totalAmount: 'Total Amount',
  amountPaid: 'Amount Paid',
  balanceDue: 'Balance (Pending)',
  date: 'Date',
  paymentMode: 'Payment Mode',
  notesOptional: 'Note / Vehicle No (Optional)',
  dailyEntryTitle: 'Daily Fuel Entry',
  selectCustomer: 'Select Customer',
  searchCustomerPlaceholder: 'Search name, phone or vehicle...',
  addNewCustomer: '+ New Customer',
  customerName: 'Customer Name',
  phoneOptional: 'Phone Number (Optional)',
  vehicleOptional: 'Vehicle Number (Optional)',
  saveCustomer: 'Save Customer',
  cancel: 'Cancel',
  quickLitres: 'Quick Litres',
  enterByLitres: 'By Litres',
  enterByAmount: 'By ₹ Amount',
  fullPaid: 'Full Paid',
  fullCredit: 'Full Credit',
  saveEntry: 'Save Entry',
  entrySavedMsg: 'Entry saved & stock updated!',
  addAnotherEntry: 'Add Another',
  pleaseSelectCustomer: 'Please select or add a customer.',
  enterValidLitres: 'Please enter valid litres.',
  allCustomers: 'All',
  pendingDue: 'Pending',
  settled: 'Settled',
  customersCount: 'customers',
  pendingLabel: 'Pending',
  clearedLabel: 'Cleared',
  backToCustomers: 'All Customers',
  totalPending: 'Total Pending',
  totalBilled: 'Total Billed',
  totalPaid: 'Total Paid',
  receivePayment: 'Receive Payment',
  newFuelEntry: 'New Fuel Entry',
  transactionHistory: 'Ledger History',
  noTransactionsYet: 'No transactions yet.',
  paymentReceivedLabel: 'Payment Received',
  fuelSaleLabel: 'Fuel Sale',
  receivePaymentTitle: 'Receive Payment',
  paymentAmountLabel: 'Amount Received (₹)',
  payFullPending: 'Full Pending',
  confirmPaymentBtn: 'Confirm Payment',
  paymentSavedMsg: 'Payment recorded!',
  editCustomer: 'Edit Details',
  deleteEntry: 'Void Entry',
  confirmDeleteEntry: 'Void this entry and reverse balance/stock?',
  fuelStockTitle: 'Fuel Stock & Tanker',
  addTankerStock: 'Add Tanker Stock',
  tankerLitresLabel: 'Litres Delivered',
  tankerRefOptional: 'Tanker / Invoice No (Optional)',
  saveStockBtn: 'Add to Fuel Stock',
  stockAddedMsg: 'Tanker stock added!',
  recentTankerLogs: 'Recent Tanker Arrivals',
  noStockLogsYet: 'No tanker deliveries logged yet.',
  ratesAndSettings: 'Fuel Rates & Low-Stock Limit',
  lowStockLimitLabel: 'Low Stock Alert Below (L)',
  saveSettingsBtn: 'Save Settings',
  settingsSavedMsg: 'Settings updated!',
  staffTeamTitle: 'Staff Access',
  noStaffYet: 'No staff joined yet. Share your code above.',
  removeStaff: 'Remove',
  capacityLabel: 'Tank Capacity',
  reportsTitle: 'Bunk Reports',
  dailyReport: 'Daily',
  monthlyReport: 'Monthly',
  pendingListReport: 'Pending List',
  selectDate: 'Select Date',
  selectMonth: 'Select Month',
  petrolSold: 'Petrol Sold',
  dieselSold: 'Diesel Sold',
  cashCollected: 'Cash Collected',
  upiCollected: 'UPI Collected',
  creditGiven: 'Credit Added',
  paymentsRecovered: 'Old Dues Collected',
  stockReceived: 'Tanker Stock',
  exportPdf: 'Download PDF',
  downloadPdfTitle: 'Generate PDF Report',
  masterReportPdf: 'Master Report PDF',
  masterReportDesc: 'Complete summary & all entries for the current report view',
  customerReportPdf: 'Individual Customer PDF',
  customerReportDesc: 'Statement & entry history for one selected customer',
  selectCustomerForPdf: 'Choose Customer',
  allHistory: 'All Dates (Full History)',
  currentPeriod: 'Selected Date / Month Only',
  generatePdfBtn: 'Generate & Download PDF',
  copySummary: 'Copy Summary',
  summaryCopied: 'Copied!',
  entriesCount: 'entries',
  saving: 'Saving...',
  loading: 'Loading...',
  staffName: 'Staff Name',
  allStaff: 'All Staff',
  staffReport: 'Staff Report',
  myEntries: 'My Entries',
  myTotalSales: 'My Total Sales',
  myCollected: 'My Collected',
  myPending: 'My Pending',
  overallEntries: 'Total Entries',
  editEntry: 'Edit',
  saveChanges: 'Save Changes',
  addStaff: 'Add Staff',
  manageStaff: 'Manage Staff',
  onlyYourEntriesNote: 'Showing only your entries',
  litresSold: 'Litres Sold',
  switchAccount: 'Switch Account',
};

const kn: Partial<Translations> = {
  tagline: 'ಸುಲಭ ಪೆಟ್ರೋಲ್ ಬಂಕ್ ಉಧಾರಿ ಮತ್ತು ಸ್ಟಾಕ್ ಪುಸ್ತಕ',
  navHome: 'ಹೋಮ್',
  navNewEntry: 'ಹೊಸ ಎಂಟ್ರಿ',
  navCustomers: 'ಗ್ರಾಹಕರು',
  navStock: 'ಸ್ಟಾಕ್',
  navReports: 'ರಿಪೋರ್ಟ್',
  ownerLogin: 'ಮಾಲೀಕರ ಲಾಗಿನ್',
  ownerDesc: 'ಬಂಕ್ ಸೆಟಪ್, ದಿನದ ದರ, ಸಿಬ್ಬಂದಿ ಮತ್ತು ಪೂರ್ಣ ವರದಿ ನೋಡಿ',
  staffLogin: 'ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್',
  staffDesc: 'ದಿನದ ಪೆಟ್ರೋಲ್/ಡೀಸೆಲ್ ಎಂಟ್ರಿ, ಬಾಕಿ, ಪೇಮೆಂಟ್ ಮತ್ತು ಸ್ಟಾಕ್ ದಾಖಲಿಸಿ',
  continueWithGoogle: 'Google ಮೂಲಕ ಲಾಗಿನ್',
  signOut: 'ಲಾಗ್ ಔಟ್',
  roleOwner: 'ಮಾಲೀಕರು',
  roleStaff: 'ಸಿಬ್ಬಂದಿ',
  setupWelcome: 'ನಿಮ್ಮ ಪೆಟ್ರೋಲ್ ಬಂಕ್ ಸೆಟಪ್ ಮಾಡಿ',
  createBunkTab: 'ಮಾಲೀಕರು (ಹೊಸ ಬಂಕ್)',
  joinBunkTab: 'ಸಿಬ್ಬಂದಿ (ಕೋಡ್ ಹಾಕಿ)',
  bunkNameLabel: 'ಪೆಟ್ರೋಲ್ ಬಂಕ್ ಹೆಸರು',
  bunkNamePlaceholder: 'ಉದಾ: ಶ್ರೀ ನಂದಿ ಫ್ಯೂಯಲ್ಸ್, ಬೆಂಗಳೂರು',
  petrolRateLabel: 'ಪೆಟ್ರೋಲ್ ದರ (₹ / ಲೀ)',
  dieselRateLabel: 'ಡೀಸೆಲ್ ದರ (₹ / ಲೀ)',
  startingPetrolLabel: 'ಆರಂಭಿಕ ಪೆಟ್ರೋಲ್ ಸ್ಟಾಕ್ (ಲೀ)',
  startingDieselLabel: 'ಆರಂಭಿಕ ಡೀಸೆಲ್ ಸ್ಟಾಕ್ (ಲೀ)',
  createBunkBtn: 'ಬಂಕ್ ಪ್ರಾರಂಭಿಸಿ',
  todaySales: 'ಇಂದಿನ ಮಾರಾಟ',
  collectedToday: 'ಇಂದಿನ ನಗದು & UPI',
  totalPendingAll: 'ಒಟ್ಟು ಬಾಕಿ',
  fuelStockAvailable: 'ಲಭ್ಯವಿರುವ ಫ್ಯೂಯಲ್ ಸ್ಟಾಕ್',
  lowStockWarning: 'ಕಡಿಮೆ ಸ್ಟಾಕ್ ಎಚ್ಚರಿಕೆ',
  stockHealthy: 'ಸ್ಟಾಕ್ ಸರಿಯಾಗಿದೆ',
  quickActions: 'ತ್ವರಿತ ಬಟನ್‌ಗಳು',
  addStock: 'ಸ್ಟಾಕ್ ಸೇರಿಸಿ',
  viewReports: 'ರಿಪೋರ್ಟ್',
  recentToday: 'ಇಂದಿನ ಎಂಟ್ರಿಗಳು',
  noEntriesToday: 'ಇಂದು ಇನ್ನೂ ಯಾವುದೇ ಎಂಟ್ರಿ ಇಲ್ಲ.',
  topPendingCustomers: 'ಬಾಕಿ ಇರುವ ಗ್ರಾಹಕರು',
  noPendingCustomers: 'ಎಲ್ಲಾ ಗ್ರಾಹಕರ ಬಾಕಿ ಚುಕ್ತಾ ಆಗಿದೆ!',
  petrol: 'ಪೆಟ್ರೋಲ್',
  diesel: 'ಡೀಸೆಲ್',
  cash: 'ನಗದು',
  upi: 'UPI',
  credit: 'ಸಾಲ (ಬಾಕಿ)',
  litres: 'ಲೀಟರ್',
  litresShort: 'ಲೀ',
  ratePerLitre: 'ದರ (₹/ಲೀ)',
  totalAmount: 'ಒಟ್ಟು ಮೊತ್ತ',
  amountPaid: 'ಕೊಟ್ಟ ಹಣ',
  balanceDue: 'ಬಾಕಿ ಮೊತ್ತ',
  date: 'ದಿನಾಂಕ',
  paymentMode: 'ಪಾವತಿ ವಿಧಾನ',
  dailyEntryTitle: 'ದಿನದ ಫ್ಯೂಯಲ್ ಎಂಟ್ರಿ',
  selectCustomer: 'ಗ್ರಾಹಕರನ್ನು ಆಯ್ಕೆಮಾಡಿ',
  searchCustomerPlaceholder: 'ಹೆಸರು, ಫೋನ್ ಅಥವಾ ವಾಹನ ಸಂಖ್ಯೆ ಹುಡುಕಿ...',
  addNewCustomer: '+ ಹೊಸ ಗ್ರಾಹಕ',
  customerName: 'ಗ್ರಾಹಕರ ಹೆಸರು',
  saveCustomer: 'ಗ್ರಾಹಕರನ್ನು ಉಳಿಸಿ',
  cancel: 'ರದ್ದು',
  quickLitres: 'ತ್ವರಿತ ಲೀಟರ್',
  fullPaid: 'ಪೂರ್ಣ ಪಾವತಿ',
  fullCredit: 'ಪೂರ್ಣ ಬಾಕಿ',
  saveEntry: 'ಎಂಟ್ರಿ ಉಳಿಸಿ',
  entrySavedMsg: 'ಎಂಟ್ರಿ ಉಳಿಸಲಾಗಿದೆ ಮತ್ತು ಸ್ಟಾಕ್ ಅಪ್‌ಡೇಟ್ ಆಗಿದೆ!',
  allCustomers: 'ಎಲ್ಲರೂ',
  pendingDue: 'ಬಾಕಿ ಇರುವವರು',
  settled: 'ಚುಕ್ತಾ',
  pendingLabel: 'ಬಾಕಿ',
  clearedLabel: 'ಚುಕ್ತಾ',
  backToCustomers: 'ಎಲ್ಲಾ ಗ್ರಾಹಕರು',
  totalPending: 'ಒಟ್ಟು ಬಾಕಿ',
  totalBilled: 'ಒಟ್ಟು ಬಿಲ್',
  totalPaid: 'ಒಟ್ಟು ಪಾವತಿ',
  receivePayment: 'ಹಣ ಪಡೆಯಿರಿ',
  newFuelEntry: 'ಹೊಸ ಫ್ಯೂಯಲ್ ಎಂಟ್ರಿ',
  transactionHistory: 'ವಹಿವಾಟು ವಿವರ',
  paymentReceivedLabel: 'ಬಾಕಿ ಪಾವತಿ',
  receivePaymentTitle: 'ಬಾಕಿ ಹಣ ದಾಖಲಿಸಿ',
  confirmPaymentBtn: 'ಪಾವತಿ ಉಳಿಸಿ',
  fuelStockTitle: 'ಫ್ಯೂಯಲ್ ಸ್ಟಾಕ್ ಮತ್ತು ಟ್ಯಾಂಕರ್',
  addTankerStock: 'ಟ್ಯಾಂಕರ್ ಸ್ಟಾಕ್ ಸೇರಿಸಿ',
  saveStockBtn: 'ಸ್ಟಾಕ್‌ಗೆ ಸೇರಿಸಿ',
  recentTankerLogs: 'ಇತ್ತೀಚಿನ ಟ್ಯಾಂಕರ್ ಸ್ಟಾಕ್',
  ratesAndSettings: 'ದಿನದ ದರ ಮತ್ತು ಅಲರ್ಟ್ ಸೆಟ್ಟಿಂಗ್',
  saveSettingsBtn: 'ಸೆಟ್ಟಿಂಗ್ ಉಳಿಸಿ',
  reportsTitle: 'ಬಂಕ್ ರಿಪೋರ್ಟ್‌ಗಳು',
  dailyReport: 'ದೈನಂದಿನ',
  monthlyReport: 'ಮಾಸಿಕ',
  pendingListReport: 'ಬಾಕಿ ಪಟ್ಟಿ',
  exportPdf: 'PDF ಡೌನ್‌ಲೋಡ್',
  downloadPdfTitle: 'PDF ವರದಿ ರಚಿಸಿ',
  masterReportPdf: 'ಮಾಸ್ಟರ್ ರಿಪೋರ್ಟ್ PDF',
  masterReportDesc: 'ಪ್ರಸ್ತುತ ವರದಿಯ ಸಂಪೂರ್ಣ ಸಾರಾಂಶ ಮತ್ತು ಎಲ್ಲಾ ಎಂಟ್ರಿಗಳು',
  customerReportPdf: 'ಪ್ರತ್ಯೇಕ ಗ್ರಾಹಕರ PDF',
  customerReportDesc: 'ಆಯ್ದ ಒಬ್ಬ ಗ್ರಾಹಕರ ಪೂರ್ಣ ವಹಿವಾಟು ಮತ್ತು ಬಾಕಿ ವಿವರ',
  selectCustomerForPdf: 'ಗ್ರಾಹಕರನ್ನು ಆಯ್ಕೆಮಾಡಿ',
  allHistory: 'ಎಲ್ಲಾ ದಿನಾಂಕಗಳು (ಪೂರ್ಣ ಇತಿಹಾಸ)',
  currentPeriod: 'ಆಯ್ದ ದಿನಾಂಕ / ತಿಂಗಳು ಮಾತ್ರ',
  generatePdfBtn: 'PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
  copySummary: 'ಸಾರಾಂಶ ಕಾಪಿ',
  staffName: 'ಸಿಬ್ಬಂದಿ ಹೆಸರು',
  allStaff: 'ಎಲ್ಲಾ ಸಿಬ್ಬಂದಿ',
  staffReport: 'ಸಿಬ್ಬಂದಿ ವರದಿ',
  myEntries: 'ನನ್ನ ಎಂಟ್ರಿಗಳು',
  myTotalSales: 'ನನ್ನ ಒಟ್ಟು ಮಾರಾಟ',
  myCollected: 'ನಾನು ಸಂಗ್ರಹಿಸಿದ ಹಣ',
  myPending: 'ನನ್ನ ಬಾಕಿ',
  overallEntries: 'ಒಟ್ಟು ಎಂಟ್ರಿಗಳು',
  editEntry: 'ತಿದ್ದುಪಡಿ',
  saveChanges: 'ಬದಲಾವಣೆ ಉಳಿಸಿ',
  addStaff: 'ಸಿಬ್ಬಂದಿ ಸೇರಿಸಿ',
  manageStaff: 'ಸಿಬ್ಬಂದಿ ನಿರ್ವಹಣೆ',
  onlyYourEntriesNote: 'ನಿಮ್ಮ ಎಂಟ್ರಿಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸಲಾಗುತ್ತಿದೆ',
  litresSold: 'ಮಾರಾಟವಾದ ಲೀಟರ್',
  switchAccount: 'ಖಾತೆ ಬದಲಿಸಿ',
};

const hi: Partial<Translations> = {
  tagline: 'पेट्रोल पंप उधार और स्टॉक खाता',
  navHome: 'होम',
  navNewEntry: 'नई एंट्री',
  navCustomers: 'ग्राहक',
  navStock: 'स्टॉक',
  navReports: 'रिपोर्ट',
  ownerLogin: 'मालिक लॉगिन',
  staffLogin: 'स्टाफ लॉगिन',
  continueWithGoogle: 'Google से लॉगिन',
  signOut: 'लॉग आउट',
  roleOwner: 'मालिक',
  roleStaff: 'स्टाफ',
  todaySales: 'आज की बिक्री',
  collectedToday: 'आज कैश और UPI',
  totalPendingAll: 'कुल बकाया',
  fuelStockAvailable: 'उपलब्ध स्टॉक',
  lowStockWarning: 'कम स्टॉक चेतावनी',
  stockHealthy: 'स्टॉक ठीक है',
  quickActions: 'त्वरित बटन',
  addStock: 'स्टॉक जोड़ें',
  viewReports: 'रिपोर्ट',
  petrol: 'पेट्रोल',
  diesel: 'डीज़ल',
  cash: 'कैश',
  upi: 'UPI',
  credit: 'उधार',
  litres: 'लीटर',
  litresShort: 'ली',
  ratePerLitre: 'रेट (₹/ली)',
  totalAmount: 'कुल रकम',
  amountPaid: 'जमा रकम',
  balanceDue: 'बकाया',
  date: 'तारीख',
  paymentMode: 'पेमेंट तरीका',
  dailyEntryTitle: 'रोज़ाना एंट्री',
  selectCustomer: 'ग्राहक चुनें',
  addNewCustomer: '+ नया ग्राहक',
  saveEntry: 'एंट्री सेव करें',
  allCustomers: 'सभी',
  pendingDue: 'बकाया',
  settled: 'साफ',
  totalPending: 'कुल बकाया',
  receivePayment: 'पैसे जमा करें',
  fuelStockTitle: 'फ्यूल स्टॉक',
  addTankerStock: 'टैंकर स्टॉक जोड़ें',
  saveStockBtn: 'स्टॉक जोड़ें',
  reportsTitle: 'रिपोर्ट',
  dailyReport: 'दैनिक',
  monthlyReport: 'मासिक',
  pendingListReport: 'बकाया सूची',
  exportPdf: 'PDF डाउनलोड',
  downloadPdfTitle: 'PDF रिपोर्ट बनाएं',
  masterReportPdf: 'मास्टर रिपोर्ट PDF',
  masterReportDesc: 'मौजूदा रिपोर्ट का पूरा विवरण और सभी एंट्री',
  customerReportPdf: 'ग्राहक रिपोर्ट PDF',
  customerReportDesc: 'चुने हुए एक ग्राहक का पूरा खाता और बकाया विवरण',
  selectCustomerForPdf: 'ग्राहक चुनें',
  allHistory: 'सभी तारीखें (पूरा इतिहास)',
  currentPeriod: 'केवल चुना हुआ दिन / महीना',
  generatePdfBtn: 'PDF डाउनलोड करें',
  staffName: 'स्टाफ नाम',
  allStaff: 'सभी स्टाफ',
  staffReport: 'स्टाफ रिपोर्ट',
  myEntries: 'मेरी एंट्री',
  myTotalSales: 'मेरी कुल बिक्री',
  myCollected: 'मेरा जमा कैश/UPI',
  myPending: 'मेरा बकाया',
  overallEntries: 'कुल एंट्री',
  editEntry: 'बदलें',
  saveChanges: 'बदलाव सेव करें',
  addStaff: 'स्टाफ जोड़ें',
  manageStaff: 'स्टाफ प्रबंधन',
  onlyYourEntriesNote: 'केवल आपकी एंट्री दिख रही हैं',
  litresSold: 'बेचा गया लीटर',
  switchAccount: 'अकाउंट बदलें',
};

export function getDict(lang: Language): Translations {
  if (lang === 'kn') return { ...en, ...kn };
  if (lang === 'hi') return { ...en, ...hi };
  return en;
}

export function formatRupees(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const isNeg = safe < 0;
  const abs = Math.abs(Math.round(safe * 100) / 100);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${isNeg ? '-' : ''}₹${formatted}`;
}

export function formatLitres(value: number, shortLabel = 'L'): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 100) / 100;
  const formatted = rounded.toLocaleString('en-IN', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${shortLabel}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}
