/**
 * RBAC Seeding Utility
 * 
 * This script seeds the database with default roles and permissions.
 * Run this after initial schema setup or when adding new modules/roles.
 */

import { db } from "./db";
import { roles, permissions, rolePermissions } from "../shared/schema";
import { DEFAULT_ROLES, ADMIN_MODULES, PermissionAction } from "./permissions";
import { eq, and } from "drizzle-orm";

/**
 * Seed all permissions based on module definitions
 */
async function seedPermissions() {
  console.log("🔐 Seeding permissions...");
  
  const actions: PermissionAction[] = ["view", "create", "edit", "delete", "manage"];
  const createdPermissions: { id: string; module: string; action: string }[] = [];

  for (const module of ADMIN_MODULES) {
    for (const action of actions) {
      // Check if permission already exists
      const existing = await db.query.permissions.findFirst({
        where: and(
          eq(permissions.module, module.key),
          eq(permissions.action, action)
        ),
      });

      if (existing) {
        createdPermissions.push(existing);
        continue;
      }

      // Create new permission
      const [newPermission] = await db.insert(permissions).values({
        module: module.key,
        action,
        displayName: `${action.charAt(0).toUpperCase() + action.slice(1)} ${module.displayName}`,
        description: `Can ${action} ${module.displayName.toLowerCase()}`,
      }).returning();

      createdPermissions.push(newPermission);
    }
  }

  console.log(`✅ Created/verified ${createdPermissions.length} permissions`);
  return createdPermissions;
}

/**
 * Seed default roles
 */
async function seedRoles() {
  console.log("👥 Seeding roles...");
  
  const createdRoles: { id: string; name: string }[] = [];

  for (const roleConfig of DEFAULT_ROLES) {
    // Check if role already exists
    const existing = await db.query.roles.findFirst({
      where: eq(roles.name, roleConfig.name),
    });

    if (existing) {
      // Update existing role (in case display name or description changed)
      await db.update(roles)
        .set({
          displayName: roleConfig.displayName,
          description: roleConfig.description,
          isSystemRole: roleConfig.isSystemRole,
          updatedAt: new Date(),
        })
        .where(eq(roles.id, existing.id));

      createdRoles.push(existing);
      continue;
    }

    // Create new role
    const [newRole] = await db.insert(roles).values({
      name: roleConfig.name,
      displayName: roleConfig.displayName,
      description: roleConfig.description,
      isSystemRole: roleConfig.isSystemRole,
    }).returning();

    createdRoles.push(newRole);
  }

  console.log(`✅ Created/verified ${createdRoles.length} roles`);
  return createdRoles;
}

/**
 * Seed role-permission mappings
 */
async function seedRolePermissions(
  rolesData: { id: string; name: string }[],
  permissionsData: { id: string; module: string; action: string }[]
) {
  console.log("🔗 Seeding role-permission mappings...");
  
  let mappingsCreated = 0;

  for (const roleConfig of DEFAULT_ROLES) {
    const role = rolesData.find((r) => r.name === roleConfig.name);
    if (!role) continue;

    // Clear existing role permissions (for idempotency)
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, role.id));

    for (const permissionConfig of roleConfig.permissions) {
      for (const action of permissionConfig.actions) {
        const permission = permissionsData.find(
          (p) => p.module === permissionConfig.module && p.action === action
        );

        if (!permission) {
          console.warn(
            `⚠️  Permission not found: ${permissionConfig.module}.${action}`
          );
          continue;
        }

        // Create role-permission mapping
        await db.insert(rolePermissions).values({
          roleId: role.id,
          permissionId: permission.id,
        });

        mappingsCreated++;
      }
    }
  }

  console.log(`✅ Created ${mappingsCreated} role-permission mappings`);
}

/**
 * Main seeding function
 */
export async function seedRBAC() {
  try {
    console.log("🚀 Starting RBAC seeding...\n");

    const permissionsData = await seedPermissions();
    const rolesData = await seedRoles();
    await seedRolePermissions(rolesData, permissionsData);

    console.log("\n✨ RBAC seeding completed successfully!");
    return true;
  } catch (error) {
    console.error("❌ Error seeding RBAC:", error);
    throw error;
  }
}

// Allow running directly (ESM module check)
if (import.meta.url === `file://${process.argv[1]}`) {
  seedRBAC()
    .then(() => {
      console.log("Done!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Failed:", error);
      process.exit(1);
    });
}
