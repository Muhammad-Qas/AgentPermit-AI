import { esc } from "./ui.js";
const members = [
    {
        name: "Muhammad Qas",
        roll: "24BSCS103",
        initials: "MQ",
        role: "Project Lead",
        photo: "qas.jpg",
        linkedin: "https://www.linkedin.com/in/muhammad-qas-711272268/",
        github: "https://github.com/Muhammad-Qas",
    },
    {
        name: "Muhammad Ajwaad",
        roll: "24BSCS106",
        initials: "MA",
        photo: "ajwaad.jpg",
    },
    {
        name: "Suman Ayaz",
        roll: "24BSCS125",
        initials: "SA",
        linkedin: "https://www.linkedin.com/in/sumanayaz",
    },
    { name: "Dujana Saeed", roll: "24BSCS105", initials: "DS" },
    { name: "Muhammad Faizan Khan", roll: "24BSCS128", initials: "MF" },
];
const socialIcons = {
    LinkedIn: '<path fill="currentColor" d="M3 8h4v13H3zM10 8h3.8v1.8C15 7.3 21 6.6 21 13v8h-4v-7.2c0-3-3.1-2.9-3.1.1V21H10z"/><circle cx="5" cy="4.5" r="2.1" fill="currentColor"/>',
    GitHub: '<path fill="currentColor" d="M12 1.8a10.2 10.2 0 0 0-3.22 19.88c.51.09.7-.22.7-.49v-1.9c-2.85.62-3.46-1.2-3.46-1.2-.46-1.18-1.14-1.49-1.14-1.49-.93-.64.07-.63.07-.63 1.03.07 1.57 1.06 1.57 1.06.91 1.56 2.39 1.11 2.97.85.09-.66.36-1.11.65-1.37-2.28-.26-4.68-1.14-4.68-5.06 0-1.12.4-2.03 1.06-2.75-.1-.26-.46-1.3.1-2.71 0 0 .87-.28 2.8 1.05a9.75 9.75 0 0 1 5.12 0c1.94-1.33 2.79-1.05 2.79-1.05.56 1.41.2 2.45.1 2.71.66.72 1.06 1.63 1.06 2.75 0 3.93-2.41 4.79-4.7 5.04.37.32.7.94.7 1.9v2.8c0 .27.19.59.71.49A10.2 10.2 0 0 0 12 1.8Z"/>',
};
export function people(section, about) {
    const title = about ? "h1" : "h2";
    section.innerHTML =
        '<div class="people-inner"><header class="people-head"><p class="people-eyebrow">THE MINDS BEHIND AGENTPERMIT</p><' +
            title +
            ">Meet the innovators.</" +
            title +
            '><p>Five minds. Two disciplines. One mission — securing the future of AI.</p></header><div class="people-stage"><article class="person-focus" aria-label="Featured profile"><div class="portrait-mat"></div><div class="person-detail"></div></article><div class="people-index" role="group" aria-label="Choose a team member"></div></div><section class="academic"><div><h2>Where the disciplines meet.</h2><p>BS Computer Science — AI Specialization, Semester 05</p><strong>50% AI × 50% Information Security</strong><small>Interdisciplinary design emphasis</small></div><dl><div><dt>Artificial Intelligence Lab</dt><dd>Miss Purva Fatima</dd></div><div><dt>Information Security Lab</dt><dd>Miss Jheel</dd></div><div><dt>Artificial Intelligence Theory</dt><dd>Miss Fatima</dd></div></dl></section>' +
            (about
                ? ""
                : '<a class="people-about" href="/about">About the project ↗</a>') +
            "</div>";
    const stage = section.querySelector(".person-focus"), portrait = stage.querySelector(".portrait-mat"), detail = stage.querySelector(".person-detail"), roster = section.querySelector(".people-index");
    stage.id = "selected-team-profile";
    detail.setAttribute("aria-live", "polite");
    detail.setAttribute("aria-atomic", "true");
    let selected = -1;
    function choose(i) {
        if (i === selected)
            return;
        selected = i;
        const m = members[i];
        portrait.innerHTML = m.photo
            ? '<img src="/assets/team/' +
                m.photo +
                '" alt="' +
                esc(m.name) +
                '" width="480" height="480" decoding="async">'
            : '<div class="initial-portrait" aria-label="' +
                esc(m.name) +
                '"><span>' +
                m.initials +
                "</span></div>";
        const links = [
            ["LinkedIn", m.linkedin],
            ["GitHub", m.github],
        ]
            .filter((a) => a[1])
            .map(([platform, url]) => '<a href="' +
            esc(url) +
            '" target="_blank" rel="noopener noreferrer" aria-label="' +
            esc(m.name) +
            " on " +
            platform +
            '"><svg aria-hidden="true" viewBox="0 0 24 24">' +
            socialIcons[platform] +
            "</svg>" +
            platform +
            "</a>")
            .join("");
        detail.innerHTML =
            (m.role ? "<small>" + m.role + "</small>" : "") +
                "<h3>" +
                esc(m.name) +
                "</h3><p>Roll number · " +
                m.roll +
                "</p>" +
                (links ? '<div class="person-links">' + links + "</div>" : "");
        Array.from(roster.children).forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    }
    members.forEach((m, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.style.setProperty("--person-order", String(i));
        button.setAttribute("aria-controls", stage.id);
        button.innerHTML =
            '<span class="index-monogram" aria-hidden="true">' +
                m.initials +
                "</span><span>" +
                esc(m.name) +
                (m.role ? "<small>" + m.role + "</small>" : "") +
                '</span><span aria-hidden="true">↗</span>';
        button.setAttribute("aria-label", "Show " + m.name);
        button.addEventListener("click", () => choose(i));
        button.addEventListener("focus", () => choose(i));
        button.addEventListener("pointerenter", (e) => {
            if (e.pointerType === "mouse" && !stage.contains(document.activeElement))
                choose(i);
        });
        roster.append(button);
    });
    choose(0);
    const arrival = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
            section.classList.add("in-view");
            arrival.disconnect();
        }
    });
    arrival.observe(stage);
    stage.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" ||
            matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        const box = stage.getBoundingClientRect();
        stage.style.setProperty("--tilt", ((e.clientX - box.left) / box.width) * 5 - 2.5 + "deg");
    });
    stage.addEventListener("pointerleave", () => stage.style.removeProperty("--tilt"));
}
