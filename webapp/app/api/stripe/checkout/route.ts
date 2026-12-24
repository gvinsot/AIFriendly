import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, PRICE_ID } from "@/lib/stripe";
import { getBaseUrl } from "@/lib/base-url";
import { readJsonObject } from "@/lib/api-auth";
import { sanitizeAttribution } from "@/lib/attribution";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const stripe = getStripe();
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { stripeCustomerId: true, email: true, name: true },
  });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Re-use existing Stripe customer or create one
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email ?? undefined,
      name: user.name ?? undefined,
      metadata: { userId: session.user.id },
    });
    customerId = customer.id;
    await prisma.user.update({
      where: { id: session.user.id },
      data: { stripeCustomerId: customerId },
    });
  }

  const baseUrl = await getBaseUrl();

  // Source de la visite, validée ici ; un corps absent ou invalide donne {}.
  const metadata = sanitizeAttribution((await readJsonObject(req))?.attribution);

  const checkoutSession = await stripe.checkout.sessions.create({
    customer: customerId,
    line_items: [{ price: PRICE_ID, quantity: 1 }],
    mode: "subscription",
    metadata,
    subscription_data: { metadata },
    success_url: `${baseUrl}/dashboard/subscribe?success=true&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/dashboard/subscribe?canceled=true`,
  });

  return NextResponse.json({ url: checkoutSession.url });
}
