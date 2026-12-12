// Settings for the company eyes.
// -----------------------------------------------------------------------------
// These live under their OWN storage key, separate from the extension's main
// `config`, so this idea never touches the shared Config type, the background
// script or the existing popup controller. The panel controls (see
// src/popup/company-eyes-panel.ts) write here; the content script listens.
//
// The tracking intensity, including the panel's "Mock tracker intensity"
// slider, is not stored here: it arrives with every intensity update.

export type CompanyEyesCorner = "top-right" | "top-left" | "bottom-right" | "bottom-left";

export interface CompanyEyesSettings {
  /** One small eye per tracking company, in that company's colours. */
  enabled: boolean;
  /** Screen corner the eyes rest in when they are not reading a field. */
  corner: CompanyEyesCorner;
  /** Height in CSS px of the biggest eye; smaller trackers get smaller eyes. */
  size: number;
}

export const COMPANY_EYES_KEY = "companyEyes";

export const DEFAULT_COMPANY_EYES: CompanyEyesSettings = {
  enabled: true,
  corner: "bottom-left",
  size: 60,
};

export async function loadCompanyEyes(): Promise<CompanyEyesSettings> {
  try {
    const stored = await browser.storage.local.get(COMPANY_EYES_KEY);
    return {
      ...DEFAULT_COMPANY_EYES,
      ...(stored[COMPANY_EYES_KEY] as Partial<CompanyEyesSettings> | undefined),
    };
  } catch {
    return { ...DEFAULT_COMPANY_EYES };
  }
}

export async function saveCompanyEyes(patch: Partial<CompanyEyesSettings>): Promise<void> {
  const current = await loadCompanyEyes();
  await browser.storage.local.set({ [COMPANY_EYES_KEY]: { ...current, ...patch } });
}

/** Calls back with the full settings whenever one changes. */
export function watchCompanyEyes(callback: (settings: CompanyEyesSettings) => void): void {
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !(COMPANY_EYES_KEY in changes)) return;
    const next = changes[COMPANY_EYES_KEY].newValue as Partial<CompanyEyesSettings> | undefined;
    callback({ ...DEFAULT_COMPANY_EYES, ...next });
  });
}
