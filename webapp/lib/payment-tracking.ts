import type Stripe from "stripe";
import { PRODUCTION_DOMAIN, UMAMI_URL, UMAMI_WEBSITE_ID } from "./analytics";
import { sanitizeAttribution } from "./attribution";

const TIMEOUT_MS = 3000;
// Umami ignore en silence (HTTP 200) les User-Agent reconnus comme des robots,
// dont celui de Node et tout nom contenant "server" ou "bot".
const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AIFriendly/1.0";

interface PaymentDb {
  trackedPayment: {
    create(args: { data: { checkoutSessionId: string } }): Promise<unknown>;
  };
}

type PaidSession = Pick<Stripe.Checkout.Session, "id" | "payment_status" | "metadata">;

/**
 * Compte un paiement dans Umami, une seule fois par session Checkout.
 *
 * La ligne TrackedPayment est créée avant l'envoi : la contrainte d'unicité
 * départage aussi deux webhooks simultanés. Un envoi raté n'est donc pas rejoué,
 * on préfère un paiement manquant dans les stats à un doublon.
 * Ne lève jamais d'erreur : la mesure ne doit pas faire échouer le webhook.
 */
export async function trackPayment(
  db: PaymentDb,
  session: PaidSession,
  baseUrl: string
): Promise<void> {
  try {
    if (session.payment_status !== "paid") return;
    if (new URL(baseUrl).hostname !== PRODUCTION_DOMAIN) return;

    try {
      await db.trackedPayment.create({ data: { checkoutSessionId: session.id } });
    } catch (err) {
      if ((err as { code?: string })?.code === "P2002") return; // déjà compté
      throw err;
    }

    const res = await fetch(`${UMAMI_URL}/api/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify({
        type: "event",
        payload: {
          website: UMAMI_WEBSITE_ID,
          hostname: PRODUCTION_DOMAIN,
          url: "/dashboard/subscribe",
          name: "paiement",
          data: sanitizeAttribution(session.metadata),
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await res.text();
    if (!res.ok || body.includes("beep")) {
      console.error(`[Umami] paiement refusé (HTTP ${res.status}) — ${session.id}`);
    }
  } catch (err) {
    console.error(`[Umami] paiement non envoyé — ${session.id}:`, err);
  }
}
