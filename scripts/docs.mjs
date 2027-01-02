// The field reference (SCHEMA.md) and the data package (datapackage.json), both from data/columns.json, which the site publishes
// with each edition. The sync writes them, so they can't fall behind the files. Pure.
const site = 'https://execscout.org';
/** Where a file of the site is in this repository. */
export const localPath = path => path.replace(/^\/api\/v1\//, 'data/');
/** A list that moves on to the next year has a file for each: [year, its CSV file here], the newest first. */
function yearsOf(f, files) {
  const [head, tail] = localPath(f.yearly ?? '').split('{year}');
  return tail ? Object.keys(files).filter(name => name.startsWith(head) && name.endsWith(tail)).map(name => [name.slice(head.length, -tail.length), name]).filter(([year]) => /^\d{4}$/.test(year)).sort().reverse() : [];
}

const others = `## JSON only

Every JSON file has \`schemaVersion\` \`1\`, its \`dataset\` name and a \`records\` array, with \`checked\` or \`asOf\` for the day. The JSON files of the tables above have the same records, some with more detail: \`interlocks.json\` also has \`pairs\` of companies that share directors.

- \`companies.json\`: the companies with a full record: listings, the day it was checked, its Atom feed and every source behind it.
- \`persons.json\`, \`role-stints.json\` and \`roster-events.json\`: the people, offices and changes of those companies as linked tables.
- \`people-index.json\`: everyone with a page of their own, at \`${site}/people/{id}\` and \`${site}/api/v1/people/{id}.json\`.
- \`screener.json\` and \`sectors.json\`: one record a company and one a sector.
- \`sp500/governance-almanac.json\`: the figures of the annual report.
- \`governance-radar.json\`: each record has a stable \`id\`, \`companyId\`, \`ticker\`, \`kind\`, \`headline\`, \`date\`, relative \`path\` and \`sources\` with document titles and addresses. The date is that of the event or of the latest supporting source check. Pay committee links and repeat votes include the companies without a full record. Succession, advance notice and insider clusters use the full records. [Selection rules](${site}/governance/radar).
- \`daily-brief.json\` and \`daily-edition.json\`: the brief has an \`asOf\` date, \`upcoming\` handovers, vote \`flashpoints\` and dated \`records\`. The edition has the suggested \`caption\`, \`graphic\`, destination \`url\` and up to five rows with \`sourceUrl\`. Its \`calendar\` flag tells scheduled dates from recent filings.
- \`columns.json\`: the descriptions on this page. [How changes are recorded](docs/sync.md).
`;

const cell = text => text.replaceAll('|', '\\|');
function table(f, here, files) {
  const links = [here ? `[\`${localPath(f.csv)}\`](${localPath(f.csv)})` : f.csv.includes('{') ? `\`${site}${f.csv}\`` : `[CSV](${site}${f.csv})`, f.json && (here ? `[JSON](${localPath(f.json)})` : f.json.includes('{') ? `\`${site}${f.json}\`` : `[JSON](${site}${f.json})`)].filter(Boolean);
  const rows = f.columns.map(c => `| \`${c.name}\` | ${[c.type, c.unit, !c.required && 'can be empty'].filter(Boolean).join(', ')} | ${cell([c.text, c.values && `One of ${c.values.map(v => `\`${v}\``).join(', ')}.`, c.calculated && 'Calculated.'].filter(Boolean).join(' '))} |`);
  const years = yearsOf(f, files).map(([year, name]) => `[${year}](${name})`);
  return `### ${f.title}\n\n${links.join(' · ')}\n\n${f.row}${years.length ? ` \`yearly\`: ${years.join(', ')}.` : ''} Key: ${f.key.map(k => `\`${k}\``).join(', ')}.\n\n| Column | Type | Meaning |\n| --- | --- | --- |\n${rows.join('\n')}\n`;
}

/** `files`: what this repository holds, by its path here. */
export function schemaMd({ types, files: tables }, files) {
  const here = tables.filter(f => localPath(f.csv) in files), away = tables.filter(f => !here.includes(f));
  return `# Field reference

Written from [data/columns.json](data/columns.json) by the weekday sync. To correct a description, [open an issue](https://github.com/Bortlesboat/execscout-data/issues/new?template=data-correction.yml).

CSV files are RFC 4180 with a UTF-8 byte-order mark, so names open correctly in Excel, DuckDB, Polars and pandas. An empty cell means not known or not disclosed. \`0\` is a count. Within version 1 a column keeps its name, place, type and unit. New columns go at the end of a file.

| Type | |
| --- | --- |
${Object.entries(types).map(([name, text]) => `| ${name} | ${cell(text)} |`).join('\n')}

## CSV files in this repository

${here.map(f => table(f, true, files)).join('\n')}
## CSV files on execscout.org

${away.map(f => table(f, false, files)).join('\n')}
${others}`;
}

const TYPES = { string: {}, integer: { type: 'integer' }, number: { type: 'number' }, boolean: { type: 'boolean' }, date: { type: 'date' }, 'partial-date': {}, url: { format: 'uri' }, urls: {}, path: {} };
const NAMED = { interlocks: 'board-interlocks' };   // what the package has called it from the start
/** A Frictionless tabular data package of the CSV files here. */
export function dataPackage({ files: tables }, files, { asOf, companies, covered }) {
  return JSON.stringify({
    profile: 'tabular-data-package',
    name: 'execscout-open-data',
    title: 'ExecScout: executives, boards, pay and shareholder votes of public companies',
    description: `Sourced from SEC filings: every S&P 500 company, ${companies} companies with a full record, ${covered} in all.`,
    homepage: site,
    version: asOf,
    licenses: [{ name: 'CC-BY-4.0', path: 'https://creativecommons.org/licenses/by/4.0/', title: 'Creative Commons Attribution 4.0 International' }],
    sources: [{ title: 'SEC EDGAR and company disclosures', path: 'https://www.sec.gov/edgar/searchedgar/companysearch' }],
    resources: tables.filter(f => localPath(f.csv) in files).flatMap(f => [[f, NAMED[f.id] ?? f.id, localPath(f.csv), f.title],
      ...yearsOf(f, files).map(([year, path]) => [f, `${f.id}-${year}`, path, `${f.title}, ${year}`])]).map(([f, name, path, title]) => ({
      profile: 'tabular-data-resource', name, path, format: 'csv', mediatype: 'text/csv', encoding: 'utf-8', title, description: f.row,
      schema: {
        fields: f.columns.map(c => ({ name: c.name, type: 'string', ...TYPES[c.type], description: [c.text, c.unit && `In ${c.unit}.`].filter(Boolean).join(' '),
          ...((c.required || c.values || c.type === 'partial-date') && { constraints: { ...(c.required && { required: true }), ...(c.values && { enum: c.values }), ...(c.type === 'partial-date' && { pattern: '\\d{4}(-\\d{2}(-\\d{2})?)?' }) } }) })),
        primaryKey: f.key, missingValues: [''],
      },
    })),
  }, null, 2) + '\n';
}
