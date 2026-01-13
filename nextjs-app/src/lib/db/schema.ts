import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, pgEnum, index, unique, jsonb, serial } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const userRoleEnum = pgEnum("user_role", ["consumer", "dealer_user", "admin"]);
export const leadStatusEnum = pgEnum("lead_status", ["new", "contacted", "qualified", "converted", "lost"]);
export const feedTypeEnum = pgEnum("feed_type", ["csv", "xml", "json", "api", "ftp", "manual_upload"]);
export const feedStatusEnum = pgEnum("feed_status", ["active", "paused", "error"]);
export const importJobStatusEnum = pgEnum("import_job_status", ["pending", "running", "completed", "failed", "cancelled"]);
export const scheduleFrequencyEnum = pgEnum("schedule_frequency", ["manual", "hourly", "every_6_hours", "daily", "weekly"]);
export const articleStatusEnum = pgEnum("article_status", ["draft", "published", "archived"]);
export const adZoneStatusEnum = pgEnum("ad_zone_status", ["active", "paused", "archived"]);
export const lineItemStatusEnum = pgEnum("line_item_status", ["active", "paused", "completed", "cancelled"]);
export const creativeTypeEnum = pgEnum("creative_type", ["image", "html5", "video", "native", "third_party_tag"]);
export const creativeAuditStatusEnum = pgEnum("creative_audit_status", ["pending", "approved", "rejected"]);
export const pacingTypeEnum = pgEnum("pacing_type", ["even", "asap", "strict_daily"]);
export const attributeDataTypeEnum = pgEnum("attribute_data_type", ["text", "number", "boolean", "date", "url"]);
export const dealStatusEnum = pgEnum("deal_status", ["draft", "submitted", "reviewing", "approved", "declined", "expired"]);
export const listingStatusEnum = pgEnum("listing_status", ["draft", "pending_payment", "pending_approval", "approved", "live", "rejected", "expired", "sold"]);
export const packageTierEnum = pgEnum("package_tier", ["starter", "premium", "pro", "elite"]);
export const scraperFieldMappingStatusEnum = pgEnum("scraper_field_mapping_status", ["active", "inactive"]);
export const scraperImportStatusEnum = pgEnum("scraper_import_status", ["pending", "running", "completed", "failed", "partial"]);
export const adGenerationStatusEnum = pgEnum("ad_generation_status", ["pending", "generating", "completed", "failed"]);
export const seoHealthCheckEnum = pgEnum("seo_health_check_type", [
  "page_speed",
  "mobile_friendly",
  "ssl_certificate",
  "broken_links",
  "duplicate_content",
  "missing_meta_tags",
  "image_optimization",
  "crawl_errors",
  "sitemap_status",
  "robots_txt_status"
]);

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").unique(), // Nullable for OAuth users
  email: text("email").notNull().unique(),
  password: text("password"), // Nullable for OAuth users
  role: userRoleEnum("role").notNull().default("consumer"), // Legacy role field (kept for backward compatibility)
  roleId: varchar("role_id").references(() => roles.id), // New RBAC role reference (takes precedence if set)
  dealerId: varchar("dealer_id").references(() => dealers.id),
  zipcode: text("zipcode"), // User's saved zipcode preference
  preferredSearchDistance: text("preferred_search_distance"), // User's preferred search radius (e.g., "50", "500", "999999" for nationwide)
  lastLoginAt: timestamp("last_login_at"), // Track when user last logged in
  // OAuth fields
  googleId: text("google_id").unique(), // Google OAuth ID
  appleId: text("apple_id").unique(), // Apple OAuth ID
  firstName: text("first_name"), // From OAuth providers
  lastName: text("last_name"), // From OAuth providers
  profileImageUrl: text("profile_image_url"), // From OAuth providers
  // Public profile fields for Buildboard feature
  profileSlug: text("profile_slug").unique(), // URL-friendly slug for public profile (e.g., /u/johndoe)
  displayName: text("display_name"), // Public display name
  bio: text("bio"), // Profile bio/description
  isPublicProfile: boolean("is_public_profile").notNull().default(false), // Enable public profile
  websiteUrl: text("website_url"), // Optional personal website
  instagramHandle: text("instagram_handle"), // Optional Instagram
  youtubeHandle: text("youtube_handle"), // Optional YouTube
  tiktokHandle: text("tiktok_handle"), // Optional TikTok
  followerCount: integer("follower_count").notNull().default(0), // Cached follower count
  followingCount: integer("following_count").notNull().default(0), // Cached following count
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Full insert schema (for internal use only - admin operations)
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

// Public signup schema (used by signup endpoint - no role or dealerId)
export const signupUserSchema = insertUserSchema.pick({
  username: true,
  email: true,
  password: true,
});

export const selectUserSchema = createSelectSchema(users).omit({
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type SelectUser = z.infer<typeof selectUserSchema>;

// IP Zipcode Mapping table (for persistent zipcode storage by IP)
export const ipZipcodeMapping = pgTable("ip_zipcode_mapping", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ipAddress: text("ip_address").notNull().unique(),
  zipcode: text("zipcode").notNull(),
  lastUsed: timestamp("last_used").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertIpZipcodeSchema = createInsertSchema(ipZipcodeMapping).omit({
  id: true,
  createdAt: true,
});

export type InsertIpZipcode = z.infer<typeof insertIpZipcodeSchema>;
export type IpZipcode = typeof ipZipcodeMapping.$inferSelect;

// User Vehicle Views table (for logged-in users - tracks recently viewed vehicles)
export const userVehicleViews = pgTable("user_vehicle_views", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  viewedAt: timestamp("viewed_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("user_vehicle_views_user_id_idx").on(table.userId),
  viewedAtIdx: index("user_vehicle_views_viewed_at_idx").on(table.viewedAt),
}));

export const insertUserVehicleViewSchema = createInsertSchema(userVehicleViews).omit({
  id: true,
  viewedAt: true,
});

export type InsertUserVehicleView = z.infer<typeof insertUserVehicleViewSchema>;
export type UserVehicleView = typeof userVehicleViews.$inferSelect;

// User Search History table (for logged-in users - automatic search tracking)
export const userSearchHistory = pgTable("user_search_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  searchCriteria: text("search_criteria").notNull(), // JSON string of search filters
  resultCount: integer("result_count").notNull().default(0),
  searchedAt: timestamp("searched_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("user_search_history_user_id_idx").on(table.userId),
  searchedAtIdx: index("user_search_history_searched_at_idx").on(table.searchedAt),
}));

export const insertUserSearchHistorySchema = createInsertSchema(userSearchHistory).omit({
  id: true,
  searchedAt: true,
});

export type InsertUserSearchHistory = z.infer<typeof insertUserSearchHistorySchema>;
export type UserSearchHistory = typeof userSearchHistory.$inferSelect;

// Search Queries table (captures ALL search queries including anonymous)
export const searchQueries = pgTable("search_queries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  query: text("query"), // The text search query (if any)
  vertical: text("vertical").notNull(), // rv, boat, cycle, atv, auto, snowmobile
  filters: jsonb("filters"), // JSON object of all applied filters
  resultCount: integer("result_count").notNull().default(0),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }), // Optional - null for anonymous
  sessionId: text("session_id"), // Session identifier for anonymous tracking
  ipAddress: text("ip_address"), // For geographic analysis
  userAgent: text("user_agent"), // Browser/device info
  referer: text("referer"), // Where they came from
  clickedVehicleId: varchar("clicked_vehicle_id").references(() => vehicles.id, { onDelete: "set null" }), // If they clicked a result
  clickedAt: timestamp("clicked_at"), // When they clicked a result
  searchType: text("search_type").notNull().default("standard"), // standard, ai, autocomplete
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  verticalIdx: index("search_queries_vertical_idx").on(table.vertical),
  createdAtIdx: index("search_queries_created_at_idx").on(table.createdAt),
  userIdIdx: index("search_queries_user_id_idx").on(table.userId),
  queryIdx: index("search_queries_query_idx").on(table.query),
}));

export const insertSearchQuerySchema = createInsertSchema(searchQueries).omit({
  id: true,
  createdAt: true,
});

export type InsertSearchQuery = z.infer<typeof insertSearchQuerySchema>;
export type SearchQuery = typeof searchQueries.$inferSelect;

// ============================================================================
// ROLE-BASED ACCESS CONTROL (RBAC) TABLES
// ============================================================================

// Roles table - Predefined roles with module access
export const roles = pgTable("roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(), // e.g., super_admin, dealer_manager, sales_manager
  displayName: text("display_name").notNull(), // e.g., "Super Administrator"
  description: text("description"), // Role description
  isSystemRole: boolean("is_system_role").notNull().default(false), // Cannot be deleted/modified
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  nameIdx: index("roles_name_idx").on(table.name),
}));

export const insertRoleSchema = createInsertSchema(roles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertRole = z.infer<typeof insertRoleSchema>;
export type Role = typeof roles.$inferSelect;

// Permissions table - Module and action-level permissions
export const permissions = pgTable("permissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  module: text("module").notNull(), // e.g., vehicles, dealers, leads, seo, email_marketing
  action: text("action").notNull(), // e.g., view, create, edit, delete, manage
  displayName: text("display_name").notNull(), // e.g., "View Vehicles"
  description: text("description"), // Permission description
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  moduleActionIdx: unique("permissions_module_action_unique").on(table.module, table.action),
  moduleIdx: index("permissions_module_idx").on(table.module),
}));

export const insertPermissionSchema = createInsertSchema(permissions).omit({
  id: true,
  createdAt: true,
});

export type InsertPermission = z.infer<typeof insertPermissionSchema>;
export type Permission = typeof permissions.$inferSelect;

// Role Permissions junction table
export const rolePermissions = pgTable("role_permissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roleId: varchar("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  permissionId: varchar("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  rolePermissionIdx: unique("role_permissions_unique").on(table.roleId, table.permissionId),
  roleIdIdx: index("role_permissions_role_id_idx").on(table.roleId),
  permissionIdIdx: index("role_permissions_permission_id_idx").on(table.permissionId),
}));

export const insertRolePermissionSchema = createInsertSchema(rolePermissions).omit({
  id: true,
  createdAt: true,
});

export type InsertRolePermission = z.infer<typeof insertRolePermissionSchema>;
export type RolePermission = typeof rolePermissions.$inferSelect;

// ============================================================================
// DEALERS TABLE
// ============================================================================

// Dealers table
export const dealers = pgTable("dealers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  originalUuid: varchar("original_uuid"), // Preserve UUID from original data source
  status: text("status").notNull().default("active"), // active, inactive
  featured: boolean("featured").notNull().default(false), // Featured dealer status
  isVerified: boolean("is_verified").notNull().default(false), // Verified dealer with confirmed inventory
  
  // Basic Information
  name: text("name").notNull(),
  description: text("description"),
  shopTypes: text("shop_types").array(), // ATV, Auto, Boat, Cycle, PWC, RV, Snowmobile
  website: text("website"),
  operatingHours: text("operating_hours"), // JSON string for hours by day
  logoUrl: text("logo_url"),
  dealerImageUrls: text("dealer_image_urls").array(),
  dealerVideoUrl: text("dealer_video_url"),
  
  // Contact Information
  mainEmail: text("main_email"),
  partsEmail: text("parts_email"),
  serviceEmail: text("service_email"),
  salesEmail: text("sales_email"),
  customerServiceEmail: text("customer_service_email"),
  mainPhone: text("main_phone"),
  partsPhone: text("parts_phone"),
  servicePhone: text("service_phone"),
  salesPhone: text("sales_phone"),
  customerServicePhone: text("customer_service_phone"),
  
  // Contact Masking (for paid visibility control)
  maskMainPhone: boolean("mask_main_phone").notNull().default(true),
  maskMainEmail: boolean("mask_main_email").notNull().default(true),
  
  // Lead Routing / Notification Emails
  leadRoutingContactDealer: text("lead_routing_contact_dealer"), // Contact Dealer form
  leadRoutingRequestInfo: text("lead_routing_request_info"), // Request Info form
  leadRoutingRequestPrice: text("lead_routing_request_price"), // Request Price form
  leadRoutingTestDrive: text("lead_routing_test_drive"), // Schedule Test Drive form
  leadRoutingBuildMyDeal: text("lead_routing_build_my_deal"), // Build My Deal form
  leadRoutingPreQualify: text("lead_routing_pre_qualify"), // Pre-Qualify form
  leadRoutingGetMyOffer: text("lead_routing_get_my_offer"), // Get My Offer form
  leadRoutingAdfxml: text("lead_routing_adfxml"), // ADF/XML export endpoint
  
  // Location
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  zipcode: text("zipcode").notNull(),
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
  
  // Review Sites - Primary Platforms
  reviewUrlGoogle: text("review_url_google"),
  reviewUrlYelp: text("review_url_yelp"),
  reviewUrlFacebook: text("review_url_facebook"),
  reviewUrlBbb: text("review_url_bbb"),
  reviewUrlDealerrater: text("review_url_dealerrater"),
  
  // Review Sites - Additional Platforms
  reviewUrlTrustpilot: text("review_url_trustpilot"),
  reviewUrlConsumerAffairs: text("review_url_consumer_affairs"),
  reviewUrlCarsDotCom: text("review_url_cars_dot_com"),
  reviewUrlEdmunds: text("review_url_edmunds"),
  
  // Review Sites - Other (JSON array of {name, url})
  reviewUrlsOther: text("review_urls_other"), // JSON string
  
  // Review Scores (30-day aggregation) - Primary Platforms
  googleScore: decimal("google_score", { precision: 3, scale: 2 }), // 0.00-5.00
  googleReviewCount: integer("google_review_count").default(0),
  yelpScore: decimal("yelp_score", { precision: 3, scale: 2 }), // 0.00-5.00
  yelpReviewCount: integer("yelp_review_count").default(0),
  facebookScore: decimal("facebook_score", { precision: 3, scale: 2 }), // 0.00-5.00
  facebookReviewCount: integer("facebook_review_count").default(0),
  bbbScore: text("bbb_score"), // A+, A, B+, etc. (BBB uses letter grades)
  bbbReviewCount: integer("bbb_review_count").default(0),
  dealerraterScore: decimal("dealerrater_score", { precision: 3, scale: 2 }), // 0.00-5.00
  dealerraterReviewCount: integer("dealerrater_review_count").default(0),
  
  // Review Scores (30-day aggregation) - Additional Platforms
  trustpilotScore: decimal("trustpilot_score", { precision: 3, scale: 2 }), // 0.00-5.00
  trustpilotReviewCount: integer("trustpilot_review_count").default(0),
  consumerAffairsScore: decimal("consumer_affairs_score", { precision: 3, scale: 2 }), // 0.00-5.00
  consumerAffairsReviewCount: integer("consumer_affairs_review_count").default(0),
  carsDotComScore: decimal("cars_dot_com_score", { precision: 3, scale: 2 }), // 0.00-5.00
  carsDotComReviewCount: integer("cars_dot_com_review_count").default(0),
  edmundsScore: decimal("edmunds_score", { precision: 3, scale: 2 }), // 0.00-5.00
  edmundsReviewCount: integer("edmunds_review_count").default(0),
  
  // Aggregate Score (30-day weighted average)
  aggregateScore: decimal("aggregate_score", { precision: 3, scale: 2 }), // 0.00-5.00
  aggregateReviewCount: integer("aggregate_review_count").default(0), // Total from all platforms
  lastAggregatedAt: timestamp("last_aggregated_at"), // When scores were last updated
  
  // Response Time Metrics
  avgResponseTimeMinutes: integer("avg_response_time_minutes"), // Average response time in minutes
  responseTimeLastUpdated: timestamp("response_time_last_updated"), // When response time was last calculated
  
  // Legacy fields (kept for compatibility)
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  rating: decimal("rating", { precision: 3, scale: 2 }).default("4.5"),
  reviewCount: integer("review_count").default(0),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("dealers_status_idx").on(table.status),
  featuredIdx: index("dealers_featured_idx").on(table.featured),
}));

export const insertDealerSchema = createInsertSchema(dealers).omit({
  id: true,
  createdAt: true,
}).extend({
  shopTypes: z.array(z.string()).min(1, "At least one shop type is required"),
}).refine(
  (data) => {
    // Coordinates are REQUIRED for dealers (needed for map view and distance searches)
    if (!data.latitude || !data.longitude) {
      return false;
    }
    return true;
  },
  {
    message: "Dealer coordinates (latitude/longitude) are required for map display and distance-based searches",
    path: ["latitude"],
  }
);

export type InsertDealer = z.infer<typeof insertDealerSchema>;
export type Dealer = typeof dealers.$inferSelect;

// ============================================================================
// DATA NORMALIZATION TABLES
// ============================================================================

// RV Types (Normalized)
export const rvTypes = pgTable("rv_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Class A Motorhome"
  displayName: text("display_name").notNull(), // For display in UI
  category: text("category").notNull(), // "motorhome", "towable", "other"
  searchSlug: text("search_slug").notNull().unique(), // "class-a-motorhome"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRvTypeSchema = createInsertSchema(rvTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertRvType = z.infer<typeof insertRvTypeSchema>;
export type RvType = typeof rvTypes.$inferSelect;

// RV Type Aliases (for feed mapping)
export const rvTypeAliases = pgTable("rv_type_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rvTypeId: varchar("rv_type_id").notNull().references(() => rvTypes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "Class A", "ClassA", "Motor Home Class A", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  rvTypeIdIdx: index("rv_type_aliases_rv_type_id_idx").on(table.rvTypeId),
  aliasTextIdx: index("rv_type_aliases_alias_text_idx").on(table.aliasText),
  // Unique constraint to prevent duplicate aliases
  aliasUnique: unique("rv_type_aliases_alias_unique").on(table.aliasText),
}));

export const insertRvTypeAliasSchema = createInsertSchema(rvTypeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertRvTypeAlias = z.infer<typeof insertRvTypeAliasSchema>;
export type RvTypeAlias = typeof rvTypeAliases.$inferSelect;

// RV Makes (Normalized)
export const rvMakes = pgTable("rv_makes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Winnebago"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull().unique(), // "winnebago"
  logoUrl: text("logo_url"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRvMakeSchema = createInsertSchema(rvMakes).omit({
  id: true,
  createdAt: true,
});

export type InsertRvMake = z.infer<typeof insertRvMakeSchema>;
export type RvMake = typeof rvMakes.$inferSelect;

// RV Make Aliases
export const rvMakeAliases = pgTable("rv_make_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rvMakeId: varchar("rv_make_id").notNull().references(() => rvMakes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "winnebago", "WINNEBAGO", "Winnebago Industries", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  rvMakeIdIdx: index("rv_make_aliases_rv_make_id_idx").on(table.rvMakeId),
  aliasTextIdx: index("rv_make_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("rv_make_aliases_alias_unique").on(table.aliasText),
}));

export const insertRvMakeAliasSchema = createInsertSchema(rvMakeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertRvMakeAlias = z.infer<typeof insertRvMakeAliasSchema>;
export type RvMakeAlias = typeof rvMakeAliases.$inferSelect;

// RV Models (Normalized, by Make)
export const rvModels = pgTable("rv_models", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rvMakeId: varchar("rv_make_id").notNull().references(() => rvMakes.id, { onDelete: "cascade" }),
  standardName: text("standard_name").notNull(), // "Vista"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull(), // "vista"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  rvMakeIdIdx: index("rv_models_rv_make_id_idx").on(table.rvMakeId),
  // Unique constraint: standardName must be unique within a make
  makeModelUnique: unique("rv_models_make_model_unique").on(table.rvMakeId, table.standardName),
}));

export const insertRvModelSchema = createInsertSchema(rvModels).omit({
  id: true,
  createdAt: true,
});

export type InsertRvModel = z.infer<typeof insertRvModelSchema>;
export type RvModel = typeof rvModels.$inferSelect;

// RV Model Aliases
export const rvModelAliases = pgTable("rv_model_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rvModelId: varchar("rv_model_id").notNull().references(() => rvModels.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "vista", "VISTA", "Vista LX", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  rvModelIdIdx: index("rv_model_aliases_rv_model_id_idx").on(table.rvModelId),
  aliasTextIdx: index("rv_model_aliases_alias_text_idx").on(table.aliasText),
  // Allow duplicate aliases across different models (e.g., "LX" for multiple makes)
}));

export const insertRvModelAliasSchema = createInsertSchema(rvModelAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertRvModelAlias = z.infer<typeof insertRvModelAliasSchema>;
export type RvModelAlias = typeof rvModelAliases.$inferSelect;

// RV Floorplans (Normalized, by Model)
export const rvFloorplans = pgTable("rv_floorplans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rvModelId: varchar("rv_model_id").notNull().references(() => rvModels.id, { onDelete: "cascade" }),
  standardName: text("standard_name").notNull(), // "31BE"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull(), // "31be"
  description: text("description"),
  imageUrl: text("image_url"), // Floorplan diagram/image URL
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  rvModelIdIdx: index("rv_floorplans_rv_model_id_idx").on(table.rvModelId),
  // Unique constraint: standardName must be unique within a model
  modelFloorplanUnique: unique("rv_floorplans_model_floorplan_unique").on(table.rvModelId, table.standardName),
}));

export const insertRvFloorplanSchema = createInsertSchema(rvFloorplans).omit({
  id: true,
  createdAt: true,
});

export type InsertRvFloorplan = z.infer<typeof insertRvFloorplanSchema>;
export type RvFloorplan = typeof rvFloorplans.$inferSelect;

// RV Floorplan Aliases
export const rvFloorplanAliases = pgTable("rv_floorplan_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rvFloorplanId: varchar("rv_floorplan_id").notNull().references(() => rvFloorplans.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  rvFloorplanIdIdx: index("rv_floorplan_aliases_rv_floorplan_id_idx").on(table.rvFloorplanId),
  aliasTextIdx: index("rv_floorplan_aliases_alias_text_idx").on(table.aliasText),
}));

