import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  numeric,
  real,
  jsonb,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["owner", "member", "admin"]);
export const rosterStatus = pgEnum("roster_status", ["draft", "approved"]);
export const pose = pgEnum("pose", ["front", "side", "back", "close_up"]);
export const orderStatus = pgEnum("order_status", [
  "draft",
  "submitted",
  "processing",
  "in_review",
  "delivered",
  "needs_attention",
]);
export const garmentCategory = pgEnum("garment_category", ["tops", "bottoms", "one-pieces", "auto"]);
export const generationStep = pgEnum("generation_step", ["cleanup", "tryon", "scene", "upscale", "face_check"]);
export const generationStatus = pgEnum("generation_status", ["running", "succeeded", "failed", "rejected"]);
export const reviewDecision = pgEnum("review_decision", ["approve", "reject"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
};

/** One row per brand (customer account). */
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  descopeTenantId: text("descope_tenant_id").unique(),
  creditBalance: integer("credit_balance").notNull().default(0),
  ...timestamps,
});

/** People who log in. Admins are you and your reviewers. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id),
  descopeUserId: text("descope_user_id").notNull().unique(),
  email: text("email"),
  role: userRole("role").notNull().default("owner"),
  ...timestamps,
});

/** The fixed AI models. */
export const rosterModels = pgTable("roster_models", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  gender: text("gender").notNull(),
  ageRange: text("age_range").notNull(),
  bodyType: text("body_type").notNull(),
  description: text("description").notNull().default(""),
  faceRefKey: text("face_ref_key"),
  status: rosterStatus("status").notNull().default("draft"),
  ...timestamps,
});

/** Approved base photos that every try-on starts from. */
export const modelShots = pgTable("model_shots", {
  id: uuid("id").primaryKey().defaultRandom(),
  rosterModelId: uuid("roster_model_id").notNull().references(() => rosterModels.id),
  pose: pose("pose").notNull(),
  background: text("background").notNull().default("studio white"),
  imageKey: text("image_key").notNull(),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

/** One photoshoot request. */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id),
    createdBy: uuid("created_by").notNull().references(() => users.id),
    status: orderStatus("status").notNull().default("draft"),
    /** Model shots chosen for this order; every garment is shot on each. */
    modelShotIds: uuid("model_shot_ids").array().notNull().default([]),
    /** Optional new pose or background, applied with the image-edit provider. */
    scenePrompt: text("scene_prompt"),
    highRes: boolean("high_res").notNull().default(false),
    shareToken: text("share_token").unique(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("orders_org_idx").on(t.orgId)],
);

/** Each uploaded product. Becomes the product catalogue for inventory later. */
export const garments = pgTable(
  "garments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id),
    orgId: uuid("org_id").notNull().references(() => organizations.id),
    category: garmentCategory("category").notNull().default("auto"),
    rawImageKey: text("raw_image_key").notNull(),
    cleanImageKey: text("clean_image_key"),
    /** Free-form product details: SKU, fabric, colour, care, brand-specific fields. */
    attributes: jsonb("attributes").$type<Record<string, unknown>>().notNull().default({}),
    ...timestamps,
  },
  (t) => [index("garments_order_idx").on(t.orderId)],
);

/** Every AI call, including failures, with its cost. */
export const generations = pgTable(
  "generations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    garmentId: uuid("garment_id").notNull().references(() => garments.id),
    modelShotId: uuid("model_shot_id").references(() => modelShots.id),
    step: generationStep("step").notNull(),
    provider: text("provider").notNull(),
    providerJobId: text("provider_job_id"),
    outputKey: text("output_key"),
    costUsd: numeric("cost_usd", { precision: 10, scale: 4 }).notNull().default("0"),
    faceScore: real("face_score"),
    attempt: integer("attempt").notNull().default(1),
    status: generationStatus("status").notNull().default("running"),
    error: text("error"),
    /** True on the image a reviewer should look at for this garment and shot. */
    isFinal: boolean("is_final").notNull().default(false),
    ...timestamps,
  },
  (t) => [index("generations_garment_idx").on(t.garmentId)],
);

/** The human check before delivery. */
export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  generationId: uuid("generation_id").notNull().references(() => generations.id),
  reviewerId: uuid("reviewer_id").notNull().references(() => users.id),
  decision: reviewDecision("decision").notNull(),
  reason: text("reason"),
  ...timestamps,
});

/** Every credit added or spent. */
export const creditLedger = pgTable("credit_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id),
  change: integer("change").notNull(),
  reason: text("reason").notNull(),
  generationId: uuid("generation_id").references(() => generations.id),
  ...timestamps,
});
