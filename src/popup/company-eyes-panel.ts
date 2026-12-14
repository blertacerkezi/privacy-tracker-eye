// Panel controls for the company eyes.
// -----------------------------------------------------------------------------
// The on/off switch sits beside Form Whisper, with the corner and size
// controls below Data miners. Settings use the company eyes' own storage key.
// The existing "Mock tracker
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

  const switchNodes = [
    row("Company Eyes", enabled),
    hint(
      "One small eye per tracking company, in its colours; bigger eyes got more requests. " +
        "Each eye opens wider the harder its company tracks (the mock slider sets all at once); they fly to " +
        "fields you fill in to read along. Hover an eye for the company.",
    ),
  ];
  const settingsNodes = [
    row("Company eyes corner", corner),
    hint("The screen corner where the company eyes rest."),
    row("Company eyes size", size, sizeVal),
    hint("How big the largest company eye is drawn."),
  ];

  const controls = document.querySelector(".controls") ?? document.body;
  const whisperHint = document.getElementById("formWhisper")?.closest("label")?.nextElementSibling;
  if (whisperHint?.parentElement === controls) {
    whisperHint.after(...switchNodes);
  } else {
    controls.prepend(...switchNodes);
  }

  const minersHint = document.getElementById("miners")?.closest("label")?.nextElementSibling;
  if (minersHint && minersHint.parentElement === controls) {
    minersHint.after(...settingsNodes);
  } else {
    controls.append(...settingsNodes);
  }
}

void install();
