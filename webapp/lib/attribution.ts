/**
 * Source d'acquisition d'une visite (utm, domaine référent, page d'entrée).
 *
 * Capturée à la première page vue, gardée dans sessionStorage — qui survit à
 * l'aller-retour OAuth dans le même onglet — puis jointe aux metadata Stripe.
 * `sanitizeAttribution` est la seule validation qui fait foi : elle est rejouée
 * côté serveur, le navigateur n'étant pas digne de confiance.
 */
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;

export type Attribution = Partial<
  Record<(typeof UTM_KEYS)[number] | "referrer_domain" | "landing_page", string>
>;

const STORAGE_KEY = "aif.attribution";
const MAX_UTM = 100;
const MAX_PATH = 200;

// Étapes de connexion ou de paiement : jamais une source d'acquisition.
const TRANSIT_HOSTS = [
  "accounts.google.com",
  "login.microsoftonline.com",
  "login.live.com",
  "account.live.com",
  "stripe.com",
];

// Pas de "@" : une adresse e-mail glissée dans un lien de campagne est rejetée.
const UTM_PATTERN = /^[\p{L}\p{N} ._~+|:/-]+$/u;
const PATH_PATTERN = /^\/[\w./:~-]*$/;
const DOMAIN_PATTERN = /^(?=.{1,253}$)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})*$/;

const isHostOrSubdomain = (host: string, parent: string) =>
  host === parent || host.endsWith(`.${parent}`);

export function sanitizeUtm(value: unknown): string | undefined {
  if (typeof value !== "string" || value.includes("@")) return undefined;
  const text = value.trim().slice(0, MAX_UTM).trim();
  return UTM_PATTERN.test(text) ? text : undefined;
}

/** Chemin seul, sans query ni fragment, avec les identifiants de site masqués. */
export function sanitizePath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const path = value
    .split(/[?#]/)[0]
    .replace(/^(\/dashboard\/sites\/)[^/]+/, "$1:id")
    .slice(0, MAX_PATH);
  return PATH_PATTERN.test(path) ? path : undefined;
}

function sanitizeDomain(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const domain = value.trim().toLowerCase();
  return DOMAIN_PATTERN.test(domain) ? domain : undefined;
}

/** Ne garde que les champs connus et valides ; ne lève jamais d'erreur. */
export function sanitizeAttribution(input: unknown): Attribution {
  if (!input || typeof input !== "object") return {};
  const raw = input as Record<string, unknown>;
  const result: Attribution = {};
  for (const key of UTM_KEYS) {
    const value = sanitizeUtm(raw[key]);
    if (value) result[key] = value;
  }
  const domain = sanitizeDomain(raw.referrer_domain);
  if (domain) result.referrer_domain = domain;
  const page = sanitizePath(raw.landing_page);
  if (page) result.landing_page = page;
  return result;
}

export function buildAttribution(href: string, referrer: string): Attribution {
  const url = new URL(href);
  const raw: Record<string, unknown> = { landing_page: url.pathname };
  for (const key of UTM_KEYS) raw[key] = url.searchParams.get(key);
  try {
    const host = new URL(referrer).hostname;
    if (host !== url.hostname && !TRANSIT_HOSTS.some((h) => isHostOrSubdomain(host, h))) {
      raw.referrer_domain = host;
    }
  } catch {
    // Accès direct ou référent illisible.
  }
  return sanitizeAttribution(raw);
}

/** Enregistre la source une seule fois par session : le retour OAuth ne l'écrase pas. */
export function captureAttribution(): void {
  try {
    if (sessionStorage.getItem(STORAGE_KEY)) return;
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(buildAttribution(window.location.href, document.referrer))
    );
  } catch {
    // Stockage bloqué : la source est perdue, le parcours continue.
  }
}

export function readAttribution(): Attribution {
  try {
    return sanitizeAttribution(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return {};
  }
}
