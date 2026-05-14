import { apiCall } from './api.js';
import { loadCustomers } from './customers.js';
import { state } from './state.js';
import { showConfirmModal, showErrorModal, showNotification, showPromptModal } from './ui.js';
import { showReceipt } from './receipt.js';

let posSearchQuery = '';
let selectedCategory = 'All';

// Validation helpers
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(String(email || '').trim());
}

function validatePhoneNumber(phone) {
  // Remove spaces and dashes
  const cleaned = String(phone || '').replace(/\D/g, '');
  // Must be 10 digits (for Ghana: 0XXXXXXXXX)
  return cleaned.length >= 10;
}

function normalizePhoneNumber(phone) {
  // Convert 0XXXXXXXXX to 233XXXXXXXXX for Ghana numbers
  let cleaned = String(phone || '').replace(/\D/g, '');
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    cleaned = '233' + cleaned.substring(1);
  }
  return cleaned;
}

function getPaystackErrorMessage(error) {
  // Map common Paystack error messages to user-friendly messages
  const errorStr = String(error || '').toLowerCase();
  
  if (errorStr.includes('payer has reached') || errorStr.includes('limit')) {
    return `Transaction limit reached: The phone account has exceeded daily or monthly transaction limits. Please:\n• Try again tomorrow if it's a daily limit\n• Contact your mobile provider (MTN/Telecel/AirtelTigo) to verify/upgrade your account\n• Use card payment instead`;
  }
  
  if (errorStr.includes('insufficient') || errorStr.includes('balance')) {
    return `Insufficient balance: The phone account does not have enough credit for this transaction. Please add credit and try again.`;
  }
  
  if (errorStr.includes('invalid') || errorStr.includes('malformed')) {
    return `Invalid phone number format: Ensure the phone number is correct (e.g., 0541234567 or 233541234567).`;
  }
  
  if (errorStr.includes('timeout') || errorStr.includes('network')) {
    return `Network error: Please check your internet connection and try again.`;
  }
  
  if (errorStr.includes('declined') || errorStr.includes('failed')) {
    return `Payment declined: This transaction was declined by the network provider. Please try again or use a different payment method.`;
  }
  
  if (errorStr.includes('not') || errorStr.includes('active')) {
    return `Account issue: The mobile money account may be inactive or disabled. Please contact your mobile provider.`;
  }
  
  // Return original error if no match
  return error;
}

function setPaymentStatus(status, message, reference = '') {
  const statusEl = document.getElementById('paymentStatus');
  if (!statusEl) return;

  if (!status || !message) {
    statusEl.style.display = 'none';
    statusEl.className = 'payment-status';
    statusEl.innerHTML = '';
    return;
  }

  const safeStatus = String(status || 'info').toLowerCase();
  const safeMessage = String(message || '').trim();
  const referenceText = String(reference || '').trim();

  statusEl.style.display = 'block';
  statusEl.className = `payment-status is-${safeStatus}`;
  statusEl.innerHTML = `
    <strong>${safeStatus.toUpperCase()}</strong>
    <p>${safeMessage}</p>
    ${referenceText ? `<small>Reference: ${referenceText}</small>` : ''}
  `;
}


export function addToCart(product) {
  const existingItem = state.cart.find((item) => item.product_id === product.id);

  if (existingItem) {
    existingItem.quantity += 1;
    existingItem.total_price = existingItem.quantity * existingItem.unit_price;
  } else {
    state.cart.push({
      product_id: product.id,
      product_name: product.product_name,
      unit_price: product.price,
      quantity: 1,
      total_price: product.price
    });
  }

  updateCartDisplay();
  showNotification(`${product.product_name} added to cart`, 'success');
}

export function updateQuantity(index, quantity) {
  const qty = parseInt(quantity, 10) || 1;
  if (qty > 0 && state.cart[index]) {
    state.cart[index].quantity = qty;
    state.cart[index].total_price = qty * state.cart[index].unit_price;
    updateCartDisplay();
  }
}

