import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import Stripe from "stripe";

let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
}

export async function GET() {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const subscription = {
      id: null,
      status: "none",
      plan: null,
      planName: null,
      price: 0,
      interval: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    };

    return NextResponse.json({ subscription });
  } catch (error) {
    console.error("Get subscription error:", error);
    return NextResponse.json({ subscription: null });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!stripe) {
    return NextResponse.json({ error: "Payment system not configured" }, { status: 503 });
  }

  try {
    const body = await request.json();
    const { action, priceId, subscriptionId } = body;

    if (action === "create") {
      if (!priceId) {
        return NextResponse.json({ error: "priceId required" }, { status: 400 });
      }

      const checkoutSession = {
        id: "cs_" + Date.now(),
        url: "https://checkout.stripe.com/pay/...",
      };

      return NextResponse.json({ session: checkoutSession });
    }

    if (action === "cancel") {
      if (!subscriptionId) {
        return NextResponse.json({ error: "subscriptionId required" }, { status: 400 });
      }
      return NextResponse.json({ success: true, subscriptionId, cancelAtPeriodEnd: true });
    }

    if (action === "resume") {
      if (!subscriptionId) {
        return NextResponse.json({ error: "subscriptionId required" }, { status: 400 });
      }
      return NextResponse.json({ success: true, subscriptionId, cancelAtPeriodEnd: false });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Subscription action error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
