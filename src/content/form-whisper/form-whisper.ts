import { describeField, isDisclosureField } from "../fields";
import { shirtFor } from "../miners/shirts";
import type { DisclosureKind } from "../../shared/types";

// What this kind of data *can* enable. Always "can": the extension sees which
// trackers are on the page, not whether they receive what is typed here.
const KIND_NOTES: Record<DisclosureKind, string> = {
  email: "Your email can link your visits across many websites.",
  name: "Your name can tie your browsing to your real identity.",
  phone: "Your phone number can link your accounts across apps and websites.",
  address: "Your address can reveal where you live.",
  birthday: "Your birthday can help identify you and reveal your age.",
  password: "Your password can give access to your account if it leaks.",
  payment: "Your card details can reveal what you buy and where.",
  identifier: "An ID number can identify you uniquely and permanently.",
  gender: "Your gender can be used to target ads at you.",
  preferences: "Your interests can be used to target ads at you.",
  "account-link": "Linking accounts can let companies combine your data.",
  other: "Even this field can be linked to your profile.",
};

const MAX_NAMES = 3;
const NOTE_BACKGROUND = "#173445";
/** WCAG 2.1 minimum contrast for graphical objects (1.4.11). */
const MIN_DOT_CONTRAST = 3;

/** WCAG relative luminance of a #rrggbb colour, or null for any other notation. */
function luminance(color: string): number | null {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return null;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(match[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastWithNote(color: string): number | null {
  const fg = luminance(color);
  const bg = luminance(NOTE_BACKGROUND);
  if (fg === null || bg === null) return null;
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

/**
 * The organisation's colour for its dot: the shirt colour, unless that is too
 * dark on the note, then the first hem stripe or the badge, whichever shows.
 */
function dotColor(organization: string): string {
  const shirt = shirtFor(organization);
  const candidates = [shirt.body, shirt.stripes?.[0], shirt.badge]
    .filter((c): c is string => c !== undefined);
  // Colours we cannot measure (the hsl() fallback shirts) are mid-tone and kept.
  return candidates.find((c) => (contrastWithNote(c) ?? MIN_DOT_CONTRAST) >= MIN_DOT_CONTRAST)
    ?? shirt.badge;
}

export class FormWhisper {
  private enabled = false;
  private count = 0;
  private organizations: string[] = [];
  private field: HTMLInputElement | null = null;
  private kind: DisclosureKind | null = null;
  /** Field whose note was closed with "OK"; stays quiet until focus moves on. */
  private dismissed: HTMLInputElement | null = null;
  private host: HTMLDivElement | null = null;
  private note: HTMLDivElement | null = null;
  private companies: HTMLDivElement | null = null;
  private explanation: HTMLDivElement | null = null;

  constructor() {
    document.addEventListener("focusin", (event) => {
      if (event.target !== this.host) this.focus(event.target);
    }, true);
    document.addEventListener("focusout", (event) => {
      if (this.host && event.relatedTarget === this.host) return;
      const host = this.host;
      if (host && event.target === host) {
        // Let the destination receive focus before removing the focused button.
        window.setTimeout(() => {
          if (this.host === host && document.activeElement !== host) this.focus(null);
        }, 0);
      } else {
        this.dismissField(event.target);
      }
    }, true);
    document.addEventListener("input", (event) => this.dismissField(event.target), true);
    window.addEventListener("scroll", () => this.position(), { capture: true, passive: true });
    window.addEventListener("resize", () => this.position());
  }

  /**
   * @param count total number of tracking organisations detected on the page
   * @param organizations their names, most prominent first (may be fewer than count)
   */
  update(enabled: boolean, count: number, organizations: readonly string[]): void {
    const justEnabled = enabled && !this.enabled;
    this.enabled = enabled;
    this.count = count;
    this.organizations = [...organizations];
    if (!enabled) {
      this.focus(null);
    } else if (justEnabled) {
      this.focus(document.activeElement);
    } else {
      this.render();
    }
  }

  private focus(target: EventTarget | null): void {
    this.field = null;
    this.kind = null;
    this.hide();
    if (target !== this.dismissed) this.dismissed = null;
    if (!this.enabled || !(target instanceof HTMLInputElement) || !isDisclosureField(target)) {
      return;
    }
    if (target === this.dismissed) return;
    // Classify using field metadata only. The input listener only dismisses the cue.
    const { kind } = describeField(target);
    this.field = target;
    this.kind = kind;
    this.render();
  }

  private dismissField(target: EventTarget | null): void {
    if (target !== this.field) return;
    this.field = null;
    this.hide();
  }

  private render(): void {
    if (!this.field || !this.kind || this.count === 0) {
      this.hide();
      return;
    }
    if (!this.note) {
      const host = document.createElement("div");
      host.id = "tracker-eye-form-whisper";
      Object.assign(host.style, {
        all: "initial", position: "fixed", zIndex: "2147483647", pointerEvents: "none",
      });

      const note = document.createElement("div");
      Object.assign(note.style, {
        boxSizing: "border-box", maxWidth: "min(300px, calc(100vw - 16px))",
        padding: "8px 12px", borderRadius: "8px", background: NOTE_BACKGROUND, color: "#fff",
        boxShadow: "0 2px 8px #0004", font: "14px/1.4 system-ui, sans-serif",
      });
      host.attachShadow({ mode: "open" }).append(note);

      const tracking = document.createElement("div");
      tracking.setAttribute("role", "status");
      const companies = document.createElement("div");
      Object.assign(companies.style, {
        display: "flex", flexWrap: "wrap", gap: "4px 10px", marginTop: "4px",
      });
      const explanation = document.createElement("div");
      Object.assign(explanation.style, { marginTop: "6px" });
      const ok = document.createElement("button");
      ok.type = "button";
      ok.textContent = "OK";
      Object.assign(ok.style, {
        display: "block", marginTop: "8px", marginLeft: "auto", padding: "2px 12px",
        cursor: "pointer", pointerEvents: "auto", font: "inherit", color: "#fff",
        background: "transparent", border: "1px solid #fff", borderRadius: "4px",
      });
      // Keep focus in the field on mouse click, so its focusout does not close the note first.
      ok.addEventListener("mousedown", (event) => event.preventDefault());
      ok.addEventListener("click", () => this.acknowledge());
      note.append(tracking, companies, explanation, ok);
      const skipLink = this.referralSkipLink(this.field);
      if (skipLink) {
        const explanation = document.createElement("div");
        explanation.textContent = "Your friend's email is optional.";
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Skip this field";
        Object.assign(button.style, {
          display: "block", marginTop: "8px", padding: "4px 8px", cursor: "pointer",
          pointerEvents: "auto", font: "inherit", color: "#173445", background: "#fff",
          border: "1px solid #fff", borderRadius: "4px",
        });
        button.addEventListener("click", () => skipLink.focus());
        note.prepend(explanation);
        ok.before(button);
        this.field.after(host);
      } else {
        document.documentElement.append(host);
      }
      this.host = host;
      this.note = tracking;
      this.companies = companies;
      this.explanation = explanation;
    }
    const companies = this.count === 1 ? "company" : "companies";
    const tracking = `${this.count} tracking ${companies} detected on this page.`;
    if (this.note.textContent !== tracking) this.note.textContent = tracking;
    this.renderCompanies();
    const explanation = KIND_NOTES[this.kind];
    if (this.explanation && this.explanation.textContent !== explanation) {
      this.explanation.textContent = explanation;
    }
    this.position();
  }

  /** Up to three detected organisations as colour dots, plus "+N more". */
  private renderCompanies(): void {
    if (!this.companies) return;
    const shown = this.organizations.slice(0, MAX_NAMES);
    const more = Math.max(0, this.count - shown.length);
    const key = `${shown.join("\n")}|${more}`;
    if (this.companies.dataset.key === key) return;
    this.companies.dataset.key = key;
    const items = shown.map((name) => {
      const item = document.createElement("span");
      Object.assign(item.style, { display: "inline-flex", alignItems: "center", gap: "5px" });
      const dot = document.createElement("span");
      Object.assign(dot.style, {
        width: "10px", height: "10px", borderRadius: "50%", flex: "none",
        background: dotColor(name), border: "1px solid #fffc",
      });
      item.append(dot, name);
      return item;
    });
    if (more > 0 && shown.length > 0) {
      const rest = document.createElement("span");
      rest.textContent = `+${more} more`;
      Object.assign(rest.style, { opacity: "0.8" });
      items.push(rest);
    }
    this.companies.replaceChildren(...items);
    this.companies.style.display = items.length > 0 ? "flex" : "none";
  }

  /** "OK": close the note and keep it closed for this field until focus moves on. */
  private acknowledge(): void {
    const field = this.field;
    this.dismissed = field;
    this.field = null;
    this.hide();
    // Keyboard users tabbed onto the button; send them back to the field.
    if (field && document.activeElement !== field) field.focus();
  }

  private referralSkipLink(field: HTMLInputElement): HTMLAnchorElement | null {
    if (location.hostname !== "localhost" || location.pathname !== "/connect.html"
      || field.id !== "referral_email" || field.required) return null;
    return field.form?.querySelector<HTMLAnchorElement>('a[href="done.html"]') ?? null;
  }

  private position(): void {
    if (!this.host || !this.field) return;
    const field = this.field.getBoundingClientRect();
    const note = this.host.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const gap = 8;
    const below = field.bottom + gap;
    this.host.style.left = `${Math.max(gap, Math.min(field.left, width - note.width - gap))}px`;
    this.host.style.top = `${below + note.height <= height - gap
      ? below
      : Math.max(gap, field.top - note.height - gap)}px`;
    this.host.style.visibility =
      field.bottom <= 0 || field.top >= height || field.right <= 0 || field.left >= width
        ? "hidden"
        : "visible";
  }

  private hide(): void {
    this.host?.remove();
    this.host = null;
    this.note = null;
    this.companies = null;
    this.explanation = null;
  }
}
