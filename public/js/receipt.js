import { state } from './state.js';

export function showReceipt(saleData, cartItems, discount) {
  const subtotal = cartItems.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const tax = subtotal * 0.15;
  const total = subtotal + tax - discount;

  const receiptHTML = `
    <div class="receipt-header">
      <div style="font-size: 16px; font-weight: 700;">ESSENTIALS STORE</div>
      <div style="font-size: 12px; margin-top: 4px;">Professional Point of Sale</div>
    </div>
    <div>
      <div style="text-align: left; margin-top: 12px; font-size: 11px;">
        <div>Sale ID: ${saleData.sale_id}</div>
        <div>Date: ${new Date().toLocaleString()}</div>
        <div>Cashier: ${state.currentUser.username || 'N/A'}</div>
      </div>
    </div>
    <div class="receipt-items">
      ${cartItems
        .map(
          (item) => `
          <div class="receipt-item">
            <span>${item.product_name}</span>
            <span>${item.quantity} x GH₵${item.unit_price.toFixed(2)}</span>
            <span>GH₵${(item.quantity * item.unit_price).toFixed(2)}</span>
          </div>
        `
        )
        .join('')}
    </div>
    <div class="receipt-totals">
      <div class="receipt-total-row"><span>Subtotal:</span><span>GH₵${subtotal.toFixed(2)}</span></div>
      <div class="receipt-total-row"><span>Tax (15%):</span><span>GH₵${tax.toFixed(2)}</span></div>
      ${
        discount > 0
          ? `<div class="receipt-total-row"><span>Discount:</span><span>-GH₵${discount.toFixed(2)}</span></div>`
          : ''
      }
      <div class="receipt-total-row" style="border-top: 1px dashed var(--border-color); padding-top: 8px; margin-top: 8px;">
        <span>TOTAL:</span><span>GH₵${total.toFixed(2)}</span>
      </div>
    </div>
    <div class="receipt-footer">
      <div>Thank you for your purchase!</div>
      <div style="margin-top: 8px;">Please keep your receipt</div>
      <div style="margin-top: 8px; font-size: 10px;">Powered by EaziPay</div>
    </div>
  `;

  const receiptContent = document.getElementById('receiptContent');
  if (receiptContent) receiptContent.innerHTML = receiptHTML;
  document.getElementById('receiptModal')?.classList.add('active');
}

export function initReceiptHandlers() {
  const printReceiptBtn = document.getElementById('printReceiptBtn');
  if (printReceiptBtn) {
    printReceiptBtn.addEventListener('click', () => window.print());
  }
}
