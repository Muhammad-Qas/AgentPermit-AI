import { liveFlow, guardPreview } from "./flow.js";
liveFlow(document.querySelector<HTMLElement>("#live-flow")!);
guardPreview(document.querySelector<HTMLElement>("#guard-showcase")!);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        observer.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.08 },
);
document.querySelectorAll(".experience").forEach((el) => observer.observe(el));
if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
  document.querySelectorAll<HTMLElement>(".feature,.cta").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      if (reduce.matches) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty(
        "--mx",
        (((e.clientX - r.left) / r.width) * 2 - 1) * 3 + "px",
      );
      el.style.setProperty(
        "--my",
        (((e.clientY - r.top) / r.height) * 2 - 1) * 3 + "px",
      );
    });
    el.addEventListener("pointerleave", () => {
      el.style.removeProperty("--mx");
      el.style.removeProperty("--my");
    });
  });
}
