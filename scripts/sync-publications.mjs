#!/usr/bin/env node
/*
  Find new lab publications and add them to assets/data/publications.json in
  the format the Publications page uses.

  Sources (configured in assets/data/publications-sources.json):
    - OpenAlex works linked to Prof. Chowdhury's ORCID (broad coverage, full metadata)
    - His public ORCID record (catches papers OpenAlex has not linked to him yet)

  Google Scholar has no API and blocks automated requests, so it is not used
  directly; OpenAlex indexes the same papers.

  New entries are added without overwriting hand-curated metadata. Exact DOI,
  URL and normalized-title duplicates are merged, retaining useful fields.

  Usage:
    node scripts/sync-publications.mjs           # preview what would be added
    node scripts/sync-publications.mjs --write   # add new entries to publications.json
    node scripts/sync-publications.mjs --check   # exit 1 when new entries exist (for CI)

  To stop a paper from being suggested again, add its DOI to "ignore" in
  assets/data/publications-sources.json.
*/
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The same lab-member directory the website uses (members.json + name variants).
const LabPeople = createRequire(import.meta.url)('../assets/js/lab-people.js');
const PublicationSearch = createRequire(import.meta.url)('../assets/js/publication-search.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = {
  publications: path.join(ROOT, 'assets/data/publications.json'),
  members: path.join(ROOT, 'assets/data/members.json'),
  authors: path.join(ROOT, 'assets/data/authors.json'),
  config: path.join(ROOT, 'assets/data/publications-sources.json'),
};

const OPENALEX = 'https://api.openalex.org';
const ORCID = 'https://pub.orcid.org/v3.0';
const USER_AGENT = 'chowdhurylab-publications-sync (+https://chowdhurylab.github.io)';
const WORK_FIELDS = 'id,doi,title,publication_year,publication_date,type,primary_location,authorships,topics,keywords';
// Two preprints of one paper ("Cyclome930: ... likelihood" / "Cyclome: ... behavior") score 0.78.
const SAME_WORK_SIMILARITY = 0.75;
const PUBLISHED_TYPES = new Set(['article', 'review', 'letter', 'book-chapter', 'book']);
const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'is', 'of', 'on', 'or',
  'the', 'to', 'using', 'via', 'with',
]);

// ---------- Text helpers ----------

