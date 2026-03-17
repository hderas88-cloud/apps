import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Sale, Purchase, Settings } from '../types';

const formatCurrency = (amount: number, currency: string = 'USD') => {
  return new Intl.NumberFormat('es-US', {
    style: 'currency',
    currency: currency,
  }).format(amount);
};

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const generateSaleReceipt = (sale: Sale, settings: Settings, customerName?: string) => {
  const logoHtml = settings.logo 
    ? `<img src="${settings.logo}" style="width: 80px; height: 80px; object-fit: contain; margin-bottom: 10px;" />`
    : '';

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body {
            font-family: 'Courier New', monospace;
            max-width: 300px;
            margin: 0 auto;
            padding: 20px;
            font-size: 12px;
          }
          .header {
            text-align: center;
            margin-bottom: 20px;
            border-bottom: 1px dashed #000;
            padding-bottom: 15px;
          }
          .logo {
            margin-bottom: 10px;
          }
          .business-name {
            font-size: 18px;
            font-weight: bold;
            margin-bottom: 5px;
          }
          .business-info {
            font-size: 10px;
            color: #333;
          }
          .invoice-info {
            margin-bottom: 15px;
            font-size: 11px;
          }
          .items-header {
            display: flex;
            justify-content: space-between;
            border-bottom: 1px solid #000;
            padding-bottom: 5px;
            margin-bottom: 5px;
            font-weight: bold;
          }
          .item {
            display: flex;
            justify-content: space-between;
            margin-bottom: 5px;
          }
          .item-name {
            flex: 1;
          }
          .item-qty {
            width: 40px;
            text-align: center;
          }
          .item-price {
            width: 70px;
            text-align: right;
          }
          .totals {
            margin-top: 15px;
            border-top: 1px dashed #000;
            padding-top: 10px;
          }
          .total-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 5px;
          }
          .grand-total {
            font-size: 16px;
            font-weight: bold;
            border-top: 2px solid #000;
            padding-top: 10px;
            margin-top: 10px;
          }
          .footer {
            text-align: center;
            margin-top: 20px;
            border-top: 1px dashed #000;
            padding-top: 15px;
            font-size: 11px;
          }
          .thank-you {
            font-size: 14px;
            font-weight: bold;
            margin-bottom: 5px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">${logoHtml}</div>
          <div class="business-name">${settings.business_name}</div>
          <div class="business-info">
            ${settings.address ? `<div>${settings.address}</div>` : ''}
            ${settings.phone ? `<div>Tel: ${settings.phone}</div>` : ''}
            ${settings.email ? `<div>${settings.email}</div>` : ''}
          </div>
        </div>

        <div class="invoice-info">
          <div><strong>Ticket:</strong> ${sale.invoice_number}</div>
          <div><strong>Fecha:</strong> ${formatDate(sale.created_at)}</div>
          ${customerName ? `<div><strong>Cliente:</strong> ${customerName}</div>` : ''}
          <div><strong>Pago:</strong> ${sale.payment_method === 'cash' ? 'Efectivo' : sale.payment_method === 'card' ? 'Tarjeta' : 'Transferencia'}</div>
        </div>

        <div class="items">
          <div class="items-header">
            <span class="item-name">Producto</span>
            <span class="item-qty">Cant</span>
            <span class="item-price">Total</span>
          </div>
          ${sale.items.map(item => `
            <div class="item">
              <span class="item-name">${item.product_name}</span>
              <span class="item-qty">${item.quantity}</span>
              <span class="item-price">${formatCurrency(item.subtotal, settings.currency)}</span>
            </div>
          `).join('')}
        </div>

        <div class="totals">
          <div class="total-row">
            <span>Subtotal:</span>
            <span>${formatCurrency(sale.subtotal, settings.currency)}</span>
          </div>
          ${sale.tax_amount > 0 ? `
            <div class="total-row">
              <span>IVA (${sale.tax_rate}%):</span>
              <span>${formatCurrency(sale.tax_amount, settings.currency)}</span>
            </div>
          ` : ''}
          ${sale.discount > 0 ? `
            <div class="total-row">
              <span>Descuento:</span>
              <span>-${formatCurrency(sale.discount, settings.currency)}</span>
            </div>
          ` : ''}
          <div class="total-row grand-total">
            <span>TOTAL:</span>
            <span>${formatCurrency(sale.total, settings.currency)}</span>
          </div>
        </div>

        <div class="footer">
          <div class="thank-you">${settings.receipt_message || '¡Gracias por su compra!'}</div>
          <div>Conserve su ticket</div>
        </div>
      </body>
    </html>
  `;

  return html;
};

export const generatePurchaseReceipt = (purchase: Purchase, settings: Settings) => {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body {
            font-family: Arial, sans-serif;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #333;
            padding-bottom: 20px;
          }
          .title {
            font-size: 24px;
            font-weight: bold;
            color: #333;
          }
          .info-section {
            margin-bottom: 20px;
          }
          .info-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 5px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
          }
          th, td {
            border: 1px solid #ddd;
            padding: 10px;
            text-align: left;
          }
          th {
            background-color: #f5f5f5;
          }
          .total-section {
            text-align: right;
            font-size: 18px;
            font-weight: bold;
          }
          .status {
            display: inline-block;
            padding: 5px 10px;
            border-radius: 5px;
            font-weight: bold;
          }
          .status-paid {
            background-color: #d4edda;
            color: #155724;
          }
          .status-pending {
            background-color: #fff3cd;
            color: #856404;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">Orden de Compra</div>
          <div>${settings.business_name}</div>
        </div>

        <div class="info-section">
          <div class="info-row">
            <span><strong>Número:</strong> ${purchase.purchase_number}</span>
            <span class="status ${purchase.payment_status === 'paid' ? 'status-paid' : 'status-pending'}">
              ${purchase.payment_status === 'paid' ? 'PAGADO' : 'PENDIENTE'}
            </span>
          </div>
          <div class="info-row">
            <span><strong>Fecha:</strong> ${formatDate(purchase.created_at)}</span>
          </div>
          <div class="info-row">
            <span><strong>Proveedor:</strong> ${purchase.supplier_name}</span>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Costo Unit.</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${purchase.items.map(item => `
              <tr>
                <td>${item.product_name}</td>
                <td>${item.quantity}</td>
                <td>${formatCurrency(item.cost, settings.currency)}</td>
                <td>${formatCurrency(item.subtotal, settings.currency)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="total-section">
          <p>Total: ${formatCurrency(purchase.total, settings.currency)}</p>
        </div>

        ${purchase.notes ? `<p><strong>Notas:</strong> ${purchase.notes}</p>` : ''}
      </body>
    </html>
  `;

  return html;
};

export const printReceipt = async (html: string) => {
  try {
    await Print.printAsync({ html });
    return { success: true };
  } catch (error) {
    console.error('Error printing:', error);
    return { success: false, error };
  }
};

export const shareReceipt = async (html: string, filename: string) => {
  try {
    const { uri } = await Print.printToFileAsync({ html });
    
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Compartir ticket',
        UTI: 'com.adobe.pdf',
      });
      return { success: true };
    } else {
      return { success: false, error: 'Sharing not available' };
    }
  } catch (error) {
    console.error('Error sharing:', error);
    return { success: false, error };
  }
};

export const generateSalesReportPDF = async (
  sales: Sale[],
  settings: Settings,
  title: string,
  dateRange: { start: string; end: string }
) => {
  const totalSales = sales.reduce((sum, sale) => sum + sale.total, 0);
  const totalItems = sales.reduce((sum, sale) => sum + sale.items.reduce((s, i) => s + i.quantity, 0), 0);

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          .header { text-align: center; margin-bottom: 30px; }
          .title { font-size: 24px; font-weight: bold; }
          .subtitle { color: #666; margin-top: 5px; }
          .summary { display: flex; justify-content: space-around; margin-bottom: 30px; padding: 20px; background: #f5f5f5; border-radius: 8px; }
          .summary-item { text-align: center; }
          .summary-value { font-size: 24px; font-weight: bold; color: #333; }
          .summary-label { color: #666; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
          th { background-color: #333; color: white; }
          tr:nth-child(even) { background-color: #f9f9f9; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">${title}</div>
          <div class="subtitle">${settings.business_name} | ${dateRange.start} - ${dateRange.end}</div>
        </div>

        <div class="summary">
          <div class="summary-item">
            <div class="summary-value">${sales.length}</div>
            <div class="summary-label">Transacciones</div>
          </div>
          <div class="summary-item">
            <div class="summary-value">${totalItems}</div>
            <div class="summary-label">Artículos Vendidos</div>
          </div>
          <div class="summary-item">
            <div class="summary-value">${formatCurrency(totalSales, settings.currency)}</div>
            <div class="summary-label">Total Ventas</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Fecha</th>
              <th>Artículos</th>
              <th>Método Pago</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${sales.map(sale => `
              <tr>
                <td>${sale.invoice_number}</td>
                <td>${formatDate(sale.created_at)}</td>
                <td>${sale.items.length}</td>
                <td>${sale.payment_method === 'cash' ? 'Efectivo' : sale.payment_method === 'card' ? 'Tarjeta' : 'Transfer'}</td>
                <td>${formatCurrency(sale.total, settings.currency)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

  return html;
};
