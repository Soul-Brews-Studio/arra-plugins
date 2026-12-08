// Validate index.json against the rules in the README. `bun check.ts` prints "ok" or the problems and exits 1.
const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const PROVIDES = new Set(['page', 'menu', 'mcp', 'api', 'cli', 'server', 'embedder', 'vector']);

const index = JSON.parse(await Bun.file(new URL('./index.json', import.meta.url)).text()) as { version?: unknown; plugins?: unknown };
const problems: string[] = [];
if (index.version !== 1) problems.push('version must be 1');
const plugins = Array.isArray(index.plugins) ? index.plugins as Array<Record<string, unknown>> : [];
if (!Array.isArray(index.plugins)) problems.push('plugins must be a list');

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
  const extra = Object.keys(plugin ?? {}).filter((key) => !['name', 'repo', 'provides', 'description', 'minArra'].includes(key));
  if (extra.length) problems.push(`${where}: unknown field ${extra.join(', ')}`);
});
const names = plugins.map((plugin) => String(plugin?.name));
if (names.join('\n') !== [...names].sort().join('\n')) problems.push('plugins must be sorted by name');

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`ok: ${plugins.length} plugins`);
