# arra-plugins

The index of plugins for [arra-oracle](https://github.com/Soul-Brews-Studio/arra-oracle-v3). One file, `index.json`, is the
whole registry: arra reads it to show plugins that exist but are not installed yet (the Studio's Plugins > Available tab,
and `arra plugin search`).

## Use

Nothing to install. arra fetches `index.json` at most once an hour and keeps the last good copy, so the list still shows
when you are offline. The same file is served two ways; either works as `ORACLE_PLUGIN_INDEX`:

- raw from the repo: `https://raw.githubusercontent.com/Soul-Brews-Studio/arra-plugins/main/index.json` (arra's default)
- GitHub Pages: `https://soul-brews-studio.github.io/arra-plugins/index.json` (plus a readable list at the site root)

```
arra plugin search                     # everything in the index that you do not have
arra plugin search brain               # by text
arra plugin search --provides page     # by what a plugin provides
arra plugin install Soul-Brews-Studio/arra-brain-view
```

A private fleet can point arra at its own file: `ORACLE_PLUGIN_INDEX=https://example.com/index.json`.

## The file

```json
{
  "version": 1,
  "plugins": [
    { "name": "brain-view", "repo": "Soul-Brews-Studio/arra-brain-view", "provides": ["page", "menu"],
      "description": "One or two sentences.", "minArra": "26.12.8", "depends": ["viz-data"] }
  ]
}
```

| field | rule |
|---|---|
| `name` | the plugin's own `name` in its `plugin.json`: lowercase letters, digits and `-`, at most 64 characters, unique in this file |
| `repo` | `owner/repo` on GitHub; the repo's root holds `plugin.json` |
| `provides` | what it adds: `page`, `menu`, `mcp`, `api`, `cli`, `server`, `embedder` |
| `description` | plain text, at most 500 characters |
| `minArra` | the oldest arra version it was tested on (optional) |
| `depends` | the plugins it needs (optional): names, or `{ "name": "range" }`, or a mix, like `depends` in `plugin.json`. A name is another entry of this file or a core plugin (`viz-data`, `knowledge`, `search`, `dashboard`, `admin`, `pulse`, `hub`, `oracle-dig`); never itself, never a cycle. A range is `>=26.12.8`, `^26.12.0`, `26.12.x` or `*` |

An entry is a pointer, never a manifest. arra reads these fields and nothing else; installing clones the repo and
checks its own `plugin.json`. A plugin starts off until you turn it on.

Installing a plugin installs the plugins it `depends` on that are not installed yet, found by name in the indexes arra
reads (this one first), and says which it added. A dependency in no index, outside its version range, or a cycle refuses
the whole install. Keep `depends` here the same as in the plugin's own `plugin.json`: arra plans the install from this
file, then checks each cloned `plugin.json`.

## Add a plugin

1. Your plugin lives in a public GitHub repo with `plugin.json` at its root and a README whose first section is Install.
2. Add one entry to `index.json`, keeping the list sorted by `name`.
3. Run `bun check.ts` (it must print `ok`), then open a pull request.

## Notes

- `check.ts` enforces the rules in the table and fails on a duplicate name, a `depends` that names nothing known, itself or a cycle. CI runs it on every pull request.
- Removing a plugin from the index does not uninstall it anywhere; it only stops it being offered.

## Development

```
bun check.ts        # validate index.json
```
