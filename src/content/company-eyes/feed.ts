// Which tracking companies are on this page — read-only, from the extension.
// -----------------------------------------------------------------------------
// The background already pushes an "intensity-update" to every content script
// in the tab whenever its signals change. We listen to the same message (the
// existing content script keeps receiving it too) and, on each one, ask the
// background for the full snapshot, which lists EVERY detected organisation
// with its category and request count. The push alone only names the top five.
//
// HONESTY: nothing here is invented. If the snapshot cannot be matched to this
// page, we fall back to the top five from the push and report how many more
// companies were detected without naming them.
//
// PRIVACY: this only reads what the background already computed from network
// requests. It never reads form values and sends nothing anywhere.

import type { Message } from "../../shared/messages";
import { SCORING } from "../../shared/scoring-config";
import type { IntensityResult, TabSignals, TrackerCategory } from "../../shared/types";

export interface Company {
  name: string;
  category: TrackerCategory;
  /** Tracker requests this company received from this page (0 = unknown). */
  requests: number;
  /** Distinct tracker domains of this company the page contacted (0 = unknown). */
  domains: number;
  /** Of those domains, how many set a third-party cookie (0 = unknown). */
  cookies: number;
  /**
   * How hard THIS company tracks on this page, in [0,1] (see companyScore), or
   * null when only its name is known (fallback without the full snapshot).
   */
  score: number | null;
}

export interface CompanyReport {
  /** Detected companies, most requests first. */
  companies: Company[];
  /** Companies detected but not named in `companies` (only in the fallback). */
  unnamed: number;
  /**
   * Tracking intensity of this page in [0,1]: the measured score, or the
   * panel's "Mock tracker intensity" value when that is switched on.
   */
  intensity: number;
  /** True while the panel's "Mock tracker intensity" slider is switched on. */
  mock: boolean;
}

type Listener = (report: CompanyReport) => void;

const listeners: Listener[] = [];
let latest: CompanyReport = { companies: [], unnamed: 0, intensity: 0, mock: false };
let intensity = 0;
let mock = false;
let pending = false;
let lastPush: IntensityResult | null = null;

export function onCompanies(listener: Listener): void {
  listeners.push(listener);
  listener(latest);
}

function emit(report: CompanyReport): void {
  const same =
    Math.abs(report.intensity - latest.intensity) < 0.005 &&
    report.mock === latest.mock &&
    report.unnamed === latest.unnamed &&
    report.companies.length === latest.companies.length &&
    report.companies.every(
      (c, i) =>
        c.name === latest.companies[i].name &&
        c.requests === latest.companies[i].requests &&
        c.domains === latest.companies[i].domains &&
        c.cookies === latest.companies[i].cookies,
    );
  latest = report;
  if (!same) for (const l of listeners) l(report);
}

/** Does the background's snapshot belong to the page this script runs in? */
function snapshotMatchesPage(signals: TabSignals, push: IntensityResult): boolean {
  const host = location.hostname;
  const domain = signals.pageDomain;
  const domainOk = domain === "" || host === domain || host.endsWith(`.${domain}`);
  return domainOk && push.topOrganizations.every((org) => org in signals.organizations);
}

/**
 * One company's own tracking score in [0,1], from what was detected for it on
 * this page only:
 *   - its tracker requests, weighted by how invasive its category is (the same
 *     category weights the page score uses: advertising 1.0 … tag manager 0.35),
 *   - every tracker domain beyond its first (more domains = wider reach),
 *   - every one of its domains that set a third-party cookie.
 * These add up and pass through the same kind of saturating curve as the page
 * score: the first requests count most, later ones add less and less.
 * Roughly: 1 ad request ≈ 12 %, 8 ≈ 63 %, 16 ≈ 86 %.
 */
const COMPANY_SCORE = {
  requestsPerUnit: 8,
  extraDomainsPerUnit: 3,
  cookiesPerUnit: 2,
};

function companyScore(category: TrackerCategory, requests: number, domains: number, cookies: number): number {
  const load =
    (requests * SCORING.categoryWeight[category]) / COMPANY_SCORE.requestsPerUnit +
    Math.max(0, domains - 1) / COMPANY_SCORE.extraDomainsPerUnit +
    cookies / COMPANY_SCORE.cookiesPerUnit;
  return 1 - Math.exp(-load);
}

function fromSnapshot(signals: TabSignals): CompanyReport {
  const domainsOf: Record<string, number> = {};
  const cookiesOf: Record<string, number> = {};
  for (const [domain, hit] of Object.entries(signals.trackerDomains)) {
    domainsOf[hit.organization] = (domainsOf[hit.organization] ?? 0) + 1;
    if (domain in signals.thirdPartyCookieDomains) {
      cookiesOf[hit.organization] = (cookiesOf[hit.organization] ?? 0) + 1;
    }
  }
  const companies = Object.entries(signals.organizations)
    .map(([name, category]) => {
      const requests = signals.organizationRequests[name] ?? 0;
      const domains = domainsOf[name] ?? 0;
      const cookies = cookiesOf[name] ?? 0;
      return { name, category, requests, domains, cookies, score: companyScore(category, requests, domains, cookies) };
    })
    .sort((a, b) => b.requests - a.requests || a.name.localeCompare(b.name));
  return { companies, unnamed: 0, intensity, mock };
}

function fromPush(push: IntensityResult): CompanyReport {
  const companies = push.topOrganizations.map((name) => ({
    name,
    category: "unknown" as TrackerCategory,
    requests: 0,
    domains: 0,
    cookies: 0,
    score: null,
  }));
  return {
    companies,
    unnamed: Math.max(0, push.counts.organizations - companies.length),
    intensity,
    mock,
  };
}

async function refresh(): Promise<void> {
  const push = lastPush;
  if (!push) return;
  // The background answers for the active tab, so only ask while we are it.
  if (document.visibilityState === "visible") {
    try {
      const snap = (await browser.runtime.sendMessage({
        type: "get-snapshot",
      } satisfies Message)) as Message | undefined;
      if (snap?.type === "snapshot" && snap.signals && snapshotMatchesPage(snap.signals, push)) {
        emit(fromSnapshot(snap.signals));
        return;
      }
    } catch {
      /* background busy or restarting — use the push below */
    }
  }
  emit(fromPush(push));
}

browser.runtime.onMessage.addListener((message: Message) => {
  if (message.type !== "intensity-update") return;
  lastPush = message.result;
  const override = message.config.intensityOverride;
  intensity = override !== null ? override : message.result.intensity;
  mock = override !== null;
  // Coalesce bursts of pushes into one snapshot request.
  if (pending) return;
  pending = true;
  setTimeout(() => {
    pending = false;
    void refresh();
  }, 250);
});

document.addEventListener("visibilitychange", () => void refresh());

/** Friendly words for the hover labels. */
export const CATEGORY_WORDS: Record<TrackerCategory, string> = {
  advertising: "advertising",
  analytics: "analytics",
  social: "social media",
  fingerprinting: "fingerprinting",
  cryptomining: "cryptomining",
  content: "content / CDN",
  essential: "tag manager",
  unknown: "tracker",
};
