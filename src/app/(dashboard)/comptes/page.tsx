"use client";

import React, { useState } from "react";
import {
  Tv,
  Plus,
  Copy,
  Check,
  Eye,
  EyeOff,
  Edit3,
  Trash2,
  RefreshCw,
  UserPlus,
  KeyRound,
  X,
  Calendar,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import { StatusBadge, WhatsAppAccessButton } from "@/components/StatusBadge";
import { FcfaInput } from "@/components/FcfaInput";
import { addMonthsSafe, formatDateFr } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";
import type { EnrichedNetflixAccount } from "@/lib/analytics";
import { authFetch } from "@/lib/client-auth";

export default function NetflixAccountsPage() {
  const {
    snapshot,
    openNewClientModal,
    openClientDrawer,
    refresh,
    showToast,
  } = useBusiness();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] =
    useState<EnrichedNetflixAccount | null>(null);

  const [accountName, setAccountName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [maxProfiles, setMaxProfiles] = useState(5);
  const [renewalDate, setRenewalDate] = useState("");
  const [monthlyCostFcfa, setMonthlyCostFcfa] = useState(0);
  const [notes, setNotes] = useState("");
  const [recordExpenseNow, setRecordExpenseNow] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [visiblePasswords, setVisiblePasswords] = useState<
    Record<number, boolean>
  >({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!snapshot) return null;

  const accounts = snapshot.netflixAccounts;
  const clientById = new Map(snapshot.clients.map((c) => [c.id, c]));

  const totalProfiles = accounts.reduce((s, a) => s + a.maxProfiles, 0);
  const totalOccupied = accounts.reduce((s, a) => s + a.occupiedCount, 0);
  const totalFree = accounts.reduce((s, a) => s + a.freeCount, 0);

  const openCreateModal = () => {
    setEditingAccount(null);
    setAccountName(`Compte Netflix #${accounts.length + 1}`);
    setEmail("");
    setPassword("");
    setMaxProfiles(5);
    setRenewalDate(addMonthsSafe(snapshot.today, 1));
    setMonthlyCostFcfa(0);
    setNotes("");
    setRecordExpenseNow(false);
    setModalOpen(true);
  };

  const openEditModal = (acc: EnrichedNetflixAccount) => {
    setEditingAccount(acc);
    setAccountName(acc.accountName);
    setEmail(acc.email);
    setPassword(acc.password);
    setMaxProfiles(acc.maxProfiles);
    setRenewalDate(acc.renewalDate);
    setMonthlyCostFcfa(acc.monthlyCostFcfa);
    setNotes(acc.notes);
    setRecordExpenseNow(false);
    setModalOpen(true);
  };

  const copyText = async (key: string, val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      showToast(`${label} copié.`);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast("Copie impossible.", "error");
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim() || !email.trim()) {
      showToast("Veuillez saisir le nom du compte et l'email.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingAccount
        ? `/api/netflix-accounts/${editingAccount.id}`
        : "/api/netflix-accounts";
      const method = editingAccount ? "PATCH" : "POST";

      const res = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountName: accountName.trim(),
          email: email.trim(),
          password: password.trim(),
          maxProfiles,
          renewalDate,
          monthlyCostFcfa,
          notes: notes.trim(),
          recordExpenseNow,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur sauvegarde");

      showToast(
        editingAccount
          ? `Compte ${accountName} mis à jour.`
          : `Compte ${accountName} créé avec ${maxProfiles} profils.`
      );
      setModalOpen(false);
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur d'enregistrement.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRenewMaster = async (acc: EnrichedNetflixAccount) => {
    const logCost =
      acc.monthlyCostFcfa > 0
        ? window.confirm(
            `Prolonger l'échéance de "${acc.accountName}" d'1 mois ?\n\nCliquez sur OK pour enregistrer aussi la dépense de ${formatFCFA(
              acc.monthlyCostFcfa
            )} dans la Comptabilité.`
          )
        : true;

    if (!acc.monthlyCostFcfa) {
      if (
        !window.confirm(
          `Prolonger l'échéance de "${acc.accountName}" d'1 mois ?`
        )
      ) {
        return;
      }
    }

    try {
      const res = await authFetch(`/api/netflix-accounts/${acc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extendMonths: 1,
          recordExpenseNow: Boolean(acc.monthlyCostFcfa > 0 && logCost),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur renouvellement");
      showToast(`Compte ${acc.accountName} prolongé d'1 mois.`);
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur renouvellement.",
        "error"
      );
    }
  };

  const handleDeleteAccount = async (acc: EnrichedNetflixAccount) => {
    if (
      !window.confirm(
        `Supprimer le compte maître "${acc.accountName}" ? (Vos clients ne seront pas supprimés, seul le lien au compte sera retiré.)`
      )
    ) {
      return;
    }

    try {
      const res = await authFetch(`/api/netflix-accounts/${acc.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Suppression impossible");
      showToast(`Compte ${acc.accountName} supprimé.`);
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
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white">
            <Tv className="h-6 w-6 text-[#E50914]" />
            Comptes Netflix &amp; Profils
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Visualisez les profils libres et occupés sur chaque compte maître, vos échéances de carte et envoyez les accès WhatsApp en 1 clic.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="crimson-glow inline-flex items-center justify-center gap-2 rounded-xl bg-[#E50914] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c80711]"
        >
          <Plus className="h-4 w-4" />
          Nouveau compte Netflix
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Comptes maîtres</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-white">
            {accounts.length}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Profils libres disponibles</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400">
            {totalFree}{" "}
            <span className="text-xs font-normal text-zinc-500">
              / {totalProfiles}
            </span>
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Profils occupés</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-sky-400">
            {totalOccupied}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Comptes à renouveler</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-amber-400">
            {snapshot.alerts.masterAccounts.length}
          </div>
        </div>
      </div>

      {/* Accounts List */}
      {accounts.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center rounded-2xl p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E50914]/15 text-[#E50914]">
            <Tv className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            Aucun compte Netflix enregistré
          </h2>
          <p className="mt-1 max-w-md text-xs text-zinc-400">
            Ajoutez vos comptes maîtres Netflix (email, mot de passe, date de facturation) pour gérer leurs 5 profils visuellement et envoyer les accès sur WhatsApp en 1 clic.
          </p>
          <button
            onClick={openCreateModal}
            className="crimson-glow mt-5 inline-flex items-center gap-2 rounded-xl bg-[#E50914] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#c80711]"
          >
            <Plus className="h-4 w-4" />
            Ajouter mon premier compte Netflix
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {accounts.map((acc) => {
            const pwdVisible = Boolean(visiblePasswords[acc.id]);

            return (
              <div
                key={acc.id}
                className="glass-panel overflow-hidden rounded-2xl border border-white/10"
              >
                {/* Account Header */}
                <div className="flex flex-col gap-3 border-b border-white/8 bg-white/[0.02] p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-extrabold text-white">
                        {acc.accountName}
                      </h2>
                      <StatusBadge statusInfo={acc.statusInfo} showDetail />
                      <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-300">
                        {acc.freeCount} libre(s) / {acc.maxProfiles}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                      {/* Email */}
                      <button
                        type="button"
                        onClick={() =>
                          copyText(`email-${acc.id}`, acc.email, "Email")
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0a0c10] px-2.5 py-1 font-mono text-xs text-zinc-200 hover:border-white/25"
                      >
                        <span>{acc.email}</span>
                        {copiedKey === `email-${acc.id}` ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 text-zinc-400" />
                        )}
                      </button>

                      {/* Password */}
                      <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0a0c10] px-2.5 py-1 font-mono text-xs text-zinc-200">
                        <span>
                          {acc.password
                            ? pwdVisible
                              ? acc.password
                              : "••••••••"
                            : "(aucun mot de passe)"}
                        </span>
                        {acc.password && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setVisiblePasswords((prev) => ({
                                  ...prev,
                                  [acc.id]: !prev[acc.id],
                                }))
                              }
                              className="ml-1 text-zinc-400 hover:text-white"
                              title={pwdVisible ? "Masquer" : "Afficher"}
                            >
                              {pwdVisible ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  `pwd-${acc.id}`,
                                  acc.password,
                                  "Mot de passe"
                                )
                              }
                              className="ml-1 text-zinc-400 hover:text-white"
                              title="Copier le mot de passe"
                            >
                              {copiedKey === `pwd-${acc.id}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>

                      <span className="text-zinc-400">
                        Facturation Netflix :{" "}
                        <strong className="font-mono text-zinc-200">
                          {formatDateFr(acc.renewalDate)}
                        </strong>
                      </span>

                      {acc.monthlyCostFcfa > 0 && (
                        <span className="font-mono text-zinc-400">
                          Coût : {formatFCFA(acc.monthlyCostFcfa)}/mois
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Account Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRenewMaster(acc)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      +1 mois Netflix
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(acc)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAccount(acc)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* 5 Profiles Visual Grid */}
                <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
                  {acc.slots.map((slotInfo) => {
                    const occ = slotInfo.occupant;
                    const clientObj = occ
                      ? clientById.get(occ.clientId)
                      : undefined;

                    if (!occ) {
                      return (
                        <div
                          key={slotInfo.slot}
                          className="flex flex-col justify-between rounded-xl border border-dashed border-emerald-500/35 bg-emerald-500/[0.04] p-3.5"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-zinc-200">
                                Profil {slotInfo.slot}
                              </span>
                              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                LIBRE
                              </span>
                            </div>
                            <p className="mt-2 text-[11px] text-zinc-500">
                              Aucun client attribué sur ce profil.
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              openNewClientModal({
                                netflixAccountId: acc.id,
                                profileSlot: slotInfo.slot,
                              })
                            }
                            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600/90 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Placer un client
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={slotInfo.slot}
                        className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0b0d13] p-3.5"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-zinc-400">
                              Profil {slotInfo.slot}
                            </span>
                            {occ.profilePin && (
                              <span className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                                <KeyRound className="h-2.5 w-2.5" />
                                {occ.profilePin}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              clientObj && openClientDrawer(clientObj)
                            }
                            className="block w-full truncate text-left text-sm font-bold text-white hover:text-[#E50914]"
                          >
                            {occ.clientName}
                          </button>

                          <div className="flex items-center justify-between gap-1">
                            <StatusBadge statusInfo={occ.statusInfo} />
                          </div>

                          <div className="text-[11px] text-zinc-400">
                            Fin :{" "}
                            <span className="font-mono text-zinc-200">
                              {formatDateFr(occ.endDate)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 border-t border-white/8 pt-2.5">
                          <WhatsAppAccessButton
                            subscription={occ}
                            businessName={snapshot.settings.businessName}
                            label="Envoyer accès"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Account Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  {editingAccount
                    ? "Modifier le compte Netflix"
                    : "Nouveau compte maître Netflix"}
                </h2>
                <p className="text-xs text-zinc-400">
                  Gérez les identifiants, les profils et la date de prélèvement Netflix.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Nom du compte *
                  </label>
                  <input
                    type="text"
                    required
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Ex: Compte Alpha 4K"
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Nb de profils
                  </label>
                  <select
                    value={maxProfiles}
                    onChange={(e) => setMaxProfiles(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none"
                  >
                    {[1, 2, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} profil{n > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Email Netflix *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="exemple@gmail.com"
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 font-mono text-sm text-white outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Mot de passe Netflix
                  </label>
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mot de passe du compte"
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 font-mono text-sm text-white outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-zinc-300">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                    Prochaine échéance Netflix
                  </label>
                  <input
                    type="date"
                    required
                    value={renewalDate}
                    onChange={(e) => setRenewalDate(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Coût mensuel (FCFA)
                  </label>
                  <FcfaInput
                    value={monthlyCostFcfa}
                    onChange={(val) => setMonthlyCostFcfa(val)}
                    placeholder="Ex: 7500"
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 font-mono text-sm text-white outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>

              {!editingAccount && monthlyCostFcfa > 0 && (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-xs text-zinc-200">
                  <span>
                    Enregistrer aussi cette dépense ({formatFCFA(monthlyCostFcfa)}) dans la Comptabilité
                  </span>
                  <input
                    type="checkbox"
                    checked={recordExpenseNow}
                    onChange={(e) => setRecordExpenseNow(e.target.checked)}
                    className="h-4 w-4 accent-[#E50914]"
                  />
                </label>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Notes (carte utilisée, fournisseur...)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Carte virtuelle Djamo, renouvellement automatique..."
                  className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2 text-xs text-white outline-none focus:border-[#E50914]"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="crimson-glow rounded-xl bg-[#E50914] px-5 py-2 text-sm font-semibold text-white hover:bg-[#c80711] disabled:opacity-50"
                >
                  {submitting
                    ? "Enregistrement..."
                    : editingAccount
                      ? "Enregistrer"
                      : "Créer le compte"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