export const insertRvFloorplanAliasSchema = createInsertSchema(rvFloorplanAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertRvFloorplanAlias = z.infer<typeof insertRvFloorplanAliasSchema>;
export type RvFloorplanAlias = typeof rvFloorplanAliases.$inferSelect;

// ============================================================================
// UNIVERSAL NORMALIZATION TABLES (Apply to All Verticals)
// ============================================================================

// Vehicle Conditions (Normalized) - New, Used, Certified Pre-Owned, etc.
export const vehicleConditions = pgTable("vehicle_conditions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "New", "Used", "Certified Pre-Owned"
  displayName: text("display_name").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertVehicleConditionSchema = createInsertSchema(vehicleConditions).omit({
  id: true,
  createdAt: true,
});

export type InsertVehicleCondition = z.infer<typeof insertVehicleConditionSchema>;
export type VehicleCondition = typeof vehicleConditions.$inferSelect;

// Vehicle Condition Aliases
export const vehicleConditionAliases = pgTable("vehicle_condition_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conditionId: varchar("condition_id").notNull().references(() => vehicleConditions.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "new", "NEW", "Brand New", "Factory Fresh", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  conditionIdIdx: index("vehicle_condition_aliases_condition_id_idx").on(table.conditionId),
  aliasTextIdx: index("vehicle_condition_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("vehicle_condition_aliases_alias_unique").on(table.aliasText),
}));

export const insertVehicleConditionAliasSchema = createInsertSchema(vehicleConditionAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertVehicleConditionAlias = z.infer<typeof insertVehicleConditionAliasSchema>;
export type VehicleConditionAlias = typeof vehicleConditionAliases.$inferSelect;

// Fuel Types (Normalized) - Gas, Diesel, Electric, Hybrid, etc.
export const fuelTypes = pgTable("fuel_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Gasoline", "Diesel", "Electric"
  displayName: text("display_name").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertFuelTypeSchema = createInsertSchema(fuelTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertFuelType = z.infer<typeof insertFuelTypeSchema>;
export type FuelType = typeof fuelTypes.$inferSelect;

// Fuel Type Aliases
export const fuelTypeAliases = pgTable("fuel_type_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fuelTypeId: varchar("fuel_type_id").notNull().references(() => fuelTypes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "gas", "GAS", "Gasoline", "Petrol", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  fuelTypeIdIdx: index("fuel_type_aliases_fuel_type_id_idx").on(table.fuelTypeId),
  aliasTextIdx: index("fuel_type_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("fuel_type_aliases_alias_unique").on(table.aliasText),
}));

export const insertFuelTypeAliasSchema = createInsertSchema(fuelTypeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertFuelTypeAlias = z.infer<typeof insertFuelTypeAliasSchema>;
export type FuelTypeAlias = typeof fuelTypeAliases.$inferSelect;

// Exterior Colors (Normalized) - White, Black, Blue, Red, etc.
export const exteriorColors = pgTable("exterior_colors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "White", "Black", "Blue"
  displayName: text("display_name").notNull(),
  hexCode: text("hex_code"), // Optional hex color code for UI display
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertExteriorColorSchema = createInsertSchema(exteriorColors).omit({
  id: true,
  createdAt: true,
});

export type InsertExteriorColor = z.infer<typeof insertExteriorColorSchema>;
export type ExteriorColor = typeof exteriorColors.$inferSelect;

// Exterior Color Aliases
export const exteriorColorAliases = pgTable("exterior_color_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  colorId: varchar("color_id").notNull().references(() => exteriorColors.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "white", "WHITE", "Pearl White", "Arctic White", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  colorIdIdx: index("exterior_color_aliases_color_id_idx").on(table.colorId),
  aliasTextIdx: index("exterior_color_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("exterior_color_aliases_alias_unique").on(table.aliasText),
}));

export const insertExteriorColorAliasSchema = createInsertSchema(exteriorColorAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertExteriorColorAlias = z.infer<typeof insertExteriorColorAliasSchema>;
export type ExteriorColorAlias = typeof exteriorColorAliases.$inferSelect;

// Interior Colors (Normalized) - Beige, Black, Gray, etc.
export const interiorColors = pgTable("interior_colors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Beige", "Black", "Gray"
  displayName: text("display_name").notNull(),
  hexCode: text("hex_code"), // Optional hex color code for UI display
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertInteriorColorSchema = createInsertSchema(interiorColors).omit({
  id: true,
  createdAt: true,
});

export type InsertInteriorColor = z.infer<typeof insertInteriorColorSchema>;
export type InteriorColor = typeof interiorColors.$inferSelect;

// Interior Color Aliases
export const interiorColorAliases = pgTable("interior_color_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  colorId: varchar("color_id").notNull().references(() => interiorColors.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "beige", "BEIGE", "Tan", "Sand", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  colorIdIdx: index("interior_color_aliases_color_id_idx").on(table.colorId),
  aliasTextIdx: index("interior_color_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("interior_color_aliases_alias_unique").on(table.aliasText),
}));

export const insertInteriorColorAliasSchema = createInsertSchema(interiorColorAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertInteriorColorAlias = z.infer<typeof insertInteriorColorAliasSchema>;
export type InteriorColorAlias = typeof interiorColorAliases.$inferSelect;

// ============================================================================
// BOAT DATA NORMALIZATION TABLES
// ============================================================================

// Boat Types (Normalized)
export const boatTypes = pgTable("boat_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Pontoon"
  displayName: text("display_name").notNull(), // For display in UI
  category: text("category").notNull(), // "power", "sail", "pwc", "other"
  searchSlug: text("search_slug").notNull().unique(), // "pontoon"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBoatTypeSchema = createInsertSchema(boatTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertBoatType = z.infer<typeof insertBoatTypeSchema>;
export type BoatType = typeof boatTypes.$inferSelect;

// Boat Type Aliases (for feed mapping)
export const boatTypeAliases = pgTable("boat_type_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  boatTypeId: varchar("boat_type_id").notNull().references(() => boatTypes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "Pontoon Boat", "pontoons", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  boatTypeIdIdx: index("boat_type_aliases_boat_type_id_idx").on(table.boatTypeId),
  aliasTextIdx: index("boat_type_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("boat_type_aliases_alias_unique").on(table.aliasText),
}));

export const insertBoatTypeAliasSchema = createInsertSchema(boatTypeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertBoatTypeAlias = z.infer<typeof insertBoatTypeAliasSchema>;
export type BoatTypeAlias = typeof boatTypeAliases.$inferSelect;

// Boat Makes (Normalized)
export const boatMakes = pgTable("boat_makes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Sea Ray"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull().unique(), // "sea-ray"
  logoUrl: text("logo_url"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBoatMakeSchema = createInsertSchema(boatMakes).omit({
  id: true,
  createdAt: true,
});

export type InsertBoatMake = z.infer<typeof insertBoatMakeSchema>;
export type BoatMake = typeof boatMakes.$inferSelect;

// Boat Make Aliases
export const boatMakeAliases = pgTable("boat_make_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  boatMakeId: varchar("boat_make_id").notNull().references(() => boatMakes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "sea ray", "SEA RAY", "SeaRay", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  boatMakeIdIdx: index("boat_make_aliases_boat_make_id_idx").on(table.boatMakeId),
  aliasTextIdx: index("boat_make_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("boat_make_aliases_alias_unique").on(table.aliasText),
}));

export const insertBoatMakeAliasSchema = createInsertSchema(boatMakeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertBoatMakeAlias = z.infer<typeof insertBoatMakeAliasSchema>;
export type BoatMakeAlias = typeof boatMakeAliases.$inferSelect;

// Boat Models (Normalized, by Make)
export const boatModels = pgTable("boat_models", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  boatMakeId: varchar("boat_make_id").notNull().references(() => boatMakes.id, { onDelete: "cascade" }),
  standardName: text("standard_name").notNull(), // "Sundancer 320"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull(), // "sundancer-320"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  boatMakeIdIdx: index("boat_models_boat_make_id_idx").on(table.boatMakeId),
  makeModelUnique: unique("boat_models_make_model_unique").on(table.boatMakeId, table.standardName),
}));

export const insertBoatModelSchema = createInsertSchema(boatModels).omit({
  id: true,
  createdAt: true,
});

export type InsertBoatModel = z.infer<typeof insertBoatModelSchema>;
export type BoatModel = typeof boatModels.$inferSelect;

// Boat Model Aliases
export const boatModelAliases = pgTable("boat_model_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  boatModelId: varchar("boat_model_id").notNull().references(() => boatModels.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(), // "sundancer", "SUNDANCER 320", etc.
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  boatModelIdIdx: index("boat_model_aliases_boat_model_id_idx").on(table.boatModelId),
  aliasTextIdx: index("boat_model_aliases_alias_text_idx").on(table.aliasText),
}));

export const insertBoatModelAliasSchema = createInsertSchema(boatModelAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertBoatModelAlias = z.infer<typeof insertBoatModelAliasSchema>;
export type BoatModelAlias = typeof boatModelAliases.$inferSelect;

// Unmatched Values (for tracking unmatched data during imports)
export const unmatchedValues = pgTable("unmatched_values", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vertical: varchar("vertical").notNull().default("rv"), // rv, boat, cycle, atv, auto, snowmobile
  entityType: text("entity_type").notNull(), // "type", "make", "model", "floorplan"
  rawValue: text("raw_value").notNull(), // The unmatched text from feed
  frequency: integer("frequency").default(1).notNull(), // How many times seen
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
  resolved: boolean("resolved").default(false), // Has admin resolved this?
  resolvedToId: varchar("resolved_to_id"), // Which normalized ID was it mapped to?
  excluded: boolean("excluded").default(false), // Excluded from counts/stats, but retrievable
  excludedAt: timestamp("excluded_at"), // When it was excluded
  excludedBy: varchar("excluded_by"), // User ID who excluded it
  notes: text("notes"), // Admin notes
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  entityTypeIdx: index("unmatched_values_entity_type_idx").on(table.entityType),
  resolvedIdx: index("unmatched_values_resolved_idx").on(table.resolved),
  verticalIdx: index("unmatched_values_vertical_idx").on(table.vertical),
  excludedIdx: index("unmatched_values_excluded_idx").on(table.excluded),
  // Unique constraint: same vertical+entityType+rawValue combo
  entityValueUnique: unique("unmatched_values_entity_value_unique").on(table.vertical, table.entityType, table.rawValue),
}));

export const insertUnmatchedValueSchema = createInsertSchema(unmatchedValues).omit({
  id: true,
  createdAt: true,
});

export type InsertUnmatchedValue = z.infer<typeof insertUnmatchedValueSchema>;
export type UnmatchedValue = typeof unmatchedValues.$inferSelect;

// ============================================================================
// CYCLE (MOTORCYCLE) DATA NORMALIZATION TABLES
// ============================================================================

// Cycle Types (Normalized)
export const cycleTypes = pgTable("cycle_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Sport Bike"
  displayName: text("display_name").notNull(), // For display in UI
  category: text("category").notNull(), // "street", "off-road", "dual-sport", "other"
  searchSlug: text("search_slug").notNull().unique(), // "sport-bike"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCycleTypeSchema = createInsertSchema(cycleTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertCycleType = z.infer<typeof insertCycleTypeSchema>;
export type CycleType = typeof cycleTypes.$inferSelect;

// Cycle Type Aliases
export const cycleTypeAliases = pgTable("cycle_type_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cycleTypeId: varchar("cycle_type_id").notNull().references(() => cycleTypes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  cycleTypeIdIdx: index("cycle_type_aliases_cycle_type_id_idx").on(table.cycleTypeId),
  aliasTextIdx: index("cycle_type_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("cycle_type_aliases_alias_unique").on(table.aliasText),
}));

export const insertCycleTypeAliasSchema = createInsertSchema(cycleTypeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertCycleTypeAlias = z.infer<typeof insertCycleTypeAliasSchema>;
export type CycleTypeAlias = typeof cycleTypeAliases.$inferSelect;

// Cycle Makes (Normalized)
export const cycleMakes = pgTable("cycle_makes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Harley-Davidson"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull().unique(), // "harley-davidson"
  logoUrl: text("logo_url"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCycleMakeSchema = createInsertSchema(cycleMakes).omit({
  id: true,
  createdAt: true,
});

export type InsertCycleMake = z.infer<typeof insertCycleMakeSchema>;
export type CycleMake = typeof cycleMakes.$inferSelect;

// Cycle Make Aliases
export const cycleMakeAliases = pgTable("cycle_make_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cycleMakeId: varchar("cycle_make_id").notNull().references(() => cycleMakes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  cycleMakeIdIdx: index("cycle_make_aliases_cycle_make_id_idx").on(table.cycleMakeId),
  aliasTextIdx: index("cycle_make_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("cycle_make_aliases_alias_unique").on(table.aliasText),
}));

export const insertCycleMakeAliasSchema = createInsertSchema(cycleMakeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertCycleMakeAlias = z.infer<typeof insertCycleMakeAliasSchema>;
export type CycleMakeAlias = typeof cycleMakeAliases.$inferSelect;

// Cycle Models (Normalized)
export const cycleModels = pgTable("cycle_models", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cycleMakeId: varchar("cycle_make_id").notNull().references(() => cycleMakes.id, { onDelete: "cascade" }),
  standardName: text("standard_name").notNull(),
  displayName: text("display_name").notNull(),
  searchSlug: text("search_slug").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  cycleMakeIdIdx: index("cycle_models_cycle_make_id_idx").on(table.cycleMakeId),
  makeModelUnique: unique("cycle_models_make_model_unique").on(table.cycleMakeId, table.standardName),
}));

export const insertCycleModelSchema = createInsertSchema(cycleModels).omit({
  id: true,
  createdAt: true,
});

export type InsertCycleModel = z.infer<typeof insertCycleModelSchema>;
export type CycleModel = typeof cycleModels.$inferSelect;

// Cycle Model Aliases
export const cycleModelAliases = pgTable("cycle_model_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cycleModelId: varchar("cycle_model_id").notNull().references(() => cycleModels.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  cycleModelIdIdx: index("cycle_model_aliases_cycle_model_id_idx").on(table.cycleModelId),
  aliasTextIdx: index("cycle_model_aliases_alias_text_idx").on(table.aliasText),
}));

export const insertCycleModelAliasSchema = createInsertSchema(cycleModelAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertCycleModelAlias = z.infer<typeof insertCycleModelAliasSchema>;
export type CycleModelAlias = typeof cycleModelAliases.$inferSelect;

// ============================================================================
// ATV DATA NORMALIZATION TABLES
// ============================================================================

// ATV Types (Normalized)
export const atvTypes = pgTable("atv_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Sport"
  displayName: text("display_name").notNull(), // For display in UI
  category: text("category").notNull(), // "sport", "utility", "youth", "side-by-side", "other"
  searchSlug: text("search_slug").notNull().unique(), // "sport"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAtvTypeSchema = createInsertSchema(atvTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertAtvType = z.infer<typeof insertAtvTypeSchema>;
export type AtvType = typeof atvTypes.$inferSelect;

// ATV Type Aliases
export const atvTypeAliases = pgTable("atv_type_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  atvTypeId: varchar("atv_type_id").notNull().references(() => atvTypes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  atvTypeIdIdx: index("atv_type_aliases_atv_type_id_idx").on(table.atvTypeId),
  aliasTextIdx: index("atv_type_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("atv_type_aliases_alias_unique").on(table.aliasText),
}));

export const insertAtvTypeAliasSchema = createInsertSchema(atvTypeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertAtvTypeAlias = z.infer<typeof insertAtvTypeAliasSchema>;
export type AtvTypeAlias = typeof atvTypeAliases.$inferSelect;

// ATV Makes (Normalized)
export const atvMakes = pgTable("atv_makes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Polaris"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull().unique(), // "polaris"
  logoUrl: text("logo_url"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAtvMakeSchema = createInsertSchema(atvMakes).omit({
  id: true,
  createdAt: true,
});

export type InsertAtvMake = z.infer<typeof insertAtvMakeSchema>;
export type AtvMake = typeof atvMakes.$inferSelect;

// ATV Make Aliases
export const atvMakeAliases = pgTable("atv_make_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  atvMakeId: varchar("atv_make_id").notNull().references(() => atvMakes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  atvMakeIdIdx: index("atv_make_aliases_atv_make_id_idx").on(table.atvMakeId),
  aliasTextIdx: index("atv_make_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("atv_make_aliases_alias_unique").on(table.aliasText),
}));

export const insertAtvMakeAliasSchema = createInsertSchema(atvMakeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertAtvMakeAlias = z.infer<typeof insertAtvMakeAliasSchema>;
export type AtvMakeAlias = typeof atvMakeAliases.$inferSelect;

// ATV Models (Normalized)
export const atvModels = pgTable("atv_models", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  atvMakeId: varchar("atv_make_id").notNull().references(() => atvMakes.id, { onDelete: "cascade" }),
  standardName: text("standard_name").notNull(),
  displayName: text("display_name").notNull(),
  searchSlug: text("search_slug").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  atvMakeIdIdx: index("atv_models_atv_make_id_idx").on(table.atvMakeId),
  makeModelUnique: unique("atv_models_make_model_unique").on(table.atvMakeId, table.standardName),
}));

export const insertAtvModelSchema = createInsertSchema(atvModels).omit({
  id: true,
  createdAt: true,
});

export type InsertAtvModel = z.infer<typeof insertAtvModelSchema>;
export type AtvModel = typeof atvModels.$inferSelect;

// ATV Model Aliases
export const atvModelAliases = pgTable("atv_model_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  atvModelId: varchar("atv_model_id").notNull().references(() => atvModels.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  atvModelIdIdx: index("atv_model_aliases_atv_model_id_idx").on(table.atvModelId),
  aliasTextIdx: index("atv_model_aliases_alias_text_idx").on(table.aliasText),
}));

export const insertAtvModelAliasSchema = createInsertSchema(atvModelAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertAtvModelAlias = z.infer<typeof insertAtvModelAliasSchema>;
export type AtvModelAlias = typeof atvModelAliases.$inferSelect;

// ============================================================================
// AUTO DATA NORMALIZATION TABLES
// ============================================================================

// Auto Types (Normalized)
export const autoTypes = pgTable("auto_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Sedan"
  displayName: text("display_name").notNull(), // For display in UI
  category: text("category").notNull(), // "passenger", "truck", "suv", "van", "other"
  searchSlug: text("search_slug").notNull().unique(), // "sedan"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAutoTypeSchema = createInsertSchema(autoTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertAutoType = z.infer<typeof insertAutoTypeSchema>;
export type AutoType = typeof autoTypes.$inferSelect;

// Auto Type Aliases
export const autoTypeAliases = pgTable("auto_type_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  autoTypeId: varchar("auto_type_id").notNull().references(() => autoTypes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  autoTypeIdIdx: index("auto_type_aliases_auto_type_id_idx").on(table.autoTypeId),
  aliasTextIdx: index("auto_type_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("auto_type_aliases_alias_unique").on(table.aliasText),
}));

export const insertAutoTypeAliasSchema = createInsertSchema(autoTypeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertAutoTypeAlias = z.infer<typeof insertAutoTypeAliasSchema>;
export type AutoTypeAlias = typeof autoTypeAliases.$inferSelect;

// Auto Makes (Normalized)
export const autoMakes = pgTable("auto_makes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Ford"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull().unique(), // "ford"
  logoUrl: text("logo_url"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAutoMakeSchema = createInsertSchema(autoMakes).omit({
  id: true,
  createdAt: true,
});

export type InsertAutoMake = z.infer<typeof insertAutoMakeSchema>;
export type AutoMake = typeof autoMakes.$inferSelect;

// Auto Make Aliases
export const autoMakeAliases = pgTable("auto_make_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  autoMakeId: varchar("auto_make_id").notNull().references(() => autoMakes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  autoMakeIdIdx: index("auto_make_aliases_auto_make_id_idx").on(table.autoMakeId),
  aliasTextIdx: index("auto_make_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("auto_make_aliases_alias_unique").on(table.aliasText),
}));

export const insertAutoMakeAliasSchema = createInsertSchema(autoMakeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertAutoMakeAlias = z.infer<typeof insertAutoMakeAliasSchema>;
export type AutoMakeAlias = typeof autoMakeAliases.$inferSelect;

// Auto Models (Normalized)
export const autoModels = pgTable("auto_models", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  autoMakeId: varchar("auto_make_id").notNull().references(() => autoMakes.id, { onDelete: "cascade" }),
  standardName: text("standard_name").notNull(),
  displayName: text("display_name").notNull(),
  searchSlug: text("search_slug").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  autoMakeIdIdx: index("auto_models_auto_make_id_idx").on(table.autoMakeId),
  makeModelUnique: unique("auto_models_make_model_unique").on(table.autoMakeId, table.standardName),
}));

export const insertAutoModelSchema = createInsertSchema(autoModels).omit({
  id: true,
  createdAt: true,
});

export type InsertAutoModel = z.infer<typeof insertAutoModelSchema>;
export type AutoModel = typeof autoModels.$inferSelect;

// Auto Model Aliases
export const autoModelAliases = pgTable("auto_model_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  autoModelId: varchar("auto_model_id").notNull().references(() => autoModels.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  autoModelIdIdx: index("auto_model_aliases_auto_model_id_idx").on(table.autoModelId),
  aliasTextIdx: index("auto_model_aliases_alias_text_idx").on(table.aliasText),
}));

export const insertAutoModelAliasSchema = createInsertSchema(autoModelAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertAutoModelAlias = z.infer<typeof insertAutoModelAliasSchema>;
export type AutoModelAlias = typeof autoModelAliases.$inferSelect;

// ============================================================================
// SNOWMOBILE DATA NORMALIZATION TABLES
// ============================================================================

// Snowmobile Types (Normalized)
export const snowmobileTypes = pgTable("snowmobile_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Trail"
  displayName: text("display_name").notNull(), // For display in UI
  category: text("category").notNull(), // "trail", "mountain", "touring", "performance", "utility", "other"
  searchSlug: text("search_slug").notNull().unique(), // "trail"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSnowmobileTypeSchema = createInsertSchema(snowmobileTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertSnowmobileType = z.infer<typeof insertSnowmobileTypeSchema>;
export type SnowmobileType = typeof snowmobileTypes.$inferSelect;

// Snowmobile Type Aliases
export const snowmobileTypeAliases = pgTable("snowmobile_type_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  snowmobileTypeId: varchar("snowmobile_type_id").notNull().references(() => snowmobileTypes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  snowmobileTypeIdIdx: index("snowmobile_type_aliases_snowmobile_type_id_idx").on(table.snowmobileTypeId),
  aliasTextIdx: index("snowmobile_type_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("snowmobile_type_aliases_alias_unique").on(table.aliasText),
}));

export const insertSnowmobileTypeAliasSchema = createInsertSchema(snowmobileTypeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertSnowmobileTypeAlias = z.infer<typeof insertSnowmobileTypeAliasSchema>;
export type SnowmobileTypeAlias = typeof snowmobileTypeAliases.$inferSelect;

// Snowmobile Makes (Normalized)
export const snowmobileMakes = pgTable("snowmobile_makes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  standardName: text("standard_name").notNull().unique(), // "Ski-Doo"
  displayName: text("display_name").notNull(), // For display in UI
  searchSlug: text("search_slug").notNull().unique(), // "ski-doo"
  logoUrl: text("logo_url"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSnowmobileMakeSchema = createInsertSchema(snowmobileMakes).omit({
  id: true,
  createdAt: true,
});

export type InsertSnowmobileMake = z.infer<typeof insertSnowmobileMakeSchema>;
export type SnowmobileMake = typeof snowmobileMakes.$inferSelect;

// Snowmobile Make Aliases
export const snowmobileMakeAliases = pgTable("snowmobile_make_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  snowmobileMakeId: varchar("snowmobile_make_id").notNull().references(() => snowmobileMakes.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  snowmobileMakeIdIdx: index("snowmobile_make_aliases_snowmobile_make_id_idx").on(table.snowmobileMakeId),
  aliasTextIdx: index("snowmobile_make_aliases_alias_text_idx").on(table.aliasText),
  aliasUnique: unique("snowmobile_make_aliases_alias_unique").on(table.aliasText),
}));

export const insertSnowmobileMakeAliasSchema = createInsertSchema(snowmobileMakeAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertSnowmobileMakeAlias = z.infer<typeof insertSnowmobileMakeAliasSchema>;
export type SnowmobileMakeAlias = typeof snowmobileMakeAliases.$inferSelect;

// Snowmobile Models (Normalized)
export const snowmobileModels = pgTable("snowmobile_models", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  snowmobileMakeId: varchar("snowmobile_make_id").notNull().references(() => snowmobileMakes.id, { onDelete: "cascade" }),
  standardName: text("standard_name").notNull(),
  displayName: text("display_name").notNull(),
  searchSlug: text("search_slug").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  snowmobileMakeIdIdx: index("snowmobile_models_snowmobile_make_id_idx").on(table.snowmobileMakeId),
  makeModelUnique: unique("snowmobile_models_make_model_unique").on(table.snowmobileMakeId, table.standardName),
}));

export const insertSnowmobileModelSchema = createInsertSchema(snowmobileModels).omit({
  id: true,
  createdAt: true,
});

export type InsertSnowmobileModel = z.infer<typeof insertSnowmobileModelSchema>;
export type SnowmobileModel = typeof snowmobileModels.$inferSelect;

// Snowmobile Model Aliases
export const snowmobileModelAliases = pgTable("snowmobile_model_aliases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  snowmobileModelId: varchar("snowmobile_model_id").notNull().references(() => snowmobileModels.id, { onDelete: "cascade" }),
  aliasText: text("alias_text").notNull(),
  source: text("source").notNull(), // "feed", "manual", "system", "auto-learned"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  snowmobileModelIdIdx: index("snowmobile_model_aliases_snowmobile_model_id_idx").on(table.snowmobileModelId),
  aliasTextIdx: index("snowmobile_model_aliases_alias_text_idx").on(table.aliasText),
}));

export const insertSnowmobileModelAliasSchema = createInsertSchema(snowmobileModelAliases).omit({
  id: true,
  createdAt: true,
});

export type InsertSnowmobileModelAlias = z.infer<typeof insertSnowmobileModelAliasSchema>;
export type SnowmobileModelAlias = typeof snowmobileModelAliases.$inferSelect;

// ============================================================================
// END DATA NORMALIZATION TABLES
// ============================================================================

// Vehicles/Inventory table
export const vehicles = pgTable("vehicles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealerId: varchar("dealer_id").references(() => dealers.id), // Nullable - scraper imports can be unassigned
  feedConfigId: varchar("feed_config_id").references(() => feedConfigs.id), // Track which feed imported this vehicle
  scraperName: text("scraper_name"), // Track which scraper configuration imported this vehicle
  rawApiData: jsonb("raw_api_data"), // Original scraper API response data (for review purposes)
  vertical: text("vertical").notNull().default("rv"), // rv, boat, pwc, atv, auto, snowmobile
  title: text("title").notNull(),
  year: integer("year").notNull(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  type: text("type").notNull(), // Class A, Class B, Travel Trailer, etc.
  condition: text("condition").notNull().default("used"), // new, used
  
  // Normalized foreign keys (for accurate filtering and search)
  rvTypeId: varchar("rv_type_id").references(() => rvTypes.id),
  rvMakeId: varchar("rv_make_id").references(() => rvMakes.id),
  rvModelId: varchar("rv_model_id").references(() => rvModels.id),
  rvFloorplanId: varchar("rv_floorplan_id").references(() => rvFloorplans.id),
  
  // Boat normalized foreign keys
  boatTypeId: varchar("boat_type_id").references(() => boatTypes.id),
  boatMakeId: varchar("boat_make_id").references(() => boatMakes.id),
  boatModelId: varchar("boat_model_id").references(() => boatModels.id),
  
  // Cycle normalized foreign keys
  cycleTypeId: varchar("cycle_type_id").references(() => cycleTypes.id),
  cycleMakeId: varchar("cycle_make_id").references(() => cycleMakes.id),
  cycleModelId: varchar("cycle_model_id").references(() => cycleModels.id),
  
  // ATV normalized foreign keys
  atvTypeId: varchar("atv_type_id").references(() => atvTypes.id),
  atvMakeId: varchar("atv_make_id").references(() => atvMakes.id),
  atvModelId: varchar("atv_model_id").references(() => atvModels.id),
  
  // Auto normalized foreign keys
  autoTypeId: varchar("auto_type_id").references(() => autoTypes.id),
  autoMakeId: varchar("auto_make_id").references(() => autoMakes.id),
  autoModelId: varchar("auto_model_id").references(() => autoModels.id),
  
  // Snowmobile normalized foreign keys
  snowmobileTypeId: varchar("snowmobile_type_id").references(() => snowmobileTypes.id),
  snowmobileMakeId: varchar("snowmobile_make_id").references(() => snowmobileMakes.id),
  snowmobileModelId: varchar("snowmobile_model_id").references(() => snowmobileModels.id),
  
  // Pricing fields (ONLY TWO: Retail MSRP and Advertised/Sale Price)
  retailPrice: decimal("retail_price", { precision: 10, scale: 2 }), // MSRP / Sticker Price
  advertisedPrice: decimal("advertised_price", { precision: 10, scale: 2 }), // Dealer's Sale/Internet Price
  
  // Pre-calculated Market Comparison Data (for efficient "Great Deal" badges)
  marketMedianPrice: decimal("market_median_price", { precision: 10, scale: 2 }), // Median price of similar vehicles
  marketSavingsAmount: decimal("market_savings_amount", { precision: 10, scale: 2 }), // Amount below market median
  percentBelowMarket: integer("percent_below_market"), // Percentage below market (whole number)
  isGreatDeal: boolean("is_great_deal").default(false), // TRUE if 7%+ below market (deprecated - use dealTier)
  dealTier: text("deal_tier"), // "exceptional" (10%+), "great" (7-9.9%), "good" (1-6.9%), null (at/above market)
  marketCalculatedAt: timestamp("market_calculated_at"), // When market data was last calculated
  similarVehicleCount: integer("similar_vehicle_count"), // Count of similar vehicles used for comparison
  
  // Identification
  stockNumber: text("stock_number"),
  vin: text("vin"),
  
  // Basic specs
  mileage: integer("mileage").notNull(),
  trim: text("trim"),
  floorplan: text("floorplan"), // Raw floorplan text from feed (normalized to rvFloorplanId)
  
  // Dimensions
  length: decimal("length", { precision: 5, scale: 1 }), // in feet (supports decimals like 27.9)
  width: integer("width"), // in inches
  interiorHeight: integer("interior_height"), // in inches
  exteriorHeight: integer("exterior_height"), // in inches
  wheelbase: integer("wheelbase"), // in inches
  weight: integer("weight"), // in pounds
  
  // Capacity & Performance
  sleeps: integer("sleeps"),
  seats: integer("seats"), // Seating capacity (for autos, boats, etc.)
  doors: integer("doors"),
  horsepower: integer("horsepower"),
  
  // Fuel & Efficiency
  fuelType: text("fuel_type"), // diesel, gas, electric
  mpgCity: decimal("mpg_city", { precision: 5, scale: 2 }),
  mpgHighway: decimal("mpg_highway", { precision: 5, scale: 2 }),
  
  // Engine & Drivetrain
  engine: text("engine"),
  engineDescription: text("engine_description"),
  transmission: text("transmission"),
  driveTrain: text("drive_train"), // 2WD, 4WD, AWD, FWD, RWD
  
  // Colors
  interiorColor: text("interior_color"),
  exteriorColor: text("exterior_color"),
  
  // Features
  description: text("description"),
  features: text("features").array(),
  
  // Media
  imageUrls: text("image_urls").array().notNull(),
  videoLink: text("video_link"),
  inventoryUrl: text("inventory_url"), // URL to dealer's full listing page
  
  
  // Location & availability
  location: text("location").notNull(),
  inventorySince: timestamp("inventory_since"),
  
  // Inventory status (system-managed, NOT mappable)
  status: text("status").notNull().default("In Stock"), // "In Stock" or "Sold"
  soldDate: timestamp("sold_date"), // When vehicle was marked as sold
  isActive: boolean("is_active").notNull().default(true), // Controls marketplace visibility (scraper imports default to false)
  
  // Marketing flags
  featured: boolean("featured").default(false),
  homeDelivery: boolean("home_delivery").default(false),
  
  // Engagement metrics
  views: integer("views").default(0),
  saves: integer("saves").default(0),
  
  // Custom/Extended Attributes (for dynamic fields defined in fieldVisibility)
  customAttributes: jsonb("custom_attributes"), // Stores custom field values as key-value pairs
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  // Critical indexes for filtering and search performance
  verticalIdx: index("vehicles_vertical_idx").on(table.vertical),
  dealerIdIdx: index("vehicles_dealer_id_idx").on(table.dealerId),
  feedConfigIdIdx: index("vehicles_feed_config_id_idx").on(table.feedConfigId),
  rvTypeIdIdx: index("vehicles_rv_type_id_idx").on(table.rvTypeId),
  rvMakeIdIdx: index("vehicles_rv_make_id_idx").on(table.rvMakeId),
  rvModelIdIdx: index("vehicles_rv_model_id_idx").on(table.rvModelId),
  rvFloorplanIdIdx: index("vehicles_rv_floorplan_id_idx").on(table.rvFloorplanId),
  boatTypeIdIdx: index("vehicles_boat_type_id_idx").on(table.boatTypeId),
  boatMakeIdIdx: index("vehicles_boat_make_id_idx").on(table.boatMakeId),
  boatModelIdIdx: index("vehicles_boat_model_id_idx").on(table.boatModelId),
  statusIdx: index("vehicles_status_idx").on(table.status),
  isActiveIdx: index("vehicles_is_active_idx").on(table.isActive),
  yearIdx: index("vehicles_year_idx").on(table.year),
  conditionIdx: index("vehicles_condition_idx").on(table.condition),
  fuelTypeIdx: index("vehicles_fuel_type_idx").on(table.fuelType),
  featuredIdx: index("vehicles_featured_idx").on(table.featured),
  advertisedPriceIdx: index("vehicles_advertised_price_idx").on(table.advertisedPrice),
  retailPriceIdx: index("vehicles_retail_price_idx").on(table.retailPrice),
  mileageIdx: index("vehicles_mileage_idx").on(table.mileage),
  homeDeliveryIdx: index("vehicles_home_delivery_idx").on(table.homeDelivery),
  isGreatDealIdx: index("vehicles_is_great_deal_idx").on(table.isGreatDeal),
  dealTierIdx: index("vehicles_deal_tier_idx").on(table.dealTier),
  // Composite indexes for common query patterns
  isActiveVerticalIdx: index("vehicles_is_active_vertical_idx").on(table.isActive, table.vertical),
  verticalStatusIdx: index("vehicles_vertical_status_idx").on(table.vertical, table.status),
  statusTypeIdx: index("vehicles_status_type_idx").on(table.status, table.rvTypeId),
  statusMakeIdx: index("vehicles_status_make_idx").on(table.status, table.rvMakeId),
  statusAdvertisedPriceIdx: index("vehicles_status_advertised_price_idx").on(table.status, table.advertisedPrice),
}));

export const insertVehicleSchema = createInsertSchema(vehicles).omit({
  id: true,
  feedConfigId: true, // System-managed: set by import logic
  status: true, // System-managed: set by import logic
  soldDate: true, // System-managed: set when vehicle marked as sold
  createdAt: true,
  updatedAt: true,
});

export type InsertVehicle = z.infer<typeof insertVehicleSchema>;
export type Vehicle = typeof vehicles.$inferSelect;

// Vehicle Price History table (tracks price changes over time)
export const vehiclePriceHistory = pgTable("vehicle_price_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  advertisedPrice: decimal("advertised_price", { precision: 10, scale: 2 }).notNull(),
  retailPrice: decimal("retail_price", { precision: 10, scale: 2 }),
  previousAdvertisedPrice: decimal("previous_advertised_price", { precision: 10, scale: 2 }),
  priceChange: decimal("price_change", { precision: 10, scale: 2 }), // Positive = increase, negative = decrease
  changePercent: decimal("change_percent", { precision: 5, scale: 2 }), // Percentage change from previous
  source: text("source").notNull(), // "feed_import", "scraper_import", "manual_edit", "initial"
  recordedAt: timestamp("recorded_at").notNull().defaultNow(),
}, (table) => ({
  vehicleIdIdx: index("vehicle_price_history_vehicle_id_idx").on(table.vehicleId),
  recordedAtIdx: index("vehicle_price_history_recorded_at_idx").on(table.recordedAt),
  vehicleRecordedIdx: index("vehicle_price_history_vehicle_recorded_idx").on(table.vehicleId, table.recordedAt),
}));

