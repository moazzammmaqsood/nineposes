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

export const userRole = pgEnum("user_role", ["owner", "member", "admin", "model"]);
export const modelStatus = pgEnum("model_status", ["draft", "pending_verification", "live", "paused", "withdrawn"]);
export const pose = pgEnum("pose", [
  "front",
  "three_quarter_left",
  "three_quarter_right",
  "side_left",
  "side_right",
  "back",
  "close_up",
  "seated",
  "walking",
]);
export const coverage = pgEnum("coverage", ["modest", "standard", "revealing"]);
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
export const generationStatus = pgEnum("generation_status", ["running", "succeeded", "failed", "rejected", "blocked"]);
export const reviewDecision = pgEnum("review_decision", ["approve", "reject"]);
export const modelDecision = pgEnum("model_decision", ["pending", "approved", "objected"]);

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

/** A real person who has registered as a model. */
export const models = pgTable("models", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id),
  displayName: text("display_name").notNull(),
  gender: text("gender").notNull(),
  ageRange: text("age_range").notNull(),
  bodyType: text("body_type").notNull(),
  bio: text("bio").notNull().default(""),
  status: modelStatus("status").notNull().default("draft"),
  /** Live selfie used for the identity check and as the face reference. */
  selfieKey: text("selfie_key"),
  verificationScore: real("verification_score"),
  /** Comfort limits: the most revealing coverage they accept, and garment types they refuse. */
  maxCoverage: coverage("max_coverage").notNull().default("modest"),
  refusedKinds: text("refused_kinds").array().notNull().default([]),
  basePrice: integer("base_price").notNull().default(2),
  currentPrice: integer("current_price").notNull().default(2),
  ...timestamps,
});

/** The nine poses each model uploads; every try-on starts from one of these. */
export const modelShots = pgTable("model_shots", {
  id: uuid("id").primaryKey().defaultRandom(),
  modelId: uuid("model_id").notNull().references(() => models.id),
  pose: pose("pose").notNull(),
  imageKey: text("image_key").notNull(),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

/** Every licence a model signed, kept forever as proof of consent. */
export const consentRecords = pgTable("consent_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  modelId: uuid("model_id").notNull().references(() => models.id),
  licenceVersion: text("licence_version").notNull(),
  signedName: text("signed_name").notNull(),
  ip: text("ip"),
  signedAt: timestamp("signed_at", { withTimezone: true }).notNull().defaultNow(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
});

/** A model objecting to an image of themselves, with their reason. */
export const modelReports = pgTable("model_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  modelId: uuid("model_id").notNull().references(() => models.id),
  generationId: uuid("generation_id").notNull().references(() => generations.id),
  reason: text("reason").notNull(),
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
    /** Coverage and type from the automatic garment check, used to respect model comfort limits. */
    classification: jsonb("classification").$type<{ coverage: "modest" | "standard" | "revealing"; kind: string; reason: string }>(),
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
    /** Small watermarked copy brands see until the image is unlocked. */
    previewKey: text("preview_key"),
    /** The model's say: brands can use the image once approved, or once unlockAt passes with no objection. */
    modelDecision: modelDecision("model_decision"),
    modelDecisionAt: timestamp("model_decision_at", { withTimezone: true }),
    unlockAt: timestamp("unlock_at", { withTimezone: true }),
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
