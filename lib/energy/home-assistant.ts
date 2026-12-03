import { createHash, randomBytes } from "crypto";

/**
 * Generuje nowy token dla połączenia Home Assistant.
 * Token jest zwracany tylko raz – podczas generowania.
 */
export function generateHomeAssistantToken() {
  return `lh_${randomBytes(32).toString("base64url")}`;
}

/**
 * Zwraca SHA-256 hash tokenu do zapisania w bazie.
 */
export function hashHomeAssistantToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