export const insertVehiclePriceHistorySchema = createInsertSchema(vehiclePriceHistory).omit({
  id: true,
  recordedAt: true,
});

export type InsertVehiclePriceHistory = z.infer<typeof insertVehiclePriceHistorySchema>;
export type VehiclePriceHistory = typeof vehiclePriceHistory.$inferSelect;

// Leads table
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").references(() => vehicles.id), // Optional - not needed for seller/general leads
  dealerId: varchar("dealer_id").references(() => dealers.id), // Optional - not needed for seller/general leads
  userId: varchar("user_id").references(() => users.id),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  message: text("message"),
  notes: text("notes"), // Additional structured data (JSON) for different lead types
  status: leadStatusEnum("status").notNull().default("new"),
  leadType: text("lead_type").notNull(), // request_info, schedule_visit, test_drive, trade_in, financing, seller, general_inquiry, dealer_registration, build_my_deal
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  createdAt: true,
});

export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;

// Contact Submissions table (general inquiries and advertising requests)
export const contactSubmissions = pgTable("contact_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  company: text("company"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  inquiryType: text("inquiry_type").notNull(), // advertising, support, partnership, general
  status: text("status").notNull().default("new"), // new, contacted, resolved
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("contact_submissions_status_idx").on(table.status),
  inquiryTypeIdx: index("contact_submissions_inquiry_type_idx").on(table.inquiryType),
  createdAtIdx: index("contact_submissions_created_at_idx").on(table.createdAt),
}));

export const insertContactSubmissionSchema = createInsertSchema(contactSubmissions).omit({
  id: true,
  status: true,
  createdAt: true,
});

export type InsertContactSubmission = z.infer<typeof insertContactSubmissionSchema>;
export type ContactSubmission = typeof contactSubmissions.$inferSelect;

// Saved Vehicles table (user bookmarks/favorites)
export const savedVehicles = pgTable("saved_vehicles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  notes: text("notes"), // Optional user notes about this vehicle
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userVehicleIdx: unique("saved_vehicles_user_vehicle_unique").on(table.userId, table.vehicleId),
  userIdIdx: index("saved_vehicles_user_id_idx").on(table.userId),
}));

export const insertSavedVehicleSchema = createInsertSchema(savedVehicles).omit({
  id: true,
  createdAt: true,
});

export type InsertSavedVehicle = z.infer<typeof insertSavedVehicleSchema>;
export type SavedVehicle = typeof savedVehicles.$inferSelect;

// Board visibility enum for user boards
export const boardVisibilityEnum = pgEnum("board_visibility", ["private", "public", "unlisted"]);

// User Boards table (Pinterest-style collections)
export const userBoards = pgTable("user_boards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // Board name like "Dream RVs", "Lake Toys"
  description: text("description"), // Optional board description
  slug: text("slug").notNull(), // URL-friendly slug for public sharing
  coverImageUrl: text("cover_image_url"), // Optional custom cover image
  visibility: boardVisibilityEnum("visibility").notNull().default("private"), // private, public, unlisted
  viewCount: integer("view_count").notNull().default(0), // For public boards
  likeCount: integer("like_count").notNull().default(0), // Social engagement
  isDefault: boolean("is_default").notNull().default(false), // Default "Favorites" board
  sortOrder: integer("sort_order").notNull().default(0), // Board display order
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("user_boards_user_id_idx").on(table.userId),
  slugIdx: index("user_boards_slug_idx").on(table.slug),
  visibilityIdx: index("user_boards_visibility_idx").on(table.visibility),
  userSlugIdx: unique("user_boards_user_slug_unique").on(table.userId, table.slug),
}));

export const insertUserBoardSchema = createInsertSchema(userBoards).omit({
  id: true,
  viewCount: true,
  likeCount: true,
  createdAt: true,
  updatedAt: true,
});

export const updateUserBoardSchema = insertUserBoardSchema.partial().omit({
  userId: true,
});

export type InsertUserBoard = z.infer<typeof insertUserBoardSchema>;
export type UpdateUserBoard = z.infer<typeof updateUserBoardSchema>;
export type UserBoard = typeof userBoards.$inferSelect;

// Board Items table (vehicles saved to boards)
export const boardItems = pgTable("board_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  boardId: varchar("board_id").notNull().references(() => userBoards.id, { onDelete: "cascade" }),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  notes: text("notes"), // User notes about why they saved this
  position: integer("position").notNull().default(0), // Drag-drop ordering
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  boardIdIdx: index("board_items_board_id_idx").on(table.boardId),
  vehicleIdIdx: index("board_items_vehicle_id_idx").on(table.vehicleId),
  boardVehicleIdx: unique("board_items_board_vehicle_unique").on(table.boardId, table.vehicleId),
}));

export const insertBoardItemSchema = createInsertSchema(boardItems).omit({
  id: true,
  createdAt: true,
});

export type InsertBoardItem = z.infer<typeof insertBoardItemSchema>;
export type BoardItem = typeof boardItems.$inferSelect;

// Board Likes table (for social engagement on public boards)
export const boardLikes = pgTable("board_likes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  boardId: varchar("board_id").notNull().references(() => userBoards.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  boardUserIdx: unique("board_likes_board_user_unique").on(table.boardId, table.userId),
}));

export type BoardLike = typeof boardLikes.$inferSelect;

// User Followers table (for influencer-style discovery)
export const userFollowers = pgTable("user_followers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  followerId: varchar("follower_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  followingId: varchar("following_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  followerIdx: index("user_followers_follower_idx").on(table.followerId),
  followingIdx: index("user_followers_following_idx").on(table.followingId),
  uniqueFollowIdx: unique("user_followers_unique").on(table.followerId, table.followingId),
}));

export type UserFollower = typeof userFollowers.$inferSelect;

export const notificationFrequencyEnum = pgEnum("notification_frequency", ["instant", "daily", "weekly"]);

// Saved Searches table (user search preferences and email alerts)
export const savedSearches = pgTable("saved_searches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // User-friendly name like "Class A under 100k"
  
  // Search criteria (stored as JSON for flexibility)
  searchCriteria: text("search_criteria").notNull(), // JSON string of filters
  
  // Notification settings
  notificationEnabled: boolean("notification_enabled").notNull().default(true),
  notificationFrequency: notificationFrequencyEnum("notification_frequency").notNull().default("instant"),
  lastNotificationSentAt: timestamp("last_notification_sent_at"),
  
  // Metadata
  matchCount: integer("match_count").default(0), // Current matching vehicles
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("saved_searches_user_id_idx").on(table.userId),
  createdAtIdx: index("saved_searches_created_at_idx").on(table.createdAt),
}));

export const insertSavedSearchSchema = createInsertSchema(savedSearches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastNotificationSentAt: true,
  matchCount: true,
});

export const updateSavedSearchSchema = insertSavedSearchSchema.partial().omit({
  userId: true,
});

export type InsertSavedSearch = z.infer<typeof insertSavedSearchSchema>;
export type UpdateSavedSearch = z.infer<typeof updateSavedSearchSchema>;
export type SavedSearch = typeof savedSearches.$inferSelect;

// Search notifications - tracks individual notifications sent to users
export const searchNotifications = pgTable("search_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  savedSearchId: varchar("saved_search_id").notNull().references(() => savedSearches.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  
  // Notification details
  vehicleIds: text("vehicle_ids").array().notNull(), // Array of vehicle IDs in this notification
  notificationType: text("notification_type").notNull(), // "instant", "daily_digest", "weekly_digest"
  emailSent: boolean("email_sent").notNull().default(false),
  emailSentAt: timestamp("email_sent_at"),
  emailError: text("email_error"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  savedSearchIdIdx: index("search_notifications_saved_search_id_idx").on(table.savedSearchId),
  userIdIdx: index("search_notifications_user_id_idx").on(table.userId),
  createdAtIdx: index("search_notifications_created_at_idx").on(table.createdAt),
}));

export const insertSearchNotificationSchema = createInsertSchema(searchNotifications).omit({
  id: true,
  createdAt: true,
});

export type InsertSearchNotification = z.infer<typeof insertSearchNotificationSchema>;
export type SearchNotification = typeof searchNotifications.$inferSelect;

// Viewing History table (track which vehicles users have viewed)
export const viewingHistory = pgTable("viewing_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  viewedAt: timestamp("viewed_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("viewing_history_user_id_idx").on(table.userId),
  viewedAtIdx: index("viewing_history_viewed_at_idx").on(table.viewedAt),
}));

export const insertViewingHistorySchema = createInsertSchema(viewingHistory).omit({
  id: true,
  viewedAt: true,
});

export type InsertViewingHistory = z.infer<typeof insertViewingHistorySchema>;
export type ViewingHistory = typeof viewingHistory.$inferSelect;

// Deals table (Build My Deal feature - customer financing deals)
export const deals = pgTable("deals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }), // Nullable for anonymous users
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id),
  sessionId: varchar("session_id"), // For anonymous users to track their deals
  
  // Vehicle pricing
  vehiclePrice: decimal("vehicle_price", { precision: 10, scale: 2 }).notNull(),
  downPayment: decimal("down_payment", { precision: 10, scale: 2 }).notNull().default('0'),
  
  // Trade-in information
  hasTradeIn: boolean("has_trade_in").notNull().default(false),
  tradeInYear: integer("trade_in_year"),
  tradeInMake: text("trade_in_make"),
  tradeInModel: text("trade_in_model"),
  tradeInMileage: integer("trade_in_mileage"),
  tradeInCondition: text("trade_in_condition"), // excellent, good, fair, poor
  tradeInEstimatedValue: decimal("trade_in_estimated_value", { precision: 10, scale: 2 }),
  tradeInPhotos: text("trade_in_photos").array(), // URLs to uploaded photos
  tradeInNotes: text("trade_in_notes"),
  
  // Financing details
  loanTerm: integer("loan_term").notNull().default(180), // months (default 15 years)
  estimatedApr: decimal("estimated_apr", { precision: 5, scale: 2 }).notNull().default('6.5'),
  creditScoreRange: text("credit_score_range"), // excellent, good, fair, building
  monthlyPayment: decimal("monthly_payment", { precision: 10, scale: 2 }).notNull(),
  
  // Add-ons and protection
  extendedWarranty: boolean("extended_warranty").notNull().default(false),
  warrantyMonthlyAmount: decimal("warranty_monthly_amount", { precision: 10, scale: 2 }),
  warrantyTermMonths: integer("warranty_term_months"),
  warrantyDetails: text("warranty_details"),
  
  gapInsurance: boolean("gap_insurance").notNull().default(false),
  gapMonthlyAmount: decimal("gap_monthly_amount", { precision: 10, scale: 2 }),
  
  maintenancePlan: boolean("maintenance_plan").notNull().default(false),
  maintenanceMonthlyAmount: decimal("maintenance_monthly_amount", { precision: 10, scale: 2 }),
  maintenancePlanDetails: text("maintenance_plan_details"),
  
  // Calculated totals
  totalLoanAmount: decimal("total_loan_amount", { precision: 10, scale: 2 }).notNull(),
  totalInterest: decimal("total_interest", { precision: 10, scale: 2 }).notNull(),
  totalCost: decimal("total_cost", { precision: 10, scale: 2 }).notNull(),
  estimatedTaxes: decimal("estimated_taxes", { precision: 10, scale: 2 }),
  estimatedFees: decimal("estimated_fees", { precision: 10, scale: 2 }),
  totalDueAtSigning: decimal("total_due_at_signing", { precision: 10, scale: 2 }),
  
  // Customer contact (for anonymous users)
  customerName: text("customer_name"),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  
  // Deal status and metadata
  status: dealStatusEnum("status").notNull().default("draft"),
  dealerNotes: text("dealer_notes"),
  dealerCounterOffer: text("dealer_counter_offer"), // JSON for counter offer details
  submittedAt: timestamp("submitted_at"),
  reviewedAt: timestamp("reviewed_at"),
  expiresAt: timestamp("expires_at"), // Deals expire after 30 days
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("deals_user_id_idx").on(table.userId),
  vehicleIdIdx: index("deals_vehicle_id_idx").on(table.vehicleId),
  dealerIdIdx: index("deals_dealer_id_idx").on(table.dealerId),
  sessionIdIdx: index("deals_session_id_idx").on(table.sessionId),
  statusIdx: index("deals_status_idx").on(table.status),
  createdAtIdx: index("deals_created_at_idx").on(table.createdAt),
}));

export const insertDealSchema = createInsertSchema(deals).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  submittedAt: true,
  reviewedAt: true,
});

export const updateDealSchema = insertDealSchema.partial().omit({
  vehicleId: true,
  dealerId: true,
});

export type InsertDeal = z.infer<typeof insertDealSchema>;
export type UpdateDeal = z.infer<typeof updateDealSchema>;
export type Deal = typeof deals.$inferSelect;

// Dealer Registration Requests table (for pending dealer self-registrations)
export const dealerRegistrationStatusEnum = pgEnum("dealer_registration_status", ["pending", "approved", "rejected"]);

export const dealerRegistrationRequests = pgTable("dealer_registration_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  
  // Business Information
  businessName: text("business_name").notNull(),
  businessAddress: text("business_address").notNull(),
  businessCity: text("business_city").notNull(),
  businessState: text("business_state").notNull(),
  businessZipcode: text("business_zipcode").notNull(),
  
  // Contact Information
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email").notNull(),
  
  // Business Details
  shopTypes: text("shop_types").array().notNull(), // ATV, Auto, Boat, Cycle, PWC, RV, Snowmobile
  yearsInBusiness: integer("years_in_business"),
  numberOfLocations: integer("number_of_locations").default(1),
  website: text("website"),
  taxId: text("tax_id"), // For verification purposes
  
  // Additional Information
  description: text("description"),
  requestNotes: text("request_notes"), // Why they want to join, etc.
  
  // Status and Admin Review
  status: dealerRegistrationStatusEnum("status").notNull().default("pending"),
  adminNotes: text("admin_notes"), // Admin's notes during review
  reviewedBy: varchar("reviewed_by").references(() => users.id), // Admin who reviewed
  reviewedAt: timestamp("reviewed_at"),
  
  // If approved, link to assigned dealer and feed
  dealerId: varchar("dealer_id").references(() => dealers.id),
  feedConfigId: varchar("feed_config_id").references(() => feedConfigs.id),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("dealer_registration_requests_user_id_idx").on(table.userId),
  statusIdx: index("dealer_registration_requests_status_idx").on(table.status),
  createdAtIdx: index("dealer_registration_requests_created_at_idx").on(table.createdAt),
}));

export const insertDealerRegistrationRequestSchema = createInsertSchema(dealerRegistrationRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  reviewedAt: true,
  reviewedBy: true,
  dealerId: true,
  feedConfigId: true,
});

export type InsertDealerRegistrationRequest = z.infer<typeof insertDealerRegistrationRequestSchema>;
export type DealerRegistrationRequest = typeof dealerRegistrationRequests.$inferSelect;

