import { Router } from "express";
import { db } from "../db";
import { savedSearches, searchNotifications, vehicles, dealers, users } from "@shared/schema";
import { eq, and, desc, sql, gte, lte, ilike, inArray } from "drizzle-orm";
import { insertSavedSearchSchema, updateSavedSearchSchema } from "@shared/schema";
import { sendNewMatchEmail, sendDailyDigestEmail } from "../services/emailService";

export function registerSavedSearchRoutes(router: Router) {
  // Middleware to require authentication
  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    next();
  };

  // Get all saved searches for the current user
  router.get("/api/saved-searches", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      
      const userSearches = await db
        .select()
        .from(savedSearches)
        .where(eq(savedSearches.userId, userId))
        .orderBy(desc(savedSearches.createdAt));

      // Parse searchCriteria JSON strings back to objects
      const parsedSearches = userSearches.map(search => ({
        ...search,
        searchCriteria: JSON.parse(search.searchCriteria)
      }));

      res.json(parsedSearches);
    } catch (error) {
      console.error("Error fetching saved searches:", error);
      res.status(500).json({ error: "Failed to fetch saved searches" });
    }
  });

  // Get a single saved search by ID
  router.get("/api/saved-searches/:id", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { id } = req.params;

      const search = await db
        .select()
        .from(savedSearches)
        .where(and(
          eq(savedSearches.id, id),
          eq(savedSearches.userId, userId)
        ))
        .limit(1);

      if (!search.length) {
        return res.status(404).json({ error: "Saved search not found" });
      }

      // Parse searchCriteria JSON string back to object
      const parsedSearch = {
        ...search[0],
        searchCriteria: JSON.parse(search[0].searchCriteria)
      };

      res.json(parsedSearch);
    } catch (error) {
      console.error("Error fetching saved search:", error);
      res.status(500).json({ error: "Failed to fetch saved search" });
    }
  });

  // Create a new saved search
  router.post("/api/saved-searches", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      
      // Convert searchCriteria object to JSON string
      const searchCriteriaString = typeof req.body.searchCriteria === 'string' 
        ? req.body.searchCriteria 
        : JSON.stringify(req.body.searchCriteria);
      
      // Validate request body
      const validatedData = insertSavedSearchSchema.parse({
        ...req.body,
        searchCriteria: searchCriteriaString,
        userId
      });

      // Check current match count
      const criteria = JSON.parse(validatedData.searchCriteria);
      const matchCount = await getMatchCount(criteria);

      const [newSearch] = await db
        .insert(savedSearches)
        .values({
          ...validatedData,
          matchCount
        })
        .returning();

      res.status(201).json(newSearch);
    } catch (error: any) {
      console.error("Error creating saved search:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create saved search" });
    }
  });

  // Update a saved search
  router.patch("/api/saved-searches/:id", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { id } = req.params;

      // Verify ownership
      const existing = await db
        .select()
        .from(savedSearches)
        .where(and(
          eq(savedSearches.id, id),
          eq(savedSearches.userId, userId)
        ))
        .limit(1);

      if (!existing.length) {
        return res.status(404).json({ error: "Saved search not found" });
      }

      // Validate update data
      const validatedData = updateSavedSearchSchema.parse(req.body);

      const [updated] = await db
        .update(savedSearches)
        .set({
          ...validatedData,
          updatedAt: new Date()
        })
        .where(eq(savedSearches.id, id))
        .returning();

      res.json(updated);
    } catch (error: any) {
      console.error("Error updating saved search:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update saved search" });
    }
  });

  // Delete a saved search
  router.delete("/api/saved-searches/:id", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { id } = req.params;

      // Verify ownership
      const existing = await db
        .select()
        .from(savedSearches)
        .where(and(
          eq(savedSearches.id, id),
          eq(savedSearches.userId, userId)
        ))
        .limit(1);

      if (!existing.length) {
        return res.status(404).json({ error: "Saved search not found" });
      }

      await db
        .delete(savedSearches)
        .where(eq(savedSearches.id, id));

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting saved search:", error);
      res.status(500).json({ error: "Failed to delete saved search" });
    }
  });

  // Check for new matches for a specific saved search
  router.post("/api/saved-searches/:id/check-matches", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { id } = req.params;

      const search = await db
        .select()
        .from(savedSearches)
        .where(and(
          eq(savedSearches.id, id),
          eq(savedSearches.userId, userId)
        ))
        .limit(1);

      if (!search.length) {
        return res.status(404).json({ error: "Saved search not found" });
      }

      const criteria = JSON.parse(search[0].searchCriteria);
      const matches = await findMatchingVehicles(criteria, search[0].lastNotificationSentAt);

      // Update match count
      await db
        .update(savedSearches)
        .set({ matchCount: matches.length })
        .where(eq(savedSearches.id, id));

      res.json({
        matchCount: matches.length,
        newMatches: matches
      });
    } catch (error) {
      console.error("Error checking matches:", error);
      res.status(500).json({ error: "Failed to check matches" });
    }
  });

  // Send test notification for a saved search
  router.post("/api/saved-searches/:id/send-test", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { id } = req.params;

      const [search] = await db
        .select()
        .from(savedSearches)
        .where(and(
          eq(savedSearches.id, id),
          eq(savedSearches.userId, userId)
        ))
        .limit(1);

      if (!search) {
        return res.status(404).json({ error: "Saved search not found" });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const criteria = JSON.parse(search.searchCriteria);
      const matches = await findMatchingVehicles(criteria, null, 5); // Get max 5 for test

      if (matches.length === 0) {
        return res.json({ message: "No matches found to send" });
      }

      const result = await sendNewMatchEmail(
        user.email,
        search.name,
        matches,
        search.id
      );

      if (result.success) {
        res.json({ success: true, message: "Test email sent successfully" });
      } else {
        res.status(500).json({ error: "Failed to send test email", details: result.error });
      }
    } catch (error) {
      console.error("Error sending test email:", error);
      res.status(500).json({ error: "Failed to send test email" });
    }
  });
}

