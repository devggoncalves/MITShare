import assert from "node:assert/strict";
import { test } from "node:test";
import { createRoomCodeGenerator, isValidRoomCode } from "./codes.js";
import { hashPassword, verifyPassword } from "./crypto.js";

test("room codes use safe alphabet and fixed length", () => {
  const gen = createRoomCodeGenerator(6);
  const code = gen();
  assert.equal(code.length, 6);
  assert.equal(isValidRoomCode(code, 6), true);
  assert.equal(isValidRoomCode("abc123", 6), false);
});

test("password hash verifies and rejects wrong password", () => {
  const stored = hashPassword("segredo-forte");
  assert.equal(verifyPassword("segredo-forte", stored), true);
  assert.equal(verifyPassword("errado", stored), false);
});