// Feed Configuration table
export const feedConfigs = pgTable("feed_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id),
  feedType: feedTypeEnum("feed_type").notNull(),
  status: feedStatusEnum("status").notNull().default("active"),
  scheduleFrequency: scheduleFrequencyEnum("schedule_frequency").notNull().default("daily"),
  
  // Vertical (optional: used as fallback if feed doesn't have vertical column mapping)
  // Can be null for mixed-vertical feeds where vertical is determined per-row
  vertical: text("vertical"), // rv, boat, cycle, atv, auto, snowmobile, or null for mixed
  
  // Connection details (stored as JSON)
  // For CSV: { url: string } or { ftpHost: string, ftpPath: string, ftpUsername: string, ftpPassword: string }
  // For API: { endpoint: string, method: string, headers: object, authType: string, apiKey: string }
  // For FTP: { host: string, username: string, password: string, folder: string, transferMode: string }
  connectionConfig: text("connection_config").notNull(), // JSON string
  
  // Location Filter (for feeds with multiple dealer locations in one file)
  locationFilterEnabled: boolean("location_filter_enabled").default(false),
  locationFilterField: text("location_filter_field"), // Which source column to filter on
  locationFilterOperator: text("location_filter_operator"), // "equals", "contains", "starts_with", etc.
  locationFilterValue: text("location_filter_value"), // The value to match
  
  // Notes field for documentation
  notes: text("notes"),
  
  lastRunAt: timestamp("last_run_at"),
  lastSuccessAt: timestamp("last_success_at"),
  nextRunAt: timestamp("next_run_at"),
  errorMessage: text("error_message"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  dealerIdIdx: index("feed_configs_dealer_id_idx").on(table.dealerId),
  statusIdx: index("feed_configs_status_idx").on(table.status),
  dealerStatusIdx: index("feed_configs_dealer_status_idx").on(table.dealerId, table.status),
}));

export const insertFeedConfigSchema = createInsertSchema(feedConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertFeedConfig = z.infer<typeof insertFeedConfigSchema>;
export type FeedConfig = typeof feedConfigs.$inferSelect;

// Column Mapping table
export const columnMappings = pgTable("column_mappings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  feedConfigId: varchar("feed_config_id").notNull().references(() => feedConfigs.id, { onDelete: "cascade" }),
  sourceColumn: text("source_column").notNull(), // Column name from feed
  targetField: text("target_field"), // Field name in our vehicles table (nullable for unmapped columns)
  transformationType: text("transformation_type"), // e.g., "direct", "uppercase", "lowercase", "date_format", "currency", "custom"
  transformationConfig: text("transformation_config"), // JSON string for transformation parameters
  isRequired: boolean("is_required").default(false),
  isAutoSuggested: boolean("is_auto_suggested").default(false), // Track if mapping was auto-suggested vs manually created
  defaultValue: text("default_value"),
  sampleValues: text("sample_values").array(), // Array of sample values from the feed (for display in UI)
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  feedConfigIdIdx: index("column_mappings_feed_config_id_idx").on(table.feedConfigId),
}));

export const insertColumnMappingSchema = createInsertSchema(columnMappings).omit({
  id: true,
  createdAt: true,
});

export type InsertColumnMapping = z.infer<typeof insertColumnMappingSchema>;
export type ColumnMapping = typeof columnMappings.$inferSelect;

// Mapping Dictionary table (stores historical mapping knowledge for recommendations)
export const mappingDictionary = pgTable("mapping_dictionary", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceFieldName: text("source_field_name").notNull(), // Column name from feed (e.g., "Stock #", "VIN Number", "Retail Price")
  targetField: text("target_field").notNull(), // Field in our system (e.g., "stockNumber", "vin", "price")
  feedType: feedTypeEnum("feed_type"), // Optional context: csv, xml, api, ftp
  usageCount: integer("usage_count").default(1).notNull(), // How many times this mapping has been confirmed
  confidence: decimal("confidence", { precision: 3, scale: 2 }).default("1.00").notNull(), // Confidence score 0-1
  lastUsedAt: timestamp("last_used_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  sourceFieldNameIdx: index("mapping_dictionary_source_field_name_idx").on(table.sourceFieldName),
  targetFieldIdx: index("mapping_dictionary_target_field_idx").on(table.targetField),
  // Unique constraint to prevent duplicates
  sourceTargetUnique: unique("mapping_dictionary_source_target_unique").on(table.sourceFieldName, table.targetField),
}));

export const insertMappingDictionarySchema = createInsertSchema(mappingDictionary).omit({
  id: true,
  usageCount: true,
  confidence: true,
  lastUsedAt: true,
  createdAt: true,
});

export type InsertMappingDictionary = z.infer<typeof insertMappingDictionarySchema>;
export type MappingDictionary = typeof mappingDictionary.$inferSelect;

// Inventory Field Metadata table (stores custom labels and merge info for inventory columns)
export const inventoryFieldMetadata = pgTable("inventory_field_metadata", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fieldName: text("field_name").notNull().unique(), // Field name (e.g., "advertisedPrice", "ext:warranty_type")
  customLabel: text("custom_label"), // Custom display label (null = use default)
  isMerged: boolean("is_merged").notNull().default(false), // True if this field was merged into another
  mergedIntoField: text("merged_into_field"), // Target field this was merged into
  mergedAt: timestamp("merged_at"), // When the merge happened
  mergedBy: varchar("merged_by").references(() => users.id), // Who performed the merge
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  fieldNameIdx: index("inventory_field_metadata_field_name_idx").on(table.fieldName),
  mergedIntoFieldIdx: index("inventory_field_metadata_merged_into_field_idx").on(table.mergedIntoField),
}));

export const insertInventoryFieldMetadataSchema = createInsertSchema(inventoryFieldMetadata).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertInventoryFieldMetadata = z.infer<typeof insertInventoryFieldMetadataSchema>;
export type InventoryFieldMetadata = typeof inventoryFieldMetadata.$inferSelect;

// Attribute Definitions table (registry of extended attributes)
export const attributeDefinitions = pgTable("attribute_definitions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(), // Internal name (e.g., "warranty_type", "solar_panel_watts")
  label: text("label").notNull(), // Display name (e.g., "Warranty Type", "Solar Panel Wattage")
  description: text("description"), // Optional description for admin reference
  dataType: attributeDataTypeEnum("data_type").notNull().default("text"), // text, number, boolean, date, url
  
  // Feature flags
  isSearchable: boolean("is_searchable").notNull().default(false), // Can users search by this?
  isFilterable: boolean("is_filterable").notNull().default(false), // Can users filter by this?
  isPromotionCandidate: boolean("is_promotion_candidate").notNull().default(false), // Flagged for promotion to core
  
  // Metadata
  usageCount: integer("usage_count").default(0), // Track how many vehicles have this attribute
  createdBy: varchar("created_by").references(() => users.id), // Admin who created it
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  nameIdx: index("attribute_definitions_name_idx").on(table.name),
  promotionCandidateIdx: index("attribute_definitions_promotion_candidate_idx").on(table.isPromotionCandidate),
}));

export const insertAttributeDefinitionSchema = createInsertSchema(attributeDefinitions).omit({
  id: true,
  usageCount: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAttributeDefinition = z.infer<typeof insertAttributeDefinitionSchema>;
export type AttributeDefinition = typeof attributeDefinitions.$inferSelect;

// Vehicle Extended Attributes table (stores actual attribute values)
export const vehicleExtendedAttributes = pgTable("vehicle_extended_attributes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  attributeId: varchar("attribute_id").notNull().references(() => attributeDefinitions.id, { onDelete: "cascade" }),
  value: text("value").notNull(), // Stored as text, parsed based on dataType in definition
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  vehicleIdIdx: index("vehicle_extended_attributes_vehicle_id_idx").on(table.vehicleId),
  attributeIdIdx: index("vehicle_extended_attributes_attribute_id_idx").on(table.attributeId),
  // Unique constraint for upsert operations (one attribute per vehicle)
  vehicleAttributeUnique: unique("vehicle_extended_attributes_vehicle_attribute_unique").on(table.vehicleId, table.attributeId),
  // For filtering/searching specific attributes
  attributeValueIdx: index("vehicle_extended_attributes_attribute_value_idx").on(table.attributeId, table.value),
}));

export const insertVehicleExtendedAttributeSchema = createInsertSchema(vehicleExtendedAttributes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVehicleExtendedAttribute = z.infer<typeof insertVehicleExtendedAttributeSchema>;
export type VehicleExtendedAttribute = typeof vehicleExtendedAttributes.$inferSelect;

// Import Jobs table (tracks each import execution)
export const importJobs = pgTable("import_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  feedConfigId: varchar("feed_config_id").notNull().references(() => feedConfigs.id),
  status: importJobStatusEnum("status").notNull().default("pending"),
  
  totalRecords: integer("total_records").default(0),
  processedRecords: integer("processed_records").default(0),
  successfulRecords: integer("successful_records").default(0),
  failedRecords: integer("failed_records").default(0),
  
  // In-stock counts for this feed before/after import
  inStockBefore: integer("in_stock_before"),
  inStockAfter: integer("in_stock_after"),
  
  errorLog: text("error_log"), // JSON string array of errors
  validationErrors: text("validation_errors"), // JSON string array of validation issues
  
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  feedConfigIdIdx: index("import_jobs_feed_config_id_idx").on(table.feedConfigId),
  statusIdx: index("import_jobs_status_idx").on(table.status),
  feedConfigStatusIdx: index("import_jobs_feed_config_status_idx").on(table.feedConfigId, table.status),
  createdAtIdx: index("import_jobs_created_at_idx").on(table.createdAt),
}));

export const insertImportJobSchema = createInsertSchema(importJobs).omit({
  id: true,
  createdAt: true,
});

export type InsertImportJob = z.infer<typeof insertImportJobSchema>;
export type ImportJob = typeof importJobs.$inferSelect;

// Articles table for content management
export const articles = pgTable("articles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull(),
  imageUrl: text("image_url").notNull(),
  imageAlt: text("image_alt"),
  readTime: text("read_time").notNull(),
  status: articleStatusEnum("status").notNull().default("draft"),
  
  // Article type and vertical assignment
  articleType: text("article_type"), // "Reviews", "Tips and Advice", "Buying Guide", etc.
  vertical: text("vertical"), // "rv", "boat", "auto", "cycle", "atv", "snowmobile"
  
  // SEO fields
  metaTitle: text("meta_title"),
  metaDescription: text("meta_description"),
  metaTags: text("meta_tags"), // JSON array of tags
  
  // Ratings (1-10 scale, AI-generated)
  exteriorRank: integer("exterior_rank"),
  exteriorRankDescription: text("exterior_rank_description"),
  floorplanRank: integer("floorplan_rank"),
  floorplanRankDescription: text("floorplan_rank_description"),
  storageRank: integer("storage_rank"),
  storageRankDescription: text("storage_rank_description"),
  safetyRank: integer("safety_rank"),
  safetyRankDescription: text("safety_rank_description"),
  livabilityRank: integer("livability_rank"),
  livabilityRankDescription: text("livability_rank_description"),
  
  // Bottom line summary
  bottomlineTitle: text("bottomline_title"),
  bottomline: text("bottomline"),
  
  // Vehicle reference for linking to inventory
  vehicleMake: text("vehicle_make"),
  vehicleModel: text("vehicle_model"),
  vehicleYear: integer("vehicle_year"),
  vehicleFloorplan: text("vehicle_floorplan"),
  
  // Author info
  authorFirstName: text("author_first_name"),
  authorLastName: text("author_last_name"),
  
  // Featured flags
  isFeatured: boolean("is_featured").default(false),
  isFeaturedMain: boolean("is_featured_main").default(false),
  
  // Button CTA
  buttonLabel: text("button_label"),
  buttonUrl: text("button_url"),
  buttonTitle: text("button_title"),
  
  // Original data reference
  legacyId: integer("legacy_id"), // Original ID from old system
  
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("articles_status_idx").on(table.status),
  publishedAtIdx: index("articles_published_at_idx").on(table.publishedAt),
  verticalIdx: index("articles_vertical_idx").on(table.vertical),
  articleTypeIdx: index("articles_type_idx").on(table.articleType),
  vehicleMakeIdx: index("articles_vehicle_make_idx").on(table.vehicleMake),
}));

export const insertArticleSchema = createInsertSchema(articles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertArticle = z.infer<typeof insertArticleSchema>;
export type Article = typeof articles.$inferSelect;

// Article Vehicle Links - for fuzzy matching articles to inventory vehicles
export const articleVehicleLinks = pgTable("article_vehicle_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  articleId: varchar("article_id").notNull().references(() => articles.id, { onDelete: "cascade" }),
  vehicleId: varchar("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  
  // Normalized IDs for broader linking
  makeId: varchar("make_id"), // Links to any *_makes table
  modelId: varchar("model_id"), // Links to any *_models table
  
  matchType: text("match_type").notNull(), // "exact", "fuzzy", "partial", "manual"
  matchConfidence: integer("match_confidence"), // 0-100
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  articleIdIdx: index("article_vehicle_links_article_id_idx").on(table.articleId),
  vehicleIdIdx: index("article_vehicle_links_vehicle_id_idx").on(table.vehicleId),
}));

export const insertArticleVehicleLinkSchema = createInsertSchema(articleVehicleLinks).omit({
  id: true,
  createdAt: true,
});

export type InsertArticleVehicleLink = z.infer<typeof insertArticleVehicleLinkSchema>;
export type ArticleVehicleLink = typeof articleVehicleLinks.$inferSelect;

// Article URL Mappings - for transforming old URLs to new URLs
export const articleUrlMappings = pgTable("article_url_mappings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  oldUrl: text("old_url").notNull().unique(),
  newUrl: text("new_url").notNull(),
  urlType: text("url_type").notNull(), // "article", "search", "vdp", "image", "external"
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  oldUrlIdx: index("article_url_mappings_old_url_idx").on(table.oldUrl),
}));

export const insertArticleUrlMappingSchema = createInsertSchema(articleUrlMappings).omit({
  id: true,
  createdAt: true,
});

export type InsertArticleUrlMapping = z.infer<typeof insertArticleUrlMappingSchema>;
export type ArticleUrlMapping = typeof articleUrlMappings.$inferSelect;

// Ad Zones table
export const adZones = pgTable("ad_zones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(), // human-readable unique key (e.g., "rv_article_top_leaderboard")
  name: text("name").notNull(), // display name
  pagePattern: text("page_pattern"), // regex or glob pattern for matching pages
  device: text("device"), // "desktop", "mobile", "tablet", "all"
  sizes: text("sizes"), // JSON array of size maps (e.g., [{width:728,height:90},{width:970,height:250}])
  refreshPolicy: text("refresh_policy"), // "off", "on_scroll", "on_interval"
  refreshInterval: integer("refresh_interval"), // seconds (for on_interval)
  lazyLoad: boolean("lazy_load").default(true),
  viewabilityThreshold: decimal("viewability_threshold", { precision: 3, scale: 2 }).default("0.50"), // 0.50 = 50%
  fallbackCreativeId: varchar("fallback_creative_id"),
  status: adZoneStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("ad_zones_status_idx").on(table.status),
}));

export const insertAdZoneSchema = createInsertSchema(adZones).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAdZone = z.infer<typeof insertAdZoneSchema>;
export type AdZone = typeof adZones.$inferSelect;

// Popular Searches table - managed search suggestions shown on home pages
export const popularSearches = pgTable("popular_searches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // Display label (e.g., "Grand Design RVs")
  url: text("url").notNull(), // Link URL (e.g., "/rv/search?q=Grand+Design")
  zone: text("zone").notNull(), // Zone assignment (e.g., "root_home", "rv_home", "boat_home")
  vertical: text("vertical"), // Optional vertical filter (rv, boat, auto, etc.) for root_home filtering
  alsoOnRootHome: boolean("also_on_root_home").notNull().default(false), // If true, also shows on main homepage
  sortOrder: integer("sort_order").notNull().default(0), // Order within zone
  isActive: boolean("is_active").notNull().default(true),
  clicks: integer("clicks").notNull().default(0), // Click tracking counter
  startDate: timestamp("start_date").notNull().defaultNow(), // When to start showing
  endDate: timestamp("end_date"), // When to stop showing (null = no expiration)
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  zoneIdx: index("popular_searches_zone_idx").on(table.zone),
  activeIdx: index("popular_searches_active_idx").on(table.isActive),
  sortIdx: index("popular_searches_sort_idx").on(table.zone, table.sortOrder),
  startDateIdx: index("popular_searches_start_date_idx").on(table.startDate),
}));

export const insertPopularSearchSchema = createInsertSchema(popularSearches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPopularSearch = z.infer<typeof insertPopularSearchSchema>;
export type PopularSearch = typeof popularSearches.$inferSelect;

// AI Popular Search Suggestions - pending recommendations from Google Trends + AI analysis
export const aiPopularSearchSuggestions = pgTable("ai_popular_search_suggestions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // Suggested display label
  url: text("url").notNull(), // Generated search URL
  vertical: text("vertical").notNull(), // Which vertical (rv, boat, auto, cycle, atv, snowmobile)
  trendScore: integer("trend_score"), // Google Trends score (0-100)
  searchVolume: text("search_volume"), // Estimated search volume
  aiReasoning: text("ai_reasoning"), // Why AI recommends this
  sourceQuery: text("source_query"), // Original Google Trends query
  status: text("status").notNull().default("pending"), // pending, accepted, rejected
  acceptedAt: timestamp("accepted_at"),
  rejectedAt: timestamp("rejected_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  verticalIdx: index("ai_suggestions_vertical_idx").on(table.vertical),
  statusIdx: index("ai_suggestions_status_idx").on(table.status),
}));

export const insertAiPopularSearchSuggestionSchema = createInsertSchema(aiPopularSearchSuggestions).omit({
  id: true,
  createdAt: true,
});

export type InsertAiPopularSearchSuggestion = z.infer<typeof insertAiPopularSearchSuggestionSchema>;
export type AiPopularSearchSuggestion = typeof aiPopularSearchSuggestions.$inferSelect;

// Collection Boxes table - Amazon-style curated vehicle displays
export const collectionBoxes = pgTable("collection_boxes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(), // Display title (e.g., "Top RVs Under $50k")
  subtitle: text("subtitle"), // Optional subtitle/description
  displayZone: text("display_zone").notNull(), // Where to show: root_home, rv_home, boat_home, auto_home, etc.
  vertical: text("vertical"), // Optional: filter to specific vertical (rv, boat, auto, cycle, atv, snowmobile)
  filterCriteria: jsonb("filter_criteria"), // JSONB filters: { minPrice, maxPrice, types, makes, models, condition, yearMin, yearMax }
  searchUrl: text("search_url"), // Optional: paste a search URL to use its filters (e.g., /rv/search?minPrice=10000&maxPrice=50000)
  manualVehicleIds: text("manual_vehicle_ids").array(), // Optional: manually selected vehicle IDs
  displayType: text("display_type").notNull().default("grid"), // grid, carousel
  maxVehicles: integer("max_vehicles").notNull().default(8), // Max vehicles to display
  gridColumns: integer("grid_columns").notNull().default(4), // Columns for grid display (2, 3, 4, 5, 6)
  sortOrder: integer("sort_order").notNull().default(0), // Order within display zone
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  displayZoneIdx: index("collection_boxes_zone_idx").on(table.displayZone),
  activeIdx: index("collection_boxes_active_idx").on(table.isActive),
  sortIdx: index("collection_boxes_sort_idx").on(table.displayZone, table.sortOrder),
}));

export const insertCollectionBoxSchema = createInsertSchema(collectionBoxes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCollectionBox = z.infer<typeof insertCollectionBoxSchema>;
export type CollectionBox = typeof collectionBoxes.$inferSelect;

// Line Items table
export const lineItems = pgTable("line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  advertiser: text("advertiser"), // advertiser/brand name
  dealerId: varchar("dealer_id").references(() => dealers.id), // Associated dealer for showcase zones
  showcaseDescription: text("showcase_description"), // Description text for showcase zones (displayed below banner)
  objective: text("objective"), // "awareness", "clicks", "conversions"
  priority: integer("priority").notNull().default(5), // 1 = highest (sponsorship), 5 = standard, 10 = remnant
  pacingType: pacingTypeEnum("pacing_type").notNull().default("even"),
  dailyCap: integer("daily_cap"), // max impressions per day
  totalCap: integer("total_cap"), // total impressions for campaign
  startAt: timestamp("start_at").notNull(),
  endAt: timestamp("end_at"),
  targetingRules: text("targeting_rules"), // JSON object with targeting criteria
  frequencyCapPerUser: integer("frequency_cap_per_user"), // max per user
  frequencyCapPerSession: integer("frequency_cap_per_session"), // max per session
  zoneIds: text("zone_ids").array(), // array of zone IDs this line item can serve in
  targetVerticals: text("target_verticals").array(), // array of verticals to target (rv, boat, auto, cycle, atv, snowmobile) - null means all
  status: lineItemStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("line_items_status_idx").on(table.status),
  priorityIdx: index("line_items_priority_idx").on(table.priority),
  startEndIdx: index("line_items_start_end_idx").on(table.startAt, table.endAt),
  dealerIdx: index("line_items_dealer_idx").on(table.dealerId),
}));

export const insertLineItemSchema = createInsertSchema(lineItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertLineItem = z.infer<typeof insertLineItemSchema>;
export type LineItem = typeof lineItems.$inferSelect;

// Creatives table
export const creatives = pgTable("creatives", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  lineItemId: varchar("line_item_id").notNull().references(() => lineItems.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: creativeTypeEnum("type").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  fileUrl: text("file_url"), // for image/html5/video
  thirdPartyTag: text("third_party_tag"), // for third_party_tag type
  clickUrl: text("click_url").notNull(),
  backupImageUrl: text("backup_image_url"),
  weight: integer("weight").default(1), // for weighted rotation within line item
  auditStatus: creativeAuditStatusEnum("audit_status").notNull().default("pending"),
  auditNotes: text("audit_notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  lineItemIdIdx: index("creatives_line_item_id_idx").on(table.lineItemId),
  auditStatusIdx: index("creatives_audit_status_idx").on(table.auditStatus),
}));

export const insertCreativeSchema = createInsertSchema(creatives).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCreative = z.infer<typeof insertCreativeSchema>;
export type Creative = typeof creatives.$inferSelect;

// AI Ad Generations table - tracks AI-generated ads
export const adGenerations = pgTable("ad_generations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignName: text("campaign_name").notNull(),
  productName: text("product_name").notNull(),
  referenceWebsite: text("reference_website"), // URL for logo/branding extraction
  logoUrl: text("logo_url"), // Direct logo URL when website scraping fails
  logoBase64: text("logo_base64"), // Base64-encoded logo from file upload
  backgroundImageBase64: text("background_image_base64"), // Custom background image
  headline: text("headline").notNull(),
  tagline: text("tagline"),
  callToAction: text("call_to_action").notNull(),
  brandColors: text("brand_colors"), // JSON array of hex colors
  targetVertical: text("target_vertical"), // rv, boat, cycle, atv, auto, snowmobile
  style: text("style"), // modern, classic, bold, minimalist, etc.
  useStockImages: boolean("use_stock_images").default(true), // Use real stock photos
  status: adGenerationStatusEnum("status").notNull().default("pending"),
  generatedImages: text("generated_images"), // JSON array of {size, url, width, height}
  selectedImages: text("selected_images"), // JSON array of selected image URLs
  lineItemId: varchar("line_item_id").references(() => lineItems.id),
  createdById: varchar("created_by_id").references(() => users.id),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("ad_generations_status_idx").on(table.status),
  createdAtIdx: index("ad_generations_created_at_idx").on(table.createdAt),
}));

