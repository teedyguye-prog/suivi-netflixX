import {
  db,
  pool,
  users,
  appSettings,
  clients,
  subscriptions,
  payments,
  expenses,
  activityLogs,
} from "@/db";
import { count } from "drizzle-orm";
import { hashPassword } from "@/lib/auth";
import { addDays, addMonthsSafe, getTodayDakar } from "@/lib/dates";

let seedPromise: Promise<void> | null = null;

async function ensureSchemaTables(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "users" (
      "id" serial PRIMARY KEY NOT NULL,
      "username" text NOT NULL UNIQUE,
      "display_name" text DEFAULT 'Administrateur' NOT NULL,
      "password_hash" text NOT NULL,
      "is_default_password" boolean DEFAULT true NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "app_settings" (
      "id" serial PRIMARY KEY NOT NULL,
      "business_name" text DEFAULT 'NETFLIX BUSINESS MANAGER' NOT NULL,
      "owner_name" text DEFAULT 'Gérant Sénégal' NOT NULL,
      "currency" text DEFAULT 'FCFA' NOT NULL,
      "price_1_month" integer DEFAULT 3000 NOT NULL,
      "price_2_months" integer DEFAULT 5500 NOT NULL,
      "price_3_months" integer DEFAULT 8000 NOT NULL,
      "price_4_months" integer DEFAULT 10500 NOT NULL,
      "price_5_months" integer DEFAULT 13000 NOT NULL,
      "price_6_months" integer DEFAULT 15000 NOT NULL,
      "price_12_months" integer DEFAULT 28000 NOT NULL,
      "whatsapp_template_expiring" text DEFAULT 'Bonjour {nom}, votre abonnement Netflix arrive à expiration dans {jours} jour(s) (le {date_fin}). Souhaitez-vous renouveler dès maintenant par Wave ou Orange Money ?' NOT NULL,
      "whatsapp_template_expired" text DEFAULT 'Bonjour {nom}, votre abonnement Netflix a expiré le {date_fin}. Renouvelez dès maintenant pour réactiver votre accès immédiatement !' NOT NULL,
      "whatsapp_template_unpaid" text DEFAULT 'Bonjour {nom}, le règlement de {reste} FCFA pour votre abonnement Netflix (du {date_debut} au {date_fin}) est en attente. Merci de nous faire parvenir le paiement par Wave ou Orange Money.' NOT NULL,
      "seeded" boolean DEFAULT false NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "netflix_accounts" (
      "id" serial PRIMARY KEY NOT NULL,
      "account_name" text NOT NULL,
      "email" text NOT NULL,
      "password" text DEFAULT '' NOT NULL,
      "max_profiles" integer DEFAULT 5 NOT NULL,
      "renewal_date" date NOT NULL,
      "monthly_cost_fcfa" integer DEFAULT 0 NOT NULL,
      "notes" text DEFAULT '' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "clients" (
      "id" serial PRIMARY KEY NOT NULL,
      "name" text NOT NULL,
      "whatsapp" text NOT NULL,
      "notes" text DEFAULT '' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "subscriptions" (
      "id" serial PRIMARY KEY NOT NULL,
      "client_id" integer NOT NULL REFERENCES "clients"("id") ON DELETE CASCADE,
      "netflix_account_id" integer REFERENCES "netflix_accounts"("id") ON DELETE SET NULL,
      "profile_slot" integer,
      "profile_pin" text DEFAULT '' NOT NULL,
      "duration_months" integer NOT NULL,
      "start_date" date NOT NULL,
      "end_date" date NOT NULL,
      "price_fcfa" integer NOT NULL,
      "paid_amount_fcfa" integer DEFAULT 0 NOT NULL,
      "payment_status" text DEFAULT 'paid' NOT NULL,
      "kind" text DEFAULT 'initial' NOT NULL,
      "plan_label" text DEFAULT 'Netflix Premium 4K' NOT NULL,
      "notes" text DEFAULT '' NOT NULL,
      "is_current" boolean DEFAULT true NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "payments" (
      "id" serial PRIMARY KEY NOT NULL,
      "client_id" integer NOT NULL REFERENCES "clients"("id") ON DELETE CASCADE,
      "subscription_id" integer REFERENCES "subscriptions"("id") ON DELETE SET NULL,
      "amount_fcfa" integer NOT NULL,
      "payment_date" date NOT NULL,
      "payment_method" text DEFAULT 'Wave' NOT NULL,
      "reference" text DEFAULT '' NOT NULL,
      "notes" text DEFAULT '' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "expenses" (
      "id" serial PRIMARY KEY NOT NULL,
      "category" text DEFAULT 'netflix_account' NOT NULL,
      "description" text NOT NULL,
      "amount_fcfa" integer NOT NULL,
      "expense_date" date NOT NULL,
      "related_subscription_id" integer UNIQUE,
      "notes" text DEFAULT '' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "activity_logs" (
      "id" serial PRIMARY KEY NOT NULL,
      "action_type" text NOT NULL,
      "entity_type" text NOT NULL,
      "entity_id" integer,
      "summary" text NOT NULL,
      "metadata" jsonb DEFAULT '{}'::jsonb,
      "created_at" timestamp DEFAULT now() NOT NULL
    );

    ALTER TABLE "app_settings" ADD COLUMN IF NOT EXISTS "price_6_months" integer DEFAULT 15000 NOT NULL;
    ALTER TABLE "app_settings" ADD COLUMN IF NOT EXISTS "price_12_months" integer DEFAULT 28000 NOT NULL;
    ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "netflix_account_id" integer REFERENCES "netflix_accounts"("id") ON DELETE SET NULL;
    ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "profile_slot" integer;
    ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "profile_pin" text DEFAULT '' NOT NULL;
  `);
}

export async function ensureDatabaseReady(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      await ensureSchemaTables();

      const [userCount] = await db.select({ value: count() }).from(users);
      if ((userCount?.value ?? 0) > 0) {
        return;
      }

      const today = getTodayDakar();

      // 1. Default admin user (admin / Netflix2026!)
      await db
        .insert(users)
        .values({
          username: "admin",
          displayName: "Gérant Dakar",
          passwordHash: hashPassword("Netflix2026!"),
          isDefaultPassword: true,
        })
        .onConflictDoNothing();

      // 2. App Settings
      const [settingsCount] = await db
        .select({ value: count() })
        .from(appSettings);
      if ((settingsCount?.value ?? 0) === 0) {
        await db.insert(appSettings).values({
          businessName: "NETFLIX BUSINESS MANAGER",
          ownerName: "Gérant Dakar",
          currency: "FCFA",
          price1Month: 3000,
          price2Months: 5500,
          price3Months: 8000,
          price4Months: 10500,
          price5Months: 13000,
          seeded: true,
        });
      }

      // Check if clients already exist (e.g. partial seed)
      const [clientCount] = await db.select({ value: count() }).from(clients);
      if ((clientCount?.value ?? 0) > 0) {
        return;
      }

      // 3. Seed realistic Senegalese clients & subscriptions across all statuses
      const seedClients = [
        {
          name: "Moussa Diop",
          whatsapp: "+221 77 458 12 90",
          notes: "Profil 1 — Compte Alpha 4K (Plateau, Dakar). Paie toujours par Wave.",
          planLabel: "Netflix Premium 4K • Profil 1",
          history: [
            {
              durationMonths: 2,
              startDate: addMonthsSafe(addDays(today, -15), -2),
              priceFcfa: 5500,
              paidAmountFcfa: 5500,
              method: "Wave",
              kind: "initial",
            },
          ],
          current: {
            durationMonths: 3,
            startDate: addDays(today, -15),
            priceFcfa: 8000,
            paidAmountFcfa: 8000,
            method: "Wave",
            paymentDate: addDays(today, -15),
            kind: "renewal",
          },
        },
        {
          name: "Fatou Ndiaye",
          whatsapp: "+221 78 312 44 18",
          notes: "Profil 2 — Compte Alpha 4K (Almadies). Préfère Orange Money.",
          planLabel: "Netflix Premium 4K • Profil 2",
          history: [],
          current: {
            durationMonths: 1,
            startDate: today,
            priceFcfa: 3000,
            paidAmountFcfa: 3000,
            method: "Orange Money",
            paymentDate: today,
            kind: "initial",
          },
        },
        {
          name: "Cheikh Tidiane Fall",
          whatsapp: "+221 77 621 09 34",
          notes: "Client VIP — Prend souvent des formules 5 mois pour sa famille à Mermoz.",
          planLabel: "Netflix Premium 4K • 2 Écrans",
          history: [],
          current: {
            durationMonths: 5,
            startDate: addDays(today, -20),
            priceFcfa: 22000,
            paidAmountFcfa: 22000,
            method: "Wave",
            paymentDate: addDays(today, -20),
            kind: "initial",
          },
        },
        {
          name: "Aminata Sow",
          whatsapp: "+221 76 894 21 05",
          notes: "Expire demain — envoyer un rappel WhatsApp amical en soirée.",
          planLabel: "Netflix Premium 4K • Profil 3",
          history: [
            {
              durationMonths: 1,
              startDate: addMonthsSafe(addDays(today, 1), -2),
              priceFcfa: 3000,
              paidAmountFcfa: 3000,
              method: "Wave",
              kind: "initial",
            },
          ],
          current: {
            durationMonths: 1,
            // Ends tomorrow => 1 day remaining (24h alert!)
            startDate: addMonthsSafe(addDays(today, 1), -1),
            priceFcfa: 3000,
            paidAmountFcfa: 3000,
            method: "Wave",
            paymentDate: addMonthsSafe(addDays(today, 1), -1),
            kind: "renewal",
          },
        },
        {
          name: "Ibrahima Ba",
          whatsapp: "+221 77 109 87 65",
          notes: "Expire aujourd'hui — étudiant UCAD, règle souvent via Wave le soir.",
          planLabel: "Netflix Premium 4K • Profil 4",
          history: [],
          current: {
            durationMonths: 1,
            // Ends today => 0 days remaining (24h urgent!)
            startDate: addMonthsSafe(today, -1),
            priceFcfa: 3000,
            paidAmountFcfa: 3000,
            method: "Wave",
            paymentDate: addMonthsSafe(today, -1),
            kind: "initial",
          },
        },
        {
          name: "Mariama Diallo",
          whatsapp: "+221 78 540 33 71",
          notes: "Expire dans 3 jours — bonne cliente régulière à Sacré-Cœur.",
          planLabel: "Netflix Premium 4K • Profil 5",
          history: [],
          current: {
            durationMonths: 2,
            // Ends in 3 days => <= 3d alert!
            startDate: addMonthsSafe(addDays(today, 3), -2),
            priceFcfa: 5500,
            paidAmountFcfa: 5500,
            method: "Orange Money",
            paymentDate: addMonthsSafe(addDays(today, 3), -2),
            kind: "initial",
          },
        },
        {
          name: "Ousmane Sarr",
          whatsapp: "+221 77 732 60 12",
          notes: "Expire dans 6 jours — TV Salon uniquement.",
          planLabel: "Netflix Premium 4K • Profil 1 (Compte Beta)",
          history: [],
          current: {
            durationMonths: 1,
            // Ends in 6 days => <= 7d alert!
            startDate: addMonthsSafe(addDays(today, 6), -1),
            priceFcfa: 3000,
            paidAmountFcfa: 3000,
            method: "Free Money",
            paymentDate: addMonthsSafe(addDays(today, 6), -1),
            kind: "initial",
          },
        },
        {
          name: "Ndeye Fatou Gueye",
          whatsapp: "+221 77 915 48 22",
          notes: "Abonnement expiré depuis 3 jours — relancer par WhatsApp.",
          planLabel: "Netflix Premium 4K • Profil 2 (Compte Beta)",
          history: [],
          current: {
            durationMonths: 1,
            // Ended 3 days ago => expired!
            startDate: addMonthsSafe(addDays(today, -3), -1),
            priceFcfa: 3000,
            paidAmountFcfa: 3000,
            method: "Wave",
            paymentDate: addMonthsSafe(addDays(today, -3), -1),
            kind: "initial",
          },
        },
        {
          name: "Modou Kara Faye",
          whatsapp: "+221 70 412 55 89",
          notes: "A promis le paiement Wave aujourd'hui — accès activé en avance.",
          planLabel: "Netflix Premium 4K • Profil 3 (Compte Beta)",
          history: [],
          current: {
            durationMonths: 2,
            startDate: addDays(today, -2),
            priceFcfa: 5500,
            paidAmountFcfa: 0, // Unpaid! Triggers unpaid payment alert
            method: "Wave",
            paymentDate: addDays(today, -2),
            kind: "initial",
          },
        },
        {
          name: "Khady Mbaye",
          whatsapp: "+221 78 225 79 04",
          notes: "Acompte versé de 5 000 FCFA, reste 5 500 FCFA à encaisser.",
          planLabel: "Netflix Premium 4K • Formule 4 Mois",
          history: [],
          current: {
            durationMonths: 4,
            startDate: addDays(today, -5),
            priceFcfa: 10500,
            paidAmountFcfa: 5000, // Partial payment!
            method: "Orange Money",
            paymentDate: addDays(today, -5),
            kind: "initial",
          },
        },
      ];

      for (const item of seedClients) {
        const [createdClient] = await db
          .insert(clients)
          .values({
            name: item.name,
            whatsapp: item.whatsapp,
            notes: item.notes,
          })
          .returning();

        // Historical subscriptions (isCurrent = false)
        for (const hist of item.history) {
          const histEnd = addMonthsSafe(hist.startDate, hist.durationMonths);
          const [histSub] = await db
            .insert(subscriptions)
            .values({
              clientId: createdClient.id,
              durationMonths: hist.durationMonths,
              startDate: hist.startDate,
              endDate: histEnd,
              priceFcfa: hist.priceFcfa,
              paidAmountFcfa: hist.paidAmountFcfa,
              paymentStatus: "paid",
              kind: hist.kind,
              planLabel: item.planLabel,
              isCurrent: false,
            })
            .returning();

          if (hist.paidAmountFcfa > 0) {
            await db.insert(payments).values({
              clientId: createdClient.id,
              subscriptionId: histSub.id,
              amountFcfa: hist.paidAmountFcfa,
              paymentDate: hist.startDate,
              paymentMethod: hist.method,
              reference: `TX-${histSub.id}01`,
              notes: `Paiement initial (${hist.durationMonths} mois)`,
            });
          }
        }

        // Current subscription
        const curEnd = addMonthsSafe(
          item.current.startDate,
          item.current.durationMonths
        );
        const payStatus =
          item.current.paidAmountFcfa >= item.current.priceFcfa
            ? "paid"
            : item.current.paidAmountFcfa > 0
              ? "partial"
              : "unpaid";

        const [curSub] = await db
          .insert(subscriptions)
          .values({
            clientId: createdClient.id,
            durationMonths: item.current.durationMonths,
            startDate: item.current.startDate,
            endDate: curEnd,
            priceFcfa: item.current.priceFcfa,
            paidAmountFcfa: item.current.paidAmountFcfa,
            paymentStatus: payStatus,
            kind: item.current.kind,
            planLabel: item.planLabel,
            isCurrent: true,
          })
          .returning();

        if (item.current.paidAmountFcfa > 0) {
          await db.insert(payments).values({
            clientId: createdClient.id,
            subscriptionId: curSub.id,
            amountFcfa: item.current.paidAmountFcfa,
            paymentDate: item.current.paymentDate,
            paymentMethod: item.current.method,
            reference: `WV-${curSub.id}88`,
            notes:
              payStatus === "partial"
                ? "Acompte versé"
                : `Règlement abonnement ${item.current.durationMonths} mois`,
          });
        }
      }

      // 4. Add historical extra receipts & expenses across the last 3 months so financial charts are rich
      const m1 = addMonthsSafe(today, -2);
      const m2 = addMonthsSafe(today, -1);

      const seedExpenses = [
        {
          category: "netflix_account",
          description: "Renouvellement Compte Maître Netflix 4K (Alpha)",
          amountFcfa: 7500,
          expenseDate: m1,
          notes: "Carte virtuelle Dakar — 5 profils",
        },
        {
          category: "netflix_account",
          description: "Renouvellement Compte Maître Netflix 4K (Beta)",
          amountFcfa: 7500,
          expenseDate: m2,
          notes: "Carte virtuelle — 5 profils",
        },
        {
          category: "marketing",
          description: "Sponsoring WhatsApp / Instagram Dakar",
          amountFcfa: 4000,
          expenseDate: addDays(today, -12),
          notes: "Campagne acquisition nouveaux abonnés",
        },
        {
          category: "netflix_account",
          description: "Achat 2 Comptes Netflix Premium 4K (Mois en cours)",
          amountFcfa: 15000,
          expenseDate: addDays(today, -4),
          notes: "Coût mensuel fournisseur (Alpha + Beta)",
        },
        {
          category: "telecom",
          description: "Pass Internet Fibre / Data Mobile",
          amountFcfa: 2500,
          expenseDate: today,
          notes: "Gestion support client WhatsApp",
        },
        {
          category: "transfer_fees",
          description: "Frais de retrait & carte virtuelle",
          amountFcfa: 1000,
          expenseDate: addDays(today, -1),
          notes: "Frais opérateurs Wave / Orange Money",
        },
      ];

      await db.insert(expenses).values(seedExpenses);

      // 5. Initial Activity Logs
      await db.insert(activityLogs).values([
        {
          actionType: "CLIENT_CREATED",
          entityType: "client",
          summary: "Initialisation du portefeuille — 10 clients Sénégal importés",
          metadata: { count: seedClients.length },
        },
        {
          actionType: "PAYMENT_RECORDED",
          entityType: "payment",
          summary: "Paiement reçu de Fatou Ndiaye (+3 000 FCFA via Orange Money)",
          metadata: { amountFcfa: 3000, method: "Orange Money" },
        },
        {
          actionType: "EXPENSE_CREATED",
          entityType: "expense",
          summary: "Dépense enregistrée : Pass Internet Fibre / Data Mobile (-2 500 FCFA)",
          metadata: { amountFcfa: 2500 },
        },
      ]);
    } catch (error) {
      // Reset lock if failed so subsequent requests can retry
      seedPromise = null;
      console.error("Database bootstrap error:", error);
      throw error;
    }
  })();

  return seedPromise;
}
