export const ADMIN_COOKIE = "rte_admin";
const COOKIE_SALT = "rte_admin_v1";

export async function adminToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`${password}:${COOKIE_SALT}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