export const insertAdGenerationSchema = createInsertSchema(adGenerations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAdGeneration = z.infer<typeof insertAdGenerationSchema>;
export type AdGeneration = typeof adGenerations.$inferSelect;

// Standard ad sizes configuration
export const AD_SIZES = {
  desktop: [
    { width: 728, height: 90, name: "Leaderboard" },
    { width: 970, height: 250, name: "Billboard" },
    { width: 300, height: 250, name: "Medium Rectangle" },
    { width: 336, height: 280, name: "Large Rectangle" },
  ],
  mobile: [
    { width: 320, height: 50, name: "Mobile Leaderboard" },
    { width: 320, height: 100, name: "Large Mobile Banner" },
    { width: 300, height: 250, name: "Medium Rectangle" },
  ],
  all: [
    { width: 728, height: 90, name: "Leaderboard" },
    { width: 300, height: 250, name: "Medium Rectangle" },
    { width: 320, height: 50, name: "Mobile Leaderboard" },
    { width: 320, height: 100, name: "Large Mobile Banner" },
  ],
} as const;

// Banner Template Status Enum
export const bannerTemplateStatusEnum = pgEnum("banner_template_status", ["active", "inactive", "draft"]);

// Banner Templates table - stores user-uploaded design templates
export const bannerTemplates = pgTable("banner_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  category: text("category").notNull(), // 'leaderboard', 'medium_rectangle', 'mobile_leaderboard', 'mobile_banner'
  vertical: text("vertical"), // Optional: rv, boat, cycle, atv, auto, snowmobile or null for all
  previewImageUrl: text("preview_image_url"), // Generated preview thumbnail
  backgroundImageUrl: text("background_image_url"), // Template background image
  backgroundImageBase64: text("background_image_base64"), // Base64-encoded background
  overlayColor: text("overlay_color"), // Gradient overlay color (hex)
  overlayOpacity: decimal("overlay_opacity", { precision: 3, scale: 2 }).default("0.55"), // 0-1
  overlayPosition: text("overlay_position").default("bottom"), // 'bottom', 'top', 'left', 'right', 'full'
  layoutConfig: jsonb("layout_config"), // JSON layout definition for text/logo placement
  textLayers: jsonb("text_layers"), // JSON array of text layer definitions
  logoPlacement: jsonb("logo_placement"), // JSON object for logo position/size
  ctaStyle: jsonb("cta_style"), // JSON object for CTA button styling
  fontFamily: text("font_family").default("Inter"),
  primaryColor: text("primary_color").default("#1e3a5f"), // Default brand color
  secondaryColor: text("secondary_color").default("#ffffff"),
  accentColor: text("accent_color").default("#ff6b00"), // CTA button color
  defaultHeadline: text("default_headline").default("Your Headline Here"), // Sample headline for preview
  defaultTagline: text("default_tagline").default("Supporting text goes here"), // Sample tagline
  defaultCta: text("default_cta").default("Shop Now"), // Sample CTA button text
  status: bannerTemplateStatusEnum("status").notNull().default("active"),
  isDefault: boolean("is_default").default(false), // Mark as default template for size
  sortOrder: integer("sort_order").default(0),
  createdById: varchar("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  categoryIdx: index("banner_templates_category_idx").on(table.category),
  sizeIdx: index("banner_templates_size_idx").on(table.width, table.height),
  statusIdx: index("banner_templates_status_idx").on(table.status),
}));

export const insertBannerTemplateSchema = createInsertSchema(bannerTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertBannerTemplate = z.infer<typeof insertBannerTemplateSchema>;
export type BannerTemplate = typeof bannerTemplates.$inferSelect;

// Ad Metrics Daily table
export const adMetricsDaily = pgTable("ad_metrics_daily", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  date: timestamp("date").notNull(),
  zoneId: varchar("zone_id").references(() => adZones.id),
  lineItemId: varchar("line_item_id").references(() => lineItems.id),
  creativeId: varchar("creative_id").references(() => creatives.id),
  impressions: integer("impressions").default(0),
  viewableImpressions: integer("viewable_impressions").default(0),
  clicks: integer("clicks").default(0),
  viewTimeTotal: integer("view_time_total").default(0), // total seconds
  revenue: decimal("revenue", { precision: 10, scale: 2 }).default("0"),
  cost: decimal("cost", { precision: 10, scale: 2 }).default("0"),
}, (table) => ({
  dateIdx: index("ad_metrics_daily_date_idx").on(table.date),
  zoneIdIdx: index("ad_metrics_daily_zone_id_idx").on(table.zoneId),
  lineItemIdIdx: index("ad_metrics_daily_line_item_id_idx").on(table.lineItemId),
  creativeIdIdx: index("ad_metrics_daily_creative_id_idx").on(table.creativeId),
}));

export const insertAdMetricsDailySchema = createInsertSchema(adMetricsDaily).omit({
  id: true,
});

export type InsertAdMetricsDaily = z.infer<typeof insertAdMetricsDailySchema>;
export type AdMetricsDaily = typeof adMetricsDaily.$inferSelect;

// Contact unlocks table - tracks when users reveal masked contact information
export const contactUnlocks = pgTable("contact_unlocks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealerId: varchar("dealer_id").references(() => dealers.id).notNull(),
  userId: varchar("user_id").references(() => users.id), // null for anonymous users
  sessionId: text("session_id"), // for anonymous tracking
  contactType: text("contact_type").notNull(), // 'phone' or 'email'
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  dealerIdIdx: index("contact_unlocks_dealer_id_idx").on(table.dealerId),
  userIdIdx: index("contact_unlocks_user_id_idx").on(table.userId),
  createdAtIdx: index("contact_unlocks_created_at_idx").on(table.createdAt),
}));

export const insertContactUnlockSchema = createInsertSchema(contactUnlocks).omit({
  id: true,
  createdAt: true,
});

export type InsertContactUnlock = z.infer<typeof insertContactUnlockSchema>;
export type ContactUnlock = typeof contactUnlocks.$inferSelect;

// Session table for connect-pg-simple
export const userSessions = pgTable("user_sessions", {
  sid: varchar("sid").primaryKey(),
  sess: text("sess").notNull(),
  expire: timestamp("expire", { precision: 6 }).notNull(),
});

export type Session = typeof userSessions.$inferSelect;

// Relations (defined after all tables to avoid forward reference errors)
export const usersRelations = relations(users, ({ one, many }) => ({
  dealer: one(dealers, {
    fields: [users.dealerId],
    references: [dealers.id],
  }),
  roleAssignment: one(roles, {
    fields: [users.roleId],
    references: [roles.id],
  }),
  savedVehicles: many(savedVehicles),
  savedSearches: many(savedSearches),
  searchNotifications: many(searchNotifications),
  viewingHistory: many(viewingHistory),
  leads: many(leads),
  // Buildboard relations
  boards: many(userBoards),
  boardLikes: many(boardLikes),
  followers: many(userFollowers, { relationName: "following" }),
  following: many(userFollowers, { relationName: "followers" }),
}));

export const dealersRelations = relations(dealers, ({ many }) => ({
  users: many(users),
  vehicles: many(vehicles),
  leads: many(leads),
  feedConfigs: many(feedConfigs),
}));

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  dealer: one(dealers, {
    fields: [vehicles.dealerId],
    references: [dealers.id],
  }),
  leads: many(leads),
  savedByUsers: many(savedVehicles),
  viewedByUsers: many(viewingHistory),
  boardItems: many(boardItems),
}));

export const leadsRelations = relations(leads, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [leads.vehicleId],
    references: [vehicles.id],
  }),
  dealer: one(dealers, {
    fields: [leads.dealerId],
    references: [dealers.id],
  }),
  user: one(users, {
    fields: [leads.userId],
    references: [users.id],
  }),
}));

export const savedVehiclesRelations = relations(savedVehicles, ({ one }) => ({
  user: one(users, {
    fields: [savedVehicles.userId],
    references: [users.id],
  }),
  vehicle: one(vehicles, {
    fields: [savedVehicles.vehicleId],
    references: [vehicles.id],
  }),
}));

// Buildboard relations
export const userBoardsRelations = relations(userBoards, ({ one, many }) => ({
  user: one(users, {
    fields: [userBoards.userId],
    references: [users.id],
  }),
  items: many(boardItems),
  likes: many(boardLikes),
}));

export const boardItemsRelations = relations(boardItems, ({ one }) => ({
  board: one(userBoards, {
    fields: [boardItems.boardId],
    references: [userBoards.id],
  }),
  vehicle: one(vehicles, {
    fields: [boardItems.vehicleId],
    references: [vehicles.id],
  }),
}));

export const boardLikesRelations = relations(boardLikes, ({ one }) => ({
  board: one(userBoards, {
    fields: [boardLikes.boardId],
    references: [userBoards.id],
  }),
  user: one(users, {
    fields: [boardLikes.userId],
    references: [users.id],
  }),
}));

export const userFollowersRelations = relations(userFollowers, ({ one }) => ({
  follower: one(users, {
    fields: [userFollowers.followerId],
    references: [users.id],
    relationName: "followers",
  }),
  following: one(users, {
    fields: [userFollowers.followingId],
    references: [users.id],
    relationName: "following",
  }),
}));

export const savedSearchesRelations = relations(savedSearches, ({ one, many }) => ({
  user: one(users, {
    fields: [savedSearches.userId],
    references: [users.id],
  }),
  notifications: many(searchNotifications),
}));

export const searchNotificationsRelations = relations(searchNotifications, ({ one }) => ({
  savedSearch: one(savedSearches, {
    fields: [searchNotifications.savedSearchId],
    references: [savedSearches.id],
  }),
  user: one(users, {
    fields: [searchNotifications.userId],
    references: [users.id],
  }),
}));

export const viewingHistoryRelations = relations(viewingHistory, ({ one }) => ({
  user: one(users, {
    fields: [viewingHistory.userId],
    references: [users.id],
  }),
  vehicle: one(vehicles, {
    fields: [viewingHistory.vehicleId],
    references: [vehicles.id],
  }),
}));

export const feedConfigsRelations = relations(feedConfigs, ({ one, many }) => ({
  dealer: one(dealers, {
    fields: [feedConfigs.dealerId],
    references: [dealers.id],
  }),
  columnMappings: many(columnMappings),
  importJobs: many(importJobs),
}));

export const columnMappingsRelations = relations(columnMappings, ({ one }) => ({
  feedConfig: one(feedConfigs, {
    fields: [columnMappings.feedConfigId],
    references: [feedConfigs.id],
  }),
}));

export const importJobsRelations = relations(importJobs, ({ one }) => ({
  feedConfig: one(feedConfigs, {
    fields: [importJobs.feedConfigId],
    references: [feedConfigs.id],
  }),
}));

// RBAC Relations
export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
  rolePermissions: many(rolePermissions),
}));

export const permissionsRelations = relations(permissions, ({ many }) => ({
  rolePermissions: many(rolePermissions),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, {
    fields: [rolePermissions.roleId],
    references: [roles.id],
  }),
  permission: one(permissions, {
    fields: [rolePermissions.permissionId],
    references: [permissions.id],
  }),
}));

// ============================================================================
// Similarity Settings Table
// ============================================================================
// Stores configuration for similar vehicles recommendation algorithm
// This is a singleton table (should have only one record)
export const similaritySettings = pgTable("similarity_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Price range configuration (percentage)
  priceRangePercent: integer("price_range_percent").notNull().default(30), // ±30% by default
  
  // Year range configuration (years)
  yearRange: integer("year_range").notNull().default(3), // ±3 years by default
  
  // Maximum number of similar vehicles to return
  maxResults: integer("max_results").notNull().default(6),
  
  // Whether to require exact type match
  requireExactType: boolean("require_exact_type").notNull().default(true),
  
  // Whether to prefer same make in sorting
  preferSameMake: boolean("prefer_same_make").notNull().default(true),
  
  // Weighting factors (0-100) for sorting priority
  // Higher values = higher priority in sorting
  makeWeight: integer("make_weight").notNull().default(50),
  priceWeight: integer("price_weight").notNull().default(30),
  yearWeight: integer("year_weight").notNull().default(20),
  
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSimilaritySettingsSchema = createInsertSchema(similaritySettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateSimilaritySettingsSchema = insertSimilaritySettingsSchema.partial();

export type InsertSimilaritySettings = z.infer<typeof insertSimilaritySettingsSchema>;
export type SimilaritySettings = typeof similaritySettings.$inferSelect;

// ============================================================================
// Site Settings Table
// ============================================================================
// Stores general frontend display settings (singleton table)
export const siteSettings = pgTable("site_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Display sold vehicles on frontend (default: false)
  showSoldVehicles: boolean("show_sold_vehicles").notNull().default(false),
  
  // Amazon affiliate tag for product imports
  amazonAffiliateTag: text("amazon_affiliate_tag"),
  
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSiteSettingsSchema = createInsertSchema(siteSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateSiteSettingsSchema = insertSiteSettingsSchema.partial();

export type InsertSiteSettings = z.infer<typeof insertSiteSettingsSchema>;
export type SiteSettings = typeof siteSettings.$inferSelect;

// ============================================================================
// Hero Sections Table
// ============================================================================
// Stores hero section content for centralized management
export const heroSections = pgTable("hero_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Page identifier (unique slug like "sell", "reviews", "for-dealers", etc.)
  pageSlug: text("page_slug").notNull().unique(),
  
  // Display name for the admin UI
  pageName: text("page_name").notNull(),
  
  // Component used to render this hero (e.g., "MainHero", "VerticalHero", "InlineHero")
  component: text("component").default("MainHero"),
  
  // Hero content
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  
  // Optional badge configuration
  badgeText: text("badge_text"),
  badgeIcon: text("badge_icon"), // Lucide icon name
  badgeVariant: text("badge_variant").default("scout"), // "scout" | "standard" | "default" | "custom"
  
  // Optional CTA button
  buttonText: text("button_text"),
  buttonAction: text("button_action"), // scroll target or link
  
  // Visual settings
  backgroundImage: text("background_image"),
  backgroundColor: text("background_color").default("hsl(206,80%,39%)"),
  height: text("height").default("informational"), // "home" | "informational" | "auto"
  
  // Enabled/disabled toggle
  enabled: boolean("enabled").notNull().default(true),
  
  // Display order for admin list
  displayOrder: integer("display_order").notNull().default(0),
  
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  pageSlugIdx: index("hero_sections_page_slug_idx").on(table.pageSlug),
  displayOrderIdx: index("hero_sections_display_order_idx").on(table.displayOrder),
}));

export const insertHeroSectionSchema = createInsertSchema(heroSections).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateHeroSectionSchema = insertHeroSectionSchema.partial();

export type InsertHeroSection = z.infer<typeof insertHeroSectionSchema>;
export type HeroSection = typeof heroSections.$inferSelect;

// ============================================================================
// VEHISCORE™ TABLES
// ============================================================================
// These tables support the Vehiscore vehicle recommendation system at /vehiscore
// Uses separate inventory from main Searchshop vehicles for Phase 1 integration

// Vehiscore Vehicle Inventory (separate from main Searchshop vehicles)
// NOTE: Phase 1 uses this separate table, Phase 2 will connect to main vehicles table
export const vehiscoreVehicles = pgTable("vehiscore_vehicles", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  year: integer("year").notNull(),
  price: integer("price").notNull(),
  mileage: text("mileage"),
  fuelType: text("fuel_type"),
  transmission: text("transmission"),
  image: text("image"),
  shopType: text("shop_type").notNull().default('auto'), // auto, atv, pwc, boat, rv, snowmobile, cycle
  rawData: text("raw_data"), // JSON string of complete API response
  lastSynced: timestamp("last_synced").defaultNow(),
}, (table) => ({
  // Performance indexes for fast queries
  priceIdx: index("vehiscore_vehicles_price_idx").on(table.price),
  yearIdx: index("vehiscore_vehicles_year_idx").on(table.year),
  shopTypeIdx: index("vehiscore_vehicles_shop_type_idx").on(table.shopType),
  priceShopIdx: index("vehiscore_vehicles_price_shop_idx").on(table.price, table.shopType),
  shopPriceYearIdx: index("vehiscore_vehicles_shop_price_year_idx").on(table.shopType, table.price, table.year),
  imageIdx: index("vehiscore_vehicles_image_idx").on(table.image),
}));

export const insertVehiscoreVehicleSchema = createInsertSchema(vehiscoreVehicles).omit({
  lastSynced: true,
});

export type InsertVehiscoreVehicle = z.infer<typeof insertVehiscoreVehicleSchema>;
export type VehiscoreVehicle = typeof vehiscoreVehicles.$inferSelect;

// Vehiscore Quiz Sessions - stores user questionnaire responses
export const vehiscoreQuizSessions = pgTable("vehiscore_quiz_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull().unique(), // Client-generated session UUID
  userId: varchar("user_id"), // Optional - authenticated user ID
  shopType: text("shop_type").notNull(),
  zipCode: text("zip_code").notNull(),
  distance: integer("distance").notNull(), // Search radius in miles
  answers: text("answers").notNull(), // JSON string of questionnaire answers
  questions: text("questions"), // JSON string of questions presented
  resultsCount: integer("results_count").default(0),
  topMatchScore: integer("top_match_score"), // Best match percentage (0-100)
  ipAddress: text("ip_address"),
  completedAt: timestamp("completed_at"),
  expiresAt: timestamp("expires_at").notNull(), // Sessions expire after 7 days
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  sessionIdIdx: index("vehiscore_quiz_sessions_session_id_idx").on(table.sessionId),
  userIdIdx: index("vehiscore_quiz_sessions_user_id_idx").on(table.userId),
  shopTypeIdx: index("vehiscore_quiz_sessions_shop_type_idx").on(table.shopType),
  expiresAtIdx: index("vehiscore_quiz_sessions_expires_at_idx").on(table.expiresAt),
}));

export const insertVehiscoreQuizSessionSchema = createInsertSchema(vehiscoreQuizSessions).omit({
  id: true,
  createdAt: true,
});

export type InsertVehiscoreQuizSession = z.infer<typeof insertVehiscoreQuizSessionSchema>;
export type VehiscoreQuizSession = typeof vehiscoreQuizSessions.$inferSelect;

// Vehiscore Admin Settings - field mappings and configuration
export const vehiscoreAdminSettings = pgTable("vehiscore_admin_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: text("value").notNull(), // JSON string
  description: text("description"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertVehiscoreAdminSettingSchema = createInsertSchema(vehiscoreAdminSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVehiscoreAdminSetting = z.infer<typeof insertVehiscoreAdminSettingSchema>;
export type VehiscoreAdminSetting = typeof vehiscoreAdminSettings.$inferSelect;

// Vehiscore Vehicle Interactions - track user engagement
export const vehiscoreVehicleInteractions = pgTable("vehiscore_vehicle_interactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  vehicleId: varchar("vehicle_id").notNull(),
  interactionType: text("interaction_type").notNull(), // 'view', 'details_click', 'external_link'
  shopType: text("shop_type").notNull(),
  userAnswers: text("user_answers"), // JSON string of user's quiz answers
  metadata: text("metadata"), // JSON string for additional data
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  vehicleIdIdx: index("vehiscore_vehicle_interactions_vehicle_id_idx").on(table.vehicleId),
  sessionIdIdx: index("vehiscore_vehicle_interactions_session_id_idx").on(table.sessionId),
  shopTypeIdx: index("vehiscore_vehicle_interactions_shop_type_idx").on(table.shopType),
  createdAtIdx: index("vehiscore_vehicle_interactions_created_at_idx").on(table.createdAt),
}));

export const insertVehiscoreVehicleInteractionSchema = createInsertSchema(vehiscoreVehicleInteractions).omit({
  id: true,
  createdAt: true,
});

export type InsertVehiscoreVehicleInteraction = z.infer<typeof insertVehiscoreVehicleInteractionSchema>;
export type VehiscoreVehicleInteraction = typeof vehiscoreVehicleInteractions.$inferSelect;

// Vehiscore User Journey Milestones - track user progress
export const vehiscoreUserJourneys = pgTable("vehiscore_user_journeys", {
  id: varchar("id").primaryKey(), // Browser fingerprint or localStorage ID
  searchCount: integer("search_count").notNull().default(0),
  lastSearchAt: timestamp("last_search_at").defaultNow(),
  milestones: text("milestones").default('[]'), // JSON array of achieved milestones
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  searchCountIdx: index("vehiscore_user_journeys_search_count_idx").on(table.searchCount),
  lastSearchAtIdx: index("vehiscore_user_journeys_last_search_at_idx").on(table.lastSearchAt),
}));

export const insertVehiscoreUserJourneySchema = createInsertSchema(vehiscoreUserJourneys).omit({
  createdAt: true,
});

export type InsertVehiscoreUserJourney = z.infer<typeof insertVehiscoreUserJourneySchema>;
export type VehiscoreUserJourney = typeof vehiscoreUserJourneys.$inferSelect;

// Vehiscore Saved Vehiscores - authenticated users can save their searches (Phase 3D: Email notifications)
export const vehiscoreSavedVehiscores = pgTable("vehiscore_saved_vehiscores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(), // User-provided name
  shopType: text("shop_type").notNull(),
  answers: text("answers").notNull(), // JSON string of all questionnaire answers
  matchCount: integer("match_count").notNull().default(0),
  matchSessionId: varchar("match_session_id"), // Reference to quiz session
  notificationFrequency: text("notification_frequency").notNull().default('none'), // 'instant', 'daily', 'weekly', 'none'
  lastNotifiedAt: timestamp("last_notified_at"), // When we last sent a notification
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("vehiscore_saved_vehiscores_user_id_idx").on(table.userId),
  shopTypeIdx: index("vehiscore_saved_vehiscores_shop_type_idx").on(table.shopType),
  createdAtIdx: index("vehiscore_saved_vehiscores_created_at_idx").on(table.createdAt),
  notificationFrequencyIdx: index("vehiscore_saved_vehiscores_notification_frequency_idx").on(table.notificationFrequency),
}));

export const insertVehiscoreSavedVehiscoreSchema = createInsertSchema(vehiscoreSavedVehiscores).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVehiscoreSavedVehiscore = z.infer<typeof insertVehiscoreSavedVehiscoreSchema>;
export type VehiscoreSavedVehiscore = typeof vehiscoreSavedVehiscores.$inferSelect;

// Private Seller Listings - Individual listing submissions from private sellers
export const privateSellerListings = pgTable("private_seller_listings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  
  // Package Information
  packageTier: packageTierEnum("package_tier").notNull(),
  dealerExchangeAccess: boolean("dealer_exchange_access").default(false),
  
  // Status Tracking
  status: listingStatusEnum("status").notNull().default("draft"),
  
  // Payment Information
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  stripePaymentStatus: text("stripe_payment_status"), // succeeded, pending, failed
  paidAmount: decimal("paid_amount", { precision: 10, scale: 2 }),
  paidAt: timestamp("paid_at"),
  
  // Vehicle Information (denormalized from vehicle standards)
  year: integer("year").notNull(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  rvType: text("rv_type"), // Class A, Class B, Travel Trailer, etc.
  condition: text("condition").notNull().default("used"),
  vin: text("vin"),
  mileage: integer("mileage").notNull(),
  length: decimal("length", { precision: 5, scale: 1 }), // in feet (supports decimals like 27.9)
  sleeps: integer("sleeps"),
  floorplan: text("floorplan"),
  
  // Pricing
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  
  // Description & Details
  title: text("title").notNull(),
  description: text("description").notNull(),
  features: text("features").array(), // Array of feature strings
  
  // Media
  primaryImageUrl: text("primary_image_url"),
  videoUrl: text("video_url"), // Premium+ packages only
  
  // Location & Contact
  city: text("city").notNull(),
  state: text("state").notNull(),
  zipcode: text("zipcode").notNull(),
  sellerPhone: text("seller_phone"),
  sellerEmail: text("seller_email").notNull(),
  preferredContact: text("preferred_contact").default("email"), // email, phone, both
  
  // Admin Approval
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  adminNotes: text("admin_notes"),
  rejectionReason: text("rejection_reason"),
  
  // Generated Vehicle Link (once approved)
  vehicleId: varchar("vehicle_id").references(() => vehicles.id),
  privateSellerDealerId: varchar("private_seller_dealer_id").references(() => dealers.id),
  
  // Listing Lifecycle
  publishedAt: timestamp("published_at"),
  expiresAt: timestamp("expires_at"), // Based on package tier
  soldAt: timestamp("sold_at"),
  
  // Metrics
  views: integer("views").default(0),
  saves: integer("saves").default(0),
  inquiries: integer("inquiries").default(0),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("private_seller_listings_user_id_idx").on(table.userId),
  statusIdx: index("private_seller_listings_status_idx").on(table.status),
  packageTierIdx: index("private_seller_listings_package_tier_idx").on(table.packageTier),
  vehicleIdIdx: index("private_seller_listings_vehicle_id_idx").on(table.vehicleId),
  expiresAtIdx: index("private_seller_listings_expires_at_idx").on(table.expiresAt),
  createdAtIdx: index("private_seller_listings_created_at_idx").on(table.createdAt),
}));

export const insertPrivateSellerListingSchema = createInsertSchema(privateSellerListings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  reviewedAt: true,
  publishedAt: true,
  soldAt: true,
  views: true,
  saves: true,
  inquiries: true,
});

