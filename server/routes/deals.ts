import { Router } from "express";
import { db } from "../db";
import { deals, vehicles, dealers, leads, users } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { insertDealSchema, updateDealSchema } from "@shared/schema";

export function registerDealRoutes(router: Router) {
  // Get session ID for anonymous users
  const getSessionId = (req: any): string => {
    if (!req.session.dealSessionId) {
      req.session.dealSessionId = `session-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    }
    return req.session.dealSessionId;
  };

  // Get all deals for the current user (or session)
  router.get("/api/deals", async (req, res) => {
    try {
      const userId = req.session.userId;
      const sessionId = getSessionId(req);

      let userDeals;
      if (userId) {
        // Logged in user: get their deals
        userDeals = await db
          .select({
            deal: deals,
            vehicle: vehicles,
            dealer: dealers,
          })
          .from(deals)
          .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
          .leftJoin(dealers, eq(deals.dealerId, dealers.id))
          .where(eq(deals.userId, userId))
          .orderBy(desc(deals.createdAt));
      } else {
        // Anonymous user: get session deals
        userDeals = await db
          .select({
            deal: deals,
            vehicle: vehicles,
            dealer: dealers,
          })
          .from(deals)
          .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
          .leftJoin(dealers, eq(deals.dealerId, dealers.id))
          .where(eq(deals.sessionId, sessionId))
          .orderBy(desc(deals.createdAt));
      }

      res.json(userDeals);
    } catch (error) {
      console.error("Error fetching deals:", error);
      res.status(500).json({ error: "Failed to fetch deals" });
    }
  });

  // Get a single deal by ID
  router.get("/api/deals/:id", async (req, res) => {
    try {
      const userId = req.session.userId;
      const sessionId = getSessionId(req);
      const { id } = req.params;

      const dealResult = await db
        .select({
          deal: deals,
          vehicle: vehicles,
          dealer: dealers,
        })
        .from(deals)
        .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
        .leftJoin(dealers, eq(deals.dealerId, dealers.id))
        .where(eq(deals.id, id))
        .limit(1);

      if (!dealResult.length) {
        return res.status(404).json({ error: "Deal not found" });
      }

      const deal = dealResult[0].deal;

      // Verify ownership (either logged in user or anonymous session)
      if (userId && deal.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      if (!userId && deal.sessionId !== sessionId) {
        return res.status(403).json({ error: "Access denied" });
      }

      res.json(dealResult[0]);
    } catch (error) {
      console.error("Error fetching deal:", error);
      res.status(500).json({ error: "Failed to fetch deal" });
    }
  });

  // Create a new deal
  router.post("/api/deals", async (req, res) => {
    try {
      const userId = req.session.userId;
      const sessionId = getSessionId(req);

      // Calculate monthly payment if not provided
      let monthlyPayment = parseFloat(req.body.monthlyPayment || '0');
      if (!monthlyPayment || monthlyPayment === 0) {
        const vehiclePrice = parseFloat(req.body.vehiclePrice);
        const downPayment = parseFloat(req.body.downPayment || '0');
        const tradeInValue = parseFloat(req.body.tradeInEstimatedValue || '0');
        const loanTerm = parseInt(req.body.loanTerm || '180');
        const apr = parseFloat(req.body.estimatedApr || '6.5');

        const loanAmount = vehiclePrice - downPayment - tradeInValue;
        const monthlyRate = apr / 100 / 12;

        if (loanAmount > 0 && monthlyRate > 0) {
          monthlyPayment = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, loanTerm)) /
            (Math.pow(1 + monthlyRate, loanTerm) - 1);
        }
      }

      // Calculate totals
      const vehiclePrice = parseFloat(req.body.vehiclePrice);
      const downPayment = parseFloat(req.body.downPayment || '0');
      const tradeInValue = parseFloat(req.body.tradeInEstimatedValue || '0');
      const loanTerm = parseInt(req.body.loanTerm || '180');
      const warrantyMonthly = parseFloat(req.body.warrantyMonthlyAmount || '0');
      const gapMonthly = parseFloat(req.body.gapMonthlyAmount || '0');
      const maintenanceMonthly = parseFloat(req.body.maintenanceMonthlyAmount || '0');

      const totalLoanAmount = vehiclePrice - downPayment - tradeInValue;
      const totalPayment = monthlyPayment * loanTerm;
      const totalInterest = totalPayment - totalLoanAmount;
      const totalCost = totalPayment;

      // Estimate taxes and fees (7% sales tax + $500 doc fees as example)
      const estimatedTaxes = vehiclePrice * 0.07;
      const estimatedFees = 500;
      const totalDueAtSigning = downPayment + estimatedTaxes + estimatedFees;

      // Set expiration date (30 days from now)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30);

      // Validate request body
      const validatedData = insertDealSchema.parse({
        ...req.body,
        userId: userId || null,
        sessionId: userId ? null : sessionId,
        monthlyPayment: monthlyPayment.toString(),
        totalLoanAmount: totalLoanAmount.toString(),
        totalInterest: totalInterest.toString(),
        totalCost: totalCost.toString(),
        estimatedTaxes: estimatedTaxes.toString(),
        estimatedFees: estimatedFees.toString(),
        totalDueAtSigning: totalDueAtSigning.toString(),
        expiresAt,
      });

      const [newDeal] = await db
        .insert(deals)
        .values(validatedData)
        .returning();

      // Fetch the complete deal with vehicle and dealer info
      const completeDeal = await db
        .select({
          deal: deals,
          vehicle: vehicles,
          dealer: dealers,
        })
        .from(deals)
        .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
        .leftJoin(dealers, eq(deals.dealerId, dealers.id))
        .where(eq(deals.id, newDeal.id))
        .limit(1);

      res.status(201).json(completeDeal[0]);
    } catch (error: any) {
      console.error("Error creating deal:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create deal" });
    }
  });

  // Update a deal
  router.patch("/api/deals/:id", async (req, res) => {
    try {
      const userId = req.session.userId;
      const sessionId = getSessionId(req);
      const { id } = req.params;

      // Verify ownership
      const existing = await db
        .select()
        .from(deals)
        .where(eq(deals.id, id))
        .limit(1);

      if (!existing.length) {
        return res.status(404).json({ error: "Deal not found" });
      }

      const deal = existing[0];
      if (userId && deal.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      if (!userId && deal.sessionId !== sessionId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Recalculate monthly payment if relevant fields changed
      let monthlyPayment = parseFloat(req.body.monthlyPayment || deal.monthlyPayment);
      if (req.body.vehiclePrice || req.body.downPayment || req.body.loanTerm || req.body.estimatedApr) {
        const vehiclePrice = parseFloat(req.body.vehiclePrice || deal.vehiclePrice);
        const downPayment = parseFloat(req.body.downPayment || deal.downPayment || '0');
        const tradeInValue = parseFloat(req.body.tradeInEstimatedValue || deal.tradeInEstimatedValue || '0');
        const loanTerm = parseInt(req.body.loanTerm || deal.loanTerm);
        const apr = parseFloat(req.body.estimatedApr || deal.estimatedApr);

        const loanAmount = vehiclePrice - downPayment - tradeInValue;
        const monthlyRate = apr / 100 / 12;

        if (loanAmount > 0 && monthlyRate > 0) {
          monthlyPayment = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, loanTerm)) /
            (Math.pow(1 + monthlyRate, loanTerm) - 1);
        }
      }

      // Recalculate totals
      const vehiclePrice = parseFloat(req.body.vehiclePrice || deal.vehiclePrice);
      const downPayment = parseFloat(req.body.downPayment || deal.downPayment || '0');
      const tradeInValue = parseFloat(req.body.tradeInEstimatedValue || deal.tradeInEstimatedValue || '0');
      const loanTerm = parseInt(req.body.loanTerm || deal.loanTerm);

      const totalLoanAmount = vehiclePrice - downPayment - tradeInValue;
      const totalPayment = monthlyPayment * loanTerm;
      const totalInterest = totalPayment - totalLoanAmount;
      const totalCost = totalPayment;

      const estimatedTaxes = vehiclePrice * 0.07;
      const estimatedFees = 500;
      const totalDueAtSigning = downPayment + estimatedTaxes + estimatedFees;

      // Validate request body
      const validatedData = updateDealSchema.parse({
        ...req.body,
        monthlyPayment: monthlyPayment.toString(),
        totalLoanAmount: totalLoanAmount.toString(),
        totalInterest: totalInterest.toString(),
        totalCost: totalCost.toString(),
        estimatedTaxes: estimatedTaxes.toString(),
        estimatedFees: estimatedFees.toString(),
        totalDueAtSigning: totalDueAtSigning.toString(),
        updatedAt: new Date(),
      });

      const [updatedDeal] = await db
        .update(deals)
        .set(validatedData)
        .where(eq(deals.id, id))
        .returning();

      // Fetch the complete deal with vehicle and dealer info
      const completeDeal = await db
        .select({
          deal: deals,
          vehicle: vehicles,
          dealer: dealers,
        })
        .from(deals)
        .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
        .leftJoin(dealers, eq(deals.dealerId, dealers.id))
        .where(eq(deals.id, updatedDeal.id))
        .limit(1);

      res.json(completeDeal[0]);
    } catch (error: any) {
      console.error("Error updating deal:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update deal" });
    }
  });

  // Delete a deal
  router.delete("/api/deals/:id", async (req, res) => {
    try {
      const userId = req.session.userId;
      const sessionId = getSessionId(req);
      const { id } = req.params;

      // Verify ownership
      const existing = await db
        .select()
        .from(deals)
        .where(eq(deals.id, id))
        .limit(1);

      if (!existing.length) {
        return res.status(404).json({ error: "Deal not found" });
      }

      const deal = existing[0];
      if (userId && deal.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      if (!userId && deal.sessionId !== sessionId) {
        return res.status(403).json({ error: "Access denied" });
      }

      await db.delete(deals).where(eq(deals.id, id));

      res.json({ message: "Deal deleted successfully" });
    } catch (error) {
      console.error("Error deleting deal:", error);
      res.status(500).json({ error: "Failed to delete deal" });
    }
  });

  // Submit a deal to dealer
  router.post("/api/deals/:id/submit", async (req, res) => {
    try {
      const userId = req.session.userId;
      const sessionId = getSessionId(req);
      const { id } = req.params;

      // Verify ownership
      const existing = await db
        .select()
        .from(deals)
        .where(eq(deals.id, id))
        .limit(1);

      if (!existing.length) {
        return res.status(404).json({ error: "Deal not found" });
      }

      const deal = existing[0];
      if (userId && deal.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      if (!userId && deal.sessionId !== sessionId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // For anonymous users, require contact information
      if (!userId && (!req.body.customerName || !req.body.customerEmail)) {
        return res.status(400).json({ error: "Contact information required for anonymous submissions" });
      }

      // Update deal status to submitted
      const updateData: any = {
        status: 'submitted' as const,
        submittedAt: new Date(),
        updatedAt: new Date(),
      };

      // Add customer contact info if provided (for anonymous users)
      if (req.body.customerName) updateData.customerName = req.body.customerName;
      if (req.body.customerEmail) updateData.customerEmail = req.body.customerEmail;
      if (req.body.customerPhone) updateData.customerPhone = req.body.customerPhone;

      const [updatedDeal] = await db
        .update(deals)
        .set(updateData)
        .where(eq(deals.id, id))
        .returning();

      // Create a lead for this deal submission
      const vehicle = await db
        .select()
        .from(vehicles)
        .where(eq(vehicles.id, deal.vehicleId))
        .limit(1);

      const vehicleInfo = vehicle[0];
      const leadMessage = `
Build My Deal Submission

Vehicle: ${vehicleInfo.year} ${vehicleInfo.make} ${vehicleInfo.model}
Price: $${Number(deal.vehiclePrice).toLocaleString()}
Down Payment: $${Number(deal.downPayment).toLocaleString()}
${deal.hasTradeIn ? `Trade-In: ${deal.tradeInYear} ${deal.tradeInMake} ${deal.tradeInModel} (Est. Value: $${Number(deal.tradeInEstimatedValue || 0).toLocaleString()})` : ''}
Loan Term: ${deal.loanTerm} months
Monthly Payment: $${Number(deal.monthlyPayment).toLocaleString()}
${deal.extendedWarranty ? 'Includes Extended Warranty' : ''}
${deal.gapInsurance ? 'Includes GAP Insurance' : ''}
${deal.maintenancePlan ? 'Includes Maintenance Plan' : ''}

Total Due at Signing: $${Number(deal.totalDueAtSigning || 0).toLocaleString()}
      `.trim();

      // Get customer name and email
      let customerName = deal.customerName || '';
      let customerEmail = deal.customerEmail || '';
      let customerPhone = deal.customerPhone || '';

      if (userId) {
        const user = await db
          .select()
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);

        if (user.length) {
          customerName = customerName || `${user[0].firstName || ''} ${user[0].lastName || ''}`.trim() || user[0].username || 'Unknown';
          customerEmail = customerEmail || user[0].email;
        }
      }

      await db.insert(leads).values({
        vehicleId: deal.vehicleId,
        dealerId: deal.dealerId,
        userId: userId || null,
        name: customerName,
        email: customerEmail,
        phone: customerPhone,
        message: leadMessage,
        leadType: 'build_my_deal',
        status: 'new',
        notes: JSON.stringify({ dealId: id }),
      });

      // Fetch the complete deal with vehicle and dealer info
      const completeDeal = await db
        .select({
          deal: deals,
          vehicle: vehicles,
          dealer: dealers,
        })
        .from(deals)
        .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
        .leftJoin(dealers, eq(deals.dealerId, dealers.id))
        .where(eq(deals.id, updatedDeal.id))
        .limit(1);

      res.json(completeDeal[0]);
    } catch (error) {
      console.error("Error submitting deal:", error);
      res.status(500).json({ error: "Failed to submit deal" });
    }
  });

  // Get deals for dealer (admin/dealer view)
  router.get("/api/dealer/deals", async (req, res) => {
    try {
      const userId = req.session.userId;
      
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Get user to check role and dealer ID
      const user = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!user.length) {
        return res.status(401).json({ error: "User not found" });
      }

      const { role, dealerId } = user[0];

      // Get status filter from query params
      const statusFilter = req.query.status as string | undefined;

      let dealerDeals;
      if (role === 'admin') {
        // Admin can see all deals
        const query = db
          .select({
            deal: deals,
            vehicle: vehicles,
            dealer: dealers,
            user: users,
          })
          .from(deals)
          .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
          .leftJoin(dealers, eq(deals.dealerId, dealers.id))
          .leftJoin(users, eq(deals.userId, users.id))
          .$dynamic();

        if (statusFilter) {
          dealerDeals = await query
            .where(eq(deals.status, statusFilter as any))
            .orderBy(desc(deals.submittedAt));
        } else {
          dealerDeals = await query.orderBy(desc(deals.createdAt));
        }
      } else if (role === 'dealer_user' && dealerId) {
        // Dealer can see only their deals
        const query = db
          .select({
            deal: deals,
            vehicle: vehicles,
            dealer: dealers,
            user: users,
          })
          .from(deals)
          .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
          .leftJoin(dealers, eq(deals.dealerId, dealers.id))
          .leftJoin(users, eq(deals.userId, users.id))
          .$dynamic();

        if (statusFilter) {
          dealerDeals = await query
            .where(and(
              eq(deals.dealerId, dealerId),
              eq(deals.status, statusFilter as any)
            ))
            .orderBy(desc(deals.submittedAt));
        } else {
          dealerDeals = await query
            .where(eq(deals.dealerId, dealerId))
            .orderBy(desc(deals.createdAt));
        }
      } else {
        return res.status(403).json({ error: "Access denied" });
      }

      res.json(dealerDeals);
    } catch (error) {
      console.error("Error fetching dealer deals:", error);
      res.status(500).json({ error: "Failed to fetch dealer deals" });
    }
  });

  // Update deal status (dealer action)
  router.patch("/api/dealer/deals/:id/status", async (req, res) => {
    try {
      const userId = req.session.userId;
      
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Get user to check role and dealer ID
      const user = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!user.length) {
        return res.status(401).json({ error: "User not found" });
      }

      const { role, dealerId } = user[0];
      const { id } = req.params;
      const { status, dealerNotes, dealerCounterOffer } = req.body;

      if (!status) {
        return res.status(400).json({ error: "Status is required" });
      }

      // Verify this deal belongs to the dealer
      const existing = await db
        .select()
        .from(deals)
        .where(eq(deals.id, id))
        .limit(1);

      if (!existing.length) {
        return res.status(404).json({ error: "Deal not found" });
      }

      const deal = existing[0];

      // Check authorization
      if (role !== 'admin' && deal.dealerId !== dealerId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Update deal with new status
      const updateData: any = {
        status,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      };

      if (dealerNotes !== undefined) {
        updateData.dealerNotes = dealerNotes;
      }

      if (dealerCounterOffer !== undefined) {
        updateData.dealerCounterOffer = dealerCounterOffer;
      }

      const [updatedDeal] = await db
        .update(deals)
        .set(updateData)
        .where(eq(deals.id, id))
        .returning();

      // Fetch the complete deal with vehicle and dealer info
      const completeDeal = await db
        .select({
          deal: deals,
          vehicle: vehicles,
          dealer: dealers,
          user: users,
        })
        .from(deals)
        .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
        .leftJoin(dealers, eq(deals.dealerId, dealers.id))
        .leftJoin(users, eq(deals.userId, users.id))
        .where(eq(deals.id, updatedDeal.id))
        .limit(1);

      res.json(completeDeal[0]);
    } catch (error) {
      console.error("Error updating deal status:", error);
      res.status(500).json({ error: "Failed to update deal status" });
    }
  });

  // Get single deal for dealer (with full details)
  router.get("/api/dealer/deals/:id", async (req, res) => {
    try {
      const userId = req.session.userId;
      
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Get user to check role and dealer ID
      const user = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!user.length) {
        return res.status(401).json({ error: "User not found" });
      }

      const { role, dealerId } = user[0];
      const { id } = req.params;

      // Fetch the deal
      const dealResult = await db
        .select({
          deal: deals,
          vehicle: vehicles,
          dealer: dealers,
          user: users,
        })
        .from(deals)
        .leftJoin(vehicles, eq(deals.vehicleId, vehicles.id))
        .leftJoin(dealers, eq(deals.dealerId, dealers.id))
        .leftJoin(users, eq(deals.userId, users.id))
        .where(eq(deals.id, id))
        .limit(1);

      if (!dealResult.length) {
        return res.status(404).json({ error: "Deal not found" });
      }

      const deal = dealResult[0].deal;

      // Check authorization
      if (role !== 'admin' && deal.dealerId !== dealerId) {
        return res.status(403).json({ error: "Access denied" });
      }

      res.json(dealResult[0]);
    } catch (error) {
      console.error("Error fetching dealer deal:", error);
      res.status(500).json({ error: "Failed to fetch deal" });
    }
  });
}
