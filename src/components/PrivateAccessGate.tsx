"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import {
  authFetch,
  saveClientAuthToken,
  clearClientAuthToken,
} from "@/lib/client-auth";

export function PrivateAccessGate({
  lockEnabled,
  initialAuthenticated,
  children,
}: {
  lockEnabled: boolean;
  initialAuthenticated: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [unlocked, setUnlocked] = useState(
    !lockEnabled || initialAuthenticated
  );
  const [checkingToken, setCheckingToken] = useState(
    lockEnabled && !initialAuthenticated
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!lockEnabled || initialAuthenticated) return;

    let active = true;
    authFetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.authenticated) {
          setUnlocked(true);
        } else {
          clearClientAuthToken();
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingToken(false);
      });

    return () => {
      active = false;
    };
  }, [lockEnabled, initialAuthenticated]);

  if (unlocked) {
    return <>{children}</>;
  }

  if (checkingToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07080b]">
        <div className="crimson-glow flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E50914] text-xl font-black text-white animate-pulse">
          N
        </div>
      </div>
    );
  }

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Code d'accès incorrect.");
        return;
      }
      if (data.token) {
        saveClientAuthToken(data.token);
      }
      setUnlocked(true);
      router.refresh();
    } catch {
      setError("Erreur de connexion au serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07080b] px-4 py-12">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[600px] -translate-x-1/2 rounded-full bg-[#E50914]/15 blur-[130px]" />

      <div className="glass-panel relative z-10 w-full max-w-sm rounded-3xl p-8">
        <div className="mb-7 text-center">
          <div className="crimson-glow mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E50914] to-[#94050c] text-2xl font-black text-white">
            N
          </div>
          <h1 className="text-lg font-extrabold tracking-tight text-white">
            NETFLIX BUSINESS MANAGER
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Accès privé — Entrez votre code personnel
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type={showPassword ? "text" : "password"}
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe privé"
              className="w-full rounded-xl border border-white/10 bg-[#0a0c10] py-3 pr-11 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#E50914]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:text-white"
              aria-label="Afficher ou masquer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="crimson-glow flex w-full items-center justify-center gap-2 rounded-xl bg-[#E50914] py-3 text-sm font-semibold text-white transition hover:bg-[#c80711] disabled:opacity-50"
          >
            <span>{submitting ? "Vérification..." : "Ouvrir mon tableau de bord"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" />
          <span>Accès privé protégé • Safari &amp; Mobile</span>
        </div>
      </div>
    </div>
  );
}