export type InsertPrivateSellerListing = z.infer<typeof insertPrivateSellerListingSchema>;
export type PrivateSellerListing = typeof privateSellerListings.$inferSelect;

// Private Seller Packages - Track package purchases and payment history
export const privateSellerPackages = pgTable("private_seller_packages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  listingId: varchar("listing_id").references(() => privateSellerListings.id, { onDelete: "cascade" }),
  
  packageTier: packageTierEnum("package_tier").notNull(),
  dealerExchangeAddon: boolean("dealer_exchange_addon").default(false),
  
  // Pricing
  basePrice: decimal("base_price", { precision: 10, scale: 2 }).notNull(),
  addonPrice: decimal("addon_price", { precision: 10, scale: 2 }).default("0"),
  totalPrice: decimal("total_price", { precision: 10, scale: 2 }).notNull(),
  
  // Payment
  stripePaymentIntentId: text("stripe_payment_intent_id").notNull(),
  stripePaymentStatus: text("stripe_payment_status").notNull(),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("private_seller_packages_user_id_idx").on(table.userId),
  listingIdIdx: index("private_seller_packages_listing_id_idx").on(table.listingId),
  createdAtIdx: index("private_seller_packages_created_at_idx").on(table.createdAt),
}));

export const insertPrivateSellerPackageSchema = createInsertSchema(privateSellerPackages).omit({
  id: true,
  createdAt: true,
});

export type InsertPrivateSellerPackage = z.infer<typeof insertPrivateSellerPackageSchema>;
export type PrivateSellerPackage = typeof privateSellerPackages.$inferSelect;

// Listing Photos - Manage photos for private seller listings
export const listingPhotos = pgTable("listing_photos", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").notNull().references(() => privateSellerListings.id, { onDelete: "cascade" }),
  
  imageUrl: text("image_url").notNull(),
  displayOrder: integer("display_order").notNull().default(0),
  isPrimary: boolean("is_primary").default(false),
  
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
}, (table) => ({
  listingIdIdx: index("listing_photos_listing_id_idx").on(table.listingId),
  displayOrderIdx: index("listing_photos_display_order_idx").on(table.displayOrder),
}));

export const insertListingPhotoSchema = createInsertSchema(listingPhotos).omit({
  id: true,
  uploadedAt: true,
});

export type InsertListingPhoto = z.infer<typeof insertListingPhotoSchema>;
export type ListingPhoto = typeof listingPhotos.$inferSelect;

// Listing Drafts - Auto-save form progress
export const listingDrafts = pgTable("listing_drafts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  sessionId: text("session_id"), // For anonymous users
  
  packageTier: packageTierEnum("package_tier").notNull(),
  formData: text("form_data").notNull(), // JSON string of partial form data
  currentStep: integer("current_step").default(1),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("listing_drafts_user_id_idx").on(table.userId),
  sessionIdIdx: index("listing_drafts_session_id_idx").on(table.sessionId),
  updatedAtIdx: index("listing_drafts_updated_at_idx").on(table.updatedAt),
}));

export const insertListingDraftSchema = createInsertSchema(listingDrafts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertListingDraft = z.infer<typeof insertListingDraftSchema>;
export type ListingDraft = typeof listingDrafts.$inferSelect;

// Listing Inquiries - Buyer inquiries for private seller listings
export const listingInquiries = pgTable("listing_inquiries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").notNull().references(() => privateSellerListings.id, { onDelete: "cascade" }),
  vehicleId: varchar("vehicle_id").references(() => vehicles.id),
  
  // Buyer Information
  buyerName: text("buyer_name").notNull(),
  buyerEmail: text("buyer_email").notNull(),
  buyerPhone: text("buyer_phone"),
  message: text("message").notNull(),
  
  // Status
  status: text("status").default("new"), // new, read, responded
  sellerResponse: text("seller_response"),
  respondedAt: timestamp("responded_at"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  listingIdIdx: index("listing_inquiries_listing_id_idx").on(table.listingId),
  statusIdx: index("listing_inquiries_status_idx").on(table.status),
  createdAtIdx: index("listing_inquiries_created_at_idx").on(table.createdAt),
}));

export const insertListingInquirySchema = createInsertSchema(listingInquiries).omit({
  id: true,
  createdAt: true,
  respondedAt: true,
});

export type InsertListingInquiry = z.infer<typeof insertListingInquirySchema>;
export type ListingInquiry = typeof listingInquiries.$inferSelect;

// Manufacturers - RV manufacturer brand pages with detailed information
export const manufacturers = pgTable("manufacturers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(), // "Grand Design RV"
  slug: text("slug").notNull().unique(), // "grand-design-rv" for URL
  description: text("description"), // Rich text description/about section
  logoUrl: text("logo_url"), // Manufacturer logo
  websiteUrl: text("website_url"), // Official website
  headquarters: text("headquarters"), // Location
  foundedYear: integer("founded_year"), // Year established
  parentCompany: text("parent_company"), // If owned by larger company
  specialties: text("specialties").array(), // Array of specialties: ["Fifth Wheels", "Travel Trailers"]
  shopTypes: text("shop_types").array(), // Array of shop types: ["RV", "Boat", "ATV", etc] for filtering
  phone: text("phone"), // Contact phone number
  address: text("address"), // Physical address
  featured: boolean("featured").default(false), // Featured on homepage
  active: boolean("active").default(true), // Active/visible
  seoTitle: text("seo_title"), // SEO page title
  seoDescription: text("seo_description"), // SEO meta description
  
  // AI-Generated Content Fields - Core
  aiGeneratedHistory: text("ai_generated_history"), // AI-generated brand history and heritage
  aiGeneratedKeyFeatures: text("ai_generated_key_features").array(), // Array of key differentiators
  aiGeneratedOverview: text("ai_generated_overview"), // AI-generated company overview
  aiGeneratedTargetCustomer: text("ai_generated_target_customer"), // Target customer profile
  aiGeneratedModelLineup: text("ai_generated_model_lineup"), // JSON array of model lineup with best images
  aiGeneratedProductLines: text("ai_generated_product_lines").array(), // Product categories they manufacture
  aiGeneratedPricePositioning: text("ai_generated_price_positioning"), // Budget/Mid/Premium/Luxury
  aiGeneratedManufacturingQuality: text("ai_generated_manufacturing_quality"), // Build quality description
  aiGeneratedWarrantyInfo: text("ai_generated_warranty_info"), // Warranty terms
  aiGeneratedPopularModels: text("ai_generated_popular_models").array(), // Popular/flagship models
  aiGeneratedAwards: text("ai_generated_awards").array(), // Awards and recognition
  aiGeneratedInnovations: text("ai_generated_innovations").array(), // Notable innovations/patents
  
  // AI-Generated Content Fields - Customer & Support
  aiGeneratedCustomerService: text("ai_generated_customer_service"), // Customer service quality/reputation
  aiGeneratedDealerNetwork: text("ai_generated_dealer_network"), // Dealer network size & coverage
  aiGeneratedPartsAvailability: text("ai_generated_parts_availability"), // Parts & aftermarket support
  aiGeneratedOwnerCommunities: text("ai_generated_owner_communities").array(), // Owner clubs & communities
  
  // AI-Generated Content Fields - Financial/Value
  aiGeneratedResaleValue: text("ai_generated_resale_value"), // Resale value retention
  aiGeneratedFinancingPrograms: text("ai_generated_financing_programs"), // Financing options
  aiGeneratedTotalCostOwnership: text("ai_generated_total_cost_ownership"), // Total cost of ownership
  
  // AI-Generated Content Fields - Competitive Analysis
  aiGeneratedCompetitors: text("ai_generated_competitors").array(), // Key competitors
  aiGeneratedMarketShare: text("ai_generated_market_share"), // Market position
  aiGeneratedStrengths: text("ai_generated_strengths").array(), // Strengths vs competitors
  aiGeneratedWeaknesses: text("ai_generated_weaknesses").array(), // Common complaints/weaknesses
  
  // AI-Generated Content Fields - Business Details
  aiGeneratedManufacturingLocations: text("ai_generated_manufacturing_locations").array(), // Factory locations
  aiGeneratedEmployeeCount: text("ai_generated_employee_count"), // Workforce size
  aiGeneratedAnnualProduction: text("ai_generated_annual_production"), // Production volume
  aiGeneratedLeadership: text("ai_generated_leadership").array(), // Key executives
  aiGeneratedRecentNews: text("ai_generated_recent_news").array(), // Recent announcements
  
  // AI-Generated Content Fields - Buyer Guidance
  aiGeneratedBestUseCases: text("ai_generated_best_use_cases").array(), // Ideal use scenarios
  aiGeneratedProsCons: text("ai_generated_pros_cons"), // JSON with pros/cons arrays
  aiGeneratedBuyerTips: text("ai_generated_buyer_tips").array(), // Shopping tips
  aiGeneratedModelsByBudget: text("ai_generated_models_by_budget"), // JSON recommendations by price
  aiGeneratedFaqs: text("ai_generated_faqs"), // JSON array of FAQs
  
  // AI-Generated Content Fields - Digital/Social
  aiGeneratedSocialMedia: text("ai_generated_social_media"), // JSON with social links
  
  // AI-Generated Content Fields - Sustainability
  aiGeneratedSustainability: text("ai_generated_sustainability"), // Environmental initiatives
  aiContentInstructions: text("ai_content_instructions"), // Custom instructions for AI generation
  aiContentGeneratedAt: timestamp("ai_content_generated_at"), // When content was last generated
  aiContentApproved: boolean("ai_content_approved").default(false), // Content approved for publishing
  aiContentApprovedBy: varchar("ai_content_approved_by"), // User ID who approved
  aiContentApprovedAt: timestamp("ai_content_approved_at"), // When content was approved
  useAiContent: boolean("use_ai_content").default(false), // Use AI content on public page
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  nameIdx: index("manufacturers_name_idx").on(table.name),
  slugIdx: index("manufacturers_slug_idx").on(table.slug),
  featuredIdx: index("manufacturers_featured_idx").on(table.featured),
  activeIdx: index("manufacturers_active_idx").on(table.active),
}));

export const insertManufacturerSchema = createInsertSchema(manufacturers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  // Override to make slug optional (auto-generated from name if not provided)
  slug: z.string().optional(),
  shopTypes: z.array(z.string()).min(1, "At least one shop type is required"),
}).refine(
  (data) => data.name || data.slug,
  { message: "Either name or slug must be provided" }
);

export type InsertManufacturer = z.infer<typeof insertManufacturerSchema>;
export type Manufacturer = typeof manufacturers.$inferSelect;

// Field Visibility - Controls which inventory fields display on each vertical's vehicle detail pages
export const fieldVisibility = pgTable("field_visibility", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fieldName: text("field_name").notNull().unique(), // Database column name or ext:AttributeName
  displayLabel: text("display_label").notNull(), // Human-readable label
  fieldCategory: text("field_category").notNull(), // Group category (Pricing, Engine/Drivetrain, etc.)
  fieldOrder: integer("field_order").notNull().default(0), // Order within category
  description: text("description"), // Field description/help text
  
  // Vertical visibility toggles
  enabledForRv: boolean("enabled_for_rv").notNull().default(true),
  enabledForBoat: boolean("enabled_for_boat").notNull().default(true),
  enabledForCycle: boolean("enabled_for_cycle").notNull().default(true),
  enabledForAtv: boolean("enabled_for_atv").notNull().default(true),
  enabledForAuto: boolean("enabled_for_auto").notNull().default(true),
  enabledForSnowmobile: boolean("enabled_for_snowmobile").notNull().default(true),
  
  // Metadata
  isCustomField: boolean("is_custom_field").notNull().default(false), // True for extended attributes
  isCoreField: boolean("is_core_field").notNull().default(true), // True for standard vehicle table columns
  isNormalizedFilter: boolean("is_normalized_filter").notNull().default(false), // True if field should appear as filter in search
  filterType: text("filter_type"), // Filter UI type: 'checkbox', 'range', 'select' (null = not a filter)
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  categoryIdx: index("field_visibility_category_idx").on(table.fieldCategory),
  fieldNameIdx: index("field_visibility_field_name_idx").on(table.fieldName),
}));

export const insertFieldVisibilitySchema = createInsertSchema(fieldVisibility).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateFieldVisibilitySchema = insertFieldVisibilitySchema.partial().extend({
  id: z.string(),
});

export type InsertFieldVisibility = z.infer<typeof insertFieldVisibilitySchema>;
export type UpdateFieldVisibility = z.infer<typeof updateFieldVisibilitySchema>;
export type FieldVisibility = typeof fieldVisibility.$inferSelect;

// Field Visibility Sync Metadata - Tracks last sync timestamp
export const fieldVisibilitySyncMetadata = pgTable("field_visibility_sync_metadata", {
  id: integer("id").primaryKey().default(1), // Single row table
  lastSyncedAt: timestamp("last_synced_at").notNull().defaultNow(),
});

export type FieldVisibilitySyncMetadata = typeof fieldVisibilitySyncMetadata.$inferSelect;

// Stats Cache - Stores pre-calculated statistics for fast page loads
export const statsCache = pgTable("stats_cache", {
  cacheKey: text("cache_key").primaryKey(), // e.g., 'field_visibility_stats'
  data: jsonb("data").notNull(), // Cached stats data as JSON
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertStatsCacheSchema = createInsertSchema(statsCache).omit({
  updatedAt: true,
});

export type InsertStatsCache = z.infer<typeof insertStatsCacheSchema>;
export type StatsCache = typeof statsCache.$inferSelect;

// Scraper Dealer Mappings - Maps scraper dealer names to SearchShop dealers
export const scraperDealerMappings = pgTable("scraper_dealer_mappings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  scraperDealerName: text("scraper_dealer_name").notNull().unique(), // Exact name from scraper API
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id, { onDelete: "cascade" }),
  isActive: boolean("is_active").notNull().default(true),
  notes: text("notes"), // Admin notes about this mapping
  
  // Import tracking statistics
  lastImportAt: timestamp("last_import_at"), // Last time this mapping was updated from the API
  newRecordsCount: integer("new_records_count").notNull().default(0), // New vehicles found in last import
  recordsMarkedSoldCount: integer("records_marked_sold_count").notNull().default(0), // Vehicles marked sold (no longer in feed)
  totalRecordsMapped: integer("total_records_mapped").notNull().default(0), // Total vehicles currently mapped to this dealer
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  dealerIdx: index("scraper_dealer_mappings_dealer_id_idx").on(table.dealerId),
}));

export const insertScraperDealerMappingSchema = createInsertSchema(scraperDealerMappings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertScraperDealerMapping = z.infer<typeof insertScraperDealerMappingSchema>;
export type ScraperDealerMapping = typeof scraperDealerMappings.$inferSelect;

// Scraper Dealer Mapping Rules - Flexible field-based rules for dealer assignment
export const scraperDealerMappingRules = pgTable("scraper_dealer_mapping_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ruleName: text("rule_name").notNull(), // Friendly name for the rule
  sourceField: text("source_field").notNull(), // Field to check (e.g., "Dealer_Name", "State", "City")
  matchType: text("match_type").notNull(), // "contains" or "equals"
  matchValue: text("match_value").notNull(), // Value to match against
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id, { onDelete: "cascade" }),
  priority: integer("priority").notNull().default(0), // Higher priority rules execute first
  isActive: boolean("is_active").notNull().default(true),
  notes: text("notes"), // Admin notes about this rule
  lastAppliedAt: timestamp("last_applied_at"), // When this rule was last manually applied
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  dealerIdx: index("scraper_dealer_mapping_rules_dealer_id_idx").on(table.dealerId),
  priorityIdx: index("scraper_dealer_mapping_rules_priority_idx").on(table.priority),
  isActiveIdx: index("scraper_dealer_mapping_rules_is_active_idx").on(table.isActive),
}));

export const insertScraperDealerMappingRuleSchema = createInsertSchema(scraperDealerMappingRules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertScraperDealerMappingRule = z.infer<typeof insertScraperDealerMappingRuleSchema>;
export type ScraperDealerMappingRule = typeof scraperDealerMappingRules.$inferSelect;

// Scraper Field Mappings - One-time mapping configuration for scraper API fields to vehicle schema
export const scraperFieldMappings = pgTable("scraper_field_mappings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  scraperFieldName: text("scraper_field_name").notNull().unique(), // Field name from scraper API (e.g., "Make", "Model", "Price")
  targetFieldName: text("target_field_name").notNull(), // Target field in vehicles table or extended attributes
  targetFieldType: text("target_field_type").notNull().default("standard"), // "standard" or "extended"
  transformationRule: text("transformation_rule"), // Optional: JavaScript function to transform data
  isRequired: boolean("is_required").notNull().default(false),
  defaultValue: text("default_value"), // Default value if source is empty
  status: scraperFieldMappingStatusEnum("status").notNull().default("active"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  scraperFieldIdx: index("scraper_field_mappings_scraper_field_idx").on(table.scraperFieldName),
  targetFieldIdx: index("scraper_field_mappings_target_field_idx").on(table.targetFieldName),
}));

export const insertScraperFieldMappingSchema = createInsertSchema(scraperFieldMappings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertScraperFieldMapping = z.infer<typeof insertScraperFieldMappingSchema>;
export type ScraperFieldMapping = typeof scraperFieldMappings.$inferSelect;
// Scraper Import Logs - Tracks import history and status
export const scraperImportLogs = pgTable("scraper_import_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  status: scraperImportStatusEnum("status").notNull().default("pending"),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
  vehiclesProcessed: integer("vehicles_processed").notNull().default(0),
  vehiclesCreated: integer("vehicles_created").notNull().default(0),
  vehiclesUpdated: integer("vehicles_updated").notNull().default(0),
  vehiclesSkipped: integer("vehicles_skipped").notNull().default(0),
  vehiclesFailed: integer("vehicles_failed").notNull().default(0),
  totalCountBefore: integer("total_count_before").notNull().default(0), // Total vehicle count before import
  totalCountAfter: integer("total_count_after").notNull().default(0), // Total vehicle count after import
  errorMessage: text("error_message"),
  errorDetails: jsonb("error_details"), // Detailed error information as JSON
  updateDetails: jsonb("update_details"), // Details about what fields were updated per vehicle
  dealerStats: jsonb("dealer_stats"), // Per-dealer before/after counts and update details
  importedBy: varchar("imported_by").references(() => users.id), // Admin user who triggered import
  importSettings: jsonb("import_settings"), // Settings used for this import (filters, dealer mappings, etc.)
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  statusIdx: index("scraper_import_logs_status_idx").on(table.status),
  startedAtIdx: index("scraper_import_logs_started_at_idx").on(table.startedAt),
}));

export const insertScraperImportLogSchema = createInsertSchema(scraperImportLogs).omit({
  id: true,
  createdAt: true,
});

export type InsertScraperImportLog = z.infer<typeof insertScraperImportLogSchema>;
export type ScraperImportLog = typeof scraperImportLogs.$inferSelect;

// ==================== SEO MODULE ====================

// SEO Page Types Enum
export const seoPageTypeEnum = pgEnum("seo_page_type", [
  "home",
  "search_results", 
  "vehicle_detail",
  "dealer_detail",
  "research_buyers_guide",
  "research_explore",
  "research_pricing",
  "research_reviews",
  "about",
  "contact",
  "custom"
]);

// SEO Meta Tags - Page-level meta tag management with templates
export const seoMetaTags = pgTable("seo_meta_tags", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  pageType: seoPageTypeEnum("page_type").notNull(),
  vertical: text("vertical"), // null for all verticals, or specific: "rv", "boat", etc.
  pagePath: text("page_path"), // For custom pages, e.g., "/about"
  metaTitle: text("meta_title").notNull(), // Supports variables: {make}, {model}, {year}, {vertical}, etc.
  metaDescription: text("meta_description").notNull(),
  ogTitle: text("og_title"), // Open Graph title (defaults to metaTitle if null)
  ogDescription: text("og_description"), // OG description (defaults to metaDescription if null)
  ogImage: text("og_image"), // URL to Open Graph image
  twitterCard: text("twitter_card").default("summary_large_image"), // "summary", "summary_large_image", etc.
  twitterTitle: text("twitter_title"), // Twitter card title (defaults to metaTitle if null)
  twitterDescription: text("twitter_description"), // Twitter description (defaults to metaDescription if null)
  twitterImage: text("twitter_image"), // Twitter card image
  canonicalUrl: text("canonical_url"), // Canonical URL template
  noindex: boolean("noindex").notNull().default(false), // If true, adds noindex meta tag
  nofollow: boolean("nofollow").notNull().default(false), // If true, adds nofollow meta tag
  isActive: boolean("is_active").notNull().default(true),
  priority: integer("priority").notNull().default(0), // Higher priority templates override lower ones
  notes: text("notes"), // Admin notes
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  pageTypeIdx: index("seo_meta_tags_page_type_idx").on(table.pageType),
  verticalIdx: index("seo_meta_tags_vertical_idx").on(table.vertical),
  isActiveIdx: index("seo_meta_tags_is_active_idx").on(table.isActive),
  priorityIdx: index("seo_meta_tags_priority_idx").on(table.priority),
}));

export const insertSeoMetaTagSchema = createInsertSchema(seoMetaTags).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSeoMetaTag = z.infer<typeof insertSeoMetaTagSchema>;
export type SeoMetaTag = typeof seoMetaTags.$inferSelect;

// SEO Settings - Global SEO configuration
export const seoSettings = pgTable("seo_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  settingKey: text("setting_key").notNull().unique(), // e.g., "robots_txt", "sitemap_enabled", "default_og_image"
  settingValue: text("setting_value"), // Value for the setting
  settingType: text("setting_type").notNull().default("text"), // "text", "boolean", "number", "json"
  description: text("description"), // What this setting controls
  isSystem: boolean("is_system").notNull().default(false), // System settings can't be deleted
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSeoSettingSchema = createInsertSchema(seoSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSeoSetting = z.infer<typeof insertSeoSettingSchema>;
export type SeoSetting = typeof seoSettings.$inferSelect;

// SEO Redirects - 301/302 redirect management (for Phase 2)
export const seoRedirects = pgTable("seo_redirects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceUrl: text("source_url").notNull().unique(), // Old URL path (e.g., "/old-page")
  targetUrl: text("target_url").notNull(), // New URL path or full URL
  redirectType: integer("redirect_type").notNull().default(301), // 301 or 302
  isActive: boolean("is_active").notNull().default(true),
  notes: text("notes"), // Why this redirect exists
  hitCount: integer("hit_count").notNull().default(0), // Track how many times it's used
  lastHitAt: timestamp("last_hit_at"), // Last time redirect was triggered
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  sourceUrlIdx: index("seo_redirects_source_url_idx").on(table.sourceUrl),
  isActiveIdx: index("seo_redirects_is_active_idx").on(table.isActive),
}));

export const insertSeoRedirectSchema = createInsertSchema(seoRedirects).omit({
  id: true,
  hitCount: true,
  lastHitAt: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSeoRedirect = z.infer<typeof insertSeoRedirectSchema>;
export type SeoRedirect = typeof seoRedirects.$inferSelect;

// SEO 404 Errors - Track broken URLs for monitoring and redirect opportunities (Phase 2)
export const seo404Errors = pgTable("seo_404_errors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  path: text("path").notNull(), // The URL path that returned 404
  referrer: text("referrer"), // Where the user came from
  userAgent: text("user_agent"), // Browser/device info
  ipAddress: text("ip_address"), // Optional IP tracking
  hitCount: integer("hit_count").notNull().default(1), // How many times this 404 occurred
  firstSeenAt: timestamp("first_seen_at").notNull().defaultNow(), // First occurrence
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(), // Most recent occurrence
  isResolved: boolean("is_resolved").notNull().default(false), // Marked as fixed
  redirectId: varchar("redirect_id").references(() => seoRedirects.id), // If redirect was created for this
  notes: text("notes"), // Admin notes about this 404
}, (table) => ({
  pathIdx: index("seo_404_errors_path_idx").on(table.path),
  hitCountIdx: index("seo_404_errors_hit_count_idx").on(table.hitCount),
  lastSeenIdx: index("seo_404_errors_last_seen_idx").on(table.lastSeenAt),
  isResolvedIdx: index("seo_404_errors_is_resolved_idx").on(table.isResolved),
  // Unique constraint on path to avoid duplicates
  pathUnique: unique("seo_404_errors_path_unique").on(table.path),
}));

export const insertSeo404ErrorSchema = createInsertSchema(seo404Errors).omit({
  id: true,
  hitCount: true,
  firstSeenAt: true,
  lastSeenAt: true,
  isResolved: true,
});

export type InsertSeo404Error = z.infer<typeof insertSeo404ErrorSchema>;
export type Seo404Error = typeof seo404Errors.$inferSelect;

// Custom Scripts - Manage third-party tracking scripts (Google Analytics, Hotjar, etc.)
export const customScripts = pgTable("custom_scripts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // User-friendly name (e.g., "Google Analytics", "Hotjar")
  scriptContent: text("script_content").notNull(), // The actual script code to inject
  location: text("location").notNull().default("head"), // "head" or "body" - where to inject the script
  isActive: boolean("is_active").notNull().default(true), // Enable/disable without deleting
  description: text("description"), // Optional notes about what this script does
  priority: integer("priority").notNull().default(0), // Order of injection (higher priority loads first)
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  isActiveIdx: index("custom_scripts_is_active_idx").on(table.isActive),
  locationIdx: index("custom_scripts_location_idx").on(table.location),
  priorityIdx: index("custom_scripts_priority_idx").on(table.priority),
}));

