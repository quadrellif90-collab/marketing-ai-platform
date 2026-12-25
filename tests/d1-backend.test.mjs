import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/d1-backend.mjs';

test('cloudflare d1 passwords are salted, verifiable and reject a different password', async () => {
  const first = await hashPassword('password test');
  const second = await hashPassword('password test');
  assert.match(first, /^pbkdf2\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword('password test', first), true);
  assert.equal(await verifyPassword('password test', second), true);
  assert.equal(await verifyPassword('other password', first), false);
  assert.equal(await verifyPassword('password test', 'not-a-hash'), false);
});
