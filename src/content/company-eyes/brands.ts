// Company colours for the company eyes.
// -----------------------------------------------------------------------------
// A copy of the palette in src/content/miners/shirts.ts (duplicated on purpose,
// so this idea does not depend on the miners' files). As there, no logos are
// drawn: a company's colours are enough to tell the eyes apart, and the name
// appears on hover. Companies without an entry get a stable colour derived
// from their name.

export interface Brand {
  /** The company's main colour. */
  main: string;
  /** Its brand colours in order (one entry if it has a single colour). */
  colors: readonly string[];
}

/** Keyed by the organisation names used in src/data/trackers.ts. */
const BRANDS: Record<string, Brand> = {
  Google: { main: "#4285F4", colors: ["#4285F4", "#EA4335", "#FBBC05", "#34A853"] },
  Amazon: { main: "#FF9900", colors: ["#FF9900", "#232F3E"] },
  Meta: { main: "#0866FF", colors: ["#0866FF"] },
  Microsoft: { main: "#00A4EF", colors: ["#F25022", "#7FBA00", "#00A4EF", "#FFB900"] },
  X: { main: "#111111", colors: ["#111111"] },
  TikTok: { main: "#FE2C55", colors: ["#25F4EE", "#111111", "#FE2C55"] },
  Adobe: { main: "#FA0F00", colors: ["#FA0F00"] },
  Oracle: { main: "#C74634", colors: ["#C74634"] },
  Yandex: { main: "#FC3F1D", colors: ["#FC3F1D"] },
  Yahoo: { main: "#6001D2", colors: ["#6001D2"] },
  Pinterest: { main: "#E60023", colors: ["#E60023"] },
  Reddit: { main: "#FF4500", colors: ["#FF4500"] },
  Snap: { main: "#FFFC00", colors: ["#FFFC00"] },
  VK: { main: "#0077FF", colors: ["#0077FF"] },
  Criteo: { main: "#FE5000", colors: ["#FE5000"] },
  Taboola: { main: "#0056D6", colors: ["#0056D6"] },
  Outbrain: { main: "#EE6513", colors: ["#EE6513"] },
  Hotjar: { main: "#FF3C00", colors: ["#FF3C00"] },
  Cloudflare: { main: "#F38020", colors: ["#F38020"] },
  Stripe: { main: "#635BFF", colors: ["#635BFF"] },
  Zendesk: { main: "#03363D", colors: ["#03363D"] },
  Intercom: { main: "#286EFA", colors: ["#286EFA"] },
  Quantcast: { main: "#1B1B1B", colors: ["#1B1B1B"] },
  Comscore: { main: "#F26522", colors: ["#F26522"] },
};

function hueOf(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h % 360;
}

export function brandFor(organization: string): Brand {
  const known = BRANDS[organization];
  if (known) return known;
  const main = `hsl(${hueOf(organization)}, 60%, 45%)`;
  return { main, colors: [main] };
}
