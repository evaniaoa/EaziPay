import { apiCall, loadPaystackConfig, setUnauthorizedHandler } from './api.js';
import { initCustomerHandlers, loadCustomers } from './customers.js';
import { initProductsHandlers, loadProducts, editProduct, deleteProduct } from './products.js';
import { initReceiptHandlers } from './receipt.js';
import { loadReports } from './reports.js';
import { addToCart, initSalesHandlers, removeFromCart, updateQuantity } from './sales.js';
import { clearAuth, setAuth, state } from './state.js';
import {
  attachModalCloseHandlers,
  showErrorModal,
  showDashboard,
  showLandingPage,
  showLoginPage,
  showNotification,
  switchPage,
  updateDateTime
} from './ui.js';

window.addToCart = addToCart;
window.updateQuantity = updateQuantity;
window.removeFromCart = removeFromCart;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;

const STAFF_MANAGEMENT_ROLES = new Set(['admin', 'manager']);

const getCurrentRole = () => String(state.currentUser?.role || '').toLowerCase();
const canManageStaff = () => STAFF_MANAGEMENT_ROLES.has(getCurrentRole());

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function getAssignableRoles() {
  const role = getCurrentRole();
  return role === 'manager' ? ['manager', 'cashier'] : ['admin', 'manager', 'cashier'];
}

function applyManageUsersAccessState() {
  const btn = document.getElementById('manageUsersBtn');
  if (!btn) return;

  const allowed = canManageStaff();
  btn.disabled = !allowed;
  btn.setAttribute(
    'title',
    allowed ? 'Manage staff users and access levels' : 'Only admin and manager can manage staff access levels'
  );
}

function buildRoleOptions(selectedRole) {
  const roles = getAssignableRoles();
  return roles
    .map((role) => {
      const selected = role === String(selectedRole || '').toLowerCase() ? 'selected' : '';
      const label = role.charAt(0).toUpperCase() + role.slice(1);
      return `<option value="${role}" ${selected}>${label}</option>`;
    })
    .join('');
}

async function loadManageUsersTable() {
  const tableBody = document.getElementById('manageUsersTableBody');
  if (!tableBody) return;

  let users = [];
  try {
    const response = await apiCall('/auth/users');
    if (!response) return;
    users = response;
  } catch (err) {
    const message = String(err?.message || 'Unable to load users.');
    if (message.includes('(404)') && message.includes('/auth/users')) {
      showErrorModal(
        'The Manage Users API is not available in the running server process. Restart the server and try again.',
        'Manage users requires server restart'
      );
      return;
    }
    showErrorModal(message, 'Manage users failed');
    return;
  }

  const actorRole = getCurrentRole();
  tableBody.innerHTML = users
    .map((user) => {
      const targetRole = String(user.role || '').toLowerCase();
      const isLockedForManager = actorRole === 'manager' && targetRole === 'admin';

      return `
        <tr data-user-id="${user.id}">
          <td>${escapeHtml(user.username)}</td>
          <td>${escapeHtml(user.full_name || '-')}</td>
          <td>
            <select class="form-control user-role-select" ${isLockedForManager ? 'disabled' : ''}>
              ${buildRoleOptions(targetRole)}
            </select>
          </td>
          <td>
            <select class="form-control user-active-select" ${isLockedForManager ? 'disabled' : ''}>
              <option value="1" ${Number(user.is_active) === 1 ? 'selected' : ''}>Active</option>
              <option value="0" ${Number(user.is_active) === 0 ? 'selected' : ''}>Disabled</option>
            </select>
          </td>
          <td>
            <button type="button" class="btn btn-secondary save-user-btn" ${isLockedForManager ? 'disabled' : ''}>
              ${isLockedForManager ? 'Restricted' : 'Save'}
            </button>
          </td>
        </tr>
      `;
    })
    .join('');
}

function bindManageUsersHandlers() {
  const manageUsersBtn = document.getElementById('manageUsersBtn');
  const manageUsersModal = document.getElementById('manageUsersModal');
  const manageUsersTableBody = document.getElementById('manageUsersTableBody');
  const manageUserForm = document.getElementById('manageUserForm');
  const newUserRole = document.getElementById('newUserRole');

  applyManageUsersAccessState();

  if (manageUsersBtn && manageUsersModal) {
    manageUsersBtn.addEventListener('click', async () => {
      if (!canManageStaff()) {
        showNotification('Only admin and manager can manage staff access levels.', 'error');
        return;
      }

      try {
        if (newUserRole) {
          newUserRole.innerHTML = buildRoleOptions('cashier');
        }

        manageUsersModal.classList.add('active');
        await loadManageUsersTable();
      } catch (err) {
        showErrorModal(err.message || 'Unable to open Manage Users.', 'Manage users failed');
      }
    });
  }

  if (manageUsersTableBody) {
    manageUsersTableBody.addEventListener('click', async (event) => {
      const button = event.target.closest('.save-user-btn');
      if (!button) return;

      const row = button.closest('tr');
      if (!row) return;

      const userId = Number(row.dataset.userId);
      if (!Number.isInteger(userId) || userId <= 0) return;

      const roleSelect = row.querySelector('.user-role-select');
      const activeSelect = row.querySelector('.user-active-select');
      if (!roleSelect || !activeSelect) return;

      const payload = {
        role: roleSelect.value,
        is_active: Number(activeSelect.value)
      };

      try {
        const response = await apiCall(`/auth/users/${userId}`, 'PATCH', payload);
        if (response) {
          showNotification('User updated', 'success');
          await loadManageUsersTable();
        }
      } catch (err) {
        showErrorModal(err.message || 'Unable to update user.', 'Manage users failed');
      }
    });
  }

  if (manageUserForm) {
    manageUserForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      if (!canManageStaff()) {
        showNotification('Only admin and manager can manage staff access levels.', 'error');
        return;
      }

      const payload = {
        username: document.getElementById('newUserUsername').value.trim(),
        full_name: document.getElementById('newUserFullName').value.trim() || null,
        email: document.getElementById('newUserEmail').value.trim() || null,
        role: document.getElementById('newUserRole').value,
        password: document.getElementById('newUserPassword').value
      };

      try {
        const response = await apiCall('/auth/register', 'POST', payload);
        if (response) {
          showNotification('User created successfully', 'success');
          manageUserForm.reset();
          if (newUserRole) {
            newUserRole.innerHTML = buildRoleOptions('cashier');
          }
          await loadManageUsersTable();
        }
      } catch (err) {
        showErrorModal(err.message || 'Unable to create user.', 'Manage users failed');
      }
    });
  }
}

