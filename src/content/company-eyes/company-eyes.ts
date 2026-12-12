// Company eyes — one little eye for every company that tracks this page.
// -----------------------------------------------------------------------------
// The Tracker Eye shows THAT someone is watching, as one eye that grows more
// intense. Company eyes show HOW MANY are watching and WHO: every tracking
// organisation detected on the page gets its own small eye, with an iris in
// that company's colours (Google's iris has its four colours). A company that
// receives more tracker requests gets a bigger eye. A newly detected company
// opens its eye as it appears, so you can see the crowd grow while the page loads.
// Hover an eye to see the company's name, what kind of tracker it is, and how
// many requests it got. A label says the count in words.
//
// On top of that, the eyes do everything the big Tracker Eye does:
//   * Intensity, per company. They follow the same behaviour model
//     (eye/behavior.ts) as the big eye, but each eye uses ITS company's own
//     tracking score (feed.ts, companyScore): a company that barely tracks
//     dozes half-closed and looks around; one that tracks heavily opens wide,
//     stops blinking, locks onto you, glows and shows veins. The panel's
//     "Mock tracker intensity" slider overrides this for all eyes at once.
//   * Reading along. When you fill in a form field, the whole group flies next
//     to it and every eye follows the caret, letter by letter. When you pause,
//     they sweep back over what you typed. They return to their corner when
//     you leave the field.
//   * Sensitive fields. How hard they stare depends on what the field asks for
//     (fields.ts): a hobby tick box barely registers, a birthday or password
//     gets a wide-eyed, unblinking stare.
//   * Corner and size come from the panel.
//
// PRIVACY: like the big eye, this only measures the field: its kind, its
// position and the caret's pixel position (fields.ts). The typed text is never
// stored, shown or sent. Everything lives in its own Shadow DOM.

import {
  behaviorFor,
  blendBehavior,
  clamp01,
  inspectionBehaviorFor,
  lerp,
  type BehaviorParams,
} from "../eye/behavior";
import { describeField, isDisclosureField, readPointFor, type FieldInfo } from "../fields";
import { SCORING } from "../../shared/scoring-config";
import type { DisclosureKind } from "../../shared/types";
import { brandFor, type Brand } from "./brands";
import { CATEGORY_WORDS, type Company, type CompanyReport } from "./feed";
import { DEFAULT_COMPANY_EYES, type CompanyEyesSettings } from "./settings";

const ROOT_ID = "tracker-eye-company-eyes";
/** More eyes than this become a "+N" chip, so the group stays small. */
const MAX_EYES = 20;
const ASPECT = 1.8;
/** How far the lids can open, relative to the eye's height (1 = just fits). */
const OPEN_SCALE = 1.2;
const MARGIN = 16;
/** Size of the group while it reads along a field (1 = full size). */
const READING_SCALE = 0.8;
/** How long the eyes keep reading after you leave a field. */
const LINGER_MS = 1100;

/** What a field asks for, in words, for the label while reading along. */
const KIND_WORDS: Record<DisclosureKind, string> = {
  name: "your name",
  email: "your e-mail address",
  phone: "your phone number",
  address: "your address",
  birthday: "your birthday",
  gender: "your gender",
  password: "your password",
  payment: "your payment details",
  identifier: "your ID number",
  "account-link": "your account",
  preferences: "your preferences",
  other: "this field",
};

interface LittleEye {
  company: Company;
  brand: Brand;
  el: HTMLDivElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tip: HTMLDivElement;
  h: number;
  /** 0 → 1 while the eye opens for the first time. */
  appear: number;
  /** Current lid openness 0..1 (eased toward the behaviour's baseline). */
  lid: number;
  /** Seconds until the next blink. */
  nextBlink: number;
  /** Seconds into the current blink, or -1. */
  blink: number;
  blinkLength: number;
  /** Where this eye's gaze wanders when it is not paying attention. */
  wander: { x: number; y: number };
  nextSaccade: number;
  gx: number;
  gy: number;
  /** Random phase so the eyes' tremble is not in sync. */
  phase: number;
  /** This company's tracking level in [0,1] (or the mock value); decides the veins. */
  level: number;
}

interface ActiveField {
  el: HTMLElement;
  info: FieldInfo;
  /** performance.now() of the last keystroke. */
  lastInput: number;
}

