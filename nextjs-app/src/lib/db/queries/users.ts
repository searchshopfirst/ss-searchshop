import { db } from '../index';
import { users, savedSearches, userVehicleViews, vehicles } from '../schema';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import bcrypt from 'bcrypt';

export async function getUserById(id: string) {
  return db.query.users.findFirst({
    where: eq(users.id, id),
  });
}

export async function getUserByEmail(email: string) {
  return db.query.users.findFirst({
    where: eq(users.email, email),
  });
}

export async function createUser(data: {
  email: string;
  password: string;
  username?: string;
}) {
  const hashedPassword = await bcrypt.hash(data.password, 10);

  const [user] = await db
    .insert(users)
    .values({
      email: data.email,
      password: hashedPassword,
      username: data.username,
      role: 'consumer',
    })
    .returning();

  return user;
}

export async function updateUserPassword(userId: string, newPassword: string) {
  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await db
    .update(users)
    .set({ password: hashedPassword })
    .where(eq(users.id, userId));
}

export async function getSavedSearches(userId: string) {
  return db
    .select()
    .from(savedSearches)
    .where(eq(savedSearches.userId, userId))
    .orderBy(desc(savedSearches.createdAt));
}

export async function createSavedSearch(data: {
  userId: string;
  name: string;
  vertical: string;
  filters: Record<string, unknown>;
  emailAlerts?: boolean;
}) {
  const [search] = await db
    .insert(savedSearches)
    .values({
      userId: data.userId,
      name: data.name,
      vertical: data.vertical,
      searchCriteria: data.filters,
      emailNotifications: data.emailAlerts ?? false,
    })
    .returning();

  return search;
}

export async function deleteSavedSearch(id: string, userId: string) {
  await db
    .delete(savedSearches)
    .where(and(eq(savedSearches.id, id), eq(savedSearches.userId, userId)));
}

export async function getRecentlyViewedVehicles(userId: string, limit = 10) {
  const views = await db
    .select({
      vehicleId: userVehicleViews.vehicleId,
      viewedAt: userVehicleViews.viewedAt,
    })
    .from(userVehicleViews)
    .where(eq(userVehicleViews.userId, userId))
    .orderBy(desc(userVehicleViews.viewedAt))
    .limit(limit);

  if (views.length === 0) return [];

  const vehicleIds = views.map((v) => v.vehicleId);

  const vehicleList = await db
    .select()
    .from(vehicles)
    .where(inArray(vehicles.id, vehicleIds));

  const vehicleMap = new Map(vehicleList.map((v) => [v.id, v]));

  return views
    .map((view) => ({
      vehicle: vehicleMap.get(view.vehicleId),
      viewedAt: view.viewedAt,
    }))
    .filter((v) => v.vehicle);
}

export async function trackVehicleView(userId: string, vehicleId: string) {
  const existing = await db
    .select()
    .from(userVehicleViews)
    .where(
      and(
        eq(userVehicleViews.userId, userId),
        eq(userVehicleViews.vehicleId, vehicleId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(userVehicleViews)
      .set({ viewedAt: new Date() })
      .where(eq(userVehicleViews.id, existing[0].id));
  } else {
    await db.insert(userVehicleViews).values({
      userId,
      vehicleId,
    });
  }
}
