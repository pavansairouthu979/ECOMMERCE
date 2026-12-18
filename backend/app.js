import express from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { deliveryOptions } from '../data/deliveryOptions.js';

export const db = new PrismaClient();
const derive = promisify(scrypt);
const root = resolve(import.meta.dirname, '..');
const cartSelect = { productId: true, quantity: true, deliveryOptionId: true };
const profile = {
  id: true,
  email: true,
  revision: true,
  cart: { select: cartSelect, orderBy: { productId: 'asc' } },
};
function check(condition, status, message) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
async function validateCart(tx, cart) {
  check(
    Array.isArray(cart) &&
      cart.length <= 100 &&
      cart.every(
        (i) =>
          i &&
          typeof i.productId === 'string' &&
          Number.isInteger(i.quantity) &&
          i.quantity >= 1 &&
          i.quantity <= 99 &&
          deliveryOptions.some((o) => o.id === i.deliveryOptionId),
      ),
    400,
    'Invalid cart or quantity (1–99).',
  );
  const ids = cart.map((i) => i.productId);
  check(
    (await tx.product.count({ where: { id: { in: ids } } })) === ids.length,
    400,
    'Unknown or duplicate product.',
  );
}
async function replaceCart(tx, user, cart) {
  await validateCart(tx, cart);
  const updated = await tx.user.updateMany({
    where: { id: user.id, revision: user.revision },
    data: { revision: { increment: 1 } },
  });
  check(updated.count, 409, 'Cart changed. Reload before continuing.');
  await tx.cartItem.deleteMany({ where: { userId: user.id } });
  if (cart.length)
    await tx.cartItem.createMany({
      data: cart.map(({ productId, quantity, deliveryOptionId }) => ({
        userId: user.id,
        productId,
        quantity,
        deliveryOptionId,
      })),
    });
  return tx.user.findUnique({ where: { id: user.id }, select: profile });
}
export function createApp() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32)
    throw new Error(
      'Set JWT_SECRET to a random value of at least 32 characters.',
    );
  const app = express();
  app.disable('x-powered-by');
  const cookie = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/api',
  };
  const api = express.Router();
  app.use('/api', api);
  api.use(cookieParser(), express.json({ limit: '32kb' }), (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET')
      check(
        req.is('application/json') &&
          (!req.headers['sec-fetch-site'] ||
            req.headers['sec-fetch-site'] === 'same-origin'),
        403,
        'Use same-origin JSON requests.',
      );
    next();
  });
  api.get('/products', async (req, res) =>
    res.json(await db.product.findMany({ orderBy: { position: 'asc' } })),
  );
  api.get('/products/:id', async (req, res) => {
    const product = await db.product.findUnique({
      where: { id: req.params.id },
    });
    check(product, 404, 'Product not found.');
    res.json(product);
  });
  const limiter = rateLimit({
    windowMs: 900000,
    limit: 30,
    message: { error: 'Too many attempts. Try again later.' },
  });
  api.post(['/auth/register', '/auth/login'], limiter, async (req, res) => {
    const { email: raw, password, cart = [] } = req.body;
    const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    check(
      email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        typeof password === 'string' &&
        password.length >= 8 &&
        password.length <= 128,
      400,
      'Enter an email and an 8–128 character password.',
    );
    const register = req.path === '/auth/register';
    const existing = register
      ? null
      : await db.user.findUnique({ where: { email } });
    const [salt, hash] = existing?.passwordHash.split(':') ?? [
      randomBytes(16).toString('hex'),
    ];
    const key = await derive(password, salt, 64);
    if (!register)
      check(
        existing && timingSafeEqual(key, Buffer.from(hash, 'hex')),
        401,
        'Incorrect email or password.',
      );
    const user = await db.$transaction(async (tx) => {
      const account = register
        ? await tx.user.create({
            data: { email, passwordHash: salt + ':' + key.toString('hex') },
            select: profile,
          })
        : await tx.user.findUniqueOrThrow({
            where: { email },
            select: profile,
          });
      await validateCart(tx, cart);
      if (!cart.length) return account;
      for (const line of cart) {
        const match = account.cart.find((i) => i.productId === line.productId);
        if (match) match.quantity += line.quantity;
        else account.cart.push(line);
      }
      return replaceCart(tx, account, account.cart);
    });
    const token = jwt.sign({}, secret, {
      subject: user.id,
      expiresIn: '24h',
      algorithm: 'HS256',
    });
    res
      .cookie('session', token, { ...cookie, maxAge: 86400000 })
      .status(register ? 201 : 200)
      .json(user);
  });
  api.post('/auth/logout', (req, res) =>
    res.clearCookie('session', cookie).sendStatus(204),
  );
  api.use(async (req, res, next) => {
    let id;
    try {
      id = jwt.verify(req.cookies.session, secret, {
        algorithms: ['HS256'],
      }).sub;
    } catch {}
    if (id)
      req.user = await db.user.findUnique({ where: { id }, select: profile });
    if (req.path === '/auth/me' && req.method === 'GET')
      return res.json(req.user || null);
    check(req.user, 401, 'Sign in to continue.');
    next();
  });
  api.get('/cart', (req, res) => res.json(req.user));
  api.put('/cart', async (req, res) => {
    check(
      req.body.userId === req.user.id &&
        req.body.revision === req.user.revision,
      409,
      'Cart changed. Reload before continuing.',
    );
    res.json(
      await db.$transaction((tx) => replaceCart(tx, req.user, req.body.cart)),
    );
  });
  api.post('/orders', async (req, res) => {
    const user = req.user;
    check(user.cart.length, 400, 'Cart is empty.');
    check(
      req.body.userId === req.user.id && req.body.revision === user.revision,
      409,
      'Cart changed. Reload before continuing.',
    );
    const order = await db.$transaction(async (tx) => {
      // Claim this cart revision before writing the order. Any failure rolls back both changes.
      await replaceCart(tx, user, []);
      const products = await tx.product.findMany({
        where: { id: { in: user.cart.map((i) => i.productId) } },
      });
      let subtotalCents = 0,
        shippingCents = 0;
      const items = user.cart.map((line) => {
        const { name, image, priceCents } = products.find(
          (p) => p.id === line.productId,
        );
        const option = deliveryOptions.find(
          (o) => o.id === line.deliveryOptionId,
        );
        subtotalCents += priceCents * line.quantity;
        shippingCents += option.priceCents;
        return {
          ...line,
          name,
          image,
          priceCents,
          deliveryDays: option.deliveryDays,
          shippingCents: option.priceCents,
        };
      });
      const taxCents = Math.round((subtotalCents + shippingCents) / 10);
      const totalCents = subtotalCents + shippingCents + taxCents;
      check(
        totalCents === req.body.totalCents,
        409,
        'Prices changed. Reload before continuing.',
      );
      return tx.order.create({
        data: {
          userId: user.id,
          items,
          subtotalCents,
          shippingCents,
          taxCents,
          totalCents,
        },
      });
    });
    res.status(201).json(order);
  });
  api.get('/orders', async (req, res) =>
    res.json(
      await db.order.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
      }),
    ),
  );
  api.get('/orders/:id', async (req, res) => {
    const order = await db.order.findFirst({
      where: { userId: req.user.id, id: req.params.id },
    });
    check(order, 404, 'Order not found.');
    res.json(order);
  });
  api.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
  app.get('/', (req, res) => res.redirect('/amazon.html'));
  for (const page of ['amazon', 'checkout', 'orders', 'tracking'])
    app.get('/' + page + '.html', (req, res) =>
      res.sendFile(resolve(root, page + '.html')),
    );
  for (const dir of ['scripts', 'images', 'styles', 'data', 'tests'])
    app.use('/' + dir, express.static(resolve(root, dir)));
  app.get('/vendor/dayjs.js', (req, res) =>
    res.sendFile(resolve(root, 'node_modules/dayjs/dayjs.min.js')),
  );
  app.use((err, req, res, next) => {
    if (err.code === 'P2002')
      return res.status(409).json({ error: 'Email already registered.' });
    if (err.status >= 400 && err.status < 500)
      return res
        .status(err.status)
        .json({ error: err.type ? 'Invalid request body.' : err.message });
    console.error(err.code || err.name);
    res.status(500).json({ error: 'Store unavailable. Please try again.' });
  });
  return app;
}
