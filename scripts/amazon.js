import { addToCart } from '../data/cart.js';
import { products, loadProductsFetch } from '../data/products.js';
import { initAccount, showError } from './account.js';
try {
  await Promise.all([initAccount(), loadProductsFetch()]);
  renderProductsGrid();
} catch (error) {
  showError(error);
}
function renderProductsGrid() {
  let productsHTML = '';

  const query = document
    .querySelector('.search-bar')
    .value.trim()
    .toLowerCase();
  products
    .filter((p) => p.name.toLowerCase().includes(query))
    .forEach((product) => {
      productsHTML += `
      <div class="product-container">
        <div class="product-image-container">
          <img class="product-image"
            src="${product.image}">
        </div>

        <div class="product-name limit-text-to-2-lines">
          ${product.name}
        </div>

        <div class="product-rating-container">
          <img class="product-rating-stars"
            src="${product.getStarsUrl()}">
          <div class="product-rating-count link-primary">
            ${product.rating.count}
          </div>
        </div>

        <div class="product-price">
          ${product.getPrice()}
        </div>

        <div class="product-quantity-container">
          <select aria-label="Quantity">
            <option selected value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5</option>
            <option value="6">6</option>
            <option value="7">7</option>
            <option value="8">8</option>
            <option value="9">9</option>
            <option value="10">10</option>
          </select>
        </div>

        ${product.extraInfoHTML()}

        <div class="product-spacer"></div>



        <button class="add-to-cart-button button-primary js-add-to-cart"
        data-product-id="${product.id}">
          Add to Cart
        </button>
      </div>
    `;
    });

  document.querySelector('.js-products-grid').innerHTML =
    productsHTML || '<p>No matching products.</p>';

  document.querySelectorAll('.js-add-to-cart').forEach((button) => {
    button.onclick = async () => {
      button.disabled = true;
      try {
        await addToCart(
          button.dataset.productId,
          Number(
            button.closest('.product-container').querySelector('select').value,
          ),
        );
        button.textContent = 'Added ✓';
        setTimeout(() => (button.textContent = 'Add to Cart'), 1100);
      } catch (error) {
        showError(error);
      } finally {
        button.disabled = false;
      }
    };
  });
}
