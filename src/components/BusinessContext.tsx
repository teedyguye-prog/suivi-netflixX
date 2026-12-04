"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { DashboardPayload, EnrichedClient, EnrichedSubscription } from "@/lib/analytics";
import { authFetch } from "@/lib/client-auth";

export interface ToastItem {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

export interface NewClientPrefill {
  netflixAccountId?: number;
  profileSlot?: number;
}

interface BusinessContextValue {
  snapshot: DashboardPayload | null;
  loading: boolean;
  refreshing: boolean;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  refresh: () => Promise<void>;
  showToast: (message: string, type?: "success" | "error" | "info") => void;
  // Modals & Drawers
  clientModalState: {
    open: boolean;
    editingClient: EnrichedClient | null;
    prefill?: NewClientPrefill | null;
  };
  openNewClientModal: (prefill?: NewClientPrefill) => void;
  openEditClientModal: (client: EnrichedClient) => void;
  closeClientModal: () => void;
  renewModalSub: EnrichedSubscription | null;
  openRenewModal: (sub: EnrichedSubscription) => void;
  closeRenewModal: () => void;
  paymentModalOpen: boolean;
  paymentModalSub: EnrichedSubscription | null;
  paymentModalClient: EnrichedClient | null;
  openPaymentModal: (opts?: {
    subscription?: EnrichedSubscription | null;
    client?: EnrichedClient | null;
  }) => void;
  closePaymentModal: () => void;
  drawerClient: EnrichedClient | null;
  openClientDrawer: (client: EnrichedClient) => void;
  closeClientDrawer: () => void;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export function BusinessProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modal states
  const [clientModalState, setClientModalState] = useState<{
    open: boolean;
    editingClient: EnrichedClient | null;
    prefill?: NewClientPrefill | null;
  }>({ open: false, editingClient: null, prefill: null });
  const [renewModalSub, setRenewModalSub] =
    useState<EnrichedSubscription | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalSub, setPaymentModalSub] =
    useState<EnrichedSubscription | null>(null);
  const [paymentModalClient, setPaymentModalClient] =
    useState<EnrichedClient | null>(null);
  const [drawerClientId, setDrawerClientId] = useState<number | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "info" = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await authFetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Erreur de chargement");
      }
      const data = (await res.json()) as DashboardPayload;
      setSnapshot(data);
    } catch (err) {
      console.error(err);
      showToast("Erreur lors de l'actualisation des données.", "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    authFetch("/api/dashboard", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) throw new Error("Erreur de chargement");
        const data = (await res.json()) as DashboardPayload;
        if (active) {
          setSnapshot(data);
        }
      })
      .catch((err) => {
        console.error(err);
        if (active) {
          showToast("Erreur lors de l'actualisation des données.", "error");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const drawerClient =
    drawerClientId && snapshot
      ? snapshot.clients.find((c) => c.id === drawerClientId) ?? null
      : null;

  return (
    <BusinessContext.Provider
      value={{
        snapshot,
        loading,
        refreshing,
        globalSearch,
        setGlobalSearch,
        refresh,
        showToast,
        clientModalState,
        openNewClientModal: (prefill) =>
          setClientModalState({
            open: true,
            editingClient: null,
            prefill: prefill ?? null,
          }),
        openEditClientModal: (client) =>
          setClientModalState({
            open: true,
            editingClient: client,
            prefill: null,
          }),
        closeClientModal: () =>
          setClientModalState({
            open: false,
            editingClient: null,
            prefill: null,
          }),
        renewModalSub,
        openRenewModal: (sub) => setRenewModalSub(sub),
        closeRenewModal: () => setRenewModalSub(null),
        paymentModalOpen,
        paymentModalSub,
        paymentModalClient,
        openPaymentModal: (opts = {}) => {
          setPaymentModalSub(opts.subscription ?? null);
          setPaymentModalClient(opts.client ?? null);
          setPaymentModalOpen(true);
        },
        closePaymentModal: () => {
          setPaymentModalOpen(false);
          setPaymentModalSub(null);
          setPaymentModalClient(null);
        },
        drawerClient,
        openClientDrawer: (client) => setDrawerClientId(client.id),
        closeClientDrawer: () => setDrawerClientId(null),
      }}
    >
      {children}

      {/* Global Toast Container */}
      <div className="pointer-events-none fixed right-4 bottom-20 z-[100] flex max-w-sm flex-col gap-2 sm:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md transition-all ${
              t.type === "error"
                ? "border-red-500/40 bg-red-950/90 text-red-100"
                : t.type === "info"
                  ? "border-sky-500/40 bg-slate-900/95 text-sky-100"
                  : "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                t.type === "error"
                  ? "bg-red-400"
                  : t.type === "info"
                    ? "bg-sky-400"
                    : "bg-emerald-400"
              }`}
            />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const ctx = useContext(BusinessContext);
  if (!ctx) {
    throw new Error("useBusiness must be used within BusinessProvider");
  }
  return ctx;
}
