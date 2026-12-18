# ECOMMERCE · Full-stack storefront

![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-212121?logo=express)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma)
![JWT](https://img.shields.io/badge/JWT-C5102E)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css&logoColor=white)
![JavaScript ES6+](https://img.shields.io/badge/JavaScript-ES6%2B-212121?logo=javascript)
![Day.js](https://img.shields.io/badge/Day.js-8F2439)
![Jasmine 5.1.1](https://img.shields.io/badge/Jasmine-5.1.1-8A4182?logo=jasmine&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?logo=git&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-212121?logo=github&logoColor=white)

Browse 42 seeded products, build a cart as a guest, then sign in to save the cart and place a demo order. A Node.js and Express server serves the responsive storefront and REST API from one origin. PostgreSQL stores accounts, products, carts and orders.

**Demo scope.** Checkout records an order without collecting payment or arranging shipment. Tracking shows elapsed time against an estimated arrival date. No carrier data is available.

## Installation and local setup

Use Git, Node.js 22.14+ with npm, PostgreSQL and a modern browser. Create an empty database named `ecommerce` owned by your development database user. For example, with PostgreSQL command-line tools configured, run `createdb ecommerce`.

```sh
git clone https://github.com/pavansairouthu979/ECOMMERCE.git
cd ECOMMERCE
npm ci
node -e "require('fs').copyFileSync('.env.example','.env',1)"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edit `.env`. Set `DATABASE_URL` to your PostgreSQL connection string, including your database username and URL-encoded password. Paste the generated random value into `JWT_SECRET`. Keep both values private. The default port is 3000.

```sh
npm run db:setup
npm start
```

Open [the storefront](http://127.0.0.1:3000/). Setup generates Prisma Client, applies committed migrations and upserts the [catalog](backend/products.json). Repeating setup refreshes the seeded products. Use the Node server for all four pages so relative API calls and cookies work. Stop it with Ctrl+C.

## Shopping flow

| Page | Features |
| --- | --- |
| [Catalog](amazon.html) | Search product names, review photos and ratings, open clothing size charts, choose quantities and add to cart. |
| [Checkout](checkout.html) | Delete items, choose delivery per line and review totals. Sign in or create an account to place an order. |
| [Orders](orders.html) | Review your own purchase history, add a previous item again or open its delivery timeline. |
| [Tracking](tracking.html) | View the selected order item, quantity and estimated arrival date. |

Guest carts start empty and use LocalStorage. Registration and login merge guest items into the account cart. Matching quantities are added and the saved delivery selection wins. Signing out clears the session cookie. The account cart stays in PostgreSQL.

## Implemented technology stack

| Layer | Tools |
| --- | --- |
| Interface | HTML5, CSS3, CSS Grid, Flexbox, responsive web design and Roboto with system fallbacks |
| Browser | JavaScript ES6+ modules, DOM manipulation, Fetch API, JSON, Promises, async/await, LocalStorage and Day.js |
| Server | Node.js, npm, Express.js, REST APIs, cookie-parser, express-rate-limit, JWT authentication via jsonwebtoken and Node crypto scrypt |
| Persistence | PostgreSQL, Prisma ORM and SQL migrations |
| Verification and collaboration | Jasmine 5.1.1, Node test runner, Supertest, Git and GitHub |

The original XMLHttpRequest example remains in [backend-practice.js](data/backend-practice.js). The active storefront uses Fetch with its own API. The earlier local order helper and alternative cart exercises are outside the live flow.

## Project structure

```text
ECOMMERCE/
├── amazon.html, checkout.html, orders.html, tracking.html
├── backend/
│   ├── server.js        HTTP listener
│   ├── app.js           Routes, authentication and transactions
│   ├── seed.js          Product upserts from products.json
│   └── api.test.js      Integration tests
├── prisma/              Database schema and migrations
├── data/                Browser models and shared delivery options
├── scripts/             Account controls, catalog, checkout and order views
├── styles/              Shared theme and page layouts
├── images/              Product photos, ratings, logos and icons
├── tests/               Jasmine runner and browser specs
├── .env.example         Local configuration template
└── package.json         Dependencies and npm scripts
```

## Application architecture

1. [Express](backend/app.js) serves the storefront and reads products through [Prisma](prisma/schema.prisma). [Browser models](data/products.js) convert API records into product cards.
2. [Account controls](scripts/account.js) establish a 24-hour JWT session in an HttpOnly, SameSite Strict cookie scoped to `/api`. Production mode sets Secure and requires HTTPS. The server identifies the owner from the signed token.
3. [Cart operations](data/cart.js) include the account ID and cart revision to detect stale tabs. Each successful write increments the revision. Reload after a conflict.
4. [Checkout](scripts/checkout/paymentSummary.js) previews totals. The server independently prices the saved cart and checks the submitted total. A single transaction records an order snapshot and clears the cart. A failed check rolls back both operations.
5. [Order views](scripts/orders.js) read saved item names, images, prices and delivery times so historical orders reflect the purchase.

### Pricing and delivery

Prices use integer US cents. Multiply unit prices by quantities and add shipping once per product line. Estimated tax is 10% of that subtotal, rounded to the nearest cent.

| Delivery ID | Calendar days | Shipping |
| --- | ---: | ---: |
| `1` | 7 | Free |
| `2` | 3 | $4.99 |
| `3` | 1 | $9.99 |

## REST API

Use the same origin and send JSON with `Content-Type: application/json` for writes. Keep the session cookie from registration or login. Use an empty object for logout.

| Method and path | Access | Input or response |
| --- | --- | --- |
| GET `/api/products` | Public | Catalog array with IDs, names, prices, ratings, images and optional size charts |
| GET `/api/products/:id` | Public | One product |
| POST `/api/auth/register` | Public | Email, password of 8–128 characters and optional guest cart. Returns the account and sets a cookie |
| POST `/api/auth/login` | Public | Same fields as registration. Returns the merged account cart and revision |
| GET `/api/auth/me` | Public | Account profile or null |
| POST `/api/auth/logout` | Public | Clears the browser cookie and returns 204 |
| GET `/api/cart` | Signed in | Profile with `id`, `email`, `revision` and `cart` |
| PUT `/api/cart` | Signed in | Replace the cart using the current account ID and revision. Returns the updated profile |
| POST `/api/orders` | Signed in | Send `userId`, `revision` and `totalCents`. Returns the new order with HTTP 201 |
| GET `/api/orders` | Signed in | Account orders, newest first |
| GET `/api/orders/:id` | Signed in | One owned order with its purchased items |

Example body for `PUT /api/cart`. Replace the example ID and revision with the current profile values. Use one line per product and quantities from 1 to 99.

```json
{
  "userId": "your-account-id",
  "revision": 0,
  "cart": [
    {
      "productId": "e43638ce-6aa0-4b85-b27f-e1d07eb678c6",
      "quantity": 2,
      "deliveryOptionId": "2"
    }
  ]
}
```

Errors return an `error` message. Common statuses include 400 for invalid input, 401 for missing authentication, 404 for unavailable orders, 409 for conflicts and 429 for rate-limited sign-in attempts.

## Testing

Use a dedicated development database with the seeded catalog. Run `npm test` for three Supertest integration tests covering product access, authentication, guest merging, invalid carts, stale writes, totals, concurrent checkout and order ownership. Tests create temporary accounts and remove their records afterward.

With the app running, open [Jasmine](http://127.0.0.1:3000/tests/tests.html) for seven browser specs covering currency formatting, cart additions, rendering and deletion. The [simple currency checks](http://127.0.0.1:3000/tests/tests-simple/tests.html) print results in the console.

For a manual smoke test, add two socks packs to an empty cart, create an account and choose three-day delivery. Expect $21.80 in items, $4.99 shipping, $2.68 tax and **$29.47** total. Place the demo order, open tracking, then sign out and back in to confirm the order persists.

## Full-stack development roadmap

**Implemented** — Node.js, Express.js, npm, PostgreSQL, Prisma ORM, JWT authentication and Supertest.

**Planned** — Introduce TypeScript for shared request and response types, Vite for frontend builds and Playwright for a maintained end-to-end test suite.

## Future enhancements

Add password recovery, email verification, inventory controls, pagination, a payment provider sandbox and carrier status updates.

## Author

[Pavan Sai Routhu](https://github.com/pavansairouthu979) · [ECOMMERCE on GitHub](https://github.com/pavansairouthu979/ECOMMERCE)