export function removeFromCart(index) {
  state.cart.splice(index, 1);
  updateCartDisplay();
}

function getVisibleProducts() {
  const query = posSearchQuery.trim().toLowerCase();
  return state.products.filter((product) => {
    const matchesCategory = selectedCategory === 'All' || (product.category || 'Uncategorized') === selectedCategory;
    if (!matchesCategory) return false;
    if (!query) return true;

    return (
      product.product_name.toLowerCase().includes(query) ||
      (product.category || '').toLowerCase().includes(query) ||
      (product.barcode || '').toLowerCase().includes(query)
    );
  });
}

function renderCategoryChips() {
  const chipsContainer = document.getElementById('posCategoryChips');
  if (!chipsContainer) return;

  const categories = ['All', ...new Set(state.products.map((p) => p.category || 'Uncategorized'))];
  chipsContainer.innerHTML = categories
    .map(
      (category) =>
        `<button type="button" class="pos-chip ${category === selectedCategory ? 'active' : ''}" data-category="${category}">${category}</button>`
    )
    .join('');

  chipsContainer.querySelectorAll('.pos-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      selectedCategory = chip.dataset.category || 'All';
      renderCategoryChips();
      renderProductsGrid();
    });
  });
}

function renderProductsGrid() {
  const grid = document.getElementById('posProductsGrid');
  if (!grid) return;

  const products = getVisibleProducts();
  if (products.length === 0) {
    grid.innerHTML = '<div class="pos-products-empty">No matching products found.</div>';
    return;
  }

  grid.innerHTML = products
    .map(
      (product) => `
      <article class="pos-product-card">
        <div class="pos-product-top">
          <h3>${product.product_name}</h3>
          <span class="pos-product-category">${product.category || 'Uncategorized'}</span>
        </div>
        <div class="pos-product-meta">
          <span class="pos-product-price">GH₵${Number(product.price).toFixed(2)}</span>
          <span class="pos-product-stock">${product.quantity} in stock</span>
        </div>
        <button type="button" class="btn btn-primary pos-add-btn" data-product-id="${product.id}">Add to cart</button>
      </article>
    `
    )
    .join('');

  grid.querySelectorAll('.pos-add-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const productId = Number(btn.dataset.productId);
      const product = state.products.find((p) => p.id === productId);
      if (!product) return;
      addToCart(product);
    });
  });
}

export function syncPosProducts(products = state.products) {
  state.products = products;
  renderCategoryChips();
  renderProductsGrid();
}

function resetCheckoutFields() {
  document.getElementById('amountPaid').value = '';
  document.getElementById('discountInput').value = '';
  document.getElementById('customerSelect').value = '';
  document.getElementById('changeAmount').textContent = 'GH₵0.00';
  setPaymentStatus('', '');
}

function updateChangeDisplay() {
  const checkoutTotalEl = document.getElementById('checkoutTotal');
  const amountPaidEl = document.getElementById('amountPaid');
  const changeAmountEl = document.getElementById('changeAmount');

  if (!checkoutTotalEl || !amountPaidEl || !changeAmountEl) return;

  const total = parseFloat(checkoutTotalEl.textContent.replace(/[^0-9.-]/g, '')) || 0;
  const amountPaidValue = parseFloat(amountPaidEl.value);

  if (!Number.isFinite(amountPaidValue)) {
    changeAmountEl.textContent = 'GH₵0.00';
    return;
  }

  const change = amountPaidValue - total;
  changeAmountEl.textContent = change >= 0 ? `GH₵${change.toFixed(2)}` : `-GH₵${Math.abs(change).toFixed(2)}`;
}

