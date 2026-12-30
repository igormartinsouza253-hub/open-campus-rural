import assert from "node:assert/strict";
import test from "node:test";
import { isSafeHttpUrl } from "./url-safety.ts";

test("aceita apenas http e https", () => {
  assert.equal(isSafeHttpUrl("https://portal.ufrrj.br/aviso"), true);
  assert.equal(isSafeHttpUrl("http://example.com"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="), false);
  assert.equal(isSafeHttpUrl("vbscript:msgbox(1)"), false);
  assert.equal(isSafeHttpUrl("//example.com"), false);
  assert.equal(isSafeHttpUrl("não é url"), false);
});
