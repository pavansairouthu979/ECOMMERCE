import { initAccount, showError } from './account.js';
import { loadProductsFetch } from '../data/products.js';
import { renderOrderSummary } from './checkout/orderSummary.js';
import { renderPaymentSummary } from './checkout/paymentSummary.js';

try {
  await Promise.all([initAccount(), loadProductsFetch()]);
  renderOrderSummary();
  renderPaymentSummary();
} catch (error) {
  showError(error);
}
