"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileSpreadsheet, History, Settings } from "lucide-react";

const nav = [
  { href: "/", label: "Nova consulta", icon: FileSpreadsheet },
  { href: "/jobs", label: "Histórico", icon: History },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="fixed left-0 top-0 z-20 h-full w-16 border-r border-[var(--border)] bg-[var(--bg-card)] md:w-20"
      aria-label="Navegação principal"
    >
      <div className="flex h-full flex-col items-center gap-2 py-4">
        <span className="mb-2 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          SCR
        </span>
        {nav.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors duration-200 hover:bg-[var(--border)] hover:text-[var(--text)] focus:bg-[var(--border)] focus:text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 focus:ring-offset-[var(--bg-card)]"
              aria-current={isActive ? "page" : undefined}
              aria-label={label}
              title={label}
            >
              <Icon
                className="h-6 w-6 shrink-0"
                aria-hidden
                strokeWidth={isActive ? 2.5 : 1.8}
              />
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
