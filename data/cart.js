export let cart;
export let account;
export function loadFromStorage() {
  cart = JSON.parse(localStorage.getItem('cart')) || [];
}
loadFromStorage();

export async function api(path, method = 'GET', body) {
  const response = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

export async function loadCart() {
  account = await api('/auth/me');
  if (account) cart = account.cart;
  updateBadge();
}
export function countItems() {
  return cart.reduce((sum, i) => sum + i.quantity, 0);
}
function updateBadge() {
  const count = countItems();
  document
    .querySelectorAll('.cart-quantity')
    .forEach((el) => (el.textContent = count));
  const link = document.querySelector('.return-to-home-link');
  if (link) link.textContent = count + ' item' + (count === 1 ? '' : 's');
}

let saving = false;
function save(next) {
  if (next.some((i) => i.quantity > 99))
    throw new Error('Maximum 99 units per product.');
  if (!account) {
    localStorage.setItem('cart', JSON.stringify(next));
    cart = next;
    updateBadge();
    return;
  }
  if (saving) throw new Error('Please wait for the previous change.');
  saving = true;
  return api('/cart', 'PUT', {
    userId: account.id,
    revision: account.revision,
    cart: next,
  })
    .then((updated) => {
      account = updated;
      cart = updated.cart;
      updateBadge();
    })
    .finally(() => (saving = false));
}
export function addToCart(productId, quantity = 1) {
  const next = structuredClone(cart);
  const item = next.find((i) => i.productId === productId);
  if (item) item.quantity += quantity;
  else next.push({ productId, quantity, deliveryOptionId: '1' });
  return save(next);
}
export function removeFromCart(id) {
  return save(cart.filter((i) => i.productId !== id));
}
export function updateDeliveryOption(id, deliveryOptionId) {
  return save(
    cart.map((i) => (i.productId === id ? { ...i, deliveryOptionId } : i)),
  );
}
