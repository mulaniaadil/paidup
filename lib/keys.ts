import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { check } from "./errors";
import { adminClient } from "./supabase/admin";

const hash = (key: string) => createHash("sha256").update(key).digest("hex");
export type McpKey = { id: string; label: string; key_hint: string; created_at: string; last_used_at: string | null; revoked_at: string | null };

/** The key itself is returned once and never stored. */
export async function createKey(supplierId: string, label: string) {
  const key = `pu_${randomBytes(32).toString("base64url")}`;
  check(await adminClient().from("mcp_keys").insert({ supplier_id: supplierId, label, key_hash: hash(key), key_hint: key.slice(-4) }));
  return key;
}
export async function revokeKey(supplierId: string, id: string) {
  check(await adminClient().from("mcp_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("supplier_id", supplierId));
}
export async function supplierForKey(key: string | undefined): Promise<string | null> {
  if (!key || !/^pu_[\w-]{43}$/.test(key)) return null;
  const db = adminClient();
  const row = check(await db.from("mcp_keys").select("id,supplier_id,revoked_at").eq("key_hash", hash(key)).maybeSingle()) as
    { id: string; supplier_id: string; revoked_at: string | null } | null;
  if (!row || row.revoked_at) return null;
  await db.from("mcp_keys").update({ last_used_at: new Date().toISOString() }).eq("id", row.id);
  return row.supplier_id;
}