function setSidebarCollapsed(collapsed) {
  const dashboard = document.getElementById('dashboardPage');
  const toggleBtn = document.getElementById('sidebarToggleBtn');
  if (!dashboard) return;

  dashboard.classList.toggle('sidebar-collapsed', collapsed);

  if (toggleBtn) {
    toggleBtn.setAttribute('aria-pressed', String(collapsed));
    toggleBtn.setAttribute('title', collapsed ? 'Show sidebar' : 'Hide sidebar');
  }

  localStorage.setItem('sidebarCollapsed', collapsed ? '1' : '0');
}

function bindSidebarToggle() {
  const toggleBtn = document.getElementById('sidebarToggleBtn');
  if (!toggleBtn) return;

  const initialCollapsed = localStorage.getItem('sidebarCollapsed') === '1';
  setSidebarCollapsed(initialCollapsed);

  toggleBtn.addEventListener('click', () => {
    const dashboard = document.getElementById('dashboardPage');
    if (!dashboard) return;
    const collapsed = dashboard.classList.contains('sidebar-collapsed');
    setSidebarCollapsed(!collapsed);
  });
}

async function bootstrapPaystack() {
  try {
    const config = await loadPaystackConfig();
    state.paystackPublicKey = config.publicKey;
    state.paystackConfigured = config.configured;

    if (state.paystackConfigured && state.paystackPublicKey) {
      const script = document.createElement('script');
      script.src = 'https://js.paystack.co/v1/inline.js';
      script.onerror = () => {
        state.paystackConfigured = false;
        showNotification('Unable to load Paystack script. Card/mobile payments are unavailable.', 'error');
      };
      document.head.appendChild(script);
    }
  } catch {
    state.paystackConfigured = false;
    showNotification('Unable to load Paystack configuration', 'error');
  }
}

function bindAuthHandlers() {
  document.getElementById('loginBtn')?.addEventListener('click', showLoginPage);
  document.getElementById('backBtn')?.addEventListener('click', showLandingPage);

  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    clearAuth();
    applyManageUsersAccessState();
    showLandingPage();
    showNotification('Logged out successfully', 'success');
  });

  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    const role = document.getElementById('loginRole').value;

    try {
      const response = await fetch(`${window.location.origin}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role })
      });
      const data = await response.json();

      if (!response.ok) {
        showNotification(data.error || 'Login failed', 'error');
        return;
      }

      setAuth(data.token, data.user);
      applyManageUsersAccessState();
      showNotification('Login successful', 'success');
      showDashboard();
      await Promise.all([loadProducts(), loadCustomers()]);
    } catch {
      showNotification('Connection error', 'error');
    }
  });
}

function bindNavigation() {
  const loaders = { loadProducts, loadCustomers, loadReports };

  document.querySelectorAll('.menu-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const page = item.dataset.page;
      const switched = switchPage(page, loaders);
      if (!switched) return;
      document.querySelectorAll('.menu-item').forEach((m) => m.classList.remove('active'));
      item.classList.add('active');
    });
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  window.addEventListener('error', (event) => {
    const message = event?.error?.message || event.message || 'Unexpected runtime error.';
    showNotification(message, 'error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const message = event?.reason?.message || 'Unexpected async error.';
    showNotification(message, 'error');
    showErrorModal(message, 'Unexpected error');
  });

  setUnauthorizedHandler(() => {
    clearAuth();
    showLoginPage();
  });

  await bootstrapPaystack();

  bindAuthHandlers();
  bindSidebarToggle();
  bindNavigation();
  bindManageUsersHandlers();
  attachModalCloseHandlers();
  initSalesHandlers();
  initProductsHandlers();
  initCustomerHandlers();
  initReceiptHandlers();

  updateDateTime();
  setInterval(updateDateTime, 1000);

  // Always start from the landing page; users can then navigate to login.
  showLandingPage();
});
