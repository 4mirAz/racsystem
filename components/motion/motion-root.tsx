"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { MotionConfig } from "motion/react";
import { useEffect, type ReactNode } from "react";

gsap.registerPlugin(ScrollTrigger, SplitText);

// DESIGN_SYSTEM Seksyen 17. Penanda dalam halaman (Server Component pun boleh guna):
//   data-reveal         muncul berperingkat (pudar + naik 16px) bila masuk skrin
//   data-reveal="bar"   bar carta tumbuh dari bawah
//   data-count={n}      nombor dikira naik dari 0 (teks asal dipulihkan di hujung)
//   data-split          tajuk halaman muncul ikut perkataan (SplitText)
// Elemen disembunyikan oleh CSS (html.motion-ok) sebelum JS sedia; data-reveal-armed menamatkannya.
const PENDING = ":not([data-reveal-armed])";
const REVEAL_SELECTOR = `[data-reveal]${PENDING}`;
const SPLIT_SELECTOR = `[data-split]${PENDING}`;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function MotionRoot({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.matchMedia(REDUCED_MOTION).matches) {
      document.documentElement.classList.remove("motion-ok");
      return;
    }

    const lenis = startSmoothScroll();
    const stopReveal = startReveal();

    return () => {
      stopReveal();
      lenis();
    };
  }, []);

  // Motion: hormati tetapan kurangkan gerakan pada semua komponen motion
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

// Lenis pada viewport utama, diselaraskan dengan ScrollTrigger melalui ticker GSAP
function startSmoothScroll(): () => void {
  const html = document.documentElement;
  const lenis = new Lenis({
    autoRaf: false,
    anchors: true,
    // Kawasan tatal sendiri (kalendar, jadual, senarai dalam dialog) tatal seperti biasa
    allowNestedScroll: true,
    stopInertiaOnNavigate: true,
    prevent: (node) => node.closest("[role='dialog'], [role='listbox'], [role='menu']") !== null,
  });

  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // Dialog base-ui kunci tatal dengan style overflow pada html atau body: hentikan Lenis semasa itu
  const syncScrollLock = () => {
    const isLocked = [html, document.body].some((element) =>
      /hidden|clip/.test(element.style.overflowY || element.style.overflow),
    );
    if (isLocked) lenis.stop();
    else lenis.start();
  };
  const lockObserver = new MutationObserver(syncScrollLock);
  lockObserver.observe(html, { attributes: true, attributeFilter: ["style"] });
  lockObserver.observe(document.body, { attributes: true, attributeFilter: ["style"] });

  return () => {
    lockObserver.disconnect();
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}

// Pantau DOM: kandungan halaman baharu (navigasi, streaming) dianimasikan bila muncul
function startReveal(): () => void {
  let frame = 0;
  const run = () => {
    frame = 0;
    const headingsWaiting = revealSplitHeadings();
    const itemsWaiting = revealItems();
    // Kandungan stream yang belum di-hydrate: cuba lagi pada bingkai seterusnya
    if (headingsWaiting || itemsWaiting) schedule();
  };
  const schedule = () => {
    if (frame === 0) frame = requestAnimationFrame(run);
  };

  run();
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
  };
}

// HTML yang di-stream masuk ke DOM sebelum React hydrate. Mengubahnya lebih awal (atribut, style, SplitText)
// menyebabkan hydration mismatch. React melekatkan kunci __reactFiber$ pada nod selepas hydrate; tiada API awam
// untuk semakan ini, jadi kita semak kunci itu sahaja dan tidak membaca isinya.
const HYDRATION_WAIT_MS = 2000;
const firstSeen = new WeakMap<Element, number>();

function isHydrated(element: Element): boolean {
  if (Object.keys(element).some((key) => key.startsWith("__reactFiber$"))) return true;
  // Jaring keselamatan: elemen yang tidak pernah di-hydrate tidak kekal tersembunyi
  const now = performance.now();
  const seen = firstSeen.get(element);
  if (seen === undefined) firstSeen.set(element, now);
  return seen !== undefined && now - seen > HYDRATION_WAIT_MS;
}

