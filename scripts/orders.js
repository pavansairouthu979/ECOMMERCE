import { api, account, addToCart } from '../data/cart.js';
import { initAccount, showError, signIn } from './account.js';
import { formatCurrency } from './utils/money.js';

const main = document.querySelector('main');
const arrival = (order, item) =>
  dayjs(order.createdAt).add(item.deliveryDays, 'day');
try {
  await initAccount();
  if (!account) {
    main.innerHTML =
      '<h1>Your orders</h1><button class="button-primary">Sign in to view orders</button>';
    main.querySelector('button').onclick = signIn;
  } else if (location.pathname.endsWith('/tracking.html')) {
    const params = new URLSearchParams(location.search);
    const order = await api(
      '/orders/' + encodeURIComponent(params.get('orderId')),
    );
    const item = order.items.find(
      (i) => i.productId === params.get('productId'),
    );
    if (!item) throw new Error('Item not found in this order.');
    const eta = arrival(order, item);
    const progress = Math.max(
      0,
      Math.min(
        100,
        (100 * (Date.now() - Date.parse(order.createdAt))) /
          (eta.valueOf() - Date.parse(order.createdAt)),
      ),
    );
    main.innerHTML = `<section class="order-tracking">
 <a class="back-to-orders-link" href="orders.html">View all orders</a>
 <div class="delivery-date">Estimated arrival · ${eta.format('MMMM D, YYYY')}</div>
 <div class="product-info">${item.name}</div><div class="product-info">Quantity: ${item.quantity}</div>
 <img class="product-image" src="${item.image}" alt="">
 <div class="progress-labels-container"><span>Ordered</span><span class="current-status">Timeline</span><span>Estimated arrival</span></div>
 <div class="progress-bar-container"><div class="progress-bar" style="width:${progress}%"></div></div>
 <p class="estimate">Estimated time elapsed. No live carrier updates.</p></section>`;
  } else {
    const orders = await api('/orders');
    main.innerHTML =
      '<h1 class="page-title">Your orders</h1><div class="orders-grid"></div>';
    main.querySelector('.orders-grid').innerHTML =
      orders
        .map(
          (order) => `
 <article class="order-container">
 <div class="order-header"><div class="order-header-left-section">
 <div><div class="order-header-label">Order placed</div>${dayjs(order.createdAt).format('MMM D, YYYY')}</div>
 <div class="order-total">Total<br>$${formatCurrency(order.totalCents)}</div></div>
 <div><div class="order-header-label">Order ID</div>${order.id}</div></div>
 <div class="order-details-grid">${order.items
   .map(
     (item) => `
 <div class="product-image-container"><img src="${item.image}" alt=""></div>
 <div><div class="product-name">${item.name}</div>
 <div class="product-delivery-date">Estimated arrival · ${arrival(order, item).format('MMM D, YYYY')}</div>
 <div class="product-quantity">Quantity: ${item.quantity} · $${formatCurrency(item.priceCents)} each</div>
 <button class="buy-again-button button-primary" data-id="${item.productId}">Buy it again</button></div>
 <div class="product-actions"><a class="track-package-button button-secondary" href="tracking.html?orderId=${order.id}&productId=${item.productId}">Track package</a></div>`,
   )
   .join('')}</div>
 </article>`,
        )
        .join('') ||
      '<p>No orders yet. <a href="amazon.html">Browse products</a></p>';
    main.querySelectorAll('.buy-again-button').forEach(
      (button) =>
        (button.onclick = async () => {
          try {
            await addToCart(button.dataset.id);
            location.href = 'checkout.html';
          } catch (error) {
            showError(error);
          }
        }),
    );
  }
} catch (error) {
  showError(error);
}
