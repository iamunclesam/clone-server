import fs from "fs";
import path from "path";
import dotenv from "dotenv";

// Load local app .env first if present, then fall back to the monorepo root .env.
// Supports both ts-node-dev (apps/api/src) and compiled dist (apps/api/dist/apps/api/src).
const candidatePaths = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
  path.resolve(__dirname, "../../../.env"),
  path.resolve(__dirname, "../../../../../.env"),
];

const seen = new Set<string>();
for (const envPath of candidatePaths) {
  if (seen.has(envPath)) continue;
  seen.add(envPath);
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}