// Pulangkan elemen yang sudah di-hydrate dan tandakan; waiting = masih ada elemen menunggu hydrate
function armAll(selector: string): { elements: HTMLElement[]; isWaiting: boolean } {
  const pending = gsap.utils.toArray<HTMLElement>(selector);
  const elements = pending.filter(isHydrated);
  elements.forEach((element) => element.setAttribute("data-reveal-armed", ""));
  return { elements, isWaiting: elements.length < pending.length };
}

function revealSplitHeadings(): boolean {
  const { elements: headings, isWaiting } = armAll(SPLIT_SELECTOR);
  for (const heading of headings) {
    // aria "auto": pembaca skrin baca tajuk penuh, bukan perkataan terpisah
    const split = SplitText.create(heading, { type: "words", aria: "auto" });
    gsap.from(split.words, {
      opacity: 0,
      y: 12,
      duration: 0.5,
      ease: "power2.out",
      stagger: 0.06,
      onComplete: () => split.revert(),
    });
  }
  return isWaiting;
}

function revealItems(): boolean {
  const { elements: items, isWaiting } = armAll(REVEAL_SELECTOR);
  if (items.length === 0) return isWaiting;

  const bars = items.filter((element) => element.dataset.reveal === "bar");
  const blocks = items.filter((element) => element.dataset.reveal !== "bar");
  // Set dalam tugas yang sama dengan data-reveal-armed supaya tiada kelipan
  gsap.set(blocks, { opacity: 0, y: 16 });
  gsap.set(bars, { scaleY: 0, transformOrigin: "50% 100%" });

  ScrollTrigger.batch(items, {
    start: "top 95%",
    once: true,
    interval: 0.08,
    batchMax: 12,
    onEnter: (batch) => playReveal(batch as HTMLElement[]),
    // Lompat terus melepasi elemen (kekunci End, pulih kedudukan tatal): tetap paparkan
    onLeave: (batch) => playReveal(batch as HTMLElement[]),
    onEnterBack: (batch) => playReveal(batch as HTMLElement[]),
  });
  return isWaiting;
}

function playReveal(entered: HTMLElement[]) {
  const enteredBars = entered.filter((element) => element.dataset.reveal === "bar");
  const enteredBlocks = entered.filter((element) => element.dataset.reveal !== "bar");
  gsap.to(enteredBlocks, {
    opacity: 1,
    y: 0,
    duration: 0.45,
    ease: "power2.out",
    stagger: 0.05,
    overwrite: true,
    clearProps: "opacity,transform",
  });
  gsap.to(enteredBars, {
    scaleY: 1,
    duration: 0.6,
    ease: "power3.out",
    stagger: 0.06,
    clearProps: "transform",
  });
  entered.forEach(countUp);
}

// Kira naik pada nod teks sedia ada (bukan textContent) supaya React masih memegang nod yang sama
function countUp(scope: HTMLElement) {
  const targets = scope.matches("[data-count]") ? [scope] : Array.from(scope.querySelectorAll<HTMLElement>("[data-count]"));
  for (const element of targets) {
    const textNode = element.firstChild;
    const target = Number(element.dataset.count);
    if (element.hasAttribute("data-counted")) continue;
    element.setAttribute("data-counted", "");
    if (!(textNode instanceof Text) || !Number.isFinite(target) || target <= 0) continue;

    const finalText = textNode.nodeValue;
    const formatter = new Intl.NumberFormat(document.documentElement.lang || undefined);
    const counter = { value: 0 };
    gsap.to(counter, {
      value: target,
      duration: 0.8,
      ease: "power2.out",
      onUpdate: () => {
        textNode.nodeValue = formatter.format(Math.round(counter.value));
      },
      onComplete: () => {
        textNode.nodeValue = finalText;
      },
    });
  }
}
