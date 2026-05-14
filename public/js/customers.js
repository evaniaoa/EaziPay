import { apiCall } from './api.js';
import { state } from './state.js';
import { showConfirmModal, showErrorModal, showNotification } from './ui.js';

const debounce = (fn, delay = 180) => {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

export async function loadCustomers() {
  const customersData = await apiCall('/customers');
  if (customersData) {
    state.customers = customersData;
    displayCustomers(state.customers);
    populateCustomerSelect();
  }
}

export function populateCustomerSelect() {
  const select = document.getElementById('customerSelect');
  if (!select) return;

  select.innerHTML =
    '<option value="">Walk-in Customer</option>' +
    state.customers.map((c) => `<option value="${c.id}">${c.customer_name}</option>`).join('');
}

function displayCustomers(customersToDisplay) {
  const tbody = document.getElementById('customersTableBody');
  if (!tbody) return;

  tbody.innerHTML = customersToDisplay
    .map(
      (customer) => `
      <tr>
        <td>${customer.customer_name}</td>
        <td>${customer.phone || '-'}</td>
        <td>${customer.email || '-'}</td>
        <td>${customer.address || '-'}</td>
        <td>${customer.loyalty_points || 0}</td>
        <td>GH₵${customer.total_spent?.toFixed(2) || '0.00'}</td>
        <td>
          <button type="button" class="btn btn-outline delete-customer-btn" data-customer-id="${customer.id}">Delete</button>
        </td>
      </tr>
    `
    )
    .join('');
}

export function initCustomerHandlers() {
  const customerModal = document.getElementById('customerModal');
  if (customerModal && customerModal.closest('#customersContent')) {
    // Move modal outside page sections so it can open from Sales and Customers views.
    document.body.appendChild(customerModal);
  }

  const customerSearch = document.getElementById('customerSearch');
  if (customerSearch) {
    customerSearch.addEventListener('input', debounce((e) => {
      const query = e.target.value.toLowerCase();
      const filtered = state.customers.filter(
        (c) => c.customer_name.toLowerCase().includes(query) || c.phone?.includes(query)
      );
      displayCustomers(filtered);
    }, 160));
  }

  const openCustomerModal = () => {
    const customerForm = document.getElementById('customerForm');
    const modal = document.getElementById('customerModal');
    if (!customerForm || !modal) return;
    customerForm.reset();
    modal.classList.add('active');
  };

  document.getElementById('addNewCustomerBtn')?.addEventListener('click', openCustomerModal);
  document.getElementById('addCustomerBtn')?.addEventListener('click', openCustomerModal);

  const customerForm = document.getElementById('customerForm');
  if (customerForm) {
    customerForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const customerName = document.getElementById('customerName').value.trim();
      const phone = document.getElementById('customerPhone').value.trim();
      const email = document.getElementById('customerEmail').value.trim();
      const address = document.getElementById('customerAddress').value.trim();

      if (!customerName) {
        showNotification('Customer name is required.', 'error');
        return;
      }

      const data = {
        customer_name: customerName,
        // Store empty optional fields as null so UNIQUE columns do not collide on empty strings.
        phone: phone || null,
        email: email || null,
        address: address || null
      };

      try {
        const response = await apiCall('/customers', 'POST', data);
        if (response) {
          showNotification('Customer added', 'success');
          document.getElementById('customerModal').classList.remove('active');
          await loadCustomers();
        }
      } catch (err) {
        showNotification(`Error: ${err.message}`, 'error');
        showErrorModal(err.message || 'Could not add customer.', 'Customer action failed');
      }
    });
  }

  const customersTableBody = document.getElementById('customersTableBody');
  if (customersTableBody) {
    customersTableBody.addEventListener('click', async (event) => {
      const button = event.target.closest('.delete-customer-btn');
      if (!button) return;

      const customerId = Number(button.dataset.customerId);
      if (!Number.isInteger(customerId) || customerId <= 0) return;

      const targetCustomer = state.customers.find((c) => Number(c.id) === customerId);
      const customerName = targetCustomer?.customer_name || 'this customer';

      const confirmed = await showConfirmModal(
        `Delete ${customerName}? This action cannot be undone.`,
        'Delete customer'
      );
      if (!confirmed) return;

      try {
        const response = await apiCall(`/customers/${customerId}`, 'DELETE');
        if (response) {
          showNotification('Customer deleted', 'success');
          await loadCustomers();
        }
      } catch (err) {
        showNotification(`Error: ${err.message}`, 'error');
        showErrorModal(err.message || 'Could not delete customer.', 'Customer action failed');
      }
    });
  }
}
