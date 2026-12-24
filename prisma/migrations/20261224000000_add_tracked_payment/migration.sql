-- Paiements déjà comptés dans Umami : un webhook Stripe rejoué ne compte pas deux fois.
CREATE TABLE "TrackedPayment" (
    "checkoutSessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrackedPayment_pkey" PRIMARY KEY ("checkoutSessionId")
);
