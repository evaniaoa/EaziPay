import { state } from './state.js';
import { showErrorModal, showNotification } from './ui.js';

export const API_BASE = window.POS_API_BASE || `${window.location.origin}/api`;

let unauthorizedHandler = () => {};

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

export async function apiCall(endpoint, method = 'GET', body = null) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  const options = {
    method,
    signal: controller.signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.authToken}`
    }
  };

  if (body) options.body = JSON.stringify(body);

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, options);
    const data = await response.json().catch(() => ({}));

    if (!response.ok && response.status === 401) {
      unauthorizedHandler();
      return null;
    }

    // Allow 202 Accepted for async operations like OTP pending
    if (!response.ok && response.status !== 202) {
      const fallback = `Request failed (${response.status}) on ${endpoint}.`;
      const message = data.error || data.message || fallback;
      showNotification(message, 'error');
      if (response.status >= 500) {
        showErrorModal(message, 'Server error');
      }
      throw new Error(message);
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      const message = 'Request timed out. Check your connection and try again.';
      showNotification(message, 'error');
      showErrorModal(message, 'Network timeout');
      throw new Error(message);
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadPaystackConfig() {
  try {
    const response = await fetch(`${API_BASE}/payments/paystack/config`);
    const data = await response.json().catch(() => ({}));
    return {
      publicKey: data.publicKey || '',
      configured: Boolean(data.configured),
      message: data.message || ''
    };
  } catch {
    return {
      publicKey: '',
      configured: false,
      message: 'Unable to fetch Paystack configuration'
    };
  }
}
