# ECOMMERCE · JavaScript storefront

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css&logoColor=white)
![JavaScript ES6+](https://img.shields.io/badge/JavaScript-ES6%2B-212121?logo=javascript)
![Day.js](https://img.shields.io/badge/Day.js-8F2439)
![Jasmine 5.1.1](https://img.shields.io/badge/Jasmine-5.1.1-8A4182?logo=jasmine&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?logo=git&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-212121?logo=github&logoColor=white)

A browser-based e-commerce demo with an Amazon-style catalog, a persistent cart and a checkout that recalculates delivery dates, shipping and tax as you shop. Four HTML pages share a responsive red-and-white theme. The app uses a public demo API and does not process payments.

## Run locally

Use Git, a modern browser and a static HTTP server. The example uses Python 3. No package installation, build step, API key or database setup is required.

```sh
git clone https://github.com/pavansairouthu979/ECOMMERCE.git
cd ECOMMERCE
python -m http.server 8000 --bind 127.0.0.1
```

Use `python3` or `py` if needed. Open [the storefront](http://127.0.0.1:8000/amazon.html). The entry point is `amazon.html`. Serve the repository root over HTTP so the browser can load ES modules.

Keep an internet connection for SuperSimpleBackend, the modules hosted on unpkg and the Roboto font from Google Fonts. If the catalog or checkout stays blank, check those requests in the browser’s Network panel. The bundled product JSON is a reference snapshot and does not load automatically during an outage.

## Shopping flow

| Page | What you can do |
| --- | --- |
| [Catalog](amazon.html) | Browse product photos, ratings, prices and clothing size charts. Each **Add to Cart** click adds one unit and updates the badge. |
| [Cart and checkout](checkout.html) | Review quantities, delete a line, choose shipping per product and inspect the order total. **Place your order** sends the cart to the demo API. |
| [Orders](orders.html) | Browse two sample orders and follow **Track package** links. |
| [Tracking](tracking.html) | See a sample shipment at the Shipped stage and return to the order list. |

**Current limits.** Search, the catalog quantity selector, Update and Buy it again have no action handlers. The catalog badge starts at zero until an item is added. Checkout and sample pages have fixed item-count labels. The monetary totals use actual cart contents. Orders and tracking display static examples even after submission. Tracking logs URL parameters without using them to select a shipment.

## Implemented technology stack

| Area | Technologies and responsibilities |
| --- | --- |
| Presentation | HTML5, CSS3, CSS Grid and Flexbox provide responsive web design. Shared CSS custom properties define colors, spacing and shadows. |
| Browser logic | JavaScript ES6+ modules, classes, DOM manipulation and event listeners render cards and update checkout. |
| Networking | REST APIs, Fetch API, XMLHttpRequest, JSON, Promises and async/await handle loading and order submission. |
| State and dates | LocalStorage persists JSON under `cart` and `orders`. Day.js calculates and formats expected delivery dates. |
| Testing and collaboration | Jasmine 5.1.1 runs in the browser. Git and GitHub maintain source and history. |

## Project structure

```text
ECOMMERCE/
├── amazon.html                Catalog entry point
├── checkout.html              Cart and payment summary
├── orders.html                Sample order history
├── tracking.html              Sample package status
├── backend/products.json      Snapshot of 42 products
├── data/                      Product models, cart, orders and delivery options
├── images/                    Product photos, ratings, logos and icons
├── scripts/
│   ├── amazon.js              Catalog rendering and cart events
│   ├── checkout.js            Asynchronous checkout initialization
│   ├── checkout/              Order and payment rendering
│   └── utils/money.js         Currency formatting
├── styles/
│   ├── shared/                Theme and navigation
│   └── pages/                 Catalog, checkout, orders and tracking styles
└── tests/                     Jasmine runner, specs and simple console checks
```

## Application architecture

1. [Product loading](data/products.js) maps API records to `Product` or `Clothing` instances. [The catalog](scripts/amazon.js) renders their markup and connects buttons to [cart operations](data/cart.js).
2. A browser with no saved cart starts with two packs of socks and one basketball. Cart changes persist locally. The alternate `cart-class.js` and `cart-oop.js` files are practice implementations.
3. [Checkout](scripts/checkout.js) loads products, waits for the cart request and renders [delivery choices](scripts/checkout/orderSummary.js) and [payment totals](scripts/checkout/paymentSummary.js). Changing a delivery option refreshes both summaries.
4. [Order storage](data/orders.js) prepends the parsed response to local history. Checkout redirects to the sample orders page even after a caught request error. A redirect alone does not confirm success.

### Pricing and delivery

Prices are in US cents. Multiply each unit price by its quantity, sum the lines and add shipping once per line. Estimated tax is 10% of the subtotal including shipping. The [currency formatter](scripts/utils/money.js) rounds to the nearest cent for display.

| Delivery ID | Calendar days | Shipping per line |
| --- | ---: | ---: |
| `1` | 7 | Free |
| `2` | 3 | $4.99 |
| `3` | 1 | $9.99 |

## API reference

The client calls [SuperSimpleBackend](https://supersimplebackend.dev). The repository contains the browser client and [sample product data](backend/products.json). No local API server runs with the app.

| Method | Path | Client behavior |
| --- | --- | --- |
| GET | `/products` | Catalog uses XMLHttpRequest. Checkout and its rendering tests use Fetch. Both expect a JSON array with `id`, `name`, `image`, `rating.stars`, `rating.count` and `priceCents`. Clothing also uses `type` and `sizeChartLink`. |
| GET | `/cart` | Checkout logs the XMLHttpRequest response and continues on load. LocalStorage remains the source of cart items. |
| POST | `/orders` | Fetch sends `Content-Type: application/json` and stores the returned JSON order object. |

Example request body for `POST /orders`

```json
{
  "cart": [
    {
      "productId": "e43638ce-6aa0-4b85-b27f-e1d07eb678c6",
      "quantity": 2,
      "deliveryOptionId": "1"
    }
  ]
}
```

## Testing

With the server running, open [the Jasmine runner](http://127.0.0.1:8000/tests/tests.html). Expect **7 specs and 0 failures** across currency formatting, adding new and existing products, checkout rendering and removal. The checkout suite needs the live product service and unpkg. The [simple currency checks](http://127.0.0.1:8000/tests/tests-simple/tests.html) print three results in the browser console.

For a manual smoke test, use a fresh browser profile so existing cart data stays intact.

1. Add the first socks pack once. With the default cart, the badge should read **4**.
2. Open the cart. At the snapshot prices, expect $53.65 in items, $4.99 in shipping, $5.86 in tax and **$64.50** total.
3. Select one-day shipping for the socks. Confirm **$75.49** total, then delete the socks and confirm **$28.53**. Reload to verify persistence.
4. Return to the catalog, open **Returns & Orders**, follow **Track package** and use **View all orders**. Repeat at phone and desktop widths.

## Future enhancements

Connect search and quantity controls, derive every count from cart state, render saved orders and shipment details, and show loading, empty and retry states. Add accessible names for image controls and keyboard support for cart actions.

## Full-stack development roadmap

The following tools are planned. They are outside the current application stack.

| Phase | Planned work |
| --- | --- |
| 1. Frontend tooling | Introduce npm and Vite, then migrate product and cart models to TypeScript. |
| 2. API | Build a Node.js service with Express.js for catalog, cart and order routes. |
| 3. Persistence | Model products, users, order lines and delivery choices in PostgreSQL using Prisma ORM. |
| 4. Accounts | Add JWT authentication and enforce ownership checks for carts and orders. |
| 5. Automated verification | Exercise API routes with Supertest and run complete shopping flows with Playwright. |

## Author

[Pavan Sai Routhu](https://github.com/pavansairouthu979) · [ECOMMERCE on GitHub](https://github.com/pavansairouthu979/ECOMMERCE)
