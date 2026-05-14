import { apiCall } from './api.js';
import { showErrorModal, showNotification } from './ui.js';

let lastChartPayload = null;
let allTransactionsPayload = [];

function formatPaymentMethod(method) {
  if (!method) return 'N/A';

  const labelMap = {
    cash: 'Cash',
    card: 'Card',
    mobile_money: 'Mobile Money'
  };

  return labelMap[method] || method;
}

function getLocalDateKey(dateValue) {
  const date = new Date(dateValue);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getSaleNetTotal(sale) {
  if (sale.final_amount !== undefined && sale.final_amount !== null) {
    return Number(sale.final_amount) || 0;
  }

  const subtotal = Number(sale.total_amount || 0);
  const tax = Number(sale.tax_amount || 0);
  const discount = Number(sale.discount_amount || 0);
  return subtotal + tax - discount;
}

function getLast7DaysBuckets() {
  const buckets = [];
  const now = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = getLocalDateKey(d);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    buckets.push({ key, label, total: 0 });
  }
  return buckets;
}

function formatTransactionDate(dateValue) {
  return new Date(dateValue).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function printTransactionsReport() {
  if (!allTransactionsPayload.length) {
    showNotification('No transactions available to print.', 'info');
    return;
  }

  const totalRevenue = allTransactionsPayload.reduce((sum, sale) => sum + getSaleNetTotal(sale), 0);
  const rows = allTransactionsPayload
    .map(
      (sale) => `
        <tr>
          <td>${formatTransactionDate(sale.created_at)}</td>
          <td>GH₵${getSaleNetTotal(sale).toFixed(2)}</td>
          <td>${formatPaymentMethod(sale.payment_method)}</td>
          <td>${sale.username || 'N/A'}</td>
        </tr>
      `
    )
    .join('');

  const printWindow = window.open('', '_blank', 'width=980,height=780');
  if (!printWindow) {
    showNotification('Unable to open print window. Allow pop-ups and try again.', 'error');
    return;
  }

  const now = formatTransactionDate(new Date().toISOString());
  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Essentials Store - All Transactions</title>
        <style>
          body { font-family: "Segoe UI", Tahoma, sans-serif; margin: 24px; color: #0f172a; }
          h1 { margin: 0 0 8px; font-size: 22px; }
          p { margin: 0 0 10px; color: #475569; }
          .summary { margin: 12px 0 18px; font-weight: 600; color: #1e3a8a; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 13px; }
          th { background: #f1f5f9; }
        </style>
      </head>
      <body>
        <h1>Essentials Store - All Transactions</h1>
        <p>Powered by EaziPay</p>
        <p>Generated: ${now}</p>
        <p class="summary">Transactions: ${allTransactionsPayload.length} | Total Revenue: GH₵${totalRevenue.toFixed(2)}</p>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Total</th>
              <th>Payment Method</th>
              <th>Cashier</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

function bindReportsActions() {
  const printButton = document.getElementById('printTransactionsBtn');
  if (!printButton || printButton.dataset.bound === '1') return;

  printButton.dataset.bound = '1';
  printButton.addEventListener('click', printTransactionsReport);
}

function renderSalesTrendChart(salesRows) {
  const canvas = document.getElementById('salesTrendChart');
  if (!canvas) return;

  const wrapper = canvas.parentElement;
  const width = Math.max(320, Math.floor(wrapper.clientWidth));
  const height = Math.max(180, Math.floor(wrapper.clientHeight));
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const buckets = getLast7DaysBuckets();
  const map = new Map(buckets.map((b) => [b.key, b]));
  salesRows.forEach((sale) => {
    const key = getLocalDateKey(sale.created_at);
    const bucket = map.get(key);
    if (bucket) bucket.total += getSaleNetTotal(sale);
  });

  const values = buckets.map((b) => b.total);
  const maxValue = Math.max(...values, 1);
  const left = 44;
  const right = 14;
  const top = 16;
  const bottom = 28;
  const plotW = width - left - right;
  const plotH = height - top - bottom;

  ctx.strokeStyle = '#d7e1ef';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = top + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width - right, y);
    ctx.stroke();
  }

  const points = buckets.map((b, i) => {
    const x = left + (plotW * i) / (buckets.length - 1);
    const y = top + plotH - (b.total / maxValue) * plotH;
    return { x, y, label: b.label, value: b.total };
  });

  const area = ctx.createLinearGradient(0, top, 0, top + plotH);
  area.addColorStop(0, 'rgba(31, 90, 166, 0.26)');
  area.addColorStop(1, 'rgba(31, 90, 166, 0.04)');

  ctx.beginPath();
  ctx.moveTo(points[0].x, top + plotH);
  points.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(points[points.length - 1].x, top + plotH);
  ctx.closePath();
  ctx.fillStyle = area;
  ctx.fill();

  ctx.beginPath();
  points.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#1f5aa6';
  ctx.stroke();

  points.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = '#1f5aa6';
    ctx.fill();

    ctx.fillStyle = '#4c607a';
    ctx.font = '12px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x, height - 8);
  });

  ctx.fillStyle = '#4c607a';
  ctx.font = '11px Segoe UI';
  ctx.textAlign = 'left';
  ctx.fillText(`Peak: GH₵${maxValue.toFixed(2)}`, left, 12);
}

function setupChartResize() {
  if (window.__salesChartResizeBound) return;
  window.__salesChartResizeBound = true;
  window.addEventListener('resize', () => {
    if (lastChartPayload) renderSalesTrendChart(lastChartPayload);
  });
}

export async function loadReports() {
  try {
    bindReportsActions();

    const [dailySales, topProducts, lowStock, allSales] = await Promise.all([
      apiCall('/reports/daily-sales'),
      apiCall('/reports/product-sales'),
      apiCall('/reports/inventory'),
      apiCall('/sales')
    ]);

    if (dailySales) {
      document.getElementById('dailySalesAmount').textContent = `GH₵${(dailySales.total_sales || 0).toFixed(2)}`;
      document.getElementById('dailySalesCount').textContent = dailySales.transaction_count || 0;
    }

    if (topProducts) {
      document.getElementById('topProductsReport').innerHTML = topProducts
        .slice(0, 5)
        .map(
          (p) => `
          <div class="report-item">
            <span>${p.product_name}</span>
            <span>GH₵${p.total_revenue.toFixed(2)}</span>
          </div>
        `
        )
        .join('');
    }

    if (lowStock) {
      document.getElementById('lowStockReport').innerHTML = lowStock
        .slice(0, 5)
        .map(
          (item) => `
          <div class="report-item">
            <span>${item.product_name}</span>
            <span style="color: var(--danger);">${item.quantity_in_stock} left</span>
          </div>
        `
        )
        .join('');
    }

    if (allSales) {
      allTransactionsPayload = allSales;

      document.getElementById('allTransactionsBody').innerHTML = allSales
        .map(
          (sale) => `
          <tr>
            <td>${formatTransactionDate(sale.created_at)}</td>
            <td>GH₵${getSaleNetTotal(sale).toFixed(2)}</td>
            <td>${formatPaymentMethod(sale.payment_method)}</td>
            <td>${sale.username || 'N/A'}</td>
          </tr>
        `
        )
        .join('');

      lastChartPayload = allSales;
      renderSalesTrendChart(allSales);
      setupChartResize();
    }
  } catch {
    showNotification('Error loading reports', 'error');
    showErrorModal('Failed to load report analytics. Please try again shortly.', 'Reports unavailable');
  }
}
