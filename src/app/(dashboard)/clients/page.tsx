"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  RefreshCw,
  Eye,
  Wallet,
  Filter,
  Upload,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import {
  StatusBadge,
  PaymentStatusBadge,
  WhatsAppActionButton,
  WhatsAppAccessButton,
} from "@/components/StatusBadge";
import { BulkImportClientsModal } from "@/components/BulkImportClientsModal";
import { formatDateFr } from "@/lib/dates";
import {
  DURATION_OPTIONS,
  formatFCFA,
  formatPhoneDisplay,
} from "@/lib/format";
import { authFetch } from "@/lib/client-auth";

export default function ClientsPage() {
  const {
    snapshot,
    globalSearch,
    setGlobalSearch,
    openNewClientModal,
    openEditClientModal,
    openRenewModal,
    openPaymentModal,
    openClientDrawer,
    refresh,
    showToast,
  } = useBusiness();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [durationFilter, setDurationFilter] = useState<string>("all");
  const [importModalOpen, setImportModalOpen] = useState(false);

  const filteredClients = useMemo(() => {
    if (!snapshot) return [];
    const q = globalSearch.trim().toLowerCase();

    return snapshot.clients.filter((client) => {
      const sub = client.currentSubscription;

      // Text search
      if (q) {
        const match =
          client.name.toLowerCase().includes(q) ||
          client.whatsapp.toLowerCase().includes(q) ||
          client.notes.toLowerCase().includes(q) ||
          (sub?.planLabel ?? "").toLowerCase().includes(q);
        if (!match) return false;
      }

      // Duration filter
      if (durationFilter !== "all") {
        if (!sub || String(sub.durationMonths) !== durationFilter) {
          return false;
        }
      }

      // Status filter
      if (statusFilter !== "all") {
        if (!sub) return false;
        if (statusFilter === "active" && sub.statusInfo.category !== "active") {
          return false;
        }
        if (
          statusFilter === "expiring" &&
          sub.statusInfo.category !== "expiring"
        ) {
          return false;
        }
        if (
          statusFilter === "expired" &&
          sub.statusInfo.category !== "expired"
        ) {
          return false;
        }
        if (statusFilter === "unpaid" && sub.remainingToPayFcfa <= 0) {
          return false;
        }
      }

      return true;
    });
  }, [snapshot, globalSearch, statusFilter, durationFilter]);

  if (!snapshot) return null;

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Supprimer le client "${name}" et son historique ?`)) {
      return;
    }
    try {
      const res = await authFetch(`/api/clients/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Suppression impossible");
      showToast(`Client ${name} supprimé.`);
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur suppression.",
        "error"
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Gestion des clients
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            {snapshot.clients.length} clients enregistrés • Recherche rapide, historique et rappels WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            <Upload className="h-4 w-4 text-emerald-400" />
            Importer une liste
          </button>

          <button
            onClick={() => openNewClientModal()}
            className="crimson-glow inline-flex items-center justify-center gap-2 rounded-xl bg-[#E50914] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c80711]"
          >
            <Plus className="h-4 w-4" />
            Ajouter un client
          </button>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="glass-panel flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Filtrer par nom, numéro WhatsApp, profil ou notes..."
            className="w-full rounded-xl border border-white/10 bg-[#0a0c10] py-2 pr-4 pl-10 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#E50914]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Filter className="h-3.5 w-3.5" />
            <span>Filtres :</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2 text-xs font-medium text-white outline-none"
          >
            <option value="all">Tous les statuts</option>
            <option value="active">Actifs (Vert)</option>
            <option value="expiring">Expiration proche (Orange)</option>
            <option value="expired">Expirés (Rouge)</option>
            <option value="unpaid">Paiement en attente</option>
          </select>

          <select
            value={durationFilter}
            onChange={(e) => setDurationFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2 text-xs font-medium text-white outline-none"
          >
            <option value="all">Toutes durées</option>
            {DURATION_OPTIONS.map((m) => (
              <option key={m} value={String(m)}>
                {m} mois
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="glass-panel hidden overflow-hidden rounded-2xl md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/8 bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <th className="px-5 py-3.5">Client &amp; WhatsApp</th>
                <th className="px-4 py-3.5">Formule &amp; Durée</th>
                <th className="px-4 py-3.5">Période</th>
                <th className="px-4 py-3.5">Statut</th>
                <th className="px-4 py-3.5">Paiement</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {filteredClients.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-zinc-500"
                  >
                    Aucun client ne correspond à votre recherche.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const sub = client.currentSubscription;
                  return (
                    <tr
                      key={client.id}
                      className="transition hover:bg-white/[0.025]"
                    >
                      <td className="px-5 py-4">
                        <button
                          onClick={() => openClientDrawer(client)}
                          className="text-left"
                        >
                          <div className="font-semibold text-white hover:text-[#E50914]">
                            {client.name}
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-zinc-400">
                            {formatPhoneDisplay(client.whatsapp)}
                          </div>
                          {client.notes && (
                            <div className="mt-1 max-w-xs truncate text-[11px] text-zinc-500">
                              {client.notes}
                            </div>
                          )}
                        </button>
                      </td>

                      <td className="px-4 py-4">
                        {sub ? (
                          <div>
                            <span className="inline-flex items-center rounded-lg bg-white/8 px-2 py-0.5 text-xs font-semibold text-white">
                              {sub.durationMonths} mois
                            </span>
                            <div className="mt-1 text-xs text-zinc-400">
                              {sub.planLabel}
                            </div>
                          </div>
                        ) : (
                          "-"
                        )}
                      </td>

                      <td className="px-4 py-4 font-mono text-xs text-zinc-300">
                        {sub ? (
                          <div>
                            <div>Début : {formatDateFr(sub.startDate)}</div>
                            <div className="mt-0.5 text-zinc-400">
                              Fin :{" "}
                              <span className="font-semibold text-white">
                                {formatDateFr(sub.endDate)}
                              </span>
                            </div>
                          </div>
                        ) : (
                          "-"
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {sub && (
                          <StatusBadge statusInfo={sub.statusInfo} showDetail />
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {sub && (
                          <div>
                            <div className="font-mono text-xs font-bold text-white">
                              {formatFCFA(sub.paidAmountFcfa)}
                              {sub.remainingToPayFcfa > 0 && (
                                <span className="text-zinc-500">
                                  {" "}
                                  / {formatFCFA(sub.priceFcfa)}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex items-center gap-1.5">
                              <PaymentStatusBadge
                                status={sub.paymentStatus}
                                remainingFcfa={sub.remainingToPayFcfa}
                              />
                              {sub.remainingToPayFcfa > 0 && (
                                <button
                                  onClick={() =>
                                    openPaymentModal({ subscription: sub })
                                  }
                                  className="text-[11px] font-medium text-emerald-400 hover:underline"
                                >
                                  Encaisser
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {sub && (
                            <>
                              <WhatsAppAccessButton
                                subscription={sub}
                                businessName={snapshot.settings.businessName}
                                label="Accès"
                              />
                              <WhatsAppActionButton
                                subscription={sub}
                                settings={snapshot.settings}
                                compact
                                label=""
                              />
                              <button
                                onClick={() => openRenewModal(sub)}
                                title="Renouveler en 1 clic"
                                className="rounded-lg bg-[#E50914]/15 p-2 text-[#E50914] transition hover:bg-[#E50914] hover:text-white"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => openClientDrawer(client)}
                            title="Historique & détails"
                            className="rounded-lg border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => openEditClientModal(client)}
                            title="Modifier"
                            className="rounded-lg border border-white/10 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(client.id, client.name)}
                            title="Supprimer"
                            className="rounded-lg border border-red-500/20 p-2 text-red-400 transition hover:bg-red-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {filteredClients.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-500">
            Aucun client trouvé.
          </div>
        ) : (
          filteredClients.map((client) => {
            const sub = client.currentSubscription;
            return (
              <div
                key={client.id}
                className="glass-panel space-y-3 rounded-2xl p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div onClick={() => openClientDrawer(client)}>
                    <div className="font-bold text-white">{client.name}</div>
                    <div className="font-mono text-xs text-zinc-400">
                      {formatPhoneDisplay(client.whatsapp)}
                    </div>
                  </div>
                  {sub && <StatusBadge statusInfo={sub.statusInfo} showDetail />}
                </div>

                {sub && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0a0c10] p-3 text-xs">
                    <div>
                      <span className="text-zinc-500">Formule</span>
                      <div className="font-semibold text-white">
                        {sub.durationMonths} mois
                      </div>
                    </div>
                    <div>
                      <span className="text-zinc-500">Expiration</span>
                      <div className="font-mono text-white">
                        {formatDateFr(sub.endDate)}
                      </div>
                    </div>
                    <div>
                      <span className="text-zinc-500">Encaissé</span>
                      <div className="font-mono font-semibold text-emerald-400">
                        {formatFCFA(sub.paidAmountFcfa)}
                      </div>
                    </div>
                    <div>
                      <span className="text-zinc-500">Paiement</span>
                      <div className="mt-0.5">
                        <PaymentStatusBadge
                          status={sub.paymentStatus}
                          remainingFcfa={sub.remainingToPayFcfa}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {sub && (
                    <>
                      <WhatsAppActionButton
                        subscription={sub}
                        settings={snapshot.settings}
                        compact
                      />
                      <button
                        onClick={() => openRenewModal(sub)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E50914] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Renouveler
                      </button>
                      {sub.remainingToPayFcfa > 0 && (
                        <button
                          onClick={() => openPaymentModal({ subscription: sub })}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          Encaisser
                        </button>
                      )}
                    </>
                  )}
                  <button
                    onClick={() => openClientDrawer(client)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200"
                  >
                    Historique
                  </button>
                  <button
                    onClick={() => openEditClientModal(client)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200"
                  >
                    Modifier
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <BulkImportClientsModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
      />
    </div>
  );
}
