import { describeField, isDisclosureField } from "../fields";

export class FormWhisper {
  private enabled = false;
  private count = 0;
  private field: HTMLInputElement | null = null;
  private host: HTMLDivElement | null = null;
  private note: HTMLDivElement | null = null;
  private timer = 0;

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

  update(enabled: boolean, count: number): void {
    const justEnabled = enabled && !this.enabled;
    this.enabled = enabled;
    this.count = count;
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
    this.hide();
    if (!this.enabled || !(target instanceof HTMLInputElement) || !isDisclosureField(target)) {
      return;
    }
    // Classify using field metadata only. The input listener only dismisses the cue.
    const { kind } = describeField(target);
    if (kind === "other" || kind === "preferences" || kind === "account-link") return;
    this.field = target;
    this.render();
  }

  private dismissField(target: EventTarget | null): void {
    if (target !== this.field) return;
    this.field = null;
    this.hide();
  }

  private render(): void {
    if (!this.field || this.count === 0) {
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
        padding: "8px 12px", borderRadius: "8px", background: "#173445", color: "#fff",
        boxShadow: "0 2px 8px #0004", font: "14px/1.4 system-ui, sans-serif",
      });
      host.attachShadow({ mode: "open" }).append(note);

      const tracking = document.createElement("div");
      tracking.setAttribute("role", "status");
      note.append(tracking);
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
        note.append(button);
        this.field.after(host);
      } else {
        document.documentElement.append(host);
        this.timer = window.setTimeout(() => this.dismissField(this.field), 4500);
      }
      this.host = host;
      this.note = tracking;
    }
    const companies = this.count === 1 ? "company" : "companies";
    const tracking = `${this.count} tracking ${companies} detected on this page.`;
    if (this.note.textContent !== tracking) this.note.textContent = tracking;
    this.position();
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
    window.clearTimeout(this.timer);
    this.host?.remove();
    this.host = null;
    this.note = null;
  }
}
