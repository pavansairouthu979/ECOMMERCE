import { PrismaClient } from '@prisma/client';
import products from './products.json' with { type: 'json' };
const db = new PrismaClient();
try {
  await db.$transaction(
    products.map((product, position) => {
      const data = { ...product, position };
      return db.product.upsert({
        where: { id: product.id },
        create: data,
        update: data,
      });
    }),
  );
  console.log('Seeded', products.length, 'products');
} finally {
  await db.$disconnect();
}
