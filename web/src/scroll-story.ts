/*! Third-party licenses accompany this bundle in scroll-story.LICENSE.txt. */
import { scroll } from "motion";
import { animate } from "motion/mini";

export function mountStory() {
  const progress = document.querySelector<HTMLElement>(".chapter-meter i")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let cleanup: (() => void)[] = [];
  function motionPreference() {
    cleanup.forEach((stop) => stop());
    cleanup = [];
    if (reduced.matches) return;
    const bind = (
      element: Element,
      transforms: string[],
      target?: HTMLElement,
    ) => {
      const animation = animate(
        element,
        { transform: transforms },
        { ease: "linear" },
      );
      const detach = scroll(
        animation,
        target ? { target, offset: ["start end", "end start"] } : {},
      );
      cleanup.push(() => {
        // Detaching a running timeline commits its style. The reduced-motion meter is already hidden.
        animation.cancel();
        detach();
      });
    };
    bind(progress, ["scaleX(0)", "scaleX(1)"]);
    const art = document.querySelector<HTMLElement>(".feature.third")!;
    art.querySelectorAll(".disc").forEach((disc, i) => {
      const spread = (i - 2) * 7;
      const y = i % 2 ? 4 : 0;
      bind(
        disc,
        [`translate(0px, ${y}px)`, `translate(${spread}px, ${y - 9}px)`],
        art,
      );
    });
    const journey = document.querySelector<HTMLElement>(".journey-layout")!;
    const layers = journey.querySelectorAll(".glass-lens i");
    layers.forEach((layer, index) => {
      const depth = index - 1;
      bind(
        layer,
        [
          "translateY(" + depth * 3 + "px) rotate(-29deg) skewX(12deg)",
          "translateY(" + depth * 22 + "px) rotate(-19deg) skewX(8deg)",
        ],
        journey,
      );
    });
    const guard = document.getElementById("guard-showcase")!;
    bind(
      guard.querySelector(".guard-demo")!,
      ["translateY(14px)", "translateY(-6px)"],
      guard,
    );
    const flow = document.getElementById("live-flow")!;
    bind(
      flow.querySelector(".section-sign")!,
      ["translateY(7px) rotate(-9deg)", "translateY(0) rotate(0deg)"],
      flow,
    );
  }
  motionPreference();
  reduced.addEventListener("change", motionPreference);
}
