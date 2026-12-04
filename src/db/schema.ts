import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull().default("Administrateur"),
  passwordHash: text("password_hash").notNull(),
  isDefaultPassword: boolean("is_default_password").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const appSettings = pgTable("app_settings", {
  id: serial("id").primaryKey(),
  businessName: text("business_name")
    .notNull()
    .default("NETFLIX BUSINESS MANAGER"),
  ownerName: text("owner_name").notNull().default("Gérant Sénégal"),
  currency: text("currency").notNull().default("FCFA"),
  price1Month: integer("price_1_month").notNull().default(3000),
  price2Months: integer("price_2_months").notNull().default(5500),
  price3Months: integer("price_3_months").notNull().default(8000),
  price4Months: integer("price_4_months").notNull().default(10500),
  price5Months: integer("price_5_months").notNull().default(13000),
  price6Months: integer("price_6_months").notNull().default(15000),
  price12Months: integer("price_12_months").notNull().default(28000),
  whatsappTemplateExpiring: text("whatsapp_template_expiring")
    .notNull()
    .default(
      "Bonjour {nom}, votre abonnement Netflix arrive à expiration dans {jours} jour(s) (le {date_fin}). Souhaitez-vous renouveler dès maintenant par Wave ou Orange Money ?"
    ),
  whatsappTemplateExpired: text("whatsapp_template_expired")
    .notNull()
    .default(
      "Bonjour {nom}, votre abonnement Netflix a expiré le {date_fin}. Renouvelez dès maintenant pour réactiver votre accès immédiatement !"
    ),
  whatsappTemplateUnpaid: text("whatsapp_template_unpaid")
    .notNull()
    .default(
      "Bonjour {nom}, le règlement de {reste} FCFA pour votre abonnement Netflix (du {date_debut} au {date_fin}) est en attente. Merci de nous faire parvenir le paiement par Wave ou Orange Money."
    ),
  seeded: boolean("seeded").notNull().default(false),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const netflixAccounts = pgTable("netflix_accounts", {
  id: serial("id").primaryKey(),
  accountName: text("account_name").notNull(),
  email: text("email").notNull(),
  password: text("password").notNull().default(""),
  maxProfiles: integer("max_profiles").notNull().default(5),
  renewalDate: date("renewal_date", { mode: "string" }).notNull(),
  monthlyCostFcfa: integer("monthly_cost_fcfa").notNull().default(0),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  whatsapp: text("whatsapp").notNull(),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id")
    .notNull()
    .references(() => clients.id, { onDelete: "cascade" }),
  netflixAccountId: integer("netflix_account_id").references(
    () => netflixAccounts.id,
    { onDelete: "set null" }
  ),
  profileSlot: integer("profile_slot"),
  profilePin: text("profile_pin").notNull().default(""),
  durationMonths: integer("duration_months").notNull(), // 1..12+
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  priceFcfa: integer("price_fcfa").notNull(),
  paidAmountFcfa: integer("paid_amount_fcfa").notNull().default(0),
  paymentStatus: text("payment_status").notNull().default("paid"), // 'paid' | 'partial' | 'unpaid'
  kind: text("kind").notNull().default("initial"), // 'initial' | 'renewal'
  planLabel: text("plan_label").notNull().default("Netflix Premium 4K"),
  notes: text("notes").notNull().default(""),
  isCurrent: boolean("is_current").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id")
    .notNull()
    .references(() => clients.id, { onDelete: "cascade" }),
  subscriptionId: integer("subscription_id").references(
    () => subscriptions.id,
    {
      onDelete: "set null",
    }
  ),
  amountFcfa: integer("amount_fcfa").notNull(),
  paymentDate: date("payment_date", { mode: "string" }).notNull(),
  paymentMethod: text("payment_method").notNull().default("Wave"),
  reference: text("reference").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  category: text("category").notNull().default("netflix_account"),
  description: text("description").notNull(),
  amountFcfa: integer("amount_fcfa").notNull(),
  expenseDate: date("expense_date", { mode: "string" }).notNull(),
  relatedSubscriptionId: integer("related_subscription_id").unique(),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  actionType: text("action_type").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  summary: text("summary").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type AppSettings = typeof appSettings.$inferSelect;
export type NetflixAccount = typeof netflixAccounts.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
