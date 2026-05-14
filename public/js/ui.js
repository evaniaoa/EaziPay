import { state } from './state.js';

let promptBusy = false;

const ROLE_PAGE_ACCESS = {
  admin: ['products', 'customers', 'reports', 'settings'],
  manager: ['products', 'customers', 'reports', 'settings'],
  cashier: ['sales', 'customers', 'settings']
};

const ROLE_ACTION_ACCESS = {
  admin: [
    { name: 'Manage staff access levels', level: 'Yes' },
    { name: 'Manage products', level: 'Yes' },
    { name: 'View customers', level: 'Yes' },
    { name: 'Add customers', level: 'Yes' },
    { name: 'View reports', level: 'Yes' },
    { name: 'Process POS sales', level: 'No' },
    { name: 'System settings', level: 'Yes' }
  ],
  manager: [
    { name: 'Manage staff access levels', level: 'Yes' },
    { name: 'Manage products', level: 'Yes' },
    { name: 'View customers', level: 'Yes' },
    { name: 'Add customers', level: 'Yes' },
    { name: 'View reports', level: 'Yes' },
    { name: 'Process POS sales', level: 'No' },
    { name: 'System settings', level: 'Yes' }
  ],
  cashier: [
    { name: 'Manage staff access levels', level: 'No' },
    { name: 'Manage products', level: 'Yes' },
    { name: 'View customers', level: 'Yes' },
    { name: 'Add customers', level: 'Yes' },
    { name: 'View reports', level: 'No' },
    { name: 'Process POS sales', level: 'Yes' },
    { name: 'System settings', level: 'Yes' }
  ]
};

function getAllowedPagesForRole() {
  const role = String(state.currentUser.role || '').toLowerCase();
  return ROLE_PAGE_ACCESS[role] || ['sales'];
}

function getDefaultPageForRole() {
  const allowed = getAllowedPagesForRole();
  return allowed.includes('sales') ? 'sales' : allowed[0] || 'sales';
}

function renderRolePermissions() {
  const list = document.getElementById('rolePermissionsList');
  const summary = document.getElementById('rolePermissionsSummary');
  if (!list) return;

  const role = String(state.currentUser.role || '').toLowerCase();
  const permissions = ROLE_ACTION_ACCESS[role] || [];
  const allowedPages = getAllowedPagesForRole();

  if (summary) {
    const roleLabel = role ? `${role.charAt(0).toUpperCase()}${role.slice(1)}` : 'User';
    summary.textContent = `${roleLabel} permissions: You can access ${allowedPages.join(', ')}.`;
  }

  list.innerHTML = permissions
    .map((permission) => `<div class="permission-pill"><span>${permission.name}</span><strong>${permission.level}</strong></div>`)
    .join('');
}

export function showNotification(message, type = 'info', duration = 3800) {
  const container = document.getElementById('notificationContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `notification show ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 200);
  }, duration);
}

export function showErrorModal(message, title = 'Something went wrong') {
  const modal = document.getElementById('errorModal');
  if (!modal) return;

  const titleEl = document.getElementById('errorModalTitle');
  const messageEl = document.getElementById('errorModalMessage');
  if (titleEl) titleEl.textContent = title;
  if (messageEl) messageEl.textContent = message || 'An unexpected error occurred.';

  modal.classList.add('active');
}

export function showConfirmModal(message, title = 'Confirm action') {
  return showPromptModal({ title, message, mode: 'confirm' }).then((result) => Boolean(result));
}

export function showPromptModal({
  title = 'Provide input',
  message = '',
  mode = 'input',
  placeholder = '',
  initialValue = '',
  inputType = 'text',
  confirmText = 'Continue'
}) {
  if (promptBusy) return Promise.resolve(null);
  promptBusy = true;

  const modal = document.getElementById('promptModal');
  const titleEl = document.getElementById('promptModalTitle');
  const messageEl = document.getElementById('promptModalMessage');
  const inputEl = document.getElementById('promptModalInput');
  const cancelBtn = document.getElementById('promptCancelBtn');
  const confirmBtn = document.getElementById('promptConfirmBtn');
  const closeBtn = modal?.querySelector('[data-prompt-close]');

  if (!modal || !cancelBtn || !confirmBtn || !inputEl || !titleEl || !messageEl) {
    promptBusy = false;
    return Promise.resolve(null);
  }

  titleEl.textContent = title;
  messageEl.textContent = message;
  confirmBtn.textContent = confirmText;

  const isInput = mode === 'input';
  inputEl.style.display = isInput ? 'block' : 'none';
  inputEl.type = inputType;
  inputEl.placeholder = placeholder;
  inputEl.value = initialValue;

  modal.classList.add('active');

  if (isInput) {
    inputEl.focus();
    inputEl.select();
  }

  return new Promise((resolve) => {
    const cleanup = () => {
      modal.classList.remove('active');
      promptBusy = false;
      cancelBtn.removeEventListener('click', onCancel);
      confirmBtn.removeEventListener('click', onConfirm);
      closeBtn?.removeEventListener('click', onCancel);
      inputEl.removeEventListener('keydown', onEnter);
    };

    const onCancel = () => {
      cleanup();
      resolve(null);
    };

    const onConfirm = () => {
      const value = isInput ? inputEl.value.trim() : true;
      cleanup();
      resolve(value || null);
    };

    const onEnter = (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        onConfirm();
      }
    };

    cancelBtn.addEventListener('click', onCancel);
    confirmBtn.addEventListener('click', onConfirm);
    closeBtn?.addEventListener('click', onCancel);
    inputEl.addEventListener('keydown', onEnter);
  });
}