const STYLE = `
  :host { all: initial; }
  .wrap {
    position: fixed; left: 0; top: 0; will-change: transform; transform-origin: 0 0;
    display: flex; flex-direction: column; gap: 6px;
    max-width: 340px; pointer-events: none;
    font: 12px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  .wrap.right { align-items: flex-end; }
  .wrap.left { align-items: flex-start; }
  .label {
    background: rgba(17, 20, 28, 0.82); color: #fff; padding: 3px 9px;
    border-radius: 999px; font-weight: 600; letter-spacing: .2px;
    box-shadow: 0 2px 8px rgba(0,0,0,.18); max-width: 320px;
  }
  .eyes { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
  .wrap.right .eyes { justify-content: flex-end; }
  .eye { position: relative; pointer-events: auto; cursor: default; }
  /* While reading along, clicks pass through so the eyes never block a field. */
  .wrap.reading .eye { pointer-events: none; }
  .eye canvas { display: block; }
  .tip {
    position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%);
    background: rgba(17, 20, 28, 0.92); color: #fff; padding: 4px 8px; border-radius: 6px;
    white-space: nowrap; opacity: 0; transition: opacity .12s; pointer-events: none;
  }
  .tip b { font-weight: 700; }
  .tip span { color: #c5cbd6; }
  .eye:hover .tip { opacity: 1; }
  .more {
    background: rgba(17, 20, 28, 0.82); color: #fff; border-radius: 999px;
    padding: 2px 8px; font-weight: 700;
  }
`;

export class CompanyEyes {
  private host: HTMLElement | null = null;
  private wrap: HTMLDivElement | null = null;
  private label: HTMLDivElement | null = null;
  private row: HTMLDivElement | null = null;
  private more: HTMLDivElement | null = null;
  private eyes = new Map<string, LittleEye>();
  private report: CompanyReport = { companies: [], unnamed: 0, intensity: 0, mock: false };
  private settings: CompanyEyesSettings = { ...DEFAULT_COMPANY_EYES, enabled: false };
  private frame = 0;
  private last = 0;

  private cursor: { x: number; y: number } | null = null;
  private lastCursorMove = 0;
  private field: ActiveField | null = null;
  private lingerTimer = 0;
  /** 0 = resting in the corner, 1 = reading a field; eased. */
  private reading = 0;
  /** Where the group is drawn (top-left of the wrap, client px). */
  private pos: { x: number; y: number } | null = null;

  constructor() {
    window.addEventListener(
      "mousemove",
      (e) => {
        this.cursor = { x: e.clientX, y: e.clientY };
        this.lastCursorMove = performance.now();
      },
      { passive: true },
    );
    document.addEventListener("focusin", this.onFocusIn, true);
    document.addEventListener("focusout", this.onFocusOut, true);
    document.addEventListener("input", this.onInput, true);
    document.addEventListener("change", this.onInput, true);
  }

  setSettings(settings: CompanyEyesSettings): void {
    const sizeChanged = settings.size !== this.settings.size;
    this.settings = settings;
    if (sizeChanged) for (const eye of this.eyes.values()) eye.h = 0;
    this.render();
  }

  update(report: CompanyReport): void {
    this.report = report;
    this.render();
  }

  // --- the field being filled in ---------------------------------------------
  // Only kind, position and caret position are used; see fields.ts.
  private readonly onFocusIn = (event: Event): void => {
    if (!isDisclosureField(event.target)) return;
    this.beginField(event.target);
  };

  private readonly onFocusOut = (event: Event): void => {
    if (!this.field || event.target !== this.field.el) return;
    window.clearTimeout(this.lingerTimer);
    this.lingerTimer = window.setTimeout(() => {
      this.field = null;
      this.updateLabel();
    }, LINGER_MS);
  };

  private readonly onInput = (event: Event): void => {
    if (!isDisclosureField(event.target)) return;
    if (this.field?.el !== event.target) this.beginField(event.target);
    if (this.field) this.field.lastInput = performance.now();
  };

  private beginField(el: HTMLElement): void {
    window.clearTimeout(this.lingerTimer);
    if (this.field?.el === el) return;
    this.field = { el, info: describeField(el), lastInput: performance.now() };
    this.updateLabel();
  }

  /** Only read along on pages that are actually tracked, like the big eye. */
  private readingField(): ActiveField | null {
    const f = this.field;
    if (!f || !f.el.isConnected) return null;
    if (this.report.intensity < SCORING.bands.low) return null;
    const r = f.el.getBoundingClientRect();
    if (r.width < 1 && r.height < 1) return null;
    if (r.bottom < 0 || r.top > window.innerHeight) return null;
    return f;
  }

