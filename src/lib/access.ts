export type Role = "owner" | "cashier";

const HOME: Record<Role, string> = {
  owner: "/dashboard",
  cashier: "/pos",
};

const ALLOWED: Record<Role, string[]> = {
  cashier: ["/pos", "/shift"],
  owner: ["/dashboard", "/menu", "/logs", "/settings"],
};

export function homePath(role: Role): string {
  return HOME[role];
}

export function canAccess(role: Role, pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return ALLOWED[role].some(
    (base) => path === base || path.startsWith(`${base}/`),
  );
}
