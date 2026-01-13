/**
 * RBAC Permissions Configuration (Hybrid System)
 * 
 * This file defines the default roles and permissions for the admin system.
 * These are code-based defaults that get seeded into the database.
 * Administrators can customize permissions via the UI, which overrides these defaults.
 */

// ============================================================================
// MODULE DEFINITIONS
// ============================================================================

export type AdminModule =
  | "dashboard"           // Overview stats, charts, recent activity
  | "vehicles"            // Vehicle inventory management
  | "dealers"             // Dealer management
  | "feeds_imports"       // Feed configuration, import jobs, scraper integration
  | "leads"               // Lead management and conversion
  | "users_permissions"   // User management and role assignment
  | "content"             // Articles, manufacturers, pages
  | "data_quality"        // Field visibility, normalization, data cleanup
  | "settings"            // Site settings, similarity settings
  | "reviews"             // Dealer review management
  | "advertising"         // Ad zones, line items, campaigns
  | "seo"                 // SEO tools, meta management, sitemap, analytics
  | "email_marketing";    // Email campaigns, templates, subscriber management

export type PermissionAction = "view" | "create" | "edit" | "delete" | "manage";

export interface ModuleDefinition {
  key: AdminModule;
  displayName: string;
  description: string;
  icon?: string; // Lucide icon name
}

export const ADMIN_MODULES: ModuleDefinition[] = [
  {
    key: "dashboard",
    displayName: "Dashboard",
    description: "View overview statistics and recent activity",
    icon: "LayoutDashboard",
  },
  {
    key: "vehicles",
    displayName: "Vehicles",
    description: "Manage vehicle inventory and listings",
    icon: "Car",
  },
  {
    key: "dealers",
    displayName: "Dealers",
    description: "Manage dealer accounts and profiles",
    icon: "Building2",
  },
  {
    key: "feeds_imports",
    displayName: "Feeds & Imports",
    description: "Configure feeds, manage import jobs, and scraper integration",
    icon: "Download",
  },
  {
    key: "leads",
    displayName: "Leads",
    description: "View and manage customer leads",
    icon: "Users",
  },
  {
    key: "users_permissions",
    displayName: "Users & Permissions",
    description: "Manage users and assign roles",
    icon: "Shield",
  },
  {
    key: "content",
    displayName: "Content",
    description: "Manage articles, manufacturers, and pages",
    icon: "FileText",
  },
  {
    key: "data_quality",
    displayName: "Data Quality",
    description: "Field visibility, normalization, and data cleanup",
    icon: "Database",
  },
  {
    key: "settings",
    displayName: "Settings",
    description: "Site configuration and system settings",
    icon: "Settings",
  },
  {
    key: "reviews",
    displayName: "Reviews",
    description: "Manage dealer reviews and ratings",
    icon: "Star",
  },
  {
    key: "advertising",
    displayName: "Advertising",
    description: "Manage ad zones, campaigns, and line items",
    icon: "Megaphone",
  },
  {
    key: "seo",
    displayName: "SEO",
    description: "SEO tools, meta management, sitemap, and analytics",
    icon: "TrendingUp",
  },
  {
    key: "email_marketing",
    displayName: "Email Marketing",
    description: "Email campaigns, templates, and subscriber management",
    icon: "Mail",
  },
];

// ============================================================================
// ROLE DEFINITIONS
// ============================================================================

export interface RoleDefinition {
  name: string;
  displayName: string;
  description: string;
  isSystemRole: boolean;
  permissions: PermissionConfig[];
}

export interface PermissionConfig {
  module: AdminModule;
  actions: PermissionAction[];
}

/**
 * Default roles with their permissions
 * 
 * Action Levels:
 * - view: Can see the module and read data
 * - create: Can add new records
 * - edit: Can modify existing records
 * - delete: Can remove records
 * - manage: Full control (implies all actions above)
 */
