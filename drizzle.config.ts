import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next, so it has to load the local env file itself.
try {
  process.loadEnvFile(".env.local");
} catch {
  // No env file: generating migrations does not need a database.
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
