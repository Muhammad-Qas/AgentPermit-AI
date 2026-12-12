import { people } from "./people.js";
import { marquee } from "./marquee.js";
import { journey } from "./journey.js";
import { liveFlow, guardPreview } from "./flow.js";
liveFlow(document.querySelector("#live-flow"));
guardPreview(document.querySelector("#guard-showcase"));
journey(document.getElementById("journey"));
document
    .querySelector(".try-export")
    ?.addEventListener("click", () => document
    .querySelector('.choice[value="forbidden"]')
    ?.click());
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
function chapterNavigation() {
    const nav = document.querySelector(".chapter-nav");
    const frame = document.querySelector(".frame");
    const links = Array.from(nav.querySelectorAll("a"));
    const chapters = links.map((link) => document.getElementById(link.hash.slice(1)));
    let selected = -1;
    function markChapter() {
        const line = Math.min(innerHeight * 0.46, 330);
        let index = 0;
        for (let i = 1; i < chapters.length; i++) {
            if (chapters[i].getBoundingClientRect().top <= line)
                index = i;
        }
        if (scrollY > 0 &&
            scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
            index = chapters.length - 1;
        }
        if (index === selected)
            return;
        selected = index;
        nav.style.setProperty("--chapter-index", String(index));
        links.forEach((link, i) => {
            if (i === index)
                link.setAttribute("aria-current", "location");
            else
                link.removeAttribute("aria-current");
        });
    }
    markChapter();
    window.addEventListener("scroll", markChapter, { passive: true });
    new ResizeObserver(markChapter).observe(frame);
    window.addEventListener("resize", markChapter, { passive: true });
}
chapterNavigation();
function loadScrollEffects() {
    if (reduce.matches)
        return;
    reduce.removeEventListener("change", loadScrollEffects);
    void import("./scroll-story.js")
        .then(({ mountStory }) => mountStory())
        .catch(() => {
        document.querySelector(".chapter-meter")?.setAttribute("hidden", "");
    });
}
reduce.addEventListener("change", loadScrollEffects);
loadScrollEffects();
if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
    document.querySelectorAll(".feature,.cta").forEach((el) => {
        el.addEventListener("pointermove", (e) => {
            if (reduce.matches)
                return;
            const r = el.getBoundingClientRect();
            el.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1) * 3 + "px");
            el.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 2 - 1) * 3 + "px");
        });
        el.addEventListener("pointerleave", () => {
            el.style.removeProperty("--mx");
            el.style.removeProperty("--my");
        });
    });
}
people(document.getElementById("team"), false);
marquee(document.getElementById("technology-ribbon"));
marquee(document.getElementById("provider-ribbon"), true);
