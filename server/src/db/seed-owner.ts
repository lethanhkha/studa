import "dotenv/config";
import crypto from "node:crypto";
import argon2 from "argon2";
import { eq } from "drizzle-orm";
import { createPgDb } from "./client.js";
import { ownerAccount } from "./schema.js";

async function seedOwner(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;

  if (!databaseUrl || !email || !password) {
    throw new Error(
      "Missing DATABASE_URL, OWNER_EMAIL, or OWNER_PASSWORD in environment.",
    );
  }
  if (password.length < 8) {
    throw new Error("OWNER_PASSWORD must be at least 8 characters.");
  }

  const { db, close } = createPgDb(databaseUrl);
  try {
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const existing = await db
      .select({ id: ownerAccount.id })
      .from(ownerAccount)
      .where(eq(ownerAccount.email, email))
      .limit(1);

    if (existing[0]) {
      await db
        .update(ownerAccount)
        .set({ passwordHash })
        .where(eq(ownerAccount.id, existing[0].id));
      console.log(`Updated owner account: ${email}`);
    } else {
      await db.insert(ownerAccount).values({
        id: crypto.randomUUID(),
        email,
        passwordHash,
      });
      console.log(`Created owner account: ${email}`);
    }
  } finally {
    await close();
  }
}

seedOwner().catch((err) => {
  console.error("Failed to seed owner account:", err instanceof Error ? err.message : err);
  process.exit(1);
});
