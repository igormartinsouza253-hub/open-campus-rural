import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

type EncryptedValue = { ciphertext: string; iv: string; authTag: string };

function encryptionKey(name: "ONEDRIVE_TOKEN_ENCRYPTION_KEY") {
  const encoded = process.env[name];
  if (!encoded) throw new Error(`${name} não configurada`);
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("Chave de credenciais inválida");
  return key;
}

function encryptValue(cleartext: string, userId: string, keyName: "ONEDRIVE_TOKEN_ENCRYPTION_KEY", purpose: string): EncryptedValue {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(keyName), iv);
  cipher.setAAD(Buffer.from(`${purpose}:${userId}`, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(cleartext, "utf8"), cipher.final()]);
  return { ciphertext: ciphertext.toString("base64"), iv: iv.toString("base64"), authTag: cipher.getAuthTag().toString("base64") };
}

function decryptValue(value: EncryptedValue, userId: string, keyName: "ONEDRIVE_TOKEN_ENCRYPTION_KEY", purpose: string) {
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(keyName), Buffer.from(value.iv, "base64"));
  decipher.setAAD(Buffer.from(`${purpose}:${userId}`, "utf8"));
  decipher.setAuthTag(Buffer.from(value.authTag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(value.ciphertext, "base64")), decipher.final()]).toString("utf8");
}

export function encryptOneDriveRefreshToken(token: string, userId: string): EncryptedValue {
  return encryptValue(token, userId, "ONEDRIVE_TOKEN_ENCRYPTION_KEY", "onedrive-refresh-token");
}

export function decryptOneDriveRefreshToken(value: EncryptedValue, userId: string) {
  return decryptValue(value, userId, "ONEDRIVE_TOKEN_ENCRYPTION_KEY", "onedrive-refresh-token");
}
