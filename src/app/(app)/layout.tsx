import { redirect } from "next/navigation";
import type { Role } from "@/lib/access";
import { canAccess } from "@/lib/access";
import { getSession } from "@/lib/auth";
import { getDemoMode } from "@/lib/settings";
import { NavLinks, type NavItem } from "@/components/nav-links";
import { signOut } from "@/app/login/actions";

const NAV: NavItem[] = [
  { href: "/pos", label: "Kasir" },
  { href: "/shift", label: "Shift" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/menu", label: "Menu" },
  { href: "/logs", label: "Log" },
  { href: "/settings", label: "Pengaturan" },
];

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, demoMode] = await Promise.all([getSession(), getDemoMode()]);
  if (!session?.viewer) redirect("/login");

  const viewer = session.viewer;
  const items = NAV.filter((item) => canAccess(viewer.role, item.href));

  return (
    <div className="min-h-dvh">
      <div className="mx-auto flex w-full max-w-[1440px]">
        <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col border-r border-line px-4 py-6 lg:flex">
          <Brand />
          <nav aria-label="Navigasi utama" className="mt-8">
            <NavLinks items={items} />
          </nav>

          <div className="mt-auto space-y-4">
            {demoMode ? <DemoBadge /> : null}
            <div className="border-t border-line pt-4">
              <p className="text-[14px] font-medium">{viewer.name}</p>
              <p className="text-[12px] capitalize text-muted">
                {roleLabel(viewer.role)}
              </p>
              <LogoutButton className="mt-3" />
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="border-b border-line px-4 py-3 lg:hidden">
            <div className="flex items-center justify-between gap-4">
              <Brand compact />
              <div className="flex items-center gap-2">
                {demoMode ? (
                  <span className="rounded-full border border-line px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                    Demo
                  </span>
                ) : null}
                <LogoutButton />
              </div>
            </div>
            <nav aria-label="Navigasi utama" className="mt-3">
              <NavLinks items={items} />
            </nav>
          </header>

          <main className="px-4 py-8 md:px-8 md:py-10">{children}</main>
        </div>
      </div>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div>
      <span className="font-display text-[19px] font-semibold tracking-tight">
        Kasir Kafe
      </span>
      <span className="mt-1 block h-px w-8 bg-accent" aria-hidden />
      {!compact ? (
        <span className="mt-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Satu kafe · satu shift
        </span>
      ) : null}
    </div>
  );
}

function DemoBadge() {
  return (
    <p className="rounded-control border border-line bg-surface px-3 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
      Mode demo · data fiktif
    </p>
  );
}

function LogoutButton({ className = "" }: { className?: string }) {
  return (
    <form action={signOut} className={className}>
      <button
        type="submit"
        className="flex h-9 items-center rounded-control border border-line px-3 text-[13px] text-muted transition-colors hover:bg-inset hover:text-ink active:scale-[0.99]"
      >
        Keluar
      </button>
    </form>
  );
}

function roleLabel(role: Role) {
  return role === "owner" ? "Owner" : "Kasir";
}
