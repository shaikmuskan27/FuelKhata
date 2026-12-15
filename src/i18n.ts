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
  | 'exportCsv'
  | 'copySummary'
  | 'summaryCopied'
  | 'entriesCount'
  | 'saving'
  | 'loading';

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
  exportCsv: 'Download CSV',
  copySummary: 'Copy Summary',
  summaryCopied: 'Copied!',
  entriesCount: 'entries',
  saving: 'Saving...',
  loading: 'Loading...',
};

const te: Partial<Translations> = {
  tagline: 'పెట్రోల్ బంక్ క్రెడిట్ & స్టాక్ బుక్',
  navHome: 'హోమ్',
  navNewEntry: 'కొత్త ఎంట్రీ',
  navCustomers: 'కస్టమర్లు',
  navStock: 'స్టాక్',
  navReports: 'రిపోర్టులు',
  ownerLogin: 'ఓనర్ లాగిన్',
  staffLogin: 'స్టాఫ్ లాగిన్',
  continueWithGoogle: 'Google తో లాగిన్',
  signOut: 'లాగ్ అవుట్',
  roleOwner: 'ఓనర్',
  roleStaff: 'స్టాఫ్',
  todaySales: 'నేటి అమ్మకాలు',
  collectedToday: 'నేటి క్యాష్ & UPI',
  totalPendingAll: 'మొత్తం బాకీ',
  fuelStockAvailable: 'అందుబాటులో ఉన్న స్టాక్',
  lowStockWarning: 'తక్కువ స్టాక్ హెచ్చరిక',
  stockHealthy: 'స్టాక్ బాగుంది',
  quickActions: 'త్వరిత బటన్లు',
  addStock: 'స్టాక్ వేయండి',
  viewReports: 'రిపోర్టులు',
  petrol: 'పెట్రోల్',
  diesel: 'డీజిల్',
  cash: 'క్యాష్',
  upi: 'UPI',
  credit: 'అప్పు',
  litres: 'లీటర్లు',
  litresShort: 'లీ',
  ratePerLitre: 'రేటు (₹/లీ)',
  totalAmount: 'మొత్తం అమౌంట్',
  amountPaid: 'కట్టిన డబ్బు',
  balanceDue: 'బాకీ',
  date: 'తేదీ',
  paymentMode: 'చెల్లింపు',
  dailyEntryTitle: 'రోజువారీ ఎంట్రీ',
  selectCustomer: 'కస్టమర్ ఎంచుకోండి',
  addNewCustomer: '+ కొత్త కస్టమర్',
  saveEntry: 'ఎంట్రీ సేవ్ చేయండి',
  allCustomers: 'అందరూ',
  pendingDue: 'బాకీ ఉన్నవారు',
  settled: 'క్లియర్',
  totalPending: 'మొత్తం బాకీ',
  receivePayment: 'డబ్బు తీసుకోండి',
  fuelStockTitle: 'ఫ్యూయల్ స్టాక్',
  addTankerStock: 'ట్యాంకర్ స్టాక్ వేయండి',
  saveStockBtn: 'స్టాక్ కలపండి',
  reportsTitle: 'రిపోర్టులు',
  dailyReport: 'రోజువారీ',
  monthlyReport: 'నెలవారీ',
  pendingListReport: 'బాకీ జాబితా',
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
};

export function getDict(lang: Language): Translations {
  if (lang === 'te') return { ...en, ...te };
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