export function showLoginPage() {
  document.getElementById('landingPage')?.classList.remove('active');
  document.getElementById('loginPage')?.classList.add('active');
  document.getElementById('dashboardPage')?.classList.remove('active');
}

export function showLandingPage() {
  document.getElementById('landingPage')?.classList.add('active');
  document.getElementById('loginPage')?.classList.remove('active');
  document.getElementById('dashboardPage')?.classList.remove('active');
}

export function showDashboard() {
  document.getElementById('landingPage')?.classList.remove('active');
  document.getElementById('loginPage')?.classList.remove('active');
  document.getElementById('dashboardPage')?.classList.add('active');
  updateUserInfo();
  renderRolePermissions();
  syncRoleNavigation();

  const salesIsActive = document.getElementById('salesContent')?.classList.contains('active');
  if (salesIsActive) {
    const pageSubtitle = document.getElementById('pageSubtitle');
    if (pageSubtitle) pageSubtitle.textContent = getSalesSubtitle();
  }
}

function getSalesSubtitle() {
  return (state.currentUser.role || '').toLowerCase() === 'cashier' ? 'Essentials Store' : 'Process transactions';
}

function syncRoleNavigation() {
  const allowedPages = getAllowedPagesForRole();
  const defaultPage = getDefaultPageForRole();

  document.querySelectorAll('.menu-item').forEach((item) => {
    const page = item.dataset.page;
    const allowed = allowedPages.includes(page);
    item.style.display = allowed ? '' : 'none';
    item.classList.toggle('active', false);
  });

  const activeContent = document.querySelector('.content-section.active');
  const activePage = activeContent?.id?.replace('Content', '').toLowerCase();
  const pageToShow = activePage && allowedPages.includes(activePage) ? activePage : defaultPage;

  switchPage(pageToShow, {});

  const activeMenu = document.querySelector(`.menu-item[data-page="${pageToShow}"]`);
  if (activeMenu) activeMenu.classList.add('active');
}

export function updateUserInfo() {
  const role = (state.currentUser.role || 'user').toLowerCase();
  const isCashier = role === 'cashier';
  const initials =
    (isCashier ? 'Essentials Store' : state.currentUser.full_name || state.currentUser.username || 'User')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';

  const userInitials = document.getElementById('userInitials');
  const userName = document.getElementById('userName');
  const userRole = document.getElementById('userRole');

  if (userInitials) userInitials.textContent = initials;
  if (userName) userName.textContent = isCashier ? 'Essentials Store' : state.currentUser.full_name || state.currentUser.username || 'User';
  if (userRole) {
    userRole.textContent = role.charAt(0).toUpperCase() + role.slice(1);
  }

  renderRolePermissions();
}

export function updateDateTime() {
  const now = new Date();
  const formatted = now.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const dateTime = document.getElementById('currentDateTime');
  if (dateTime) dateTime.textContent = formatted;
}

export function switchPage(page, loaders) {
  const allowedPages = getAllowedPagesForRole();
  if (!allowedPages.includes(page)) {
    showNotification('You do not have access to this section.', 'error');
    return false;
  }

  document.querySelectorAll('.content-section').forEach((s) => s.classList.remove('active'));

  const pageMap = {
    sales: { content: 'salesContent', title: 'Point of Sale', subtitle: getSalesSubtitle() },
    products: { content: 'productsContent', title: 'Products', subtitle: 'Manage inventory' },
    customers: { content: 'customersContent', title: 'Customers', subtitle: 'Customer management' },
    reports: { content: 'reportsContent', title: 'Reports', subtitle: 'Analytics and insights' },
    settings: { content: 'settingsContent', title: 'Settings', subtitle: 'System configuration' }
  };

  const selected = pageMap[page];
  if (!selected) return false;

  document.getElementById(selected.content)?.classList.add('active');
  const pageTitle = document.getElementById('pageTitle');
  const pageSubtitle = document.getElementById('pageSubtitle');
  if (pageTitle) pageTitle.textContent = selected.title;
  if (pageSubtitle) pageSubtitle.textContent = selected.subtitle;

  if (page === 'sales') loaders.loadProducts?.();
  if (page === 'products') loaders.loadProducts?.();
  if (page === 'customers') loaders.loadCustomers?.();
  if (page === 'reports') loaders.loadReports?.();

  return true;
}

export function attachModalCloseHandlers() {
  document.querySelectorAll('.modal-close, .modal-close-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const modal = e.target.closest('.modal');
      if (modal) modal.classList.remove('active');
    });
  });
}
