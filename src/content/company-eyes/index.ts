// Entry point for the company eyes (its own content-script bundle, so it runs
// beside the Tracker Eye and the miners without changing their code).

import { CompanyEyes } from "./company-eyes";
import { onCompanies } from "./feed";
import { loadCompanyEyes, watchCompanyEyes } from "./settings";

function start(): void {
  const eyes = new CompanyEyes();
  onCompanies((report) => eyes.update(report));
  void loadCompanyEyes().then((s) => eyes.setSettings(s));
  watchCompanyEyes((s) => eyes.setSettings(s));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