export function cleanText(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeDoi(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
    .replace(/^doi:\s*/, '')
    .replace(/[.,;]+$/, '');
}

/** Pull a DOI out of a publisher or preprint URL (bioRxiv links end in .abstract, .full or v1). */
export function doiFromLink(url) {
  const match = String(url || '').match(/10\.\d{4,9}\/[^\s?#&]+/i);
  if (!match) return '';
  return normalizeDoi(
    decodeURIComponent(match[0])
      .replace(/\.(abstract|full|full-text|full\.pdf|pdf)$/i, '')
      .replace(/(\d)v\d+$/i, '$1'),
  );
}

function titleTokens(title) {
  return new Set(
    cleanText(title)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(' ')
      .filter((word) => word && !STOPWORDS.has(word))
      .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word)),
  );
}

/** Jaccard similarity of two titles, ignoring case, punctuation, stopwords and plurals. */
export function titleSimilarity(a, b) {
  const left = titleTokens(a);
  const right = titleTokens(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  left.forEach((word) => {
    if (right.has(word)) shared += 1;
  });
  return shared / (left.size + right.size - shared);
}

function initialsOf(token) {
  if (/^[A-Z]{2,3}$/.test(token)) return token.split('').map((letter) => `${letter}.`).join(' ');
  return token
    .split('-')
    .filter(Boolean)
    .map((part) => `${part.replace(/\./g, '').charAt(0).toUpperCase()}.`)
    .join('-');
}

/** "Caitlin E. Mills" -> "Mills, C. E." */
export function citationName(fullName) {
  const tokens = cleanText(fullName).split(' ').filter(Boolean);
  if (tokens.length < 2) return tokens[0] || '';
  const surname = tokens[tokens.length - 1];
  return `${surname}, ${tokens.slice(0, -1).map(initialsOf).join(' ')}`;
}

/** Matches the site's style: "A, B.", "A, B. & C, D." or "A, B. et al." */
export function formatAuthors(fullAuthors) {
  const names = (fullAuthors || []).map(citationName).filter(Boolean);
  if (!names.length) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names[0]} et al.`;
}

export function buildDirectory(membersData, authorRegistry) {
  return LabPeople.build(membersData, authorRegistry);
}

/** Names (as printed on the paper) that belong to current or former lab members. */
export function findLabMembers(fullAuthors, directory) {
  return directory.labAuthors({ fullAuthors }).map((person) => person.name);
}

// ---------- Converting OpenAlex works ----------

function journalName(source, overrides) {
  if (!source || !source.display_name) return '';
  let name = cleanText(source.display_name);
  // Repositories carry their host in brackets: "bioRxiv (Cold Spring Harbor Laboratory)".
  if (source.type === 'repository') name = name.replace(/\s*\([^)]*\)\s*$/, '');
  return (overrides && overrides[name]) || name;
}

function publicationLink(doi) {
  const arxiv = doi.match(/^10\.48550\/arxiv\.(.+)$/);
  return arxiv ? `https://arxiv.org/abs/${arxiv[1]}` : `https://doi.org/${doi}`;
}

/** Returns { entry } for a usable work, or { skip } with a reason. */
export function workToEntry(work, { directory, config }) {
  const title = cleanText(work.title || work.display_name);
  const doi = normalizeDoi(work.doi);
  const type = work.type || '';

  if (String(type).toLowerCase() === 'patent') return { skip: 'patents are excluded from the publication list' };
  if (!(config.includeTypes || []).includes(type)) return { skip: `type "${type || 'unknown'}" is not listed` };
  if (!doi) return { skip: 'no DOI' };
  if (!title) return { skip: 'no title' };

  const journal = journalName((work.primary_location || {}).source, config.journalNames);
  if (!journal) return { skip: 'no journal or preprint server' };

  const sourceFullAuthors = (work.authorships || [])
    .map((authorship) => cleanText((authorship.author || {}).display_name || authorship.raw_author_name))
    .filter(Boolean);
  const fullAuthors = sourceFullAuthors.map(directory.canonicalName);

  const keywordLabels = (items) => [...new Set((items || []).map((item) => cleanText(item.display_name)).filter(Boolean))];
  const searchTopics = keywordLabels(work.topics);
  const searchKeywords = keywordLabels(work.keywords);

  return {
    entry: {
      year: work.publication_year,
      journal,
      authors: formatAuthors(fullAuthors),
      title,
      link: publicationLink(doi),
      articleType: type === 'review' ? 'Review Article' : 'Article',
      fullAuthors,
      ...(sourceFullAuthors.some((name, i) => name !== fullAuthors[i]) ? { sourceFullAuthors } : {}),
      labMemberAuthors: findLabMembers(fullAuthors, directory),
      doi,
      ...(searchTopics.length ? { searchTopics } : {}),
      ...(searchKeywords.length ? { searchKeywords } : {}),
    },
  };
}

function preference(work) {
  return [PUBLISHED_TYPES.has(work.type) ? 1 : 0, work.publication_date || ''];
}

function preferred(a, b) {
  const [aPublished, aDate] = preference(a);
  const [bPublished, bDate] = preference(b);
  if (aPublished !== bPublished) return aPublished > bPublished ? a : b;
  return aDate >= bDate ? a : b;
}

/**
 * Decide which works are new. Pure: no network or file access.
 * Returns { additions: [entry], skipped: [{ title, doi, reason }] }.
 */
export function planSync({ works, existing, directory, config }) {
  const fromYear = Number(config.fromYear) || 0;
  const ignored = new Set((config.ignore || []).map((item) => normalizeDoi(item.doi)).filter(Boolean));
  const existingDois = new Set();
  (existing || []).forEach((pub) => {
    [pub.doi, PublicationSearch.linkDoi(pub.link)].map(PublicationSearch.canonicalDoi).filter(Boolean).forEach((doi) => existingDois.add(doi));
  });

  const skipped = [];
  const candidates = [];
  const seenDois = new Set();

  (works || []).forEach((work) => {
    const doi = normalizeDoi(work.doi);
    const title = cleanText(work.title || work.display_name);
    const note = (reason) => skipped.push({ title, doi, year: work.publication_year, reason });

    const canonical = PublicationSearch.canonicalDoi(doi);
    if (canonical && seenDois.has(canonical)) return;
    if (canonical) seenDois.add(canonical);
    if ((work.publication_year || 0) < fromYear) return;
    if (doi && ignored.has(doi)) return note('on the ignore list');
    if (canonical && existingDois.has(canonical)) return;

    const { entry, skip } = workToEntry(work, { directory, config });
    if (skip) return note(skip);

    const sameAsExisting = (existing || []).find((pub) => titleSimilarity(pub.title, title) >= SAME_WORK_SIMILARITY);
    if (sameAsExisting) return note(`looks like "${sameAsExisting.title}" (${sameAsExisting.year}), already listed`);

    candidates.push({ work, entry });
  });

  // One entry per paper: when a preprint and its journal version (or two preprints) both appear, keep one.
  const kept = [];
  candidates.forEach((candidate) => {
    const twinIndex = kept.findIndex((other) => titleSimilarity(other.entry.title, candidate.entry.title) >= SAME_WORK_SIMILARITY);
    if (twinIndex === -1) {
      kept.push(candidate);
      return;
    }
    const winner = preferred(kept[twinIndex].work, candidate.work) === candidate.work ? candidate : kept[twinIndex];
    const loser = winner === candidate ? kept[twinIndex] : candidate;
    skipped.push({
      title: loser.entry.title,
      doi: loser.entry.doi,
      year: loser.entry.year,
      reason: `another version is listed instead (${winner.entry.journal})`,
    });
    kept[twinIndex] = winner;
  });

  kept.sort((a, b) => String(b.work.publication_date || '').localeCompare(String(a.work.publication_date || '')));
  return { additions: kept.map((candidate) => candidate.entry), skipped };
}

/** New entries go at the top of their year, so hand-curated order is kept. */
export function mergePublications(existing, additions) {
  const merged = existing.slice();
  additions
    .slice()
    .reverse()
    .forEach((entry) => {
      const index = merged.findIndex((pub) => Number(pub.year) <= Number(entry.year));
      if (index === -1) merged.push(entry);
      else merged.splice(index, 0, entry);
    });
  return PublicationSearch.dedupePublications(merged);
}

// ---------- Network ----------

async function getJson(url, { allowMissing = false } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(30000),
    });
    if (allowMissing && response.status === 404) return null;
    if (response.ok) return response.json();
    if (attempt >= 3 || (response.status !== 429 && response.status < 500)) {
      throw new Error(`${response.status} ${response.statusText} from ${url}`);
    }
    await sleep(2000 * attempt);
  }
}

