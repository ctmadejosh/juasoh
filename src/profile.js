import { readFileSync } from "node:fs";

// Made by `npm run sync` from the website's data. Don't edit site.json by hand.
const site = JSON.parse(readFileSync(new URL("./site.json", import.meta.url), "utf8"));

export const { projects, caseStudies } = site;

export const profile = Object.freeze({
  ...site.profile,
  phone: "203-613-0475",
});

export function createVCard(person = profile) {
  const phone = person.phone.replace(/[^\d+]/g, "");
  return [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${person.name}`,
    `TITLE:${person.role}`,
    `ORG:${person.company}`,
    `TEL;TYPE=WORK,VOICE:${phone}`,
    `EMAIL;TYPE=WORK:${person.email}`,
    `URL:${person.website}`,
    "END:VCARD",
    "",
  ].join("\r\n");
}