  // --- DOM ---------------------------------------------------------------------
  private render(): void {
    const total = this.report.companies.length + this.report.unnamed;
    if (!this.settings.enabled || total === 0) {
      this.unmount();
      return;
    }
    this.mount();

    const shown = this.report.companies.slice(0, MAX_EYES);
    const hidden = total - shown.length;
    const maxReq = Math.max(1, ...shown.map((c) => c.requests));
    const maxH = this.settings.size;
    const minH = Math.round(maxH * 0.55);

    const keep = new Set(shown.map((c) => c.name));
    for (const [name, eye] of this.eyes) {
      if (!keep.has(name)) {
        eye.el.remove();
        this.eyes.delete(name);
      }
    }

    for (const company of shown) {
      let eye = this.eyes.get(company.name);
      if (!eye) {
        eye = this.createEye(company);
        this.eyes.set(company.name, eye);
      }
      eye.company = company;
      const share = company.requests > 0 ? Math.sqrt(company.requests / maxReq) : 0.4;
      this.resize(eye, Math.round(minH + (maxH - minH) * share));
      eye.tip.replaceChildren(...tipContent(company));
      this.row!.appendChild(eye.el); // re-appending keeps the order: most requests first
    }

    if (hidden > 0) {
      this.more!.textContent = `+${hidden}`;
      this.row!.appendChild(this.more!);
    } else {
      this.more!.remove();
    }

    const right = this.settings.corner.endsWith("right");
    this.wrap!.classList.toggle("right", right);
    this.wrap!.classList.toggle("left", !right);
    // Label above the eyes in bottom corners, below them in top corners.
    if (this.settings.corner.startsWith("top")) this.wrap!.append(this.row!, this.label!);
    else this.wrap!.append(this.label!, this.row!);
    this.updateLabel();

    if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame((t) => this.tick(t));
    }
  }

  private updateLabel(): void {
    if (!this.label) return;
    const total = this.report.companies.length + this.report.unnamed;
    const who = total === 1 ? "1 company is" : `${total} companies are`;
    const f = this.readingField();
    this.label.textContent = f
      ? `${who} watching you type ${KIND_WORDS[f.info.kind]}`
      : `${who} watching`;
  }

  private mount(): void {
    if (this.host) return;
    const host = document.createElement("div");
    host.id = ROOT_ID;
    host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483646;";
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    this.wrap = document.createElement("div");
    this.wrap.className = "wrap";
    this.label = document.createElement("div");
    this.label.className = "label";
    this.row = document.createElement("div");
    this.row.className = "eyes";
    this.more = document.createElement("div");
    this.more.className = "more";
    this.more.title = "More companies were detected; see the Tracker Eye panel.";
    this.wrap.append(this.label, this.row);
    shadow.append(style, this.wrap);
    (document.body ?? document.documentElement).appendChild(host);
    this.host = host;
    this.pos = null;
  }

  private unmount(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.host?.remove();
    this.host = null;
    this.wrap = null;
    this.eyes.clear();
  }

  private createEye(company: Company): LittleEye {
    const el = document.createElement("div");
    el.className = "eye";
    const canvas = document.createElement("canvas");
    const tip = document.createElement("div");
    tip.className = "tip";
    el.append(canvas, tip);
    el.addEventListener("mouseenter", () => keepTipOnScreen(tip));
    return {
      company,
      brand: brandFor(company.name),
      el,
      canvas,
      ctx: canvas.getContext("2d")!,
      tip,
      h: 0,
      appear: 0,
      lid: 0,
      nextBlink: 1 + Math.random() * 3,
      blink: -1,
      blinkLength: 0.2,
      wander: { x: 0, y: 0 },
      nextSaccade: Math.random() * 2,
      gx: 0,
      gy: 0,
      phase: Math.random() * 100,
      level: 0,
    };
  }

  private resize(eye: LittleEye, h: number): void {
    if (eye.h === h) return;
    eye.h = h;
    // Room around the almond for the glow at high intensity.
    const pad = padFor(h);
    const w = Math.round(h * ASPECT);
    const dpr = window.devicePixelRatio || 1;
    eye.canvas.width = Math.round((w + pad * 2) * dpr);
    eye.canvas.height = Math.round((h + pad * 2) * dpr);
    eye.canvas.style.width = `${w + pad * 2}px`;
    eye.canvas.style.height = `${h + pad * 2}px`;
    eye.canvas.style.margin = `${-pad}px`;
    eye.ctx.setTransform(dpr, 0, 0, dpr, dpr * pad, dpr * pad);
  }

  // --- animation ---------------------------------------------------------------
  private tick(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;

    const field = this.readingField();
    this.reading += ((field ? 1 : 0) - this.reading) * Math.min(1, dt * 6);
    if (!field && this.reading < 0.01) this.reading = 0;


    // Where the eyes look: the caret while reading, else a recently moved cursor.
    let attend: { x: number; y: number } | null = null;
    if (field) attend = readingPoint(now, field);
    else if (this.cursor && now - this.lastCursorMove < 1500) attend = this.cursor;

    this.place(field, dt);

    for (const eye of this.eyes.values()) {
      // Each eye behaves according to how hard ITS company tracks: a company
      // with many ad requests stares wide-eyed, a lone tag manager dozes.
      // The mock slider overrides this for all eyes at once (for demos); with
      // no per-company data the page's score is used.
      const intensity = this.report.mock
        ? this.report.intensity
        : (eye.company.score ?? this.report.intensity);
      eye.level = intensity;
      const rest = behaviorFor(intensity);
      const b = field
        ? blendBehavior(rest, inspectionBehaviorFor(field.info.sensitivity, intensity), this.reading)
        : rest;
      this.animateEye(eye, b, attend, field !== null, dt);
      draw(eye, b, now);
    }

    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  /** Move the group to its corner, or next to the field it is reading. */
  private place(field: ActiveField | null, dt: number): void {
    const wrap = this.wrap;
    if (!wrap) return;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    // Slightly smaller while reading along, so the group covers less of the form.
    const scale = lerp(1, READING_SCALE, this.reading);
    wrap.classList.toggle("reading", field !== null);
    const w = wrap.offsetWidth * scale;
    const h = wrap.offsetHeight * scale;

    const corner = this.settings.corner;
    let target = {
      x: corner.endsWith("left") ? MARGIN : vw - MARGIN - w,
      y: corner.startsWith("top") ? MARGIN : vh - MARGIN - h,
    };

    if (field) {
      const r = field.el.getBoundingClientRect();
      const gap = 14;
      if (r.right + gap + w <= vw - 8) {
        target = { x: r.right + gap, y: r.top + r.height / 2 - h / 2 };
      } else if (r.left - gap - w >= 8) {
        target = { x: r.left - gap - w, y: r.top + r.height / 2 - h / 2 };
      } else if (r.top - 10 - h >= 8) {
        // No room beside the field: go above it, over what is already filled
        // in, rather than below it, over the fields still to come.
        target = { x: r.left, y: r.top - 10 - h };
      } else {
        target = { x: r.left, y: r.bottom + 10 };
      }
      target.x = Math.max(8, Math.min(vw - 8 - w, target.x));
      target.y = Math.max(8, Math.min(vh - 8 - h, target.y));
    }

    if (!this.pos) this.pos = target;
    const k = Math.min(1, dt * (field ? 7 : 4));
    this.pos = { x: lerp(this.pos.x, target.x, k), y: lerp(this.pos.y, target.y, k) };
    wrap.style.transform = `translate(${this.pos.x.toFixed(1)}px, ${this.pos.y.toFixed(1)}px) scale(${scale.toFixed(3)})`;
  }

  private animateEye(
    eye: LittleEye,
    b: BehaviorParams,
    attend: { x: number; y: number } | null,
    reading: boolean,
    dt: number,
  ): void {
    eye.appear = Math.min(1, eye.appear + dt * 2.2);

    // Lids settle at the behaviour's openness: sleepy on calm pages, wide when
    // the page tracks heavily or a sensitive field is being filled in.
    if (eye.blink >= 0) {
      eye.blink += dt;
      if (eye.blink >= eye.blinkLength) {
        eye.blink = -1;
        eye.nextBlink = (b.blinkIntervalMs / 1000) * (0.6 + Math.random() * 0.8);
      }
    } else {
      eye.lid += (b.lidOpenness - eye.lid) * Math.min(1, dt * 6);
      eye.nextBlink -= dt;
      if (eye.nextBlink <= 0) {
        eye.blink = 0;
        eye.blinkLength = b.blinkDurationMs / 1000;
      }
    }

    // When not paying attention, the gaze wanders (far on calm pages).
    eye.nextSaccade -= dt;
    if (eye.nextSaccade <= 0) {
      const amp = Math.min(1, b.wanderAmplitude);
      eye.wander = { x: (Math.random() * 2 - 1) * amp, y: (Math.random() * 2 - 1) * amp * 0.6 };
      eye.nextSaccade = (b.saccadeIntervalMs / 1000) * (0.6 + Math.random() * 0.8);
    }

    let ax = 0;
    let ay = 0;
    if (attend) {
      const r = eye.canvas.getBoundingClientRect();
      const dx = attend.x - (r.left + r.width / 2);
      const dy = attend.y - (r.top + r.height / 2);
      // Close up, the reference distance is short, so the irises visibly move
      // with every letter instead of pinning at the edge.
      const ref = reading ? 220 : Math.max(window.innerWidth, window.innerHeight) * 0.5;
      ax = Math.max(-1, Math.min(1, (dx / ref) * b.pursuitGain));
      ay = Math.max(-1, Math.min(1, (dy / ref) * b.pursuitGain));
    }
    const tx = lerp(eye.wander.x, ax, attend ? b.attention : 0);
    const ty = lerp(eye.wander.y, ay, attend ? b.attention : 0);
    const k = 1 - Math.pow(1 - b.pursuitSmoothing, dt * 60);
    eye.gx += (tx - eye.gx) * k;
    eye.gy += (ty - eye.gy) * k;
  }
}