export const insertCustomScriptSchema = createInsertSchema(customScripts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCustomScript = z.infer<typeof insertCustomScriptSchema>;
export type CustomScript = typeof customScripts.$inferSelect;

// SEO Page Analytics - Track page-level SEO performance over time (Phase 4)
export const seoPageAnalytics = pgTable("seo_page_analytics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  pagePath: text("page_path").notNull(), // The page being tracked (e.g., "/rv/search", "/boat/detail/123")
  vertical: text("vertical"), // Which vertical this page belongs to
  pageTitle: text("page_title"), // Current page title
  metaDescription: text("meta_description"), // Current meta description
  impressions: integer("impressions").notNull().default(0), // Search impressions
  clicks: integer("clicks").notNull().default(0), // Search clicks
  averagePosition: decimal("average_position", { precision: 5, scale: 2 }), // Average search position
  ctr: decimal("ctr", { precision: 5, scale: 2 }), // Click-through rate
  pageViews: integer("page_views").notNull().default(0), // Total page views
  uniqueVisitors: integer("unique_visitors").notNull().default(0), // Unique visitors
  bounceRate: decimal("bounce_rate", { precision: 5, scale: 2 }), // Bounce rate percentage
  avgTimeOnPage: integer("avg_time_on_page"), // Average time on page in seconds
  recordedAt: timestamp("recorded_at").notNull().defaultNow(), // When this snapshot was taken
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  pagePathIdx: index("seo_page_analytics_page_path_idx").on(table.pagePath),
  verticalIdx: index("seo_page_analytics_vertical_idx").on(table.vertical),
  recordedAtIdx: index("seo_page_analytics_recorded_at_idx").on(table.recordedAt),
}));

export const insertSeoPageAnalyticsSchema = createInsertSchema(seoPageAnalytics).omit({
  id: true,
  createdAt: true,
});

export type InsertSeoPageAnalytics = z.infer<typeof insertSeoPageAnalyticsSchema>;
export type SeoPageAnalytics = typeof seoPageAnalytics.$inferSelect;

// SEO Health Checks - Track technical SEO health metrics (Phase 4)
export const seoHealthChecks = pgTable("seo_health_checks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  checkType: seoHealthCheckEnum("check_type").notNull(),
  checkName: text("check_name").notNull(), // Human-readable name
  status: text("status").notNull(), // "pass", "warning", "fail"
  score: integer("score"), // 0-100 score
  message: text("message"), // Details about the check
  affectedUrls: jsonb("affected_urls"), // Array of affected URLs
  recommendations: text("recommendations"), // What to fix
  checkedAt: timestamp("checked_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  checkTypeIdx: index("seo_health_checks_check_type_idx").on(table.checkType),
  statusIdx: index("seo_health_checks_status_idx").on(table.status),
  checkedAtIdx: index("seo_health_checks_checked_at_idx").on(table.checkedAt),
}));

export const insertSeoHealthCheckSchema = createInsertSchema(seoHealthChecks).omit({
  id: true,
  createdAt: true,
});

export type InsertSeoHealthCheck = z.infer<typeof insertSeoHealthCheckSchema>;
export type SeoHealthCheck = typeof seoHealthChecks.$inferSelect;

// SEO Keyword Tracking - Track keyword rankings over time (Phase 4)
export const seoKeywordTracking = pgTable("seo_keyword_tracking", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  keyword: text("keyword").notNull(), // The keyword being tracked
  vertical: text("vertical"), // Which vertical (rv, boat, etc.)
  targetUrl: text("target_url").notNull(), // The URL we want to rank for this keyword
  currentPosition: integer("current_position"), // Current ranking position (1-100)
  previousPosition: integer("previous_position"), // Previous ranking position
  bestPosition: integer("best_position"), // Best position ever achieved
  searchVolume: integer("search_volume"), // Monthly search volume
  difficulty: integer("difficulty"), // Keyword difficulty (0-100)
  impressions: integer("impressions").notNull().default(0),
  clicks: integer("clicks").notNull().default(0),
  ctr: decimal("ctr", { precision: 5, scale: 2 }),
  isTracking: boolean("is_tracking").notNull().default(true), // Active tracking
  recordedAt: timestamp("recorded_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  keywordIdx: index("seo_keyword_tracking_keyword_idx").on(table.keyword),
  verticalIdx: index("seo_keyword_tracking_vertical_idx").on(table.vertical),
  targetUrlIdx: index("seo_keyword_tracking_target_url_idx").on(table.targetUrl),
  isTrackingIdx: index("seo_keyword_tracking_is_tracking_idx").on(table.isTracking),
  recordedAtIdx: index("seo_keyword_tracking_recorded_at_idx").on(table.recordedAt),
}));

export const insertSeoKeywordTrackingSchema = createInsertSchema(seoKeywordTracking).omit({
  id: true,
  createdAt: true,
});

export type InsertSeoKeywordTracking = z.infer<typeof insertSeoKeywordTrackingSchema>;
export type SeoKeywordTracking = typeof seoKeywordTracking.$inferSelect;

// Model Review Status Enum
export const modelReviewStatusEnum = pgEnum("model_review_status", ["draft", "published", "archived"]);

// Model Reviews - AI-generated comprehensive model content for detailed model pages
export const modelReviews = pgTable("model_reviews", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Model identification (supports all verticals)
  vertical: text("vertical").notNull(), // rv, boat, cycle, atv, auto, snowmobile
  year: integer("year").notNull(), // Specific model year e.g., 2025
  makeSlug: text("make_slug").notNull(), // e.g., "winnebago"
  modelSlug: text("model_slug").notNull(), // e.g., "view-24d"
  makeName: text("make_name").notNull(), // e.g., "Winnebago"
  modelName: text("model_name").notNull(), // e.g., "View 24D"
  
  // Link to normalized model table (optional - for reference)
  normalizedMakeId: varchar("normalized_make_id"),
  normalizedModelId: varchar("normalized_model_id"),
  
  // AI-Generated Text Content
  overview: text("overview"), // 2-3 paragraph comprehensive description
  keyHighlights: jsonb("key_highlights").$type<string[]>(), // Array of 5-7 standout features
  targetAudience: text("target_audience"), // Who this model is ideal for
  bestUseCases: jsonb("best_use_cases").$type<string[]>(), // Camping scenarios, travel styles
  pros: jsonb("pros").$type<string[]>(), // Array of pros with explanations
  cons: jsonb("cons").$type<string[]>(), // Array of cons with explanations
  valueAssessment: text("value_assessment"), // Price positioning and value analysis
  competitorComparison: text("competitor_comparison"), // How it stacks up
  buyingTips: text("buying_tips"), // What to look for when purchasing
  commonIssues: text("common_issues"), // Known problems to watch for
  maintenanceNotes: text("maintenance_notes"), // Typical upkeep requirements
  resaleInsights: text("resale_insights"), // How well it holds value
  lifestyleFit: text("lifestyle_fit"), // What camping style it supports
  faq: jsonb("faq").$type<Array<{ question: string; answer: string }>>(), // Common Q&A pairs
  modelHistory: text("model_history"), // Evolution and changes over years
  alternatives: jsonb("alternatives").$type<Array<{ make: string; model: string; reason: string }>>(), // Similar models to consider
  expertTips: jsonb("expert_tips").$type<string[]>(), // Insider knowledge for owners
  
  // Images (auto-pulled from inventory or uploaded)
  heroImageUrl: text("hero_image_url"),
  galleryImages: jsonb("gallery_images").$type<string[]>(), // Array of image URLs
  interiorImages: jsonb("interior_images").$type<string[]>(),
  floorplanImageUrl: text("floorplan_image_url"),
  imageSource: text("image_source"), // "inventory" | "uploaded" | "stock"
  
  // Videos
  featuredVideoUrl: text("featured_video_url"), // Main YouTube/Vimeo embed
  videoGallery: jsonb("video_gallery").$type<Array<{ url: string; title: string; source: string }>>(),
  
  // Referrals and Resources
  manufacturerUrl: text("manufacturer_url"), // Official manufacturer link
  ownerForumLinks: jsonb("owner_forum_links").$type<Array<{ name: string; url: string }>>(),
  relatedArticleIds: jsonb("related_article_ids").$type<string[]>(), // Internal article references
  affiliateLinks: jsonb("affiliate_links").$type<Array<{ name: string; url: string; type: string }>>(),
  featuredDealerIds: jsonb("featured_dealer_ids").$type<string[]>(), // Dealers to highlight
  
  // SEO Content
  metaTitle: text("meta_title"),
  metaDescription: text("meta_description"),
  longTailKeywords: jsonb("long_tail_keywords").$type<string[]>(),
  
  // Inventory statistics (cached for display)
  inventoryCount: integer("inventory_count").default(0), // Current vehicles in marketplace
  priceRangeMin: decimal("price_range_min", { precision: 12, scale: 2 }),
  priceRangeMax: decimal("price_range_max", { precision: 12, scale: 2 }),
  
  // Meta
  status: modelReviewStatusEnum("status").notNull().default("draft"),
  generatedAt: timestamp("generated_at"),
  publishedAt: timestamp("published_at"),
  lastInventorySync: timestamp("last_inventory_sync"), // When inventory stats were last updated
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  verticalIdx: index("model_reviews_vertical_idx").on(table.vertical),
  yearIdx: index("model_reviews_year_idx").on(table.year),
  makeSlugIdx: index("model_reviews_make_slug_idx").on(table.makeSlug),
  modelSlugIdx: index("model_reviews_model_slug_idx").on(table.modelSlug),
  statusIdx: index("model_reviews_status_idx").on(table.status),
  // Unique constraint: one review per year/make/model/vertical combination
  uniqueModelReview: unique("model_reviews_unique").on(table.vertical, table.year, table.makeSlug, table.modelSlug),
}));

export const insertModelReviewSchema = createInsertSchema(modelReviews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertModelReview = z.infer<typeof insertModelReviewSchema>;
export type ModelReview = typeof modelReviews.$inferSelect;

// Appointment Status Enum
export const appointmentStatusEnum = pgEnum("appointment_status", ["pending", "confirmed", "cancelled", "completed", "no_show"]);

// Dealer Availability - Weekly schedule for appointments
export const dealerAvailability = pgTable("dealer_availability", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id),
  dayOfWeek: integer("day_of_week").notNull(), // 0 = Sunday, 6 = Saturday
  startTime: text("start_time").notNull(), // HH:MM format (e.g., "09:00")
  endTime: text("end_time").notNull(), // HH:MM format (e.g., "17:00")
  slotDurationMinutes: integer("slot_duration_minutes").notNull().default(30),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  dealerDayIdx: index("dealer_availability_dealer_day_idx").on(table.dealerId, table.dayOfWeek),
}));

export const insertDealerAvailabilitySchema = createInsertSchema(dealerAvailability).omit({
  id: true,
  createdAt: true,
});

export type InsertDealerAvailability = z.infer<typeof insertDealerAvailabilitySchema>;
export type DealerAvailability = typeof dealerAvailability.$inferSelect;

// Appointments - Virtual video call bookings
export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id),
  vehicleId: varchar("vehicle_id").references(() => vehicles.id), // Optional - appointment might be general
  
  // Customer info
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  userId: varchar("user_id").references(() => users.id), // If logged in
  
  // Appointment details
  appointmentDate: timestamp("appointment_date").notNull(),
  durationMinutes: integer("duration_minutes").notNull().default(30),
  timezone: text("timezone").notNull().default("America/New_York"),
  
  // Video call info
  meetingLink: text("meeting_link"), // Jitsi Meet URL
  meetingRoomId: text("meeting_room_id"), // Unique room identifier
  
  // Status and notes
  status: appointmentStatusEnum("status").notNull().default("pending"),
  customerNotes: text("customer_notes"), // What customer wants to discuss
  dealerNotes: text("dealer_notes"), // Internal notes from dealer
  
  // Reminders
  reminderSentAt: timestamp("reminder_sent_at"),
  confirmationSentAt: timestamp("confirmation_sent_at"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  dealerDateIdx: index("appointments_dealer_date_idx").on(table.dealerId, table.appointmentDate),
  statusIdx: index("appointments_status_idx").on(table.status),
  customerEmailIdx: index("appointments_customer_email_idx").on(table.customerEmail),
}));

export const insertAppointmentSchema = createInsertSchema(appointments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointments.$inferSelect;

// Chat Conversations - Links customers with dealers
export const chatConversations = pgTable("chat_conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id),
  vehicleId: varchar("vehicle_id").references(() => vehicles.id), // Optional context
  
  // Customer info (may or may not be logged in)
  userId: varchar("user_id").references(() => users.id),
  customerName: text("customer_name"),
  customerEmail: text("customer_email"),
  sessionId: text("session_id"), // For anonymous users
  
  // Conversation metadata
  status: text("status").notNull().default("active"), // active, archived, spam
  lastMessageAt: timestamp("last_message_at"),
  dealerUnreadCount: integer("dealer_unread_count").notNull().default(0),
  customerUnreadCount: integer("customer_unread_count").notNull().default(0),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  dealerIdx: index("chat_conversations_dealer_idx").on(table.dealerId),
  userIdx: index("chat_conversations_user_idx").on(table.userId),
  statusIdx: index("chat_conversations_status_idx").on(table.status),
  lastMessageIdx: index("chat_conversations_last_message_idx").on(table.lastMessageAt),
}));

export const insertChatConversationSchema = createInsertSchema(chatConversations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertChatConversation = z.infer<typeof insertChatConversationSchema>;
export type ChatConversation = typeof chatConversations.$inferSelect;

// Chat Messages - Individual messages in conversations
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => chatConversations.id),
  
  // Sender info
  senderType: text("sender_type").notNull(), // "customer" | "dealer"
  senderId: varchar("sender_id"), // userId or dealerId
  senderName: text("sender_name"),
  
  // Message content
  content: text("content").notNull(),
  messageType: text("message_type").notNull().default("text"), // text, image, system
  
  // Read status
  isRead: boolean("is_read").notNull().default(false),
  readAt: timestamp("read_at"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  conversationIdx: index("chat_messages_conversation_idx").on(table.conversationId),
  createdAtIdx: index("chat_messages_created_at_idx").on(table.createdAt),
}));

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
});

export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;

// Dealer Online Status - Track when dealers are available for chat
export const dealerOnlineStatus = pgTable("dealer_online_status", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealerId: varchar("dealer_id").notNull().references(() => dealers.id).unique(),
  isOnline: boolean("is_online").notNull().default(false),
  lastSeenAt: timestamp("last_seen_at"),
  acceptingChats: boolean("accepting_chats").notNull().default(true),
  autoReplyMessage: text("auto_reply_message"), // When offline
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Image Analysis Cache - Store AI analysis results for vehicle images
export const imageAnalysisCache = pgTable("image_analysis_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  imageUrl: text("image_url").notNull().unique(),
  score: integer("score").notNull(), // 0-100 quality score
  isExteriorShot: boolean("is_exterior_shot").notNull(),
  angle: text("angle").notNull(), // "FRONT THREE-QUARTER", "FRONT", "SIDE", "REAR THREE-QUARTER", "REAR", "OTHER"
  wheelsVisible: boolean("wheels_visible"), // Optional
  wheelsClearlyVisible: boolean("wheels_clearly_visible"), // Optional
  hasBottomShadow: boolean("has_bottom_shadow"), // Optional
  hasHeavyTextOverlay: boolean("has_heavy_text_overlay"), // Optional
  isBlurry: boolean("is_blurry"), // Optional
  aspectRatio: text("aspect_ratio"), // Optional - "landscape", "portrait", "square", "panoramic"
  hasGoodAspectRatio: boolean("has_good_aspect_ratio"), // Optional
  reasoning: text("reasoning"),
  analyzedAt: timestamp("analyzed_at").notNull().defaultNow(),
}, (table) => ({
  imageUrlIdx: index("image_analysis_cache_url_idx").on(table.imageUrl),
  scoreIdx: index("image_analysis_cache_score_idx").on(table.score),
}));

export const insertImageAnalysisCacheSchema = createInsertSchema(imageAnalysisCache).omit({
  id: true,
  analyzedAt: true,
});

export type InsertImageAnalysisCache = z.infer<typeof insertImageAnalysisCacheSchema>;
export type ImageAnalysisCache = typeof imageAnalysisCache.$inferSelect;


// Dev Optimization Tasks - Track development optimization progress
export const devOptimizationTasks = pgTable("dev_optimization_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  category: text("category").notNull(), // "server_components", "performance", "seo", "accessibility"
  title: text("title").notNull(),
  description: text("description"),
  pagePath: text("page_path"), // The page/component path being optimized
  status: text("status").notNull().default("pending"), // "pending", "in_progress", "completed"
  priority: integer("priority").notNull().default(0), // Higher = more important
  completedAt: timestamp("completed_at"),
  completedBy: varchar("completed_by").references(() => users.id),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  categoryIdx: index("dev_optimization_tasks_category_idx").on(table.category),
  statusIdx: index("dev_optimization_tasks_status_idx").on(table.status),
}));

export const insertDevOptimizationTaskSchema = createInsertSchema(devOptimizationTasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertDevOptimizationTask = z.infer<typeof insertDevOptimizationTaskSchema>;
export type DevOptimizationTask = typeof devOptimizationTasks.$inferSelect;

// System Audit Cache - Store last audit results for persistence across sessions
export const systemAuditCache = pgTable("system_audit_cache", {
  id: varchar("id").primaryKey().default("latest"), // singleton row with id='latest'
  results: jsonb("results").notNull(), // Full audit results JSON
  summary: jsonb("summary"), // Summary stats
  runAt: timestamp("run_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type SystemAuditCache = typeof systemAuditCache.$inferSelect;

// Dismissed Audit Recommendations - Track recommendations the user doesn't want to see
export const dismissedAuditRecommendations = pgTable("dismissed_audit_recommendations", {
  id: serial("id").primaryKey(),
  metric: text("metric").notNull().unique(), // The metric name that was dismissed
  dismissedAt: timestamp("dismissed_at").notNull().defaultNow(),
  dismissedBy: varchar("dismissed_by").references(() => users.id),
});

export type DismissedAuditRecommendation = typeof dismissedAuditRecommendations.$inferSelect;

// Site Images - Track all uploaded images for management and cleanup
export const siteImages = pgTable("site_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // ImageKit file info
  fileId: text("file_id").notNull().unique(), // ImageKit file ID for API operations
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(), // Full path in ImageKit
  fileUrl: text("file_url").notNull(), // CDN URL
  
  // Image metadata
  altText: text("alt_text"),
  title: text("title"),
  fileSize: integer("file_size"), // bytes
  width: integer("width"),
  height: integer("height"),
  mimeType: text("mime_type"),
  
  // Categorization
  category: text("category").notNull().default("general"), // banner, logo, content, hero, general
  vertical: text("vertical"), // rv, boat, cycle, atv, auto, snowmobile, null for site-wide
  
  // Reference tracking
  referenceCount: integer("reference_count").notNull().default(0),
  lastUsedAt: timestamp("last_used_at"),
  
  // Audit
  uploadedBy: varchar("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  fileIdIdx: index("site_images_file_id_idx").on(table.fileId),
  categoryIdx: index("site_images_category_idx").on(table.category),
  referenceCountIdx: index("site_images_reference_count_idx").on(table.referenceCount),
  createdAtIdx: index("site_images_created_at_idx").on(table.createdAt),
}));

export const insertSiteImageSchema = createInsertSchema(siteImages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSiteImage = z.infer<typeof insertSiteImageSchema>;
export type SiteImage = typeof siteImages.$inferSelect;

// Allowed Image Hosts - Hostnames approved for ImageKit CDN proxying
export const allowedImageHosts = pgTable("allowed_image_hosts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  hostname: text("hostname").notNull().unique(),
  
  // Source tracking
  source: text("source").notNull().default("manual"), // manual, feed_import, env
  feedConfigId: varchar("feed_config_id").references(() => feedConfigs.id, { onDelete: "set null" }),
  dealerId: varchar("dealer_id").references(() => dealers.id, { onDelete: "set null" }),
  
  // Status
  isActive: boolean("is_active").notNull().default(true),
  imageCount: integer("image_count").notNull().default(0), // Count of images using this host
  
  // Notes
  notes: text("notes"),
  
  // Audit
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  hostnameIdx: index("allowed_image_hosts_hostname_idx").on(table.hostname),
  isActiveIdx: index("allowed_image_hosts_is_active_idx").on(table.isActive),
  sourceIdx: index("allowed_image_hosts_source_idx").on(table.source),
}));

export const insertAllowedImageHostSchema = createInsertSchema(allowedImageHosts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAllowedImageHost = z.infer<typeof insertAllowedImageHostSchema>;
export type AllowedImageHost = typeof allowedImageHosts.$inferSelect;

// Email Tracking - Track email opens and clicks
export const emailTracking = pgTable("email_tracking", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  emailType: text("email_type").notNull(),
  recipientEmail: text("recipient_email").notNull(),
  subject: text("subject"),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
  openedAt: timestamp("opened_at"),
  clickedAt: timestamp("clicked_at"),
  clickedUrl: text("clicked_url"),
  token: text("token").notNull().unique(),
  metadata: jsonb("metadata"),
}, (table) => ({
  tokenIdx: index("email_tracking_token_idx").on(table.token),
  recipientIdx: index("email_tracking_recipient_idx").on(table.recipientEmail),
  sentAtIdx: index("email_tracking_sent_at_idx").on(table.sentAt),
}));

export const insertEmailTrackingSchema = createInsertSchema(emailTracking).omit({
  id: true,
});

export type InsertEmailTracking = z.infer<typeof insertEmailTrackingSchema>;
export type EmailTracking = typeof emailTracking.$inferSelect;

// Manufacturer Models - Track manufacturer model lineups
export const manufacturerModels = pgTable("manufacturer_models", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  manufacturerId: varchar("manufacturer_id").notNull().references(() => manufacturers.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  year: integer("year"),
  type: text("type"),
  description: text("description"),
  imageUrl: text("image_url"),
  learnMoreUrl: text("learn_more_url"),
  scale: decimal("scale", { precision: 4, scale: 2 }).default("1.0"),
  length: integer("length"),
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  manufacturerIdIdx: index("manufacturer_models_manufacturer_id_idx").on(table.manufacturerId),
  nameIdx: index("manufacturer_models_name_idx").on(table.name),
}));

export const insertManufacturerModelSchema = createInsertSchema(manufacturerModels).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertManufacturerModel = z.infer<typeof insertManufacturerModelSchema>;
export type ManufacturerModel = typeof manufacturerModels.$inferSelect;

// Ad Impressions - Detailed impression tracking
export const adImpressions = pgTable("ad_impressions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  lineItemId: varchar("line_item_id").notNull(),
  creativeId: varchar("creative_id"),
  zoneKey: text("zone_key").notNull(),
  viewable: boolean("viewable").default(false),
  viewDurationMs: integer("view_duration_ms"),
  pageUrl: text("page_url"),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  sessionId: text("session_id"),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
}, (table) => ({
  lineItemIdIdx: index("ad_impressions_line_item_id_idx").on(table.lineItemId),
  timestampIdx: index("ad_impressions_timestamp_idx").on(table.timestamp),
  zoneKeyIdx: index("ad_impressions_zone_key_idx").on(table.zoneKey),
}));

export const insertAdImpressionSchema = createInsertSchema(adImpressions).omit({
  id: true,
});

export type InsertAdImpression = z.infer<typeof insertAdImpressionSchema>;
export type AdImpression = typeof adImpressions.$inferSelect;

