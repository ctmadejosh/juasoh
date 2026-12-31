// Copies the public profile, projects and case studies from the website's own
// data into src/site.json, so the package never says something the site doesn't.
//
//   npm run sync                      from the website repo's main branch
//   npm run sync -- --from ../site    from a local copy of the website repo
//   npm run sync -- --check           change nothing; exit 1 if it's out of date
//
// Needs Node 22.18 or later, which can load the website's TypeScript files.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const REPO = "ctmadejosh/joshua-asoh-portfolio-website";
const output = fileURLToPath(new URL("../src/site.json", import.meta.url));

const { values } = parseArgs({ options: { from: { type: "string" }, check: { type: "boolean" } } });

async function readSource(name) {
  if (values.from) return readFile(join(values.from, "src/data", name), "utf8");
  const url = `https://raw.githubusercontent.com/${REPO}/main/src/data/${name}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

async function load(name, dir) {
  // import.meta.env only exists inside Vite.
  const source = (await readSource(name)).replaceAll("import.meta.env", "({})");
  const file = join(dir, name.replace(/\.ts$/, ".mts"));
  await writeFile(file, source);
  return import(pathToFileURL(file).href);
}

const dir = await mkdtemp(join(tmpdir(), "juasoh-sync-"));
let data;
try {
  const [site, { projects }, { caseStudies }] = await Promise.all(
    ["site.ts", "projects.ts", "work.ts"].map((name) => load(name, dir)),
  );
  const [role, company] = site.SITE_ROLE.split(" at ");
  const labels = { site: "Visit the site", source: "View the code on GitHub", docs: "Read the documentation" };
  const caseStudyUrl = (slug) => `${site.SITE_URL}/work/${slug}`;
  data = {
    profile: {
      name: site.SITE_NAME,
      role,
      company,
      website: site.SITE_URL,
      resume: site.SITE_URL + site.RESUME_PATH,
      linkedin: site.LINKEDIN_URL,
      github: site.GITHUB_URL,
      email: site.EMAIL,
    },
    projects: projects.map(({ title, context, status, description, links = [], caseStudy }) => ({
      title,
      context,
      status,
      description,
      links: [
        ...links.map(({ kind, url, label }) => ({ label: label ?? labels[kind], url })),
        ...(caseStudy ? [{ label: "Read the case study", url: caseStudyUrl(caseStudy) }] : []),
      ],
    })),
    caseStudies: caseStudies.map(({ slug, title, eyebrow, lede }) => ({
      title,
      context: eyebrow,
      description: lede,
      links: [{ label: "Read the case study", url: caseStudyUrl(slug) }],
    })),
  };
} finally {
  await rm(dir, { recursive: true, force: true });
}

const next = `${JSON.stringify(data, null, 2)}\n`;
const current = await readFile(output, "utf8").catch(() => "");
const count = `${data.projects.length} projects, ${data.caseStudies.length} case studies`;
if (next === current) {
  console.log(`Up to date with the website: ${count}.`);
} else if (values.check) {
  console.error("Out of date with the website. Run: npm run sync");
  process.exitCode = 1;
} else {
  await writeFile(output, next);
  console.log(`Updated src/site.json: ${count}.`);
}