function updateCartDisplay() {
  const cartList = document.getElementById('posCartItems');
  const emptyMessage = document.getElementById('emptyCartMessage');

  if (!cartList || !emptyMessage) return;

  if (state.cart.length === 0) {
    cartList.innerHTML = '';
    emptyMessage.style.display = 'block';
  } else {
    emptyMessage.style.display = 'none';
    cartList.innerHTML = state.cart
      .map(
        (item, index) => `
        <div class="pos-cart-item">
          <div class="pos-cart-item-info">
            <strong>${item.product_name}</strong>
            <span>GH₵${item.unit_price.toFixed(2)} each</span>
          </div>
          <div class="pos-cart-item-controls">
            <input type="number" value="${item.quantity}" min="1" data-qty-index="${index}" class="pos-qty-input">
            <span class="pos-cart-line-total">GH₵${(item.quantity * item.unit_price).toFixed(2)}</span>
            <button type="button" data-remove-index="${index}" class="btn btn-outline pos-remove-btn">Remove</button>
          </div>
        </div>
      `
      )
      .join('');

    cartList.querySelectorAll('[data-qty-index]').forEach((input) => {
      input.addEventListener('change', (event) => {
        const index = Number(event.target.dataset.qtyIndex);
        updateQuantity(index, event.target.value);
      });
    });

    cartList.querySelectorAll('[data-remove-index]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.removeIndex);
        removeFromCart(index);
      });
    });
  }

  updateCartSummary();
}

export function updateCartSummary() {
  const subtotal = state.cart.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const tax = subtotal * 0.15;
  const discount = parseFloat(document.getElementById('discountInput').value) || 0;
  const total = subtotal + tax - discount;

  document.getElementById('subtotal').textContent = `GH₵${subtotal.toFixed(2)}`;
  document.getElementById('taxAmount').textContent = `GH₵${tax.toFixed(2)}`;
  document.getElementById('totalAmount').textContent = `GH₵${total.toFixed(2)}`;

  document.getElementById('itemCount').textContent = state.cart.length;
  document.getElementById('checkoutSubtotal').textContent = `GH₵${subtotal.toFixed(2)}`;
  document.getElementById('checkoutTax').textContent = `GH₵${tax.toFixed(2)}`;
  document.getElementById('checkoutTotal').textContent = `GH₵${total.toFixed(2)}`;
  updateChangeDisplay();
}

async function processCashPayment(customerId) {
  const subtotal = state.cart.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const discount = parseFloat(document.getElementById('discountInput').value) || 0;
  const paymentMethod = document.getElementById('paymentMethod').value;
  const amountPaidInput = document.getElementById('amountPaid');
  const total = subtotal + subtotal * 0.15 - discount;

  const enteredAmount = parseFloat(amountPaidInput?.value || '');
  const hasEnteredAmount = Number.isFinite(enteredAmount);
  const amountPaid = hasEnteredAmount ? enteredAmount : total;

  if (!hasEnteredAmount && amountPaidInput) {
    amountPaidInput.value = total.toFixed(2);
    document.getElementById('changeAmount').textContent = 'GH₵0.00';
  }

  if (amountPaid < total) {
    showNotification(`Insufficient cash. Required: GH₵${total.toFixed(2)}`, 'error');
    return;
  }

  const response = await apiCall('/sales', 'POST', {
    items: state.cart,
    customer_id: customerId,
    payment_method: paymentMethod,
    discount_amount: discount,
    notes: ''
  });

  if (response && response.sale_id) {
    setPaymentStatus('success', 'Cash payment completed successfully.', response.sale_id);
    showNotification('Payment completed successfully', 'success');
    showReceipt(response, state.cart, discount);
    state.cart = [];
    updateCartDisplay();
    resetCheckoutFields();
    await loadCustomers();
  }
}

