import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings } from "@/lib/db/schema";
import Stripe from "stripe";

let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { packageId, listingId } = body;

    const packages: Record<string, { name: string; price: number }> = {
      basic: { name: "Basic Listing", price: 2999 },
      featured: { name: "Featured Listing", price: 4999 },
      premium: { name: "Premium Listing", price: 7999 },
    };

    const selectedPackage = packages[packageId] || packages.basic;

    if (stripe) {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: selectedPackage.price,
        currency: "usd",
        metadata: {
          userId: session.user.id || "",
          listingId: listingId?.toString() || "",
          packageId
        }
      });

      return NextResponse.json({
        clientSecret: paymentIntent.client_secret,
        amount: selectedPackage.price,
        packageName: selectedPackage.name,
        listingId
      });
    }

    return NextResponse.json({
      clientSecret: `pi_mock_${Date.now()}_secret`,
      amount: selectedPackage.price,
      packageName: selectedPackage.name,
      listingId
    });
  } catch (error) {
    console.error("Create listing payment intent error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
