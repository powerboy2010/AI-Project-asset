import { hash, verify } from "@node-rs/argon2";

// argon2id with the library defaults (OWASP-recommended: m=19 MiB, t=2, p=1).
export function hashPassword(plain: string): Promise<string> {
  return hash(plain);
}

export async function verifyPassword(passwordHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(passwordHash, plain);
  } catch {
    // Malformed hash: treat as a failed check rather than crashing the login.
    return false;
  }
}