// Helper function to build vehicle query from search criteria
async function findMatchingVehicles(criteria: any, since: Date | null = null, limit: number = 100) {
  try {
    // Apply search criteria filters
    const conditions: any[] = [eq(vehicles.status, "active")];

    if (criteria.rvTypeId?.length) {
      conditions.push(inArray(vehicles.rvTypeId, criteria.rvTypeId));
    }

    if (criteria.type?.length) {
      conditions.push(inArray(vehicles.type, criteria.type));
    }

    if (criteria.minPrice) {
      conditions.push(gte(vehicles.price, criteria.minPrice.toString()));
    }

    if (criteria.maxPrice) {
      conditions.push(lte(vehicles.price, criteria.maxPrice.toString()));
    }

    if (criteria.minYear) {
      conditions.push(gte(vehicles.year, criteria.minYear));
    }

    if (criteria.maxYear) {
      conditions.push(lte(vehicles.year, criteria.maxYear));
    }

    if (criteria.make) {
      conditions.push(ilike(vehicles.make, `%${criteria.make}%`));
    }

    if (criteria.model) {
      conditions.push(ilike(vehicles.model, `%${criteria.model}%`));
    }

    if (since) {
      conditions.push(gte(vehicles.createdAt, since));
    }

    const results = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        price: vehicles.price,
        city: dealers.city,
        state: dealers.state,
        imageUrls: vehicles.imageUrls,
        createdAt: vehicles.createdAt
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...conditions))
      .orderBy(desc(vehicles.createdAt))
      .limit(limit);

    return results.map(r => ({
      id: r.id,
      year: r.year,
      make: r.make,
      model: r.model,
      price: parseFloat(r.price),
      city: r.city || undefined,
      state: r.state || undefined,
      images: r.imageUrls
    }));
  } catch (error) {
    console.error("Error finding matching vehicles:", error);
    return [];
  }
}

// Helper function to get current match count
async function getMatchCount(criteria: any): Promise<number> {
  try {
    const matches = await findMatchingVehicles(criteria, null, 1000);
    return matches.length;
  } catch (error) {
    console.error("Error getting match count:", error);
    return 0;
  }
}