async function processPaystackPayment(email, customerId, paymentMethod) {
  // Validate email format
  if (!email || !isValidEmail(email)) {
    throw new Error('Invalid email address. Please enter a valid email (e.g., user@example.com)');
  }

  if (!state.paystackConfigured || !state.paystackPublicKey) {
    throw new Error('Paystack is not configured. Add valid PAYSTACK_PUBLIC_KEY and PAYSTACK_SECRET_KEY in .env.');
  }

  if (!window.PaystackPop || typeof window.PaystackPop.setup !== 'function') {
    throw new Error('Paystack checkout library failed to load. Refresh and try again.');
  }

  const subtotal = state.cart.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const discount = parseFloat(document.getElementById('discountInput').value) || 0;
  const total = subtotal + subtotal * 0.15 - discount;
  const totalInKobo = Math.round(total * 100);

  if (!Number.isFinite(totalInKobo) || totalInKobo <= 0) {
    throw new Error('Calculated payment amount is invalid. Please review cart totals and try again.');
  }

  const saleResponse = await apiCall('/sales', 'POST', {
    items: state.cart,
    customer_id: customerId,
    payment_method: paymentMethod,
    discount_amount: discount,
    notes: 'Pending Paystack verification'
  });

  if (!saleResponse || !saleResponse.sale_db_id) {
    throw new Error('Failed to create sale');
  }

  const paystackPayload = {
    email,
    amount: total,
    sale_id: saleResponse.sale_db_id,
    payment_method: paymentMethod
  };

  // Add phone for mobile money
  if (paymentMethod === 'mobile_money' && state.mobileMoneyPhone) {
    paystackPayload.phone = state.mobileMoneyPhone;
  }

  const paystackResponse = await apiCall('/payments/paystack/initialize', 'POST', paystackPayload);

  if (!paystackResponse?.status) {
    const errorMsg = paystackResponse?.error || 'Failed to initialize payment with Paystack';
    const friendlyMessage = getPaystackErrorMessage(errorMsg);
    throw new Error(friendlyMessage);
  }

  setPaymentStatus('pending', 'Payment initialized. Complete authorization in Paystack.', paystackResponse.reference);

  let paymentCompleted = false;
  let verificationTimeout = null;

  const pollForVerification = async (reference, maxAttempts = 60) => {
    // Poll for mobile money OTP completion (up to 60 seconds for OTP entry time)
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (paymentCompleted) return;
      
      try {
        const verifyResponse = await apiCall(`/payments/paystack/verify/${reference}`, 'GET');
        
        // Check for OTP pending status
        if (verifyResponse?.data?.status === 'otp_pending' || /otp/i.test(verifyResponse?.message)) {
          setPaymentStatus('pending', 'OTP sent to your phone. Please complete the authorization.', reference);
          // Continue polling
          await new Promise(resolve => setTimeout(resolve, 2000));
          continue;
        }
        
        // Check for success
        if (verifyResponse?.status) {
          paymentCompleted = true;
          setPaymentStatus('success', 'Payment verified successfully.', reference);
          showNotification('Payment verified successfully', 'success');
          showReceipt(saleResponse, state.cart, discount);
          state.cart = [];
          updateCartDisplay();
          resetCheckoutFields();
          await loadCustomers();
          return;
        }
      } catch (err) {
        // Continue polling on error (might be network issue)
        console.log('Verification attempt failed, retrying...', err.message);
      }
      
      // Wait before next attempt
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    // Timeout after max attempts
    if (!paymentCompleted) {
      setPaymentStatus('failed', 'OTP confirmation timed out. Please try again.', reference);
      showNotification('OTP confirmation timed out. Please try again.', 'error');
    }
  };

  const verifyAndFinalizePayment = async (reference, fromClose = false) => {
    try {
      const verifyResponse = await apiCall(`/payments/paystack/verify/${reference}`, 'GET');
      if (verifyResponse?.status) {
        paymentCompleted = true;
        clearTimeout(verificationTimeout);
        setPaymentStatus('success', 'Payment verified successfully.', reference);
        showNotification('Payment verified successfully', 'success');
        showReceipt(saleResponse, state.cart, discount);
        state.cart = [];
        updateCartDisplay();
        resetCheckoutFields();
        await loadCustomers();
        return;
      }

      const message = verifyResponse?.message || 'Payment verification failed. Please contact support.';
      const friendlyMessage = getPaystackErrorMessage(message);
      setPaymentStatus('failed', friendlyMessage, reference);
      showNotification(friendlyMessage, 'error');
      showErrorModal(friendlyMessage, 'Payment not completed');
    } catch (err) {
      const message = err?.message || 'Payment verification failed. Please contact support.';
      const friendlyMessage = getPaystackErrorMessage(message);
      const isPending = /pending|authorization|authorisation|otp/i.test(message);
      setPaymentStatus(isPending ? 'pending' : 'failed', friendlyMessage, reference);
      showNotification(friendlyMessage, isPending ? 'info' : 'error');
      if (!fromClose || !isPending) {
        showErrorModal(friendlyMessage, 'Payment not completed');
      }
    }
  };

  const paystackConfig = {
    key: state.paystackPublicKey,
    email,
    amount: totalInKobo,
    ref: paystackResponse.reference,
    currency: 'GHS',
    channels: paymentMethod === 'mobile_money' ? ['mobile_money'] : ['card'],
    onClose() {
      showNotification('Payment window closed', 'info');
      if (!paymentCompleted) {
        setPaymentStatus('pending', 'Payment window closed. Waiting for OTP verification...', paystackResponse.reference);
        // For mobile money, continue polling after window closes
        if (paymentMethod === 'mobile_money') {
          pollForVerification(paystackResponse.reference);
        } else {
          verifyAndFinalizePayment(paystackResponse.reference, true);
        }
      }
    },
    async onSuccess(response) {
      // For mobile money, use polling instead of immediate verification
      if (paymentMethod === 'mobile_money') {
        setPaymentStatus('pending', 'OTP sent to your phone. Waiting for authorization...', response.reference);
        pollForVerification(response.reference);
      } else {
        await verifyAndFinalizePayment(response.reference, false);
      }
    }
  };

  // Add phone to config for mobile money
  if (paymentMethod === 'mobile_money' && state.mobileMoneyPhone) {
    paystackConfig.phone = state.mobileMoneyPhone;
  }

  const handler = window.PaystackPop.setup(paystackConfig);
  
  // Use openIframe() for both card and mobile money
  // Key difference: mobile money uses polling for OTP completion
  handler.openIframe();
}

