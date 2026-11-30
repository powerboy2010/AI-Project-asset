import type { AuthSource, User } from "@/generated/prisma/client";
import { hashPassword, verifyPassword } from "./password";

/**
 * How a user's password is checked. Phase 1 has only LocalProvider (hash in our DB).
 * Phase 2 adds an LdapProvider for authSource = AD without touching the login flow.
 */
export interface AuthProvider {
  readonly source: AuthSource;
  verify(user: Pick<User, "username" | "passwordHash">, password: string): Promise<boolean>;
}

// A real argon2 hash of a random value, used so unknown usernames cost the same time as real ones.
let dummyHash: Promise<string> | undefined;
export function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword(`dummy-${Math.random()}`);
  return dummyHash;
}

export const LocalProvider: AuthProvider = {
  source: "LOCAL",
  async verify(user, password) {
    if (!user.passwordHash) {
      await verifyPassword(await dummyPasswordHash(), password);
      return false;
    }
    return verifyPassword(user.passwordHash, password);
  },
};

const providers: Partial<Record<AuthSource, AuthProvider>> = { LOCAL: LocalProvider };

export function providerFor(source: AuthSource): AuthProvider | undefined {
  return providers[source];
}
