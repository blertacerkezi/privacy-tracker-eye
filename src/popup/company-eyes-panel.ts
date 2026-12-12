// Panel controls for the company eyes.
// -----------------------------------------------------------------------------
// A separate popup script, so popup.ts stays untouched: it adds the on/off
// switch, a corner picker and a size slider right below the "Data miners"
// switch (or at the end of the controls if that switch is not found), and saves
// them under the company eyes' own storage key. The existing "Mock tracker
// intensity" slider drives the company eyes as well; nothing extra is needed.

import {
  loadCompanyEyes,
  saveCompanyEyes,
  type CompanyEyesCorner,
} from "../content/company-eyes/settings";

function row(title: string, control: HTMLElement, extra?: HTMLElement): HTMLLabelElement {
  const label = document.createElement("label");
  label.className = "row";
  const span = document.createElement("span");
  span.textContent = title;
  if (extra) span.append(" ", extra);
  label.append(span, control);
  return label;
}

function hint(text: string): HTMLElement {
  const small = document.createElement("small");
  small.className = "hint";
  small.textContent = text;
  return small;
}

async function install(): Promise<void> {
  const settings = await loadCompanyEyes();

  const enabled = document.createElement("input");
  enabled.type = "checkbox";
  enabled.id = "companyEyes";
  enabled.checked = settings.enabled;
  enabled.addEventListener("change", () => void saveCompanyEyes({ enabled: enabled.checked }));

  const corner = document.createElement("select");
  corner.id = "companyEyesCorner";
  for (const c of ["top-right", "top-left", "bottom-right", "bottom-left"]) {
    const option = document.createElement("option");
    option.value = c;
    option.textContent = c;
    corner.append(option);
  }
  corner.value = settings.corner;
  corner.addEventListener(
    "change",
    () => void saveCompanyEyes({ corner: corner.value as CompanyEyesCorner }),
  );

  const size = document.createElement("input");
  size.type = "range";
  size.id = "companyEyesSize";
  size.min = "24";
  size.max = "80";
  size.step = "2";
  size.value = String(settings.size);
  const sizeVal = document.createElement("em");
  sizeVal.textContent = `${settings.size}px`;
  size.addEventListener("input", () => (sizeVal.textContent = `${size.value}px`));
  size.addEventListener("change", () => void saveCompanyEyes({ size: Number(size.value) }));

  const nodes: HTMLElement[] = [
    row("Company eyes", enabled),
    hint(
      "One small eye per tracking company, in its colours; bigger eyes got more requests. " +
        "Each eye opens wider the harder its company tracks (the mock slider sets all at once); they fly to " +
        "fields you fill in to read along. Hover an eye for the company.",
    ),
    row("Company eyes corner", corner),
    hint("The screen corner where the company eyes rest."),
    row("Company eyes size", size, sizeVal),
    hint("How big the largest company eye is drawn."),
  ];

  const controls = document.querySelector(".controls") ?? document.body;
  const minersHint = document.getElementById("miners")?.closest("label")?.nextElementSibling;
  if (minersHint && minersHint.parentElement === controls) {
    minersHint.after(...nodes);
  } else {
    controls.append(...nodes);
  }
}

void install();