export const DEFAULT_ROLES: RoleDefinition[] = [
  {
    name: "super_admin",
    displayName: "Super Administrator",
    description: "Full access to all modules and features",
    isSystemRole: true,
    permissions: [
      { module: "dashboard", actions: ["manage"] },
      { module: "vehicles", actions: ["manage"] },
      { module: "dealers", actions: ["manage"] },
      { module: "feeds_imports", actions: ["manage"] },
      { module: "leads", actions: ["manage"] },
      { module: "users_permissions", actions: ["manage"] },
      { module: "content", actions: ["manage"] },
      { module: "data_quality", actions: ["manage"] },
      { module: "settings", actions: ["manage"] },
      { module: "reviews", actions: ["manage"] },
      { module: "advertising", actions: ["manage"] },
      { module: "seo", actions: ["manage"] },
      { module: "email_marketing", actions: ["manage"] },
    ],
  },
  {
    name: "dealer_manager",
    displayName: "Dealer Manager",
    description: "Manage dealers, vehicles, and feeds",
    isSystemRole: true,
    permissions: [
      { module: "dashboard", actions: ["view"] },
      { module: "vehicles", actions: ["view", "create", "edit", "delete"] },
      { module: "dealers", actions: ["view", "create", "edit", "delete"] },
      { module: "feeds_imports", actions: ["view", "create", "edit"] },
      { module: "leads", actions: ["view"] },
      { module: "reviews", actions: ["view", "edit"] },
    ],
  },
  {
    name: "sales_manager",
    displayName: "Sales Manager",
    description: "Manage leads, deals, and customer interactions",
    isSystemRole: true,
    permissions: [
      { module: "dashboard", actions: ["view"] },
      { module: "vehicles", actions: ["view"] },
      { module: "dealers", actions: ["view"] },
      { module: "leads", actions: ["view", "edit"] },
    ],
  },
  {
    name: "content_manager",
    displayName: "Content Manager",
    description: "Manage articles, SEO, and marketing content",
    isSystemRole: true,
    permissions: [
      { module: "dashboard", actions: ["view"] },
      { module: "vehicles", actions: ["view"] },
      { module: "dealers", actions: ["view"] },
      { module: "content", actions: ["view", "create", "edit", "delete"] },
      { module: "seo", actions: ["view", "create", "edit"] },
      { module: "email_marketing", actions: ["view", "create", "edit"] },
    ],
  },
  {
    name: "support_agent",
    displayName: "Support Agent",
    description: "View-only access to most modules, can update lead status",
    isSystemRole: true,
    permissions: [
      { module: "dashboard", actions: ["view"] },
      { module: "vehicles", actions: ["view"] },
      { module: "dealers", actions: ["view"] },
      { module: "leads", actions: ["view", "edit"] },
      { module: "reviews", actions: ["view"] },
    ],
  },
  {
    name: "data_analyst",
    displayName: "Data Analyst",
    description: "Read-only access to data and statistics",
    isSystemRole: true,
    permissions: [
      { module: "dashboard", actions: ["view"] },
      { module: "vehicles", actions: ["view"] },
      { module: "dealers", actions: ["view"] },
      { module: "leads", actions: ["view"] },
      { module: "data_quality", actions: ["view"] },
    ],
  },
];

// ============================================================================
// PERMISSION UTILITIES
// ============================================================================

/**
 * Check if a role has a specific permission
 */
export function roleHasPermission(
  roleName: string,
  module: AdminModule,
  action: PermissionAction
): boolean {
  const role = DEFAULT_ROLES.find((r) => r.name === roleName);
  if (!role) return false;

  const modulePermission = role.permissions.find((p) => p.module === module);
  if (!modulePermission) return false;

  // "manage" implies all other actions
  if (modulePermission.actions.includes("manage")) return true;

  return modulePermission.actions.includes(action);
}

/**
 * Get all modules a role has access to (at least view permission)
 */
export function getRoleModules(roleName: string): AdminModule[] {
  const role = DEFAULT_ROLES.find((r) => r.name === roleName);
  if (!role) return [];

  return role.permissions.map((p) => p.module);
}

/**
 * Get all actions a role can perform on a module
 */
export function getRoleModuleActions(
  roleName: string,
  module: AdminModule
): PermissionAction[] {
  const role = DEFAULT_ROLES.find((r) => r.name === roleName);
  if (!role) return [];

  const modulePermission = role.permissions.find((p) => p.module === module);
  if (!modulePermission) return [];

  // If "manage" is included, return all actions
  if (modulePermission.actions.includes("manage")) {
    return ["view", "create", "edit", "delete", "manage"];
  }

  return modulePermission.actions;
}
