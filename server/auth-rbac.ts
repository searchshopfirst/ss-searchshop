/**
 * RBAC Permission Checking Utilities and Middleware
 * 
 * Provides functions and middleware for checking user permissions
 * based on their assigned role in the hybrid RBAC system.
 */

import { Request, Response, NextFunction } from "express";
import { db } from "./db";
import { users, roles, permissions, rolePermissions } from "../shared/schema";
import { eq } from "drizzle-orm";
import { AdminModule, PermissionAction, roleHasPermission, getRoleModules, getRoleModuleActions } from "./permissions";

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface UserPermissions {
  userId: string;
  roleName: string | null;
  roleDisplayName: string | null;
  modules: AdminModule[];
  hasPermission: (module: AdminModule, action: PermissionAction) => boolean;
}

// ============================================================================
// PERMISSION CHECKING FUNCTIONS
// ============================================================================

/**
 * Get user's permissions from database
 * Checks roleId first (RBAC), falls back to legacy role enum
 */
export async function getUserPermissions(userId: string): Promise<UserPermissions> {
  // Fetch user with their role assignment
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    with: {
      roleAssignment: {
        with: {
          rolePermissions: {
            with: {
              permission: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // Determine which role to use (roleId takes precedence over legacy role)
  let roleName: string | null = null;
  let roleDisplayName: string | null = null;
  let userModules: AdminModule[] = [];
  let userPermissions: Map<string, Set<PermissionAction>> = new Map();

  if (user.roleId && user.roleAssignment) {
    // Use RBAC role from database
    roleName = user.roleAssignment.name;
    roleDisplayName = user.roleAssignment.displayName;

    // Build permissions map from database
    for (const rp of user.roleAssignment.rolePermissions) {
      const module = rp.permission.module as AdminModule;
      const action = rp.permission.action as PermissionAction;

      if (!userPermissions.has(module)) {
        userPermissions.set(module, new Set());
      }
      userPermissions.get(module)!.add(action);
    }

    // Extract modules
    userModules = Array.from(userPermissions.keys()) as AdminModule[];
  } else {
    // Fallback to legacy role enum and code-based permissions
    const legacyRole = user.role;

    // Map legacy roles to RBAC roles
    if (legacyRole === "admin") {
      roleName = "super_admin";
      roleDisplayName = "Super Administrator";
      userModules = getRoleModules("super_admin");

      // Build permissions map from code-based defaults
      for (const module of userModules) {
        const actions = getRoleModuleActions("super_admin", module);
        userPermissions.set(module, new Set(actions));
      }
    } else {
      // Consumer and dealer_user have no admin access
      roleName = null;
      roleDisplayName = null;
      userModules = [];
    }
  }

  // Helper function to check if user has a specific permission
  const hasPermission = (module: AdminModule, action: PermissionAction): boolean => {
    const modulePerms = userPermissions.get(module);
    if (!modulePerms) return false;

    // "manage" action implies all other actions
    if (modulePerms.has("manage")) return true;

    return modulePerms.has(action);
  };

  return {
    userId: user.id,
    roleName,
    roleDisplayName,
    modules: userModules,
    hasPermission,
  };
}

/**
 * Check if a user has permission to access a specific module
 */
export async function userCanAccessModule(
  userId: string,
  module: AdminModule
): Promise<boolean> {
  const permissions = await getUserPermissions(userId);
  return permissions.modules.includes(module);
}

/**
 * Check if a user has permission to perform an action on a module
 */
export async function userCanPerformAction(
  userId: string,
  module: AdminModule,
  action: PermissionAction
): Promise<boolean> {
  const permissions = await getUserPermissions(userId);
  return permissions.hasPermission(module, action);
}

// ============================================================================
// EXPRESS MIDDLEWARE
// ============================================================================

/**
 * Middleware: Require admin access (any admin role)
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const userId = (req.user as any)?.id;
  if (!userId) {
    return res.status(401).json({ error: "User ID not found" });
  }

  getUserPermissions(userId)
    .then((permissions) => {
      if (!permissions.roleName) {
        return res.status(403).json({ error: "Admin access required" });
      }

      // Attach permissions to request for downstream use
      (req as any).userPermissions = permissions;
      next();
    })
    .catch((error) => {
      console.error("Error checking admin permissions:", error);
      res.status(500).json({ error: "Failed to verify permissions" });
    });
}

/**
 * Middleware: Require specific module access
 */
export function requireModule(module: AdminModule) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const userId = (req.user as any)?.id;
    if (!userId) {
      return res.status(401).json({ error: "User ID not found" });
    }

    try {
      const canAccess = await userCanAccessModule(userId, module);
      
      if (!canAccess) {
        return res.status(403).json({ 
          error: "Access denied",
          message: `You do not have permission to access the ${module} module` 
        });
      }

      // Fetch full permissions if not already attached
      if (!(req as any).userPermissions) {
        const permissions = await getUserPermissions(userId);
        (req as any).userPermissions = permissions;
      }

      next();
    } catch (error) {
      console.error("Error checking module permissions:", error);
      return res.status(500).json({ error: "Failed to verify permissions" });
    }
  };
}

/**
 * Middleware: Require specific permission (module + action)
 */
export function requirePermission(module: AdminModule, action: PermissionAction) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const userId = (req.user as any)?.id;
    if (!userId) {
      return res.status(401).json({ error: "User ID not found" });
    }

    try {
      const canPerform = await userCanPerformAction(userId, module, action);
      
      if (!canPerform) {
        return res.status(403).json({ 
          error: "Access denied",
          message: `You do not have permission to ${action} in the ${module} module` 
        });
      }

      // Fetch full permissions if not already attached
      if (!(req as any).userPermissions) {
        const permissions = await getUserPermissions(userId);
        (req as any).userPermissions = permissions;
      }

      next();
    } catch (error) {
      console.error("Error checking permission:", error);
      return res.status(500).json({ error: "Failed to verify permissions" });
    }
  };
}
