// Validate index.json against the rules in the README. `bun check.ts` prints "ok" or the problems and exits 1.
const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const PROVIDES = new Set(['page', 'menu', 'mcp', 'api', 'cli', 'server', 'embedder', 'vector']);
// The core built-in plugins (arra-oracle-v3 src/catalog/builtin.ts): always there, so a plugin may depend on them without the index listing them.
const CORE = new Set(['admin', 'dashboard', 'hub', 'knowledge', 'oracle-dig', 'pulse', 'search', 'viz-data']);
// One comparator of a version range: ">=26.12.8", "^26.12.0", "26.12.x", "*" (arra-oracle-v3 src/plugins/dependency-spec.ts).
const PART = String.raw`(?:\d+|[xX*])`;
const COMPARATOR = new RegExp(String.raw`^(?:>=|<=|>|<|=|\^|~)?v?${PART}(?:\.${PART}){0,2}(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z.-]+)?$`);
const rangeOk = (range: unknown): boolean => typeof range === 'string'
  && range.trim().replace(/(>=|<=|>|<|=|\^|~)\s+/g, '$1').split('||').every((alt) => { const parts = alt.trim().split(/\s+/).filter(Boolean); return parts.length > 0 && parts.every((part) => COMPARATOR.test(part)); });

const index = JSON.parse(await Bun.file(new URL('./index.json', import.meta.url)).text()) as { version?: unknown; plugins?: unknown };
const problems: string[] = [];
if (index.version !== 1) problems.push('version must be 1');
const plugins = Array.isArray(index.plugins) ? index.plugins as Array<Record<string, unknown>> : [];
if (!Array.isArray(index.plugins)) problems.push('plugins must be a list');

/** `depends` is a list of names, or { name: range }, or a list mixing both. */
function dependsOf(value: unknown): { names: string[]; problem?: string } {
  const names: string[] = [];
  const add = (name: unknown, range?: unknown): string | undefined => {
    if (typeof name !== 'string' || !NAME.test(name)) return `names must match ${NAME}, got ${JSON.stringify(name)}`;
    if (range !== undefined && !rangeOk(range)) return `${name}: ${JSON.stringify(range)} is not a version range (use for example ">=26.12.8", "^26.12.0", "26.12.x" or "*")`;
    if (!names.includes(name)) names.push(name);
    return undefined;
  };
  const record = (item: unknown): item is Record<string, unknown> => typeof item === 'object' && item !== null && !Array.isArray(item);
  const items = Array.isArray(value) ? value : [value];
  if (!Array.isArray(value) && !record(value)) return { names, problem: 'must be a list of names or { name: range }' };
  for (const item of items) {
    const problem = record(item) ? Object.entries(item).map(([name, range]) => add(name, range)).find(Boolean) : add(item);
    if (problem) return { names, problem };
  }
  return { names };
}

const seen = new Set<string>();
plugins.forEach((plugin, at) => {
  const where = `plugins[${at}]${typeof plugin?.name === 'string' ? ` (${plugin.name})` : ''}`;
  if (typeof plugin?.name !== 'string' || !NAME.test(plugin.name)) problems.push(`${where}: name must match ${NAME}`);
  else if (seen.has(plugin.name)) problems.push(`${where}: duplicate name`);
  else seen.add(plugin.name);
  if (typeof plugin?.repo !== 'string' || !REPO.test(plugin.repo)) problems.push(`${where}: repo must be owner/repo`);
  if (!Array.isArray(plugin?.provides) || plugin.provides.length === 0) problems.push(`${where}: provides must be a non-empty list`);
  else for (const value of plugin.provides) if (!PROVIDES.has(String(value))) problems.push(`${where}: unknown provides "${value}"`);
  if (typeof plugin?.description !== 'string' || !plugin.description.trim() || plugin.description.length > 500) problems.push(`${where}: description must be 1-500 characters`);
  if (plugin?.minArra !== undefined && typeof plugin.minArra !== 'string') problems.push(`${where}: minArra must be text`);
  if (plugin?.depends !== undefined) {
    const own = typeof plugin.name === 'string' ? plugin.name : '';
    const { names, problem } = dependsOf(plugin.depends);
    if (problem) problems.push(`${where}: depends ${problem}`);
    if (names.includes(own)) problems.push(`${where}: depends on itself`);
  }
  const extra = Object.keys(plugin ?? {}).filter((key) => !['name', 'repo', 'provides', 'description', 'minArra', 'depends'].includes(key));
  if (extra.length) problems.push(`${where}: unknown field ${extra.join(', ')}`);
});
const names = plugins.map((plugin) => String(plugin?.name));

// every name in `depends` is in this index or a core built-in, and the index has no cycle
const edges = new Map<string, string[]>(plugins.map((plugin) => [String(plugin?.name), plugin?.depends === undefined ? [] : dependsOf(plugin.depends).names]));
for (const [name, needs] of edges) for (const need of needs) if (need !== name && !edges.has(need) && !CORE.has(need)) problems.push(`${name}: depends on "${need}", which is neither in this index nor a core plugin (${[...CORE].join(', ')})`);
const reported = new Set<string>();
const walk = (name: string, path: string[]) => {
  const at = path.indexOf(name);
  if (at >= 0) {
    const loop = path.slice(at);
    const key = [...loop].sort().join(',');
    if (loop.length > 1 && !reported.has(key)) { reported.add(key); problems.push(`dependency cycle: ${[...loop, name].join(' -> ')}`); }
    return;
  }
  for (const need of edges.get(name) ?? []) if (edges.has(need) && need !== name) walk(need, [...path, name]);
};
for (const name of edges.keys()) walk(name, []);
if (names.join('\n') !== [...names].sort().join('\n')) problems.push('plugins must be sorted by name');

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`ok: ${plugins.length} plugins`);
