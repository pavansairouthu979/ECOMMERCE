import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp, db } from './app.js';
import { randomUUID } from 'node:crypto';

const app = createApp();
const credentials = () => ({
  email: randomUUID() + '@example.test',
  password: randomUUID(),
});
const emails = [];
async function register(agent, cart = []) {
  const login = credentials();
  emails.push(login.email);
  const { body } = await agent
    .post('/api/auth/register')
    .send({ ...login, cart })
    .expect(201);
  assert.equal(body.passwordHash, undefined);
  return { login, userId: body.id, revision: body.revision };
}
after(async () => {
  await db.order.deleteMany({ where: { user: { email: { in: emails } } } });
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await db.$disconnect();
});
const item = {
  productId: 'e43638ce-6aa0-4b85-b27f-e1d07eb678c6',
  quantity: 2,
  deliveryOptionId: '2',
};
test('catalog and private routes', async () => {
  const client = request(app);
  const { body } = await client.get('/api/products').expect(200);
  assert.equal(body.length, 42);
  await client.get('/api/products/' + item.productId).expect(200);
  await client.get('/api/cart').expect(401);
  await client.get('/api/orders').expect(401);
  await client.get('/.env').expect(404);
  await client.get('/backend/server.js').expect(404);
});
test('sessions, guest merge and cart validation', async () => {
  const client = request.agent(app);
  const { login, userId, revision } = await register(client, [item]);
  await client.post('/api/auth/register').send(login).expect(409);
  for (const change of [
    { quantity: -1 },
    { quantity: 100 },
    { deliveryOptionId: '9' },
    { productId: 'none' },
  ]) {
    await client
      .put('/api/cart')
      .send({ userId, revision, cart: [{ ...item, ...change }] })
      .expect(400);
  }
  await client.post('/api/auth/logout').send({}).expect(204);
  await client.get('/api/cart').expect(401);
  await client
    .post('/api/auth/login')
    .send({ ...login, password: 'wrong-pass' })
    .expect(401);
  const { body } = await client
    .post('/api/auth/login')
    .send({ ...login, cart: [item] })
    .expect(200);
  assert.equal(body.cart[0].quantity, 4);
  await client
    .put('/api/cart')
    .send({ userId, revision, cart: [] })
    .expect(409);
});
test('transactional checkout, server totals and order ownership', async () => {
  const client = request.agent(app);
  const { userId, revision } = await register(client);
  const { body } = await client
    .put('/api/cart')
    .send({ userId, revision, cart: [item] })
    .expect(200);
  const payload = { userId, revision: body.revision, totalCents: 2947 };
  await client
    .post('/api/orders')
    .send({ ...payload, totalCents: 1 })
    .expect(409);
  assert.equal((await client.get('/api/cart')).body.cart.length, 1);
  const results = await Promise.all(
    [1, 2].map(() => client.post('/api/orders').send(payload)),
  );
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  const order = results.find((r) => r.status === 201).body;
  assert.deepEqual(
    [
      order.subtotalCents,
      order.shippingCents,
      order.taxCents,
      order.totalCents,
    ],
    [2180, 499, 268, 2947],
  );
  assert.equal((await client.get('/api/cart')).body.cart.length, 0);
  assert.equal((await client.get('/api/orders')).body.length, 1);
  await client.get('/api/orders/' + order.id).expect(200);
  const other = request.agent(app);
  await register(other);
  await other.get('/api/orders/' + order.id).expect(404);
  assert.deepEqual((await other.get('/api/orders')).body, []);
});
