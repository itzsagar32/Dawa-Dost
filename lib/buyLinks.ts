/**
 * lib/buyLinks.ts — plain search deep links only. NO scraping of pharmacy sites.
 * These are generic search URLs the user's browser/device can open.
 *
 * URL formats verified as of the latest known structure for each site.
 * Keep them in one config object so they are easy to fix if a site changes.
 */

export interface BuyLinkConfig {
  label: string;
  url: (query: string) => string;
}

const SEARCH_CONFIG: Record<string, BuyLinkConfig> = {
  "1mg": {
    label: "1mg",
    url: (query) => `https://www.1mg.com/search/all?name=${encodeURIComponent(query)}`,
  },
  PharmEasy: {
    label: "PharmEasy",
    url: (query) => `https://pharmeasy.in/search/all?name=${encodeURIComponent(query)}`,
  },
  "Apollo Pharmacy": {
    label: "Apollo Pharmacy",
    url: (query) => `https://www.apollopharmacy.in/search-medicines/${encodeURIComponent(query)}`,
  },
  Netmeds: {
    label: "Netmeds",
    url: (query) => `https://www.netmeds.com/kiosk/search/${encodeURIComponent(query)}`,
  },
};

export const BUY_LINK_SITES: BuyLinkConfig[] = Object.values(SEARCH_CONFIG);

/**
 * Generate a search deep link for a specific site.
 */
export function buyLinkForSite(site: string, query: string): string | null {
  const config = SEARCH_CONFIG[site];
  if (!config) return null;
  return config.url(query);
}

/**
 * Generic Google search fallback.
 */
export function buyLinkFor(query: string): string {
  const encoded = encodeURIComponent(query);
  return `https://www.google.com/search?q=${encoded}+medicine+price+india`;
}

/**
 * Generate search links for all supported sites for a medicine name.
 */
export function buyLinksFor(query: string): Array<{ site: string; label: string; url: string }> {
  return BUY_LINK_SITES.map((site) => ({
    site: site.label.toLowerCase().replace(/\s+/g, ""),
    label: site.label,
    url: site.url(query),
  }));
}

/**
 * Official Jan Aushadhi store locator (find nearest kendra).
 */
export function janAushadhiLocatorLink(): string {
  return "https://janaushadhi.gov.in/";
}

export function janAushadhiSearchLink(salt: string): string {
  return buyLinkFor(`Jan Aushadhi ${salt} generic medicine`);
}
