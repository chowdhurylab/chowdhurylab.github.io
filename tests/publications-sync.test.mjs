import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  buildDirectory,
  citationName,
  doiFromLink,
  findLabMembers,
  formatAuthors,
  mergePublications,
  planSync,
  titleSimilarity,
} from "../scripts/sync-publications.mjs";

const directory = buildDirectory(
  {
    pi: [{ name: "Ratul Chowdhury, PhD" }],
    graduates: [{ name: "Hannah Gates" }, { name: "Mohammad Reza Zargar" }],
    alumni: [{ name: "Bibek Acharya" }],
  },
  [{ id: "mohammad-reza-zargar", displayName: "Mohammad Reza Zargar", memberName: "Mohammad Reza Zargar", fullNameVariants: ["Mohammad R Zargar"] }],
);

const config = {
  fromYear: 2026,
  includeTypes: ["article", "review", "preprint"],
  journalNames: { "PLoS Biology": "PLOS Biology" },
  ignore: [{ doi: "10.1000/ignored", reason: "not ours" }],
};

function work(overrides) {
  return {
    id: `https://openalex.org/W${Math.random()}`,
    doi: "https://doi.org/10.1000/new",
    title: "A new paper",
    publication_year: 2026,
    publication_date: "2026-05-01",
    type: "article",
    primary_location: { source: { display_name: "Journal of Tests", type: "journal" } },
    authorships: [
      { author: { display_name: "Jeremy A. Seidel" } },
      { author: { display_name: "Hannah Gates" } },
      { author: { display_name: "Ratul Chowdhury" } },
    ],
    ...overrides,
  };
}

test("author names follow the Publications page style", () => {
  assert.equal(citationName("Caitlin E. Mills"), "Mills, C. E.");
  assert.equal(citationName("Ning-Chieh Twu"), "Twu, N.-C.");
  assert.equal(citationName("SR Vaishnavey"), "Vaishnavey, S. R.");
  assert.equal(formatAuthors(["Ratul Chowdhury"]), "Chowdhury, R.");
  assert.equal(formatAuthors(["Ratul Chowdhury", "Costas D. Maranas"]), "Chowdhury, R. & Maranas, C. D.");
  assert.equal(formatAuthors(["Roya Koshani", "Shang Lin Yeh", "Amir Sheikhi"]), "Koshani, R. et al.");
});

test("DOIs are read from publisher and preprint links", () => {
  assert.equal(doiFromLink("https://www.biorxiv.org/content/10.64898/2026.03.17.711623.abstract"), "10.64898/2026.03.17.711623");
  assert.equal(doiFromLink("https://www.biorxiv.org/content/10.1101/2021.08.02.454840v1"), "10.1101/2021.08.02.454840");
  assert.equal(doiFromLink("https://doi.org/10.21203/rs.3.rs-10013030/v1"), "10.21203/rs.3.rs-10013030/v1");
  assert.equal(doiFromLink("https://www.nature.com/articles/s41598-025-28429-0"), "");
});

test("titles that differ only in wording details count as the same paper", () => {
  assert.ok(
    titleSimilarity(
      "Single-sequence protein structure prediction using language models from deep learning",
      "Single-sequence protein structure prediction using a language model and deep learning",
    ) >= 0.8,
  );
  assert.ok(titleSimilarity("Seq2Bind webserver for binding site prediction", "pH Effects in Lanmodulin Enable Adjacent REE Separation") < 0.2);
});

test("lab members (current and alumni) are matched by name, including middle-initial variants", () => {
  assert.deepEqual(
    findLabMembers(["Jeremy A. Seidel", "Hannah Gates", "Mohammad R. Zargar", "Bibek Acharya", "Ratul Chowdhury"], directory),
    ["Hannah Gates", "Mohammad Reza Zargar", "Bibek Acharya", "Ratul Chowdhury"],
  );
});