function openAlexUrl(pathname, params) {
  const url = new URL(pathname, OPENALEX);
  Object.entries(params || {}).forEach(([key, value]) => url.searchParams.set(key, value));
  if (process.env.OPENALEX_MAILTO) url.searchParams.set('mailto', process.env.OPENALEX_MAILTO);
  return url.toString();
}

async function fetchOpenAlexWorks(filter) {
  const works = [];
  let cursor = '*';
  while (cursor) {
    const page = await getJson(openAlexUrl('/works', { filter, 'per-page': '200', cursor, select: WORK_FIELDS }));
    works.push(...(page.results || []));
    cursor = (page.meta || {}).next_cursor;
  }
  return works;
}

async function fetchOrcidDois(orcid, fromYear) {
  const record = await getJson(`${ORCID}/${orcid}/works`);
  const dois = [];
  (record.group || []).forEach((group) => {
    const summary = (group['work-summary'] || [])[0] || {};
    const year = Number((((summary['publication-date'] || {}).year) || {}).value) || 0;
    if (year && year < fromYear) return;
    ((group['external-ids'] || {})['external-id'] || []).forEach((id) => {
      if (id['external-id-type'] === 'doi') dois.push(normalizeDoi(id['external-id-value']));
    });
  });
  return [...new Set(dois)];
}

