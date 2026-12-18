import { account, api, cart, loadCart } from '../data/cart.js';

export function showError(error) {
  const message =
    document.querySelector('.notice') || document.createElement('p');
  message.className = 'notice';
  message.setAttribute('role', 'alert');
  message.textContent = error.message;
  document.querySelector('.main').prepend(message);
  message.scrollIntoView({ block: 'center' });
}

export async function initAccount() {
  await loadCart();
  const button = document.createElement('button');
  button.className = 'account-button';
  button.textContent = account ? 'Sign out' : 'Sign in';
  if (account) button.title = account.email;
  button.onclick = async () => {
    if (!account) return signIn();
    try {
      await api('/auth/logout', 'POST', {});
      location.reload();
    } catch (error) {
      showError(error);
    }
  };
  (
    document.querySelector('.amazon-header-right-section') ||
    document.querySelector('.checkout-header-right-section')
  ).prepend(button);
  const search = document.querySelector('.search-bar');
  if (search) {
    search.value = new URLSearchParams(location.search).get('q') || '';
    const submit = () =>
      (location.href =
        'amazon.html?q=' + encodeURIComponent(search.value.trim()));
    document.querySelector('.search-button').onclick = submit;
    search.onkeydown = (e) => {
      if (e.key === 'Enter') submit();
    };
  }
}

export function signIn() {
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<form>
 <button type="button" aria-label="Close" class="close">×</button>
 <h2>Sign in</h2>
 <label>Email<input type="email" name="email" autocomplete="email" required></label>
 <label>Password<input type="password" name="password" autocomplete="current-password" required minlength="8" maxlength="128" placeholder="At least 8 characters"></label>
 <p role="alert"></p>
 <button class="button-primary">Sign in</button>
 <button type="button" class="switch">Create an account</button></form>`;
  document.body.append(dialog);
  let register = false;
  const form = dialog.querySelector('form');
  const submit = form.querySelector('.button-primary');
  form.querySelector('.close').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  form.querySelector('.switch').onclick = (e) => {
    register = !register;
    submit.textContent = form.querySelector('h2').textContent = register
      ? 'Create account'
      : 'Sign in';
    form.elements.password.autocomplete = register
      ? 'new-password'
      : 'current-password';
    e.target.textContent = register
      ? 'Already registered? Sign in'
      : 'Create an account';
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    submit.disabled = true;
    try {
      await api(register ? '/auth/register' : '/auth/login', 'POST', {
        ...Object.fromEntries(new FormData(form)),
        cart,
      });
      localStorage.removeItem('cart');
      location.reload();
    } catch (error) {
      form.querySelector('p').textContent = error.message;
      submit.disabled = false;
    }
  };
  dialog.showModal();
}
