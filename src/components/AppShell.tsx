"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Clock,
  Tv,
  Wallet,
  Bell,
  FileSpreadsheet,
  Settings,
  Plus,
  Search,
  Menu,
  X,
  RefreshCw,
} from "lucide-react";
import { useBusiness } from "./BusinessContext";
import { QuickClientModal } from "./QuickClientModal";
import { RenewModal } from "./RenewModal";
import { RecordPaymentModal } from "./RecordPaymentModal";
import { ClientDetailDrawer } from "./ClientDetailDrawer";

const NAV_ITEMS = [
  { href: "/", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/abonnements", label: "Abonnements", icon: Clock },
  { href: "/comptes", label: "Comptes Netflix", icon: Tv },
  { href: "/finances", label: "Comptabilité", icon: Wallet },
  { href: "/alertes", label: "Alertes & Rappels", icon: Bell },
  { href: "/rapports", label: "Rapports & Exports", icon: FileSpreadsheet },
  { href: "/parametres", label: "Paramètres", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    snapshot,
    loading,
    refreshing,
    refresh,
    globalSearch,
    setGlobalSearch,
    openNewClientModal,
  } = useBusiness();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const alertsCount = snapshot?.alerts.totalCount ?? 0;

  const handleSearchChange = (value: string) => {
    setGlobalSearch(value);
    if (value.trim().length > 0 && pathname !== "/clients" && pathname !== "/abonnements") {
      router.push("/clients");
    }
  };

  return (
    <div className="flex min-h-screen bg-[#07080b] text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/8 bg-[#0b0d13] lg:flex">
        {/* Brand */}
        <div className="flex items-center gap-3 border-b border-white/8 px-5 py-5">
          <div className="crimson-glow flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E50914] to-[#9b050d] font-black text-xl text-white">
            N
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold tracking-tight text-white">
              NETFLIX
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-zinc-400">
              <span>BUSINESS MANAGER</span>
              <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] text-emerald-400">
                SN
              </span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? "bg-[#E50914]/15 text-white ring-1 ring-[#E50914]/35"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4.5 w-4.5 transition ${
                      isActive
                        ? "text-[#E50914]"
                        : "text-zinc-500 group-hover:text-zinc-300"
                    }`}
                  />
                  {item.label}
                </span>

                {item.href === "/alertes" && alertsCount > 0 && (
                  <span className="rounded-full bg-[#E50914] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {alertsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer info */}
        <div className="border-t border-white/8 p-4">
          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
            <div className="text-[11px] font-medium text-zinc-400">
              Devise &amp; Base active
            </div>
            <div className="mt-0.5 flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                FCFA (XOF) • Sénégal
              </span>
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-white/10 bg-[#0b0d13]">
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E50914] font-black text-white">
                  N
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">
                    NETFLIX
                  </div>
                  <div className="text-[10px] font-semibold text-zinc-400">
                    BUSINESS MANAGER
                  </div>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive
                        ? "bg-[#E50914]/15 text-white ring-1 ring-[#E50914]/35"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4.5 w-4.5" />
                      {item.label}
                    </span>
                    {item.href === "/alertes" && alertsCount > 0 && (
                      <span className="rounded-full bg-[#E50914] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {alertsCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-white/8 p-4">
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 text-xs font-semibold text-zinc-300">
                FCFA (XOF) • Sénégal
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/8 bg-[#07080b]/85 px-4 py-3.5 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 lg:hidden"
              aria-label="Ouvrir le menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Rechercher un client, numéro WhatsApp..."
                className="w-full rounded-xl border border-white/10 bg-[#0e1017] py-2 pr-8 pl-10 text-xs sm:text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#E50914]/60"
              />
              {globalSearch && (
                <button
                  onClick={() => setGlobalSearch("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={refresh}
              disabled={refreshing}
              title="Actualiser les statistiques"
              className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.07] sm:inline-flex"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Actualiser</span>
            </button>

            <Link
              href="/alertes"
              className="relative flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.07]"
            >
              <Bell
                className={`h-4 w-4 ${
                  alertsCount > 0 ? "text-amber-400" : "text-zinc-400"
                }`}
              />
              <span className="hidden md:inline">Alertes</span>
              {alertsCount > 0 && (
                <span className="rounded-full bg-[#E50914] px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
                  {alertsCount}
                </span>
              )}
            </Link>

            <button
              onClick={() => openNewClientModal()}
              className="crimson-glow flex items-center gap-1.5 rounded-xl bg-[#E50914] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#c80711] sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nouveau client</span>
              <span className="sm:hidden">Client</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {loading && !snapshot ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-2xl border border-white/8 bg-[#0e1017]"
                  />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-2xl border border-white/8 bg-[#0e1017]" />
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/10 bg-[#0b0d13]/95 px-2 py-2 backdrop-blur-xl lg:hidden">
        {[
          { href: "/", label: "Accueil", icon: LayoutDashboard },
          { href: "/clients", label: "Clients", icon: Users },
          { href: "/abonnements", label: "Suivi", icon: Clock },
          { href: "/finances", label: "Finances", icon: Wallet },
          { href: "/alertes", label: "Alertes", icon: Bell },
        ].map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-medium ${
                isActive ? "text-[#E50914]" : "text-zinc-400"
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span>{item.label}</span>
              {item.href === "/alertes" && alertsCount > 0 && (
                <span className="absolute top-0 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E50914] px-1 font-mono text-[9px] font-bold text-white">
                  {alertsCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Global Interactive Modals */}
      <QuickClientModal />
      <RenewModal />
      <RecordPaymentModal />
      <ClientDetailDrawer />
    </div>
  );
}