// Ad Clicks - Detailed click tracking
export const adClicks = pgTable("ad_clicks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  lineItemId: varchar("line_item_id").notNull(),
  creativeId: varchar("creative_id"),
  zoneKey: text("zone_key").notNull(),
  clickUrl: text("click_url"),
  pageUrl: text("page_url"),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  sessionId: text("session_id"),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
}, (table) => ({
  lineItemIdIdx: index("ad_clicks_line_item_id_idx").on(table.lineItemId),
  timestampIdx: index("ad_clicks_timestamp_idx").on(table.timestamp),
}));

export const insertAdClickSchema = createInsertSchema(adClicks).omit({
  id: true,
});

export type InsertAdClick = z.infer<typeof insertAdClickSchema>;
export type AdClick = typeof adClicks.$inferSelect;

// User Notifications - In-app notifications
export const userNotifications = pgTable("user_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  link: text("link"),
  read: boolean("read").notNull().default(false),
  readAt: timestamp("read_at"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index("user_notifications_user_id_idx").on(table.userId),
  readIdx: index("user_notifications_read_idx").on(table.read),
  createdAtIdx: index("user_notifications_created_at_idx").on(table.createdAt),
}));

export const insertUserNotificationSchema = createInsertSchema(userNotifications).omit({
  id: true,
  createdAt: true,
});

export type InsertUserNotification = z.infer<typeof insertUserNotificationSchema>;
export type UserNotification = typeof userNotifications.$inferSelect;

// Newsletter Subscribers - Track newsletter subscriptions
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  vertical: text("vertical"),
  source: text("source"),
  status: text("status").notNull().default("active"),
  unsubscribedAt: timestamp("unsubscribed_at"),
  unsubscribeToken: text("unsubscribe_token").unique(),
  preferences: jsonb("preferences"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  emailIdx: index("newsletter_subscribers_email_idx").on(table.email),
  statusIdx: index("newsletter_subscribers_status_idx").on(table.status),
}));

export const insertNewsletterSubscriberSchema = createInsertSchema(newsletterSubscribers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertNewsletterSubscriber = z.infer<typeof insertNewsletterSubscriberSchema>;
export type NewsletterSubscriber = typeof newsletterSubscribers.$inferSelect;

// Quick Links - Admin quick access links
export const quickLinks = pgTable("quick_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  url: text("url").notNull(),
  icon: text("icon"),
  category: text("category"),
  sortOrder: integer("sort_order").default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertQuickLinkSchema = createInsertSchema(quickLinks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertQuickLink = z.infer<typeof insertQuickLinkSchema>;
export type QuickLink = typeof quickLinks.$inferSelect;

// Email Templates - Reusable email templates
export const emailTemplates = pgTable("email_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  subject: text("subject").notNull(),
  htmlContent: text("html_content").notNull(),
  textContent: text("text_content"),
  category: text("category"),
  variables: jsonb("variables"),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  nameIdx: index("email_templates_name_idx").on(table.name),
  categoryIdx: index("email_templates_category_idx").on(table.category),
}));

export const insertEmailTemplateSchema = createInsertSchema(emailTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertEmailTemplate = z.infer<typeof insertEmailTemplateSchema>;
export type EmailTemplate = typeof emailTemplates.$inferSelect;

// ============================================================================
// VISITOR TRACKING & LEAD SCORING SYSTEM
// ============================================================================

// Visitor Sessions - Track unique visitor sessions across the site
export const visitorSessions = pgTable("visitor_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  visitorId: text("visitor_id").notNull(), // Persistent visitor ID from localStorage
  sessionId: text("session_id").notNull().unique(), // Unique session ID
  userId: varchar("user_id").references(() => users.id), // Linked user if logged in
  
  // Session timing
  startedAt: timestamp("started_at").notNull().defaultNow(),
  lastActivityAt: timestamp("last_activity_at").notNull().defaultNow(),
  endedAt: timestamp("ended_at"),
  totalTimeSeconds: integer("total_time_seconds").default(0),
  
  // Traffic source
  referrer: text("referrer"),
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  utmContent: text("utm_content"),
  utmTerm: text("utm_term"),
  landingPage: text("landing_page"),
  
  // Device & location
  deviceType: text("device_type"), // mobile, tablet, desktop
  browser: text("browser"),
  operatingSystem: text("operating_system"),
  screenResolution: text("screen_resolution"),
  ipAddress: text("ip_address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  zipcode: text("zipcode"),
  
  // Engagement metrics
  pageViews: integer("page_views").default(0),
  vehicleViews: integer("vehicle_views").default(0),
  searchCount: integer("search_count").default(0),
  maxScrollDepth: integer("max_scroll_depth").default(0), // Percentage 0-100
  
  // Behavioral signals
  usedFilters: boolean("used_filters").default(false),
  usedCompare: boolean("used_compare").default(false),
  viewedFinancing: boolean("viewed_financing").default(false),
  viewedDealerPage: boolean("viewed_dealer_page").default(false),
  savedVehicle: boolean("saved_vehicle").default(false),
  savedSearch: boolean("saved_search").default(false),
  clickedContactDealer: boolean("clicked_contact_dealer").default(false),
  
  // Lead scoring
  leadScore: integer("lead_score").default(0), // 0-100 score
  leadScoreFactors: jsonb("lead_score_factors"), // Breakdown of score components
  purchaseIntent: text("purchase_intent"), // low, medium, high, very_high
  
  // Conversion tracking
  convertedToLead: boolean("converted_to_lead").default(false),
  leadId: varchar("lead_id").references(() => leads.id),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  visitorIdIdx: index("visitor_sessions_visitor_id_idx").on(table.visitorId),
  sessionIdIdx: index("visitor_sessions_session_id_idx").on(table.sessionId),
  userIdIdx: index("visitor_sessions_user_id_idx").on(table.userId),
  startedAtIdx: index("visitor_sessions_started_at_idx").on(table.startedAt),
  leadScoreIdx: index("visitor_sessions_lead_score_idx").on(table.leadScore),
}));

export const insertVisitorSessionSchema = createInsertSchema(visitorSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVisitorSession = z.infer<typeof insertVisitorSessionSchema>;
export type VisitorSession = typeof visitorSessions.$inferSelect;

// Visitor Activity - Detailed event tracking for each session
export const visitorActivity = pgTable("visitor_activity", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull().references(() => visitorSessions.id, { onDelete: "cascade" }),
  visitorId: text("visitor_id").notNull(),
  
  // Event details
  eventType: text("event_type").notNull(), // page_view, vehicle_view, search, filter, save, contact_click, etc.
  eventData: jsonb("event_data"), // Event-specific data
  
  // Page context
  pagePath: text("page_path"),
  pageTitle: text("page_title"),
  vertical: text("vertical"),
  
  // Vehicle context (if applicable)
  vehicleId: varchar("vehicle_id").references(() => vehicles.id),
  vehicleMake: text("vehicle_make"),
  vehicleModel: text("vehicle_model"),
  vehiclePrice: integer("vehicle_price"),
  vehicleYear: integer("vehicle_year"),
  
  // Engagement metrics
  timeOnPage: integer("time_on_page"), // Seconds spent on page
  scrollDepth: integer("scroll_depth"), // Max scroll percentage
  photoViewCount: integer("photo_view_count"), // Number of photos viewed
  
  // Timestamp
  timestamp: timestamp("timestamp").notNull().defaultNow(),
}, (table) => ({
  sessionIdIdx: index("visitor_activity_session_id_idx").on(table.sessionId),
  visitorIdIdx: index("visitor_activity_visitor_id_idx").on(table.visitorId),
  eventTypeIdx: index("visitor_activity_event_type_idx").on(table.eventType),
  vehicleIdIdx: index("visitor_activity_vehicle_id_idx").on(table.vehicleId),
  timestampIdx: index("visitor_activity_timestamp_idx").on(table.timestamp),
}));

export const insertVisitorActivitySchema = createInsertSchema(visitorActivity).omit({
  id: true,
  timestamp: true,
});

export type InsertVisitorActivity = z.infer<typeof insertVisitorActivitySchema>;
export type VisitorActivity = typeof visitorActivity.$inferSelect;

// Visitor Profiles - Aggregate profile across all sessions for a visitor
export const visitorProfiles = pgTable("visitor_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  visitorId: text("visitor_id").notNull().unique(),
  userId: varchar("user_id").references(() => users.id),
  email: text("email"), // Captured when they submit a form
  
  // First touch attribution
  firstSeenAt: timestamp("first_seen_at").notNull().defaultNow(),
  firstReferrer: text("first_referrer"),
  firstUtmSource: text("first_utm_source"),
  firstUtmMedium: text("first_utm_medium"),
  firstUtmCampaign: text("first_utm_campaign"),
  firstLandingPage: text("first_landing_page"),
  
  // Last touch attribution
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
  lastReferrer: text("last_referrer"),
  lastUtmSource: text("last_utm_source"),
  lastUtmMedium: text("last_utm_medium"),
  lastUtmCampaign: text("last_utm_campaign"),
  
  // Lifetime metrics
  totalSessions: integer("total_sessions").default(1),
  totalPageViews: integer("total_page_views").default(0),
  totalVehicleViews: integer("total_vehicle_views").default(0),
  totalSearches: integer("total_searches").default(0),
  totalTimeOnSite: integer("total_time_on_site").default(0), // Seconds
  
  // Interest signals
  preferredVertical: text("preferred_vertical"), // Most viewed vertical
  preferredPriceRange: jsonb("preferred_price_range"), // { min, max }
  preferredMakes: jsonb("preferred_makes"), // Array of makes viewed
  preferredTypes: jsonb("preferred_types"), // Array of types viewed
  viewedVehicleIds: jsonb("viewed_vehicle_ids"), // Array of vehicle IDs
  searchQueries: jsonb("search_queries"), // Array of search terms
  
  // Lead scoring
  lifetimeLeadScore: integer("lifetime_lead_score").default(0),
  purchaseIntent: text("purchase_intent"), // low, medium, high, very_high
  buyerStage: text("buyer_stage"), // browsing, researching, comparing, ready_to_buy
  
  // Conversion tracking
  hasConverted: boolean("has_converted").default(false),
  conversionCount: integer("conversion_count").default(0),
  firstConversionAt: timestamp("first_conversion_at"),
  lastConversionAt: timestamp("last_conversion_at"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  visitorIdIdx: index("visitor_profiles_visitor_id_idx").on(table.visitorId),
  userIdIdx: index("visitor_profiles_user_id_idx").on(table.userId),
  emailIdx: index("visitor_profiles_email_idx").on(table.email),
  leadScoreIdx: index("visitor_profiles_lead_score_idx").on(table.lifetimeLeadScore),
}));

export const insertVisitorProfileSchema = createInsertSchema(visitorProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVisitorProfile = z.infer<typeof insertVisitorProfileSchema>;
export type VisitorProfile = typeof visitorProfiles.$inferSelect;

// ============================================
// E-COMMERCE ACCESSORIES MODULE
// ============================================

// Product Categories - For organizing products (Covers, Hitches, Electronics, etc.)
export const productCategories = pgTable("product_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  icon: text("icon"), // Lucide icon name
  verticals: text("verticals").array(), // Which verticals this category applies to (null = all)
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertProductCategorySchema = createInsertSchema(productCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProductCategory = z.infer<typeof insertProductCategorySchema>;
export type ProductCategory = typeof productCategories.$inferSelect;

// Products - E-commerce accessories
export const products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  brand: text("brand"),
  sku: text("sku"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  salePrice: decimal("sale_price", { precision: 10, scale: 2 }),
  externalUrl: text("external_url").notNull(), // Link to external store (manufacturer info)
  images: text("images").array(), // ImageKit CDN URLs
  categoryId: varchar("category_id").references(() => productCategories.id),
  accessoryCategory: text("accessory_category"), // Sub-category ID from accessories.ts (e.g., "exterior-upgrades", "power-offgrid")
  isFeatured: boolean("is_featured").notNull().default(false),
  accessoryHomeFeatured: boolean("accessory_home_featured").notNull().default(false),
  mainHomeFeatured: boolean("main_home_featured").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  clickCount: integer("click_count").notNull().default(0), // Track clicks for analytics
  customerExperienceSummary: text("customer_experience_summary"), // AI-generated positive customer experience summary
  specifications: jsonb("specifications"), // Key-value specs like {BTU: "15,000", Weight: "90 lbs"}
  features: text("features").array(), // Array of feature bullet points
  buyingOptions: jsonb("buying_options"), // AI-generated retailer recommendations with prices, ratings, etc.
  buyingOptionsGeneratedAt: timestamp("buying_options_generated_at"), // When buying options were last generated
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  categoryIdIdx: index("products_category_id_idx").on(table.categoryId),
  accessoryCategoryIdx: index("products_accessory_category_idx").on(table.accessoryCategory),
  isActiveIdx: index("products_is_active_idx").on(table.isActive),
  isFeaturedIdx: index("products_is_featured_idx").on(table.isFeatured),
}));

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  clickCount: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;

// Product Vertical Assignments - Links products to vehicle types
export const productVerticalAssignments = pgTable("product_vertical_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  vertical: text("vertical").notNull(), // rv, boat, auto, cycle, atv, snowmobile
  vehicleTypes: text("vehicle_types").array(), // Specific types within vertical (e.g., "Travel Trailer", "Class A")
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  productIdIdx: index("product_vertical_assignments_product_id_idx").on(table.productId),
  verticalIdx: index("product_vertical_assignments_vertical_idx").on(table.vertical),
  uniqueAssignment: unique("product_vertical_unique").on(table.productId, table.vertical),
}));

export const insertProductVerticalAssignmentSchema = createInsertSchema(productVerticalAssignments).omit({
  id: true,
  createdAt: true,
});

export type InsertProductVerticalAssignment = z.infer<typeof insertProductVerticalAssignmentSchema>;
export type ProductVerticalAssignment = typeof productVerticalAssignments.$inferSelect;

// Relations
export const productCategoriesRelations = relations(productCategories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(productCategories, {
    fields: [products.categoryId],
    references: [productCategories.id],
  }),
  verticalAssignments: many(productVerticalAssignments),
}));

export const productVerticalAssignmentsRelations = relations(productVerticalAssignments, ({ one }) => ({
  product: one(products, {
    fields: [productVerticalAssignments.productId],
    references: [products.id],
  }),
}));

// ============================================================================
// VEHICLE Q&A SYSTEM (Amazon-style suggestive questions)
// ============================================================================

// Question Templates - Pre-defined questions by vertical and vehicle type
export const vehicleQuestionTemplates = pgTable("vehicle_question_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vertical: text("vertical").notNull(), // rv, boat, auto, cycle, atv, snowmobile
  vehicleType: text("vehicle_type"), // Optional - specific type within vertical (e.g., "Class A", "Pontoon")
  question: text("question").notNull(), // The question text
  questionKey: text("question_key").notNull(), // Unique key for caching (e.g., "sleeping_capacity", "towing_capacity")
  answerTemplate: text("answer_template"), // Optional template for generating answers
  priority: integer("priority").notNull().default(50), // Higher = shown first (1-100)
  requiresField: text("requires_field"), // Only show if this field exists on vehicle (e.g., "sleeps")
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  verticalIdx: index("vehicle_question_templates_vertical_idx").on(table.vertical),
  vehicleTypeIdx: index("vehicle_question_templates_vehicle_type_idx").on(table.vehicleType),
  priorityIdx: index("vehicle_question_templates_priority_idx").on(table.priority),
  questionKeyIdx: index("vehicle_question_templates_question_key_idx").on(table.questionKey),
}));

export const insertVehicleQuestionTemplateSchema = createInsertSchema(vehicleQuestionTemplates).omit({
  id: true,
  createdAt: true,
});

export type InsertVehicleQuestionTemplate = z.infer<typeof insertVehicleQuestionTemplateSchema>;
export type VehicleQuestionTemplate = typeof vehicleQuestionTemplates.$inferSelect;

// Cached Question Answers - AI-generated answers cached per vehicle+question
export const vehicleQuestionAnswers = pgTable("vehicle_question_answers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  questionKey: text("question_key").notNull(), // Links to template's questionKey
  question: text("question").notNull(), // The actual question asked
  answer: text("answer").notNull(), // AI-generated answer
  viewCount: integer("view_count").notNull().default(0), // Track popularity
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"), // Optional expiration for cache refresh
}, (table) => ({
  vehicleIdIdx: index("vehicle_question_answers_vehicle_id_idx").on(table.vehicleId),
  questionKeyIdx: index("vehicle_question_answers_question_key_idx").on(table.questionKey),
  vehicleQuestionUnique: unique("vehicle_question_unique").on(table.vehicleId, table.questionKey),
}));

export const insertVehicleQuestionAnswerSchema = createInsertSchema(vehicleQuestionAnswers).omit({
  id: true,
  viewCount: true,
  createdAt: true,
});

export type InsertVehicleQuestionAnswer = z.infer<typeof insertVehicleQuestionAnswerSchema>;
export type VehicleQuestionAnswer = typeof vehicleQuestionAnswers.$inferSelect;

// Relations
export const vehicleQuestionAnswersRelations = relations(vehicleQuestionAnswers, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [vehicleQuestionAnswers.vehicleId],
    references: [vehicles.id],
  }),
}));

// Image Health Status enum
export const imageHealthStatusEnum = pgEnum("image_health_status", ["healthy", "degraded", "unhealthy", "unknown"]);

// Vehicle Image Health - Tracks overall image health per vehicle
export const vehicleImageHealth = pgTable("vehicle_image_health", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  
  // Health status
  status: imageHealthStatusEnum("status").notNull().default("unknown"),
  validImageCount: integer("valid_image_count").notNull().default(0),
  totalImageCount: integer("total_image_count").notNull().default(0),
  failedImageCount: integer("failed_image_count").notNull().default(0),
  
  // Tracking
  lastCheckedAt: timestamp("last_checked_at"),
  lastSuccessAt: timestamp("last_success_at"),
  consecutiveFailures: integer("consecutive_failures").notNull().default(0),
  
  // Metadata
  primaryImageUrl: text("primary_image_url"),
  primaryImageStatus: text("primary_image_status"), // ok, failed, pending
  failedImageUrls: text("failed_image_urls").array(),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  vehicleIdIdx: unique("vehicle_image_health_vehicle_id_unique").on(table.vehicleId),
  statusIdx: index("vehicle_image_health_status_idx").on(table.status),
  validCountIdx: index("vehicle_image_health_valid_count_idx").on(table.validImageCount),
  lastCheckedIdx: index("vehicle_image_health_last_checked_idx").on(table.lastCheckedAt),
}));

export const insertVehicleImageHealthSchema = createInsertSchema(vehicleImageHealth).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVehicleImageHealth = z.infer<typeof insertVehicleImageHealthSchema>;
export type VehicleImageHealth = typeof vehicleImageHealth.$inferSelect;

// Image Validation Events - Logs individual image validation attempts
export const imageValidationEvents = pgTable("image_validation_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }),
  imageUrl: text("image_url").notNull(),
  hostname: text("hostname").notNull(),
  
  // Validation result
  success: boolean("success").notNull(),
  httpStatus: integer("http_status"),
  errorType: text("error_type"), // timeout, 404, 415, 500, network_error, etc.
  errorMessage: text("error_message"),
  
  // Source tracking
  source: text("source").notNull().default("client"), // client, background_worker, import
  responseTimeMs: integer("response_time_ms"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  vehicleIdIdx: index("image_validation_events_vehicle_id_idx").on(table.vehicleId),
  imageUrlIdx: index("image_validation_events_image_url_idx").on(table.imageUrl),
  hostnameIdx: index("image_validation_events_hostname_idx").on(table.hostname),
  successIdx: index("image_validation_events_success_idx").on(table.success),
  createdAtIdx: index("image_validation_events_created_at_idx").on(table.createdAt),
}));

export const insertImageValidationEventSchema = createInsertSchema(imageValidationEvents).omit({
  id: true,
  createdAt: true,
});

export type InsertImageValidationEvent = z.infer<typeof insertImageValidationEventSchema>;
export type ImageValidationEvent = typeof imageValidationEvents.$inferSelect;

// Relations for vehicle image health
export const vehicleImageHealthRelations = relations(vehicleImageHealth, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [vehicleImageHealth.vehicleId],
    references: [vehicles.id],
  }),
}));



// ============================================
// COOKIE CONSENT TRACKING
// ============================================

export const cookieConsents = pgTable("cookie_consents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  visitorId: text("visitor_id").notNull(),
  consent: text("consent").notNull(), // "accepted" or "declined"
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => ({
  visitorIdIdx: index("cookie_consents_visitor_id_idx").on(table.visitorId),
  consentIdx: index("cookie_consents_consent_idx").on(table.consent),
  createdAtIdx: index("cookie_consents_created_at_idx").on(table.createdAt),
}));

export const insertCookieConsentSchema = createInsertSchema(cookieConsents).omit({
  id: true,
  createdAt: true,
});

export type InsertCookieConsent = z.infer<typeof insertCookieConsentSchema>;
export type CookieConsent = typeof cookieConsents.$inferSelect;

// ============================================
// SEO PAGE METADATA - Individual page metadata overrides
// ============================================

export const seoPageMetadata = pgTable("seo_page_metadata", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  pagePath: text("page_path").notNull().unique(), // The URL path (e.g., "/about", "/rv/search")
  pageTitle: text("page_title"), // Custom title override
  metaDescription: text("meta_description"), // Custom description override
  ogTitle: text("og_title"),
  ogDescription: text("og_description"),
  ogImage: text("og_image"),
  canonicalUrl: text("canonical_url"),
  noindex: boolean("noindex").notNull().default(false),
  nofollow: boolean("nofollow").notNull().default(false),
  h1Text: text("h1_text"), // Custom H1 override
  keywords: text("keywords"), // Comma-separated keywords
  structuredData: text("structured_data"), // JSON-LD structured data
  seoScore: integer("seo_score"), // Calculated SEO score (0-100)
  lastAnalyzed: timestamp("last_analyzed"), // When metadata was last analyzed
  isManualOverride: boolean("is_manual_override").notNull().default(false), // Was manually edited
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  pagePathIdx: index("seo_page_metadata_page_path_idx").on(table.pagePath),
  seoScoreIdx: index("seo_page_metadata_seo_score_idx").on(table.seoScore),
  noindexIdx: index("seo_page_metadata_noindex_idx").on(table.noindex),
}));

export const insertSeoPageMetadataSchema = createInsertSchema(seoPageMetadata).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSeoPageMetadata = z.infer<typeof insertSeoPageMetadataSchema>;
export type SeoPageMetadata = typeof seoPageMetadata.$inferSelect;

// ============================================
// SEO BROKEN LINKS - Track broken internal links
// ============================================

// Broken links tracking
export const seoBrokenLinks = pgTable("seo_broken_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceUrl: text("source_url").notNull(), // Page where the broken link was found
  brokenUrl: text("broken_url").notNull(), // The broken URL
  linkText: text("link_text"), // Anchor text of the link
  statusCode: integer("status_code"), // HTTP status code
  errorType: text("error_type"), // timeout, 404, 500, dns_error, etc.
  isFixed: boolean("is_fixed").notNull().default(false),
  lastChecked: timestamp("last_checked").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  sourceUrlIdx: index("seo_broken_links_source_idx").on(table.sourceUrl),
  isFixedIdx: index("seo_broken_links_fixed_idx").on(table.isFixed),
}));

export type SeoBrokenLink = typeof seoBrokenLinks.$inferSelect;

// Pages missing meta tags
export const seoMissingMeta = pgTable("seo_missing_meta", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  pagePath: text("page_path").notNull(),
  missingTitle: boolean("missing_title").notNull().default(false),
  missingDescription: boolean("missing_description").notNull().default(false),
  missingOgTitle: boolean("missing_og_title").notNull().default(false),
  missingOgDescription: boolean("missing_og_description").notNull().default(false),
  missingOgImage: boolean("missing_og_image").notNull().default(false),
  missingH1: boolean("missing_h1").notNull().default(false),
  missingCanonical: boolean("missing_canonical").notNull().default(false),
  actualTitle: text("actual_title"),
  actualDescription: text("actual_description"),
  titleLength: integer("title_length"),
  descriptionLength: integer("description_length"),
  lastChecked: timestamp("last_checked").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  pagePathIdx: index("seo_missing_meta_path_idx").on(table.pagePath),
}));

export type SeoMissingMeta = typeof seoMissingMeta.$inferSelect;