export async function collectWorks(config, log = console.error) {
  const fromYear = Number(config.fromYear) || 1900;
  const filters = [];
  if (config.orcid) filters.push(`author.orcid:${config.orcid}`);
  (config.openalexAuthorIds || []).forEach((id) => filters.push(`author.id:${id}`));

  const byKey = new Map();
  const add = (work) => byKey.set(normalizeDoi(work.doi) || work.id, work);

  for (const filter of filters) {
    const works = await fetchOpenAlexWorks(`${filter},from_publication_date:${fromYear}-01-01`);
    works.forEach(add);
    log(`OpenAlex (${filter}): ${works.length} works since ${fromYear}`);
  }

  const notInOpenAlex = [];
  if (config.orcid) {
    const dois = await fetchOrcidDois(config.orcid, fromYear);
    const missing = dois.filter((doi) => !byKey.has(doi));
    log(`ORCID: ${dois.length} DOIs since ${fromYear}, ${missing.length} not yet linked in OpenAlex`);
    for (const doi of missing) {
      const work = await getJson(openAlexUrl(`/works/doi:${doi}`, { select: WORK_FIELDS }), { allowMissing: true });
      if (work) add(work);
      else notInOpenAlex.push(doi);
    }
  }

  return { works: [...byKey.values()], notInOpenAlex };
}

// ---------- CLI ----------

function summarize({ additions, skipped, notInOpenAlex, wrote }) {
  const lines = [`## Publications sync`, ''];
  if (!additions.length) lines.push('No new publications found.');
  else {
    lines.push(`${additions.length} new publication${additions.length === 1 ? '' : 's'}${wrote ? ' added' : ' found'}:`, '');
    additions.forEach((pub) => lines.push(`- ${pub.year} · ${pub.journal} · ${pub.title} (${pub.link})`));
    if (!wrote) {
      lines.push('', 'To add them, run `node scripts/sync-publications.mjs --write`, review the changes to assets/data/publications.json, then commit.');
    }
  }
  if (skipped.length) {
    lines.push('', 'Not added:', '');
    skipped.forEach((item) => lines.push(`- ${item.year || '?'} · ${item.title} ${item.doi ? `(${item.doi}) ` : ''}— ${item.reason}`));
  }
  if (notInOpenAlex.length) {
    lines.push('', 'In ORCID but not in OpenAlex yet (add by hand if needed):', '');
    notInOpenAlex.forEach((doi) => lines.push(`- https://doi.org/${doi}`));
  }
  return lines.join('\n');
}

async function main(argv) {
  const write = argv.includes('--write');
  const check = argv.includes('--check');

  const [publicationsData, membersData, authorsData, config] = await Promise.all(
    [FILES.publications, FILES.members, FILES.authors, FILES.config].map(async (file) => JSON.parse(await readFile(file, 'utf8'))),
  );
  const original = publicationsData.publications || [];
  const existing = PublicationSearch.dedupePublications(original);
  const duplicatesRemoved = original.length - existing.length;
  const directory = buildDirectory(membersData, authorsData.authors || []);
  const normalized = existing.map(directory.normalizePublication);
  const namesChanged = normalized.some((pub, i) => JSON.stringify(pub) !== JSON.stringify(existing[i]));
  const { works, notInOpenAlex } = await collectWorks(config);
  const { additions, skipped } = planSync({ works, existing, directory, config });

  if (write && (additions.length || duplicatesRemoved || namesChanged)) {
    publicationsData.publications = mergePublications(normalized, additions).map(directory.normalizePublication);
    await writeFile(FILES.publications, `${JSON.stringify(publicationsData, null, 2)}\n`);
  }

  console.log(summarize({ additions, skipped, notInOpenAlex, wrote: write }));
  if (duplicatesRemoved) console.log('Exact duplicate records ' + (write ? 'merged: ' : 'found: ') + duplicatesRemoved);
  if (namesChanged) console.log('Lab author names and membership refreshed.');
  if (check && (additions.length || duplicatesRemoved || namesChanged)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Publications sync failed: ${error.message}`);
    process.exitCode = 2;
  });
}
