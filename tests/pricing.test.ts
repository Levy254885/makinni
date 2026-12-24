import test from 'node:test';
import assert from 'node:assert/strict';
import { priceOrder, normalisePhone } from '../api/_lib/pricing.ts';

const sofa = { id: 'a', name: 'Test sofa', price: 1000000, published: true, availability: 'in_stock', stockQuantity: 3 };
const map = new Map([['a', sofa]]);
const zone = { name: 'Z', fee: 50000 };

test('uses server price and ignores a submitted one', () => {
  const r = priceOrder([{ productId: 'a', quantity: 2, price: 1 } as any], map, zone, null);
  assert.equal(r.total, 2050000);
});
test('applies percent and fixed discounts, never below zero', () => {
  assert.equal(priceOrder([{ productId: 'a', quantity: 1 }], map, null, { type: 'percent', value: 10, active: true }).total, 900000);
  assert.equal(priceOrder([{ productId: 'a', quantity: 1 }], map, null, { type: 'fixed', value: 99999999, active: true }).total, 0);
});
test('rejects bad quantities, overselling across lines, unpublished and expired codes', () => {
  for (const quantity of [0, -1, 1.5, 21, '2']) assert.throws(() => priceOrder([{ productId: 'a', quantity: quantity as number }], map, null, null));
  assert.throws(() => priceOrder([{ productId: 'a', quantity: 2 }, { productId: 'a', quantity: 2 }], map, null, null), /stock/);
  assert.throws(() => priceOrder([{ productId: 'a', quantity: 1 }], new Map([['a', { ...sofa, published: false }]]), null, null));
  assert.throws(() => priceOrder([{ productId: 'a', quantity: 1 }], map, null, { type: 'fixed', value: 1, active: true, expiresAt: 1 }));
});
test('requires a real variant and uses its price', () => {
  const m = new Map([['a', { ...sofa, variants: [{ id: 'v', colour: 'Tan', price: 1200000 }] }]]);
  assert.throws(() => priceOrder([{ productId: 'a', quantity: 1 }], m, null, null), /option/);
  assert.equal(priceOrder([{ productId: 'a', variantId: 'v', quantity: 1 }], m, null, null).subtotal, 1200000);
});
test('normalises Kenyan phone numbers', () => {
  assert.equal(normalisePhone('0722 775 963'), '254722775963');
  assert.equal(normalisePhone('+254722775963'), '254722775963');
  assert.equal(normalisePhone('123'), null);
});
