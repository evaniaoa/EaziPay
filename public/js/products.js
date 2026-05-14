import { apiCall } from './api.js';
import { syncPosProducts } from './sales.js';
import { state } from './state.js';
import { showConfirmModal, showErrorModal, showNotification } from './ui.js';

const debounce = (fn, delay = 180) => {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

export async function loadProducts() {
  const productsData = await apiCall('/products');
  if (productsData) {
    state.products = productsData;
    syncPosProducts(state.products);
    displayProducts(state.products);
  }
}

export function displayProducts(productsToDisplay) {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  grid.innerHTML = productsToDisplay
    .map(
      (product) => `
      <div class="product-card">
        <div class="product-header">
          <div class="product-name">${product.product_name}</div>
          <div class="product-category">${product.category || 'Uncategorized'}</div>
        </div>
        <div class="product-details">
          <div class="product-price">GH₵${product.price.toFixed(2)}</div>
          <div class="product-stock">${product.quantity} in stock</div>
        </div>
        <div class="product-actions">
          <button onclick="editProduct(${product.id})" class="btn btn-secondary">Edit</button>
          <button onclick="addToCart(${JSON.stringify(product).replace(/"/g, '&quot;')})" class="btn btn-primary">Add Cart</button>
          <button onclick="deleteProduct(${product.id})" class="btn btn-outline">Delete</button>
        </div>
      </div>
    `
    )
    .join('');
}

export async function deleteProduct(id) {
  try {
    const confirmed = await showConfirmModal('Delete this product?', 'Delete product');
    if (!confirmed) return;
    await apiCall(`/products/${id}`, 'DELETE');
    showNotification('Product deleted', 'success');
    await loadProducts();
  } catch (err) {
    showErrorModal(err.message || 'Could not delete product.', 'Delete failed');
  }
}

export function editProduct(id) {
  const product = state.products.find((p) => p.id === id);
  if (!product) return;

  document.getElementById('productId').value = product.id;
  document.getElementById('productName').value = product.product_name;
  document.getElementById('productCategory').value = product.category || '';
  document.getElementById('productPrice').value = product.price;
  document.getElementById('productCostPrice').value = product.cost_price || '';
  document.getElementById('productQuantity').value = product.quantity;
  document.getElementById('productBarcode').value = product.barcode || '';
  document.getElementById('productDescription').value = product.description || '';
  document.getElementById('productSupplier').value = product.supplier || '';
  document.getElementById('productModalTitle').textContent = 'Edit Product';
  document.getElementById('productModal').classList.add('active');
}

export function initProductsHandlers() {
  const productSearch = document.getElementById('productSearch');
  if (productSearch) {
    productSearch.addEventListener('input', debounce((e) => {
      const query = e.target.value.toLowerCase();
      const filtered = state.products.filter(
        (p) =>
          p.product_name.toLowerCase().includes(query) ||
          p.category?.toLowerCase().includes(query) ||
          p.barcode?.includes(query)
      );
      displayProducts(filtered);
    }, 160));
  }

  const addProductBtn = document.getElementById('addProductBtn');
  if (addProductBtn) {
    addProductBtn.addEventListener('click', () => {
      document.getElementById('productId').value = '';
      document.getElementById('productForm').reset();
      document.getElementById('productModalTitle').textContent = 'Add Product';
      document.getElementById('productModal').classList.add('active');
    });
  }

  const productForm = document.getElementById('productForm');
  if (productForm) {
    productForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const productId = document.getElementById('productId').value;
      const data = {
        product_name: document.getElementById('productName').value,
        category: document.getElementById('productCategory').value,
        price: parseFloat(document.getElementById('productPrice').value),
        cost_price: parseFloat(document.getElementById('productCostPrice').value),
        quantity: parseInt(document.getElementById('productQuantity').value, 10),
        barcode: document.getElementById('productBarcode').value,
        description: document.getElementById('productDescription').value,
        supplier: document.getElementById('productSupplier').value
      };

      try {
        const response = productId
          ? await apiCall(`/products/${productId}`, 'PUT', data)
          : await apiCall('/products', 'POST', data);

        if (response) {
          showNotification(productId ? 'Product updated' : 'Product added', 'success');
          document.getElementById('productModal').classList.remove('active');
          await loadProducts();
        }
      } catch (err) {
        showNotification(`Error: ${err.message}`, 'error');
        showErrorModal(err.message || 'Could not save product changes.', 'Product action failed');
      }
    });
  }
}
