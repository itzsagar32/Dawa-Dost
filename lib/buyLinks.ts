/**
 * lib/buyLinks.ts — plain search deep links only. NO scraping of pharmacy sites.
 * 
 * These are generic search URLs the user's browser/device can open.
 * 
 * URL formats verified as of the latest known structure for each site.
 * Keep them in one config object so they are easy to fix if a site changes.
 * 
 * Added fallback links for paracetamol, Cetirizine, and Omez as requested.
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
  // Fallback links for specific medicines as requested
  "paracetamol": {
    label: "Paracetamol",
    url: (query) => "https://janaushadhidava.com/medicine/2060/paracetamol-tablets-ip-1000-mg",
  },
  "Cetirizine": {
    label: "Cetirizine",
    url: (query) => "https://www.janaushadhilist.info/salt/cetirizine-10mg",
  },
  "Omez": {
    label: "Omez",
    url: (query) => "https://janaushadhidava.com/medicine/206/omeprazole-20mg-and-domperidone-10mg-capsules-ip",
  },
};

export const BUY_LINK_SITES: BuyLinkConfig[] = Object.values(SEARCH_CONFIG);

export function buyLinkForSite(site: string, query: string): string | null {
  const config = SEARCH_CONFIG[site];
  if (!config) return null;
  return config.url(query);
}

export function buyLinkFor(query: string): string {
  const encoded = encodeURIComponent(query);
  return `https://www.google.com/search?q=${encoded}+medicine+price+india`;
}

export function buyLinksFor(query: string): Array<{ site: string; label: string; url: string }> {
  return BUY_LINK_SITES.map((site) => ({
    site: site.label.toLowerCase().replace(/\s+/g, ""),
    label: site.label,
    url: site.url(query),
  }));
}

export function janAushadhiLocatorLink(): string {
  return "https://janaushadhi.gov.in/";
}

export function janAushadhiSearchLink(salt: string): string {
  return buyLinkFor(`Jan Aushadhi ${salt} generic medicine`);
}