export function initSalesHandlers() {
  if (state.currentUser.role === 'admin') return;

  syncPosProducts(state.products);

  const productSearch = document.getElementById('posProductSearch');
  if (productSearch) {
    productSearch.addEventListener('input', (e) => {
      posSearchQuery = e.target.value || '';
      renderProductsGrid();
    });
  }

  const barcodeInput = document.getElementById('barcodeInput');
  if (barcodeInput) {
    barcodeInput.addEventListener('keypress', async (e) => {
      if (e.key !== 'Enter') return;

      const query = e.target.value;
      if (query.length < 2) return;

      const products = await apiCall(`/products/search/${query}`);
      if (products && products.length > 0) {
        addToCart(products[0]);
        if (productSearch && !productSearch.value) {
          productSearch.value = products[0].product_name;
          posSearchQuery = products[0].product_name;
          renderProductsGrid();
        }
        e.target.value = '';
      } else {
        showNotification('Product not found', 'error');
      }
    });
  }

  document.getElementById('clearCartBtn')?.addEventListener('click', () => {
    showConfirmModal('Clear all items from cart?', 'Clear cart').then((confirmed) => {
      if (!confirmed) return;
      state.cart = [];
      updateCartDisplay();
      showNotification('Cart cleared', 'info');
    });
  });

  const discountInput = document.getElementById('discountInput');
  if (discountInput) {
    discountInput.addEventListener('input', updateCartSummary);
    discountInput.addEventListener('change', updateCartSummary);
  }

  const amountPaid = document.getElementById('amountPaid');
  if (amountPaid) {
    amountPaid.addEventListener('input', updateChangeDisplay);
    amountPaid.addEventListener('change', updateChangeDisplay);
  }

  document.getElementById('completePaymentBtn')?.addEventListener('click', async () => {
    if (state.cart.length === 0) {
      showNotification('Cart is empty', 'error');
      return;
    }

    const paymentMethod = document.getElementById('paymentMethod').value;
    const customerId = document.getElementById('customerSelect').value || null;

    if ((paymentMethod === 'card' || paymentMethod === 'mobile_money') && !state.paystackConfigured) {
      const message = 'Paystack is not configured. Update PAYSTACK_PUBLIC_KEY and PAYSTACK_SECRET_KEY in .env, then restart the server.';
      showNotification(message, 'error');
      showErrorModal(message, 'Payment setup required');
      return;
    }

    try {
      if (paymentMethod === 'card' || paymentMethod === 'mobile_money') {
        const selectedCustomer = state.customers.find((customer) => String(customer.id) === String(customerId));
        const initialEmail = customerId && selectedCustomer?.email ? selectedCustomer.email : '';

        // Email validation loop
        let validEmail = '';
        let emailAttempts = 0;
        while (!validEmail && emailAttempts < 3) {
          const email = await showPromptModal({
            title: 'Payment Email',
            message: emailAttempts === 0 ? 'Enter email for payment receipt' : 'Please enter a valid email address',
            mode: 'input',
            placeholder: 'name@example.com',
            initialValue: initialEmail && emailAttempts === 0 ? initialEmail : '',
            inputType: 'email',
            confirmText: 'Continue'
          });

          if (!email) {
            showNotification('Email is required for card/mobile money payments', 'error');
            return;
          }

          if (isValidEmail(email)) {
            validEmail = email;
          } else {
            emailAttempts++;
            if (emailAttempts < 3) {
              showNotification('Invalid email format. Please try again.', 'error');
            }
          }
        }

        if (!validEmail) {
          showNotification('Email validation failed after 3 attempts. Please try again.', 'error');
          return;
        }

        // Mobile money phone validation
        if (paymentMethod === 'mobile_money') {
          let validPhone = '';
          let phoneAttempts = 0;
          while (!validPhone && phoneAttempts < 3) {
            const phone = await showPromptModal({
              title: 'Mobile Money Phone Number',
              message: phoneAttempts === 0 
                ? 'Enter your phone number (e.g., 0541234567 or 233541234567)' 
                : 'Please enter a valid Ghana phone number',
              mode: 'input',
              placeholder: '0541234567',
              initialValue: '',
              inputType: 'tel',
              confirmText: 'Continue'
            });

            if (!phone) {
              showNotification('Phone number is required for mobile money payments', 'error');
              return;
            }

            if (validatePhoneNumber(phone)) {
              validPhone = normalizePhoneNumber(phone);
            } else {
              phoneAttempts++;
              if (phoneAttempts < 3) {
                showNotification('Invalid phone number. Must be 10 digits (e.g., 0541234567).', 'error');
              }
            }
          }

          if (!validPhone) {
            showNotification('Phone validation failed after 3 attempts. Please try again.', 'error');
            return;
          }

          // Store phone in session for Paystack request
          state.mobileMoneyPhone = validPhone;
        }

        await processPaystackPayment(validEmail, customerId, paymentMethod);
      } else {
        await processCashPayment(customerId);
      }
    } catch (err) {
      const message = err.message || 'Unable to complete payment at the moment.';
      const friendlyMessage = getPaystackErrorMessage(message);
      setPaymentStatus('failed', friendlyMessage);
      showNotification(`Payment error: ${friendlyMessage}`, 'error');
      showErrorModal(friendlyMessage, 'Payment failed');
    }
  });

  updateCartDisplay();
}