test("only new, eligible papers are proposed, one version each", () => {
  const existing = [
    { year: 2026, title: "Polypharmacology of an Optimal Kinase Library", link: "https://www.biorxiv.org/content/10.64898/2026.03.17.711623.abstract" },
    { year: 2025, title: "Already listed paper", doi: "10.1000/listed", link: "https://example.org" },
  ];
  const works = [
    work({ doi: "https://doi.org/10.1000/new", type: "preprint", publication_date: "2026-04-08",
      title: "Cyclome: Large-scale replica-exchange dynamics of 930 cyclic peptide reveal thermal stability and critical metal-binding behavior",
      primary_location: { source: { display_name: "bioRxiv (Cold Spring Harbor Laboratory)", type: "repository" } } }),
    work({ doi: "https://doi.org/10.1000/published", publication_date: "2026-11-01",
      title: "Cyclome930: Large-scale replica-exchange dynamics of 930 cyclic peptide reveal thermal stability and critical metal-binding likelihood" }),
    work({ doi: "https://doi.org/10.64898/2026.03.17.711623", title: "Polypharmacology is an enduring property of kinase inhibitors", type: "preprint" }),
    work({ doi: "https://doi.org/10.1000/listed", title: "Already listed paper" }),
    work({ doi: "https://doi.org/10.1000/erratum", title: "Correction to something", type: "erratum" }),
    work({ doi: "https://doi.org/10.1000/ignored", title: "Misattributed paper" }),
    work({ doi: "", title: "Poster without a DOI" }),
    work({ doi: "https://doi.org/10.1000/old", title: "Older paper", publication_year: 2024 }),
    work({ doi: "https://doi.org/10.1000/review", title: "A review of tests", type: "review", publication_date: "2026-02-01",
      primary_location: { source: { display_name: "PLoS Biology", type: "journal" } } }),
  ];

  const { additions, skipped } = planSync({ works, existing, directory, config });

  assert.deepEqual(additions.map((entry) => entry.doi), ["10.1000/published", "10.1000/review"]);
  assert.deepEqual(additions[0], {
    year: 2026,
    journal: "Journal of Tests",
    authors: "Seidel, J. A. et al.",
    title: "Cyclome930: Large-scale replica-exchange dynamics of 930 cyclic peptide reveal thermal stability and critical metal-binding likelihood",
    link: "https://doi.org/10.1000/published",
    articleType: "Article",
    fullAuthors: ["Jeremy A. Seidel", "Hannah Gates", "Ratul Chowdhury"],
    labMemberAuthors: ["Hannah Gates", "Ratul Chowdhury"],
    doi: "10.1000/published",
  });
  assert.equal(additions[1].articleType, "Review Article");
  assert.equal(additions[1].journal, "PLOS Biology");

  const reasons = Object.fromEntries(skipped.map((item) => [item.doi || item.title, item.reason]));
  assert.match(reasons["10.1000/new"], /another version/);
  assert.match(reasons["10.1000/erratum"], /type "erratum"/);
  assert.match(reasons["10.1000/ignored"], /ignore list/);
  assert.match(reasons["Poster without a DOI"], /no DOI/);
  assert.equal(reasons["10.1000/old"], undefined);
  assert.equal(reasons["10.1000/listed"], undefined);
  assert.equal(reasons["10.64898/2026.03.17.711623"], undefined);
});

test("new entries go to the top of their year without touching curated ones", () => {
  const existing = [
    { year: 2026, title: "curated 2026", extraLinks: [{ label: "News", url: "https://example.org" }] },
    { year: 2025, title: "curated 2025" },
  ];
  const merged = mergePublications(existing, [
    { year: 2026, title: "new A" },
    { year: 2026, title: "new B" },
    { year: 2025, title: "new 2025" },
  ]);
  assert.deepEqual(merged.map((pub) => pub.title), ["new A", "new B", "curated 2026", "new 2025", "curated 2025"]);
  assert.equal(merged[2], existing[0]);
});

test("the sync settings and publication list stay valid", async () => {
  const settings = JSON.parse(await readFile(new URL("../assets/data/publications-sources.json", import.meta.url), "utf8"));
  assert.match(settings.orcid, /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/);
  assert.ok(Number.isInteger(settings.fromYear));

  const { publications } = JSON.parse(await readFile(new URL("../assets/data/publications.json", import.meta.url), "utf8"));
  const seen = new Set();
  for (const pub of publications) {
    for (const key of ["year", "journal", "authors", "title", "link", "articleType"]) assert.ok(pub[key], `${pub.title} is missing ${key}`);
    if (pub.doi) {
      assert.ok(!seen.has(pub.doi.toLowerCase()), `${pub.doi} is listed twice`);
      seen.add(pub.doi.toLowerCase());
    }
  }
});

test("patents are excluded even if inadvertently enabled in sync configuration", () => {
  const plan = planSync({works:[work({type:"patent",title:"Distinct patent title",doi:"10.1000/patent"})],existing:[],directory,config:{...config,includeTypes:[...config.includeTypes,"patent"]}});
  assert.equal(plan.additions.length,0);
  assert.match(plan.skipped[0].reason,/patents are excluded/);
});
