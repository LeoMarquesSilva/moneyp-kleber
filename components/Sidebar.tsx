"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileSpreadsheet, History, Settings, Menu, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/", label: "Nova consulta", icon: FileSpreadsheet },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/jobs", label: "Histórico", icon: History },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {nav.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200",
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden strokeWidth={isActive ? 2.5 : 1.8} />
            {label}
          </Link>
        );
      })}
    </>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Desktop: barra de ícones */}
      <aside
        className="fixed left-0 top-0 z-20 hidden h-full w-16 shrink-0 border-r border-border bg-card shadow-[4px_0_24px_-4px_rgba(0,0,0,0.12)] transition-all duration-200 md:flex md:flex-col"
        style={{ backgroundColor: "oklch(0.25 0.02 265)", color: "oklch(0.95 0 0)" }}
        aria-label="Navegação principal"
      >
        <div className="flex flex-1 flex-col items-center gap-2 py-4">
          <span className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-white/90">
            SCR
          </span>
          {nav.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg transition-colors duration-200",
                  isActive
                    ? "bg-white/15 text-white"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                )}
                aria-current={isActive ? "page" : undefined}
                aria-label={label}
                title={label}
              >
                <Icon className="h-6 w-6 shrink-0" aria-hidden strokeWidth={isActive ? 2.5 : 1.8} />
              </Link>
            );
          })}
        </div>
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            className="flex w-full items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
            aria-label="Perfil do usuário"
          >
            <Avatar className="h-9 w-9 ring-2 ring-white/20">
              <AvatarFallback className="bg-primary/80 text-xs font-medium text-white">
                U
              </AvatarFallback>
            </Avatar>
          </button>
        </div>
      </aside>

      {/* Mobile: menu button + sheet */}
      <div className="fixed left-0 top-0 z-30 flex h-14 w-full items-center gap-2 border-b border-border bg-card px-4 md:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger
            render={
              <Button variant="ghost" size="icon" aria-label="Abrir menu">
                <Menu className="h-5 w-5" />
              </Button>
            }
          />
          <SheetContent side="left" className="w-72 p-0">
            <div className="flex flex-col gap-2 p-4">
              <h2 className="text-lg font-semibold text-foreground">SCR Consulta</h2>
              <nav className="flex flex-col gap-0.5">
                <NavLinks onNavigate={() => setMobileOpen(false)} />
              </nav>
            </div>
          </SheetContent>
        </Sheet>
        <span className="text-sm font-semibold text-foreground">SCR Consulta</span>
      </div>
    </>
  );
}
