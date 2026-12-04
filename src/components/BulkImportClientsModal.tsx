"use client";

import React, { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { X, Upload, ClipboardPaste, CheckCircle2, FileSpreadsheet } from "lucide-react";
import { useBusiness } from "./BusinessContext";
import { addMonthsSafe, formatDateFr, getTodayDakar } from "@/lib/dates";
import { formatFCFA, getPriceForDuration } from "@/lib/format";
import { authFetch } from "@/lib/client-auth";

interface ParsedClientRow {
  name: string;
  whatsapp: string;
  priceFcfa: number;
  durationMonths: number;
  endDate: string;
  planLabel: string;
}

function normalizeDateCell(raw: unknown): string | null {
  if (!raw) return null;
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // DD/MM/YYYY or DD-MM-YYYY
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, "0");
    const mm = m[2].padStart(2, "0");
    return `${m[3]}-${mm}-${dd}`;
  }
  return null;
}

export function BulkImportClientsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { snapshot, refresh, showToast } = useBusiness();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<"paste" | "excel">("paste");
  const [pasteText, setPasteText] = useState("");
  const [excelRows, setExcelRows] = useState<ParsedClientRow[]>([]);
  const [excelFileName, setExcelFileName] = useState("");
  const [recordAsPaid, setRecordAsPaid] = useState(true);
  const [importing, setImporting] = useState(false);

  const today = snapshot?.today ?? getTodayDakar();
  const default1MonthPrice = getPriceForDuration(snapshot?.settings, 1);

  const pastedParsedRows = useMemo<ParsedClientRow[]>(() => {
    if (!pasteText.trim()) return [];
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const out: ParsedClientRow[] = [];
    for (const line of lines) {
      // Split by ; , tab or |
      const parts = line
        .split(/[;\t|,]+/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
      if (parts.length < 2) continue;

      const name = parts[0];
      const whatsapp = parts[1];
      // Skip header lines if pasted from Excel
      if (
        /^(nom|client|name)$/i.test(name) &&
        /^(tel|téléphone|whatsapp|numero|numéro|phone)/i.test(whatsapp)
      ) {
        continue;
      }

      const rawPrice = parts[2]
        ? parseInt(parts[2].replace(/[^\d]/g, ""), 10)
        : NaN;
      const priceFcfa = Number.isFinite(rawPrice)
        ? rawPrice
        : default1MonthPrice;

      const parsedDate = parts[3] ? normalizeDateCell(parts[3]) : null;
      const endDate = parsedDate ?? addMonthsSafe(today, 1);
      const planLabel = parts[4] || "Netflix Premium 4K";

      out.push({
        name,
        whatsapp,
        priceFcfa,
        durationMonths: 1,
        endDate,
        planLabel,
      });
    }
    return out;
  }, [pasteText, default1MonthPrice, today]);

  if (!open) return null;

  const activeRows = mode === "paste" ? pastedParsedRows : excelRows;

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFileName(file.name);

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array", cellDates: true });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        firstSheet,
        { defval: "" }
      );

      const parsed: ParsedClientRow[] = [];
      for (const r of jsonRows) {
        const entries = Object.entries(r);
        const findCol = (regex: RegExp) =>
          entries.find(([k]) => regex.test(k.trim()))?.[1];

        const name = String(
          findCol(/nom|client|name/i) ?? entries[0]?.[1] ?? ""
        ).trim();
        const whatsapp = String(
          findCol(/whatsapp|tel|téléphone|phone|num/i) ?? entries[1]?.[1] ?? ""
        ).trim();
        if (!name || !whatsapp) continue;

        const durVal = Number(findCol(/dur[eé]e|mois|months/i) ?? 1);
        const durationMonths =
          Number.isFinite(durVal) && durVal >= 1 && durVal <= 24
            ? Math.round(durVal)
            : 1;

        const priceRaw = String(
          findCol(/montant|prix|tarif|fcfa|price/i) ?? ""
        ).replace(/[^\d]/g, "");
        const priceFcfa = priceRaw
          ? parseInt(priceRaw, 10)
          : getPriceForDuration(snapshot?.settings, durationMonths);

        const dateCell = findCol(/fin|expir|echeance|échéance|end/i);
        const endDate =
          normalizeDateCell(dateCell) ?? addMonthsSafe(today, durationMonths);

        const planLabel =
          String(findCol(/profil|formule|compte|plan/i) ?? "").trim() ||
          "Netflix Premium 4K";

        parsed.push({
          name,
          whatsapp,
          priceFcfa,
          durationMonths,
          endDate,
          planLabel,
        });
      }

      setExcelRows(parsed);
      if (parsed.length === 0) {
        showToast(
          "Aucun client détecté. Vérifiez les colonnes Nom et WhatsApp.",
          "error"
        );
      }
    } catch {
      showToast("Impossible de lire ce fichier Excel/CSV.", "error");
    } finally {
      e.target.value = "";
    }
  };

  const handleImport = async () => {
    if (activeRows.length === 0) {
      showToast("Aucun client à importer.", "error");
      return;
    }

    setImporting(true);
    try {
      const payload = activeRows.map((r) => ({
        ...r,
        startDate: today,
        paidAmountFcfa: recordAsPaid ? r.priceFcfa : 0,
        paymentMethod: "Wave",
      }));

      const res = await authFetch("/api/clients/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur import");

      showToast(`${data.createdCount} client(s) importé(s) avec succès !`);
      await refresh();
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur lors de l'import.",
        "error"
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-panel max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Import rapide d&apos;une liste de clients
            </h2>
            <p className="text-xs text-zinc-400">
              Ajoutez des dizaines de clients d&apos;un seul coup par copier-coller ou fichier Excel (.xlsx / .csv).
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("paste")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
              mode === "paste"
                ? "border-[#E50914] bg-[#E50914]/20 text-white"
                : "border-white/10 bg-[#0a0c10] text-zinc-400 hover:text-white"
            }`}
          >
            <ClipboardPaste className="h-4 w-4" />
            Copier-coller rapide
          </button>
          <button
            type="button"
            onClick={() => setMode("excel")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
              mode === "excel"
                ? "border-[#E50914] bg-[#E50914]/20 text-white"
                : "border-white/10 bg-[#0a0c10] text-zinc-400 hover:text-white"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Fichier Excel / CSV
          </button>
        </div>

        {mode === "paste" ? (
          <div className="space-y-2">
            <p className="text-xs text-zinc-400">
              Un client par ligne :{" "}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-zinc-200">
                Nom ; WhatsApp ; Montant (optionnel) ; Date fin JJ/MM/AAAA (optionnel) ; Profil (optionnel)
              </code>
            </p>
            <textarea
              rows={6}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Moussa Diop ; 77 458 12 90 ; 3000 ; 25/12/2026 ; Profil 1\nFatou Ndiaye ; 78 312 44 18 ; 2500\nIbrahima Fall ; +221 76 500 11 22`}
              className="w-full rounded-xl border border-white/10 bg-[#0a0c10] p-3.5 font-mono text-xs text-white placeholder-zinc-600 outline-none focus:border-[#E50914]"
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#0a0c10] p-6 text-center">
            <FileSpreadsheet className="mx-auto h-8 w-8 text-emerald-400" />
            <p className="mt-2 text-xs text-zinc-300">
              {excelFileName
                ? `Fichier chargé : ${excelFileName}`
                : "Sélectionnez un fichier Excel (.xlsx, .xls) ou .csv avec au minimum les colonnes Nom et WhatsApp."}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Upload className="h-3.5 w-3.5" />
              Choisir un fichier Excel / CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelUpload}
              className="hidden"
            />
          </div>
        )}

        <label className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0a0c10] px-4 py-2.5 text-xs text-zinc-200">
          <span>Marquer ces abonnements comme déjà payés (encaisser la recette)</span>
          <input
            type="checkbox"
            checked={recordAsPaid}
            onChange={(e) => setRecordAsPaid(e.target.checked)}
            className="h-4 w-4 accent-[#E50914]"
          />
        </label>

        {/* Preview */}
        {activeRows.length > 0 && (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#0b0d13] p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {activeRows.length} client(s) prêt(s) à importer
              </span>
            </div>
            <div className="max-h-44 overflow-y-auto divide-y divide-white/6 text-xs">
              {activeRows.slice(0, 20).map((r, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-1.5"
                >
                  <div>
                    <span className="font-semibold text-white">{r.name}</span>{" "}
                    <span className="font-mono text-zinc-400">
                      ({r.whatsapp})
                    </span>
                  </div>
                  <div className="font-mono text-zinc-300">
                    {formatFCFA(r.priceFcfa)} • fin {formatDateFr(r.endDate)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={importing || activeRows.length === 0}
            onClick={handleImport}
            className="crimson-glow flex items-center gap-2 rounded-xl bg-[#E50914] px-5 py-2 text-sm font-semibold text-white hover:bg-[#c80711] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {importing
              ? "Importation..."
              : `Importer ${activeRows.length} client(s)`}
          </button>
        </div>
      </div>
    </div>
  );
}
