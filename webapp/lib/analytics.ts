import { sanitizePath, sanitizeUtm, UTM_KEYS } from "./attribution";

export const UMAMI_URL = "https://stats.methodinfo.fr";
export const UMAMI_WEBSITE_ID = "063592ae-a343-451c-bba0-29573870e642";
/** Seul domaine mesuré : la QA et le développement local n'envoient rien. */
export const PRODUCTION_DOMAIN = "aifriendly.eu";

export type BrowserEvent =
  | "analyse_lancee"
  | "analyse_reussie"
  | "clic_abonnement"
  | "checkout_ouvert";

type UmamiPayload = Record<string, unknown>;

declare global {
  interface Window {
    umami?: { track: (name: string) => unknown };
    aifBeforeSend?: (type: string, payload: UmamiPayload) => UmamiPayload | null;
  }
}

/** Envoie un événement sans jamais bloquer ni faire échouer l'action en cours. */
export function trackEvent(name: BrowserEvent): void {
  try {
    void Promise.resolve(window.umami?.track(name)).catch(() => {});
  } catch {
    // Umami bloqué ou en panne.
  }
}

/** Les liens partagés contiennent l'URL analysée (?url=) : seuls les utm sont gardés. */
function cleanUrl(value: string, base: string): string {
  const url = new URL(value, base);
  // Référent externe : le domaine suffit.
  if (url.origin !== new URL(base).origin) return `${url.origin}/`;
  const query = new URLSearchParams();
  for (const key of UTM_KEYS) {
    const utm = sanitizeUtm(url.searchParams.get(key));
    if (utm) query.set(key, utm);
  }
  const search = query.toString();
  return (sanitizePath(url.pathname) ?? "/") + (search ? `?${search}` : "");
}

/** Appelé par Umami avant chaque envoi ; null annule l'envoi. */
export function cleanUmamiPayload(payload: UmamiPayload, base: string): UmamiPayload | null {
  try {
    return {
      ...payload,
      url: cleanUrl(String(payload.url ?? "/"), base),
      referrer: payload.referrer ? cleanUrl(String(payload.referrer), base) : "",
    };
  } catch {
    return null;
  }
}