/**
 * Where the eyes look inside the field: the caret while you type; after a
 * pause, a sweep back over what is already there (the same "read it again"
 * pass as the big eye).
 */
function readingPoint(now: number, f: ActiveField): { x: number; y: number } {
  const rect = f.el.getBoundingClientRect();
  const caret = readPointFor(f.el, rect);
  const idle = now - f.lastInput;
  if (idle < 650) return caret;
  const startX = rect.left + Math.min(12, rect.width * 0.08);
  const endX = Math.max(startX + 4, caret.x);
  const t = (Math.sin((idle - 650) / 420) + 1) / 2;
  return { x: lerp(startX, endX, t), y: caret.y };
}

/**
 * Shift a hover label so it stays inside the window: eyes at the very edge
 * would otherwise have their label cut off. Near the top, show it below.
 */
function keepTipOnScreen(tip: HTMLElement): void {
  const edge = 8;
  tip.style.transform = "translateX(-50%)";
  tip.style.top = "";
  tip.style.bottom = "";
  const vw = document.documentElement.clientWidth || window.innerWidth;
  let r = tip.getBoundingClientRect();
  if (r.top < edge) {
    tip.style.bottom = "auto";
    tip.style.top = "calc(100% + 6px)";
    r = tip.getBoundingClientRect();
  }
  let shift = 0;
  if (r.left < edge) shift = edge - r.left;
  else if (r.right > vw - edge) shift = vw - edge - r.right;
  if (shift) tip.style.transform = `translateX(calc(-50% + ${Math.round(shift)}px))`;
}

