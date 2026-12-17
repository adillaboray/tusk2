/**
 * One push for scripts/verify-sync-matrix.mjs.
 * Env: DATABASE_PATH, BLOB_PATH, MATRIX_USER_ID, MATRIX_DOC_B64.
 */
import { mergeClientDoc } from "../apps/api/src/sync.ts";

const userId = process.env.MATRIX_USER_ID;
const encoded = process.env.MATRIX_DOC_B64;
if (!userId || !encoded) {
  console.error("missing MATRIX_USER_ID or MATRIX_DOC_B64");
  process.exit(1);
}

try {
  mergeClientDoc(userId, new Uint8Array(Buffer.from(encoded, "base64")));
  console.log("OK");
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
