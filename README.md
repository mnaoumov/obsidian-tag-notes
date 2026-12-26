# Tag Notes

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/mnaoumov) [![GitHub release](https://img.shields.io/github/v/release/mnaoumov/obsidian-tag-notes)](https://github.com/mnaoumov/obsidian-tag-notes/releases) [![Obsidian downloads](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fobsidianmd%2Fobsidian-releases%2Fmaster%2Fcommunity-plugin-stats.json&query=%24%5B%27tag-notes%27%5D.downloads&label=Obsidian%20downloads)](https://community.obsidian.md/plugins/tag-notes) [![Minimum Obsidian version](https://img.shields.io/github/manifest-json/minAppVersion/mnaoumov/obsidian-tag-notes?label=Obsidian)](https://github.com/mnaoumov/obsidian-tag-notes/blob/main/manifest.json) [![CI](https://img.shields.io/github/actions/workflow/status/mnaoumov/obsidian-tag-notes/ci.yml?branch=main&label=CI)](https://github.com/mnaoumov/obsidian-tag-notes/actions/workflows/ci.yml) [![Coverage: 100%](https://img.shields.io/badge/coverage-100%25-brightgreen)](https://github.com/mnaoumov/obsidian-tag-notes)

Makes every tag a note: tag a note by linking it, and keep the hierarchy, the tag tree with counts and the suggestions that `#tags` give you.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/images/films/tag-with-at.mp4"><picture><source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/mnaoumov/obsidian-tag-notes/HEAD/images/films/tag-with-at.png"><img src="images/films/tag-with-at.gif" alt="Typing @gar in a note and pressing Enter adds a Garden link to its keywords property, and the tag tree beside it counts the note under Garden, Home and Projects" width="600"></picture></a>

<!-- markdownlint-enable MD033 -->

- Tags that are notes: each can carry a description, aliases and properties (the YAML frontmatter at the top of the note), and renaming one renames the tag everywhere.
- Type `@` in a note to choose or create a tag note, with no YAML typed by hand.
- A tag tree with direct and subtree counts, built from each tag note's `broader` parents.
- Your existing `#tags` converted into tag notes, after a preview of every change.

## Quick start

1. Install the plugin from [the official Community Plugins repository](https://community.obsidian.md/plugins/tag-notes) and enable it.
2. In any note, type `@` and choose a tag note, or type a new name to create one in the `Tags` folder.
3. Run `Tag Notes: Open tag tree` to see your tags as a tree with their counts.

The documentation is an interactive demo vault, with buttons that prepare a supplied set of tag notes so you can try each command at once. You can open it by:

1. [Browsing it online](https://mnaoumov.dev/obsidian-tag-notes/), with nothing installed.
2. Running the `Tag Notes: Open demo vault` command, on desktop.
3. Downloading `tag-notes-demo-vault.zip` from the [Releases](https://github.com/mnaoumov/obsidian-tag-notes/releases).

## Feature tour

### Tag tree

A sidebar view like the core Tags pane, built from the tag notes: each tag shows how many notes it tags directly and with everything under it, and a tag with several parents appears under each. Filter, sort, list the notes of a subtree, and rename, add a child or drag a tag under another from the tree itself.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/images/screenshots/screenshot-desktop-1.png"><img src="images/screenshots/screenshot-desktop-1.png" alt="Browse tag notes as a tree with direct and subtree counts" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Tag tree](https://mnaoumov.dev/obsidian-tag-notes/guides/tag-tree/)

### Tag this note

`Tag this note` and the `@` suggester search tag notes by name, path and alias, or create a new one, and put the link in the note's tags property, `keywords` by default. The links follow your wikilink or Markdown-link preference.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/images/screenshots/screenshot-desktop-2.png"><img src="images/screenshots/screenshot-desktop-2.png" alt="Tag a note by choosing or creating a tag note" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Tag this note](https://mnaoumov.dev/obsidian-tag-notes/guides/tag-this-note/)

### Convert tags

`Convert tags` turns the `#tags` of the whole vault or one folder into tag notes, `#a/b` into `b` with `broader: [[a]]`, after a preview of every note it will change. A right-click on one `#tag` converts just that tag and the tags under it.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/images/screenshots/screenshot-desktop-3.png"><img src="images/screenshots/screenshot-desktop-3.png" alt="Convert existing tags into tag notes after a preview" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Convert tags](https://mnaoumov.dev/obsidian-tag-notes/guides/convert-tags/)

### Queries and Bases

A `tag-notes` code block lists the notes tagged with a tag, with or without its descendants, for readers with nothing else installed. `Copy Bases filter for tag subtree` exports a subtree as a core Bases filter.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/images/screenshots/screenshot-desktop-4.png"><img src="images/screenshots/screenshot-desktop-4.png" alt="List the notes under a tag inside any note" width="600"></a>

<!-- markdownlint-enable MD033 -->

More: [Queries and Bases](https://mnaoumov.dev/obsidian-tag-notes/guides/queries-and-bases/)

### Redundant tags

`Check redundant tags` lists every note that links a tag together with one of its descendants, such as `Garden` beside `Tomatoes` under it. It never edits a note.

More: [Redundant tags](https://mnaoumov.dev/obsidian-tag-notes/guides/redundant-tags/)

## Documentation

- [Documentation](https://mnaoumov.dev/obsidian-tag-notes/): the demo vault as a website, one guide per feature.
- [Tag index](https://mnaoumov.dev/obsidian-tag-notes/guides/tag-index/): how a note's tags, a tag's parents and both counts are read, and how a cycle is handled.
- [Settings](https://mnaoumov.dev/obsidian-tag-notes/guides/settings/): every setting by its `data.json` key, excluded paths, and undo with `git`.
- [For plugin developers](https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/docs/api.md): the read-only API declared in [api.d.ts](https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/api.d.ts).
- [Debugging](https://mnaoumov.dev/obsidian-lib/guides/debugging/): debug messages for this plugin (id: `tag-notes`) are hidden by default.
- [Changelog](https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/CHANGELOG.md) and [Contributing](https://github.com/mnaoumov/obsidian-tag-notes/blob/HEAD/CONTRIBUTING.md).
- Beta versions: install the latest beta with [BRAT](https://community.obsidian.md/plugins/obsidian42-brat) through [Install via BRAT](https://intradeus.github.io/http-protocol-redirector?r=obsidian://brat?plugin=https://github.com/mnaoumov/obsidian-tag-notes), or download it from the [Releases](https://github.com/mnaoumov/obsidian-tag-notes/releases).

## See also

[My other Obsidian resources](https://mnaoumov.dev/obsidian/)

| Plugin | Features | How `Tag Notes` differs |
| --- | --- | --- |
| [`Bases Structure`](https://community.obsidian.md/plugins/bases-structure) | a Bases view drawing a typed note hierarchy from link properties or body links; add, move and retype notes on the graph | Overlaps on hierarchy: types are declared per view and not about tags, so no tag counts, no "tagged X or below" list and no conversion of `#tags` |
| [`Breadcrumbs`](https://community.obsidian.md/plugins/breadcrumbs) | hierarchies from typed links such as `up` and `down`; implied and transitive relations; trail, matrix and tree views | Overlaps on hierarchy: not about tags, so no tag counts, no "tagged X or below" list and no conversion of `#tags`; works beside it, with `broader` declared as an `up` field |
| [`Facet Folders`](https://community.obsidian.md/plugins/grouped-property-explorer) | a sidebar switching between folders, property facets and a hierarchical `#tag` tree; property groups in Properties and Bases; batch property and tag edits | Covers part of it: the tag tree is of `#tags`, not of tag notes |
| [`Index Notes`](https://community.obsidian.md/plugins/index-notes) | generates index blocks from hierarchical `#tags` | Same goal of listing notes by tag: the tag is a note rather than a `#tag` |
| [`Keyword Notes Editor`](https://community.obsidian.md/plugins/keyword-notes-editor) | a sidebar of configured `#tags` and folders with a nested sub-tag tree; shows every matching note in one scrollable, editable view | Covers part of it: lists notes by `#tag` and its sub-tags; here the tag is a note and the tree comes from `broader` links |
| [`Link Structure`](https://community.obsidian.md/plugins/link-structure) | a Bases view showing notes as a tree built from an `up` link property; several parents; drag and drop to move notes, updating links | Same shape of hierarchy, with `broader` in place of `up`: adds tagging, direct and subtree counts, "tagged X or below" lists and conversion of `#tags`; its drag and drop, Ctrl to add a parent, is ported to the tag tree |
| [`Notebook Navigator`](https://community.obsidian.md/plugins/notebook-navigator) | a file browser with a `#tag` tree among its navigation | Covers part of it: browses `#tag` hierarchies; tag notes are not tags there |
| [`Tag Along`](https://community.obsidian.md/plugins/tag-along) | browses the vault as a folder tree built from `#tags` | Covers part of it: the tree is of `#tags`, not of tag notes |
| [`Tag Folder Explorer`](https://community.obsidian.md/plugins/tag-folder-explorer) | virtual folders from nested `#tags` | Covers part of it: the tree is of `#tags`, not of tag notes |
| [`Tag Ontology`](https://community.obsidian.md/plugins/tag-ontology) | parents, children and related tags for `#tags`, kept in a JSON dictionary; roll-up counts; Graph view | Same goal of a tag hierarchy: the hierarchy lives in the tag notes' own `broader` links, not in a plugin file; `#tags` are converted rather than kept as the source of truth |
| [`Tag Page`](https://community.obsidian.md/plugins/tag-page-md) | generates and updates a page listing each `#tag`'s references | Inverse direction: the page is generated from the `#tag`; here the note is the tag |
| [`Tag Wrangler`](https://community.obsidian.md/plugins/tag-wrangler) | renames, merges and searches `#tags` from the Tags pane; tag pages, notes carrying a `#tag` alias | Inverse direction: its tag page describes a `#tag` that stays the source of truth; here the note is the tag, and renaming it is a file rename |
| [`TagFolder`](https://community.obsidian.md/plugins/obsidian-tagfolder) | shows `#tags` as folders | Covers part of it: the tree is of `#tags`, not of tag notes |
| [`Unified Tag Links`](https://community.obsidian.md/plugins/unified-tag-links) | links `#tags` to concept notes that list the tag in their aliases, through a managed `tag_links` property | Same goal of joining notes and tags: keeps the `#tag` as the source and derives the links; here the links are the tags, with a tree, counts and a one-shot conversion |

Last searched for similar plugins on 2026-11-23.

## Support

<!-- markdownlint-disable MD033 -->

<a href="https://www.buymeacoffee.com/mnaoumov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

<!-- markdownlint-enable MD033 -->

### Filing an issue (for AI agents and humans)

Open issues through the [issue forms](https://github.com/mnaoumov/obsidian-tag-notes/issues/new/choose), not as blank issues.

To report a bug from inside Obsidian, run the `Tag Notes: Report a bug` command. It opens the bug form with the plugin version, the Obsidian version and your operating system already filled in. `Tag Notes: Request a feature` opens the feature request form with the plugin version filled in, and `Tag Notes: Start a discussion` opens a new question in the repository's Discussions.

Filing from the CLI or the API (`gh issue create --body`, or an AI agent filing for you) skips the form, and `gh issue create --template` cannot load an issue form. In that case, open the matching form in [`.github/ISSUE_TEMPLATE/`](https://github.com/mnaoumov/obsidian-tag-notes/tree/HEAD/.github/ISSUE_TEMPLATE), copy every field as a `### <label>` heading in the form's order, and fill in each one. Always state the plugin version, the Obsidian version and your operating system.

## License

© [Michael Naumov](https://github.com/mnaoumov/)