function tipContent(company: Company): Node[] {
  const name = document.createElement("b");
  name.textContent = company.name; // textContent: no HTML injection
  const detail = document.createElement("span");
  const kind = CATEGORY_WORDS[company.category];
  const parts = [kind];
  if (company.requests > 0) parts.push(`${company.requests} request${company.requests === 1 ? "" : "s"}`);
  if (company.cookies > 0) parts.push(`${company.cookies} cookie${company.cookies === 1 ? "" : "s"}`);
  if (company.score !== null) parts.push(`tracking ${Math.round(company.score * 100)}%`);
  detail.textContent = ` · ${parts.join(" · ")}`;
  return [name, detail];
}

/** Red veins running in from both corners of the eye, drawn behind the iris. */
function drawVeins(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  h: number,
  strength: number,
  phase: number,
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(205,30,30,${(0.9 * strength).toFixed(3)})`;
  ctx.lineCap = "round";
  // A small per-eye variation so the eyes do not all look identical.
  const v = Math.sin(phase) * 0.08;
  for (const side of [-1, 1]) {
    const x0 = cx + side * halfW * 0.95;
    // Two main veins per corner, one up and one down …
    ctx.lineWidth = Math.max(0.55, h * 0.019);
    ctx.beginPath();
    ctx.moveTo(x0, cy);
    ctx.quadraticCurveTo(
      x0 - side * halfW * 0.25, cy - halfH * (0.45 + v),
      cx + side * halfW * 0.42, cy - halfH * 0.3,
    );
    ctx.moveTo(x0, cy);
    ctx.quadraticCurveTo(
      x0 - side * halfW * 0.2, cy + halfH * (0.4 - v),
      cx + side * halfW * 0.45, cy + halfH * 0.28,
    );
    ctx.stroke();
    // … and a thinner branch off each.
    ctx.lineWidth = Math.max(0.4, h * 0.013);
    ctx.beginPath();
    ctx.moveTo(x0 - side * halfW * 0.18, cy - halfH * 0.25);
    ctx.lineTo(x0 - side * halfW * 0.3, cy - halfH * 0.62);
    ctx.moveTo(x0 - side * halfW * 0.16, cy + halfH * 0.22);
    ctx.lineTo(x0 - side * halfW * 0.34, cy + halfH * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Room around an eye's drawing for the wide-open lids and the glow. Too little
 * and the glow is cut off in a straight line under the eye.
 */
function padFor(h: number): number {
  return Math.ceil(h * 0.5 + 6);
}

function easeOutBack(t: number): number {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

function draw(eye: LittleEye, b: BehaviorParams, now: number): void {
  const { ctx, h, brand } = eye;
  const w = h * ASPECT;
  const pad = padFor(h);
  ctx.clearRect(-pad, -pad, w + pad * 2, h + pad * 2);

  const blinkClose = eye.blink >= 0 ? Math.sin(clamp01(eye.blink / eye.blinkLength) * Math.PI) : 0;
  const open = Math.max(0, Math.min(1.08, easeOutBack(eye.appear))) * eye.lid * (1 - blinkClose);

  // Alert tremble on heavily tracked pages and sensitive fields.
  const tremble = b.microMotion * 0.6;
  const jx = Math.sin(now / 37 + eye.phase) * tremble;
  const jy = Math.cos(now / 43 + eye.phase * 1.3) * tremble;

  const cx = w / 2 + jx;
  const cy = h / 2 + jy;
  const halfW = w / 2 - 2;
  const halfH = (h / 2 - 2) * open * OPEN_SCALE;

  if (halfH < 0.6) {
    ctx.strokeStyle = "rgba(20,24,33,0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, cy);
    ctx.lineTo(cx + halfW, cy);
    ctx.stroke();
    return;
  }

  const almond = new Path2D();
  almond.moveTo(cx - halfW, cy);
  almond.quadraticCurveTo(cx, cy - halfH * 2, cx + halfW, cy);
  almond.quadraticCurveTo(cx, cy + halfH * 2, cx - halfW, cy);
  almond.closePath();

  // Glow: none on calm pages, a warm halo when tracking is intense.
  const glow = clamp01((b.irisIntensity - 0.45) / 0.55);
  ctx.save();
  ctx.shadowColor = glow > 0 ? `rgba(255,110,60,${(0.75 * glow).toFixed(3)})` : "rgba(0,0,0,0.25)";
  ctx.shadowBlur = glow > 0 ? 3 + h * 0.25 * glow : 2;
  ctx.shadowOffsetY = glow > 0 ? 0 : 1;
  ctx.fillStyle = "#fbfdff";
  ctx.fill(almond);
  ctx.restore();

  ctx.save();
  ctx.clip(almond);

  // Bloodshot veins, like the big eye's. They mean "this company tracks very
  // heavily": they depend on the company's own score (from about 70 %, full at
  // 85 %), not on how open the eye is, so a light tracker never gets veins even
  // when all eyes stare at a sensitive field. They close with the eye on a blink.
  const veins = clamp01((eye.level - 0.7) / 0.15) * (1 - blinkClose) * eye.appear;
  if (veins > 0) drawVeins(ctx, cx, cy, halfW, halfH, h, veins, eye.phase);

  const r = h * 0.34;
  const ix = cx + eye.gx * halfW * 0.5;
  const iy = cy + eye.gy * (h / 2) * 0.35;

  // Iris in the company's colours: one colour fills it, several become wedges.
  const n = brand.colors.length;
  if (n === 1) {
    ctx.fillStyle = brand.main;
    ctx.beginPath();
    ctx.arc(ix, iy, r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2) / n;
      ctx.fillStyle = brand.colors[i];
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.arc(ix, iy, r, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ix, iy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Pupil: small on calm pages, dilated when tracking is intense or a
  // sensitive field is being filled in.
  ctx.fillStyle = "#0a0b0e";
  ctx.beginPath();
  ctx.arc(ix, iy, r * b.pupilDilation, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(ix - r * 0.3, iy - r * 0.32, Math.max(1, r * 0.16), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.strokeStyle = "rgba(20,24,33,0.85)";
  ctx.lineWidth = 1.5;
  ctx.stroke(almond);
}
