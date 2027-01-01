# AGENTS.md

This file provides guidance to AI coding agents working with code in this repository.

## Filing an issue (for AI agents and humans)

Open issues through the [issue forms](https://github.com/mnaoumov/obsidian-tag-notes/issues/new/choose), not as blank issues.

Filing from the CLI or the API (`gh issue create --body`, or an AI agent filing for you) skips the form, and `gh issue create --template` cannot load an issue form. In that case, open the matching form in [`.github/ISSUE_TEMPLATE/`](https://github.com/mnaoumov/obsidian-tag-notes/tree/HEAD/.github/ISSUE_TEMPLATE), copy every field as a `### <label>` heading in the form's order, and fill in each one. Always state the plugin version, the Obsidian version and your operating system.

## Overview

`Tag Notes` makes a tag a **note**. A note is tagged by **linking** that tag note from a frontmatter property, and the plugin gives tag notes what `#tags` and the core Tags pane give `#tags`: a hierarchy, a tree with counts, "notes tagged X or anything under X", fast typing, and a one-shot migration from existing `#tags`.

Why a note instead of a `#tag`:

- A tag note is visible and editable with no tool: it can carry a description, aliases, links and its own properties.
- A misspelt link shows as unresolved; a misspelt `#tag` silently becomes a new tag.
- Renaming a tag note is a file rename, so Obsidian rewrites every link to it.

What is lost against `#tags` is the convenience: `#parent/child` hierarchy, the Tags pane's tree and counts, and typing `#` to get suggestions. This plugin brings those back on top of tag notes.

What already exists, so the plugin does not rebuild it:

- **`Breadcrumbs`** (`breadcrumbs`) builds hierarchies from typed links in general (`up`/`down`), with implied and transitive relations and a tree view of a note's surroundings. It is not about tags: no tag counts, no migration from `#tags`, no "tagged X or below" query. Both plugins can run side by side; the parent property here can also be declared as an `up` field there.
- **`Tag Wrangler`** (`tag-wrangler`) has tag pages, a note carrying a `#tag` alias, but the `#tag` stays the source of truth.
- **`Tag Ontology`** (`tag-ontology`) keeps parents, children and roll-up counts in a JSON dictionary and draws them in the Graph view; `#tags` stay the source of truth.
- **`Tag Page`** (`tag-page-md`) and **`Index Notes`** (`index-notes`) generate pages or index blocks from `#tags`.
- Tag-tree explorers (`obsidian-tagfolder`, `tag-folder-explorer`, `tag-along`, `notebook-navigator`) browse `#tag` hierarchies.

None of them makes the note the tag. That inversion is this plugin's whole scope.

## The documentation site is the demo vault

`https://mnaoumov.dev/obsidian-tag-notes/` is built from `demo-vault/` by `npm run docs:build` (`buildPluginDocsSite` from `@mnaoumov/obsidian-dev-toolkit/docs-site/plugin-docs-site`, configured in `scripts/docs-site-config.ts`), and deployed by `.github/workflows/build-pages.yml` on each release or a dispatch on `main`. A numbered vault-root note becomes `guides/<slug>/` with its number dropped (`06 Tag tree.md` is `guides/tag-tree/`), `00 Start.md` is the home page, and other notes are pages under `vault/`. Renaming a numbered note therefore moves its URL, which the README links to. The generated pages under `docs/src/content/docs/` are gitignored.

**`.github/workflows/ci.yml` runs the gate, then `npm run docs:build`, on every push to `main` and every pull request**, so a documentation page that does not build fails there and not after a release. It calls the toolkit's `obsidian-plugin-ci.yml`.

## Current state

The repo was generated on 2026-10-26 with `create-obsidian-plugin` (preset `all-in-one`, CSS, desktop and mobile, the unofficial API subset, no editor extensions). Its answers are in `.create-obsidian-plugin.json`, so re-running the generator in this folder updates every file not edited by hand. The first release, 1.0.0, was cut on 2026-11-04 with `minAppVersion` 1.15.0. The plugin was submitted to the community directory on 2026-11-05 and is listed at <https://community.obsidian.md/plugins/tag-notes>, so the README's `## Installation` opens on the listed form.

The metadata index, settings, version 1 API, tag tree, migration, tagging picker, code block and Bases command are implemented. `src/tag-index.ts` reads only metadata-cache frontmatter links; it never writes notes. `src/plugin.ts` builds the index once the layout and the metadata cache are both ready (`CallbackMetadataCacheReadyComponent`), then wires metadata `changed`/`deleted`/`resolve`, rename and settings events and refreshes open tree views and query blocks when the index changed. The generated sample commands and setting have been removed.

`src/queries/` implements the `tag-notes` code block and `Copy Bases filter for tag subtree` command. The block accepts YAML `tag` (a source-relative note path) and optional boolean `includeDescendants` (default false); unknown keys and malformed values show an inline error. Lists are distinct, sorted by path and use native internal links. Render children refresh with the index and are removed from the refresh set when unloaded. The command searches existing tag paths and aliases, rejects stale selections and copies an escaped expression over the configured tags property using `list(...).contains(link(...))`. Bases retains Markdown property links as strings, so the export also captures their existing spellings with source-folder guards. The export expands the current subtree as a snapshot; recopy after hierarchy, path, property or Markdown-link spelling/folder changes. Clipboard success and failure produce notices. Neither feature writes notes.

The `Convert tags` command opens a vault/folder preview listing all source notes, reused tag notes to update, and each tag-to-note mapping. `src/migrations/tag-migration.ts` parses fresh content with the native metadata parser, preserves hierarchy through parent links, disambiguates repeated leaf names using their full parent paths and adds leaf aliases. Existing notes are reused in place; the command does not move them. The `inlineTagConversion` setting chooses keep, link (default) or remove. Core generates links after all targets exist, honoring Markdown and wikilink preferences. Invalid properties, unsafe filenames and ambiguous matches stop the preview. Content snapshots and atomic per-file processing reject concurrent edits; the operation is not a vault-wide transaction, so a write failure can leave a partial migration. Re-preview after reviewing any failure. Creation refuses existing paths; migration never deletes files. Both `preview` and `apply` report `{ step, done, total }` to an `onProgress` listener from the `withProgress` generator around each of their loops, and the dialog draws it as a bar in its own element, not through `loop()`'s notice, which would cover the dialog on a phone. A preview takes an `abortSignal`: changing the scope or closing the dialog stops it before its next note.

**Convert #tag to tag note** converts one tag and the tags under it (case-insensitive) through the same `TagMigration`: `preview(folder, { tag, tagNote })` filters each note's inline tags and core `tags` values to the scope, leaves every other value in place (an emptied core property is removed, an already empty one left alone), and counts leaf collisions over every tag in the folder, so it names tag notes as the full run would. `tagNote` makes an existing note the root tag's note, with the tag's leaf as an alias when the names differ. `MigrationModal` takes the optional `tag` and then shows a **Tag note** row (`Choose existing note` through `obsidian-lib`'s `selectItem`, `Use default`); its commit summary is `Convert #<tag> in <folder>`. `src/migrations/convert-tag-menus.ts` (`ConvertTagMenusComponent`, adapted from the Promote item of `Unified Tag Links`, MIT, notice kept in the file header) adds the item to `editor-menu` when the caret is on a tag the metadata cache and the editor text agree on, to `Tag Wrangler`'s `tag-wrangler:contextmenu` menu, and to the core Tags pane: a `contextmenu` listener on each `tag` view's container finds the row through the unofficial `tagDoms[*].selfEl`/`tag` and opens its own menu one task later, unless a `Tag Wrangler` menu event fired during the same dispatch (before or after this listener). `convert-tag-menus.cross-platform.integration.test.ts` drives both menus in a real Obsidian.

Convert runs through `obsidian-lib`'s `BulkOperationCommitComponent` (`plugin.ts` hands the modal a `runBulkOperation` callback). With `shouldCommitBulkOperations` on (desktop only, off by default) and the vault inside a `git` work tree, each run is `chore: before OP<n>` plus `OP<n>: Convert tags in <folder>` (or `in entire vault`), and the registered `Undo a bulk operation...` command reverts one. `TagMigration.apply` does not use `loop()`, so it calls `reportBulkOperationProgress()` after each tag note it creates and each note it processes, keeping the lock's heartbeat fresh. `src/migrations/bulk-operation-commits.desktop.integration.test.ts` git-inits the shared test vault for itself, asserts the two commits and that a revert restores the vault, and removes `.git` afterwards.

The `Open tag tree` command opens or reuses a left-sidebar view. `src/tag-tree-view.ts` renders collapsible branches, direct/subtree counts, name/count sorting, an ancestor-preserving path filter and distinct subtree note lists. A tag appears under each parent. Context actions rename through the file manager, create a child in the configured tag folder using the vault's link format, reveal in the File explorer, and collapse or expand every tag at the clicked tag's level (offered only when some tag at that level has children; adapted from `Tag Wrangler`'s Tags-pane menu, ISC, notice kept on `setCollapsed`). Toolbar icon buttons collapse all and expand all; collapse is per tag note, so a tag with several parents folds under each. Creation writes the parent property together with the new note; existing paths are never overwritten. Errors are shown through the plugin notice component. Collapse, filter, sort and selection are held for the view's lifetime.

The `Check redundant tags` command opens `src/checks/redundant-tags-modal.ts`, a read-only list grouped by note of every note whose tags property links a tag together with one of its descendants, each row naming the redundant ancestor and the narrower tags implying it; a note path opens the note. The rows come from `TagIndex.getRedundantTags()`, also on the API (version 1.1.0), sorted by note path then tag path and reusing the cached descendant sets. It is adapted from `Tag Ontology`'s dictionary check (`packages/tag-ontology/src/core/usage.ts`, MIT, notice kept on the method); that check's facet and note-title exceptions have no counterpart here and were not ported. A fix-up command that removes the redundant links is a separate decision. The demo note is `07 Redundant tags`.

Rows are draggable (HTML5 drag and drop, so desktop only). Each row remembers the parent branch it was rendered under. A drop on another row calls `moveTag` in `src/tag-tree-drop.ts`, which rewrites only the dragged tag note's parent property through `processFrontMatter`: the link resolving to that branch's parent is replaced by a `generateMarkdownLink` to the target, or, with Ctrl (Cmd on macOS, `Platform.isMacOS`), the target is added and the old parent kept. A drop on empty tree space removes the branch's parent link, making a root. A target that is the tag or one of its descendants is refused with a notice. A parent property that is not a string or a list of strings is left unchanged with an error. The rewrite and cycle check are adapted from `Link Structure` (MIT), whose notice heads that file.

The `excludedPaths` setting (one entry per line in a text area; `src/excluded-paths.ts`, first adapted from `Unified Tag Links`' Excluded folders setting, MIT, notice kept in the file header) keeps the notes it matches out of the index as tagged notes and out of the tag-folder listing: their tags property is ignored, though a link from a real note still makes such a note a tag. `TagMigration.preview` skips them both as sources and as candidates for an existing tag note. Entries take `obsidian-lib`'s `PathSettings` syntax (plain path, glob, `/regular expression/`, all case-insensitive), are validated with `pathsValidator`, and are matched through one `PathSettings` built per index rebuild and per preview (`createExcludedPathMatcher`), never by hand. The setting was `excludedFolders` (literal folders) up to 1.2.0; `PluginSettingsComponent.registerLegacySettingsConverters` moves a saved one to `excludedPaths`, escaping `*`, `?`, `[` and `\` with `convertLegacyExcludedFolder` so each folder keeps its meaning.

**The index is updated per note, never by walking the vault.** `TagIndex.rebuild()` reads every note and runs only for the first build and a settings change. Each metadata or rename event calls `invalidate(file)`, and one debounced (100 ms) `update()` reads the invalidated notes again. A vault of 35,000 notes costs one cache read per edited note, which `tag-index-update.test.ts` bounds.

- **Links of unedited notes:** a link can start to lead elsewhere only when a file with the name it asks for appears, moves or goes. `update()` therefore also reads the notes whose property links ask for the old or new name of such a file (`notesByLinkName`). Any vault file counts, not only a note, because `[[Node.js]]` leads to a file `Node.js` before a note `Node.js.md`; the vault `create` event is listened to for this. A file opened from outside the vault (`TExternalFile`) fires the same events and is never indexed. The name lookup also covers a move that keeps the file name, for which Obsidian resolves only the links that led to that name before. The per-note `resolve` event, not the vault-wide `resolved`, is listened to as well: a plugin that adds frontmatter links announces them with it.
- **The hierarchy is always derived whole** from the links already read, without the metadata cache, and only when a parent link, the set of tags or a tag's path changed. Cycle breaking depends on the order of every edge, so a partial update of it would differ from a rebuild. Edges are considered in sorted note-path order, with each cyclic closing edge excluded. An unchanged cycle is reported once; repairing it permits a later recurrence to be reported again. Descendants are cached on demand until the hierarchy is derived again; traversals are iterative. Parent targets reached through `broader` are included even outside the configured folder.
- **Views:** `update()` returns whether anything the index reports changed. Query blocks and tree views refresh only then; otherwise a block refreshes only when its own tag path now leads to another note (`refreshIfTagMoved`).
- **Parity:** a change to the index must keep the randomized test in `tag-index-update.test.ts` green. It compares every updated index with a fresh rebuild.

Metadata events that arrive before the first build are ignored, because that build reads the finished cache anyway.

The self-contained root `api.d.ts` is the consumer contract. The plugin publishes it through `obsidian-lib`'s registry under `tag-notes`, API version `1.1.0` (1.1.0 added `getRedundantTags`); the same API is available at `app.plugins.plugins['tag-notes'].api`. Returned arrays are copies. Unknown files return empty relationships and zero counts; callers use current vault `TFile` objects. The API is empty until the initial metadata/layout and settings load complete.

Verification: `npm run gate` includes the 100% unit-coverage threshold. The demo vault's `demoSetup.ts` and `startup.ts` are checked too: `build:compile` type-checks them through the project reference `demo-vault/_assets/CodeScriptToolkit/tsconfig.json`, and `lint` applies the source rules to them. `package.json` overrides `obsidian-integration-testing` to the root version, because the toolkit's peer range does not yet admit 18.x. Unit workers are capped at two. `npm run test:integration:desktop` exercises real link resolution, counts, changes, renames, deletion, reload and cycle handling in an isolated vault. The migration's cross-platform suite drives the real command, folder preview, cancellation and confirmed conversion, including Markdown links and colliding leaves, on desktop and Android. Set `OBSIDIAN_VERSION` to select a particular installed/public/catalyst channel.

Releasing: `.github/workflows/release.yml` takes both paths. `gh workflow run release.yml -f bump=patch` (or the Actions tab) cuts the release on CI: the reusable workflow runs the gate on the head of `main`, makes the release commit and tag, publishes, and then fast-forwards `main`; `-f dry-run=true` pushes nothing. A local `npm run release` pushes the tag, and the same file releases it in tag mode. The release run also runs the desktop integration suite, then the Android one on an emulator. Integration-test code sets vault config only through `lib.useVaultConfig`, restored in a `finally`, never a bare `vault.setConfig` (`obsidian-dev-toolkit/no-bare-vault-set-config`).

The demo vault documents every headline feature, one numbered note each (`01 Tag index` to `06 Tag tree`), with buttons that configure the supplied `Materials/` and the coverage and button suites guarding them. `npm run capture:screenshots` rewrites the five desktop and five mobile store screenshots in `images/screenshots/` from that vault: desktop first, then Android on the 900x1600 `obsidian_screenshots` AVD. The capture suites match no standard project glob, so `npm run test:integration` never rewrites the PNGs; their shared frames are staged in `src/test-helpers/screenshot-stages.test.helper.ts`, and the tag-tree frame runs last because it deletes the other walkthroughs' tag notes from the temporary vault.

## Design

### The data model

**Everything the plugin reads is plain, tool-free data; only the derived views need the plugin.**

- **A note's tags** are links in one frontmatter property, `keywords` by default (setting `tagsPropertyName`). One link may be a plain string and several a list; every reader accepts both shapes, and every writer writes a string for one link and a list for several (`src/property-values.ts`), so a first tag is a string and a second turns it into a list. The parent property follows the same rule. `keywords` is schema.org's name for exactly this (`CreativeWork.keywords`, whose values may be `DefinedTerm`s). It cannot be the core `tags` property: Obsidian types that one as tag strings and does not index links in it.
- **A tag note** is any note that some note's tags property links to, wherever it lives. The tag folder (`Tags` by default, setting `tagFolderPath`) is only where the plugin **creates** new tag notes, and the tree also shows tag notes in that folder that nothing links to yet.
- **A tag's parents** are links in the tag note's own list property, `broader` by default (setting `parentPropertyName`). `broader` is SKOS's name for a parent concept (`skos:broader`). It deliberately avoids `parent`, which vaults commonly use for people. A tag may have several parents (`#status/cancelled` and `#project/cancelled` can be one concept or two); a cycle is detected, reported once with the notes involved, and broken at the edge that closed it for every derived view, without editing any note.
- **Links in a note's body** to a tag note are mentions, not tags. Only the property tags a note, so a count never depends on prose.

### The index

One in-memory index, built from the metadata cache once the layout and the metadata cache are both ready, and kept current from `metadataCache` `changed`/`deleted`/`resolve`, vault `rename` and settings events:

- tag note to the notes tagged with it directly, and the reverse;
- tag note to its parents and children;
- for every tag note, its descendant set, computed on demand and cached until the hierarchy changes.

Counts are reported both ways, **direct** and **with descendants** (distinct notes, so a note tagged with a parent and a child counts once). The index never writes a file.

### Commands and views

- **Tag tree** view (left sidebar, like the core Tags pane): the tag notes as a tree by `broader`, each with its two counts; a tag with several parents appears under each. Click opens the tag note; a secondary action lists the notes of its subtree in the view. Context menu: rename (a file rename, so links follow), new child tag (creates a note in the tag folder with `broader` set), reveal in the File explorer. Drag a tag onto another to move it there, Ctrl to add a parent instead, or onto empty space to make it a root. A sort (name or count) and a filter box.
- `Tag this note` command and an `@` suggester: typing the trigger (`@` by default, setting `suggestTrigger`) in the editor lists tag notes by name and alias, plus "create tag note" for a new name. Choosing one removes the typed text and adds the link to the note's tags property; `insertBodyLink` inserts a body link at the cursor instead. The trigger decision is recorded below.
- `Convert tags to tag notes` command: the migration. See below.
- **Convert #tag to tag note** on a tag's context menu (editor, core Tags pane, `Tag Wrangler`'s menu): the same migration and preview, scoped to that tag and the tags under it, into a new tag note or an existing note the user picks.
- **`tag-notes` code block**: lists the notes tagged with a tag, with or without descendants, for readers who do not install anything else.

### Tagging picker and trigger

`Tag this note` opens a searchable picker for tag notes, matching names, paths and aliases; each result shows its path so identical names remain distinct. A valid new name offers creation in the configured tag folder. Existing files are never overwritten. Selection adds a generated link to the tags property without duplicating links that resolve to the same file. Existing list values and other properties are preserved; a non-list or non-string value is rejected before creating a tag. `insertBodyLink` instead inserts a body mention without tagging the note. The command supports names containing spaces; inline completion ends at whitespace.

The default `suggestTrigger` is **`@`**, configurable in settings. An owned Obsidian 1.15.0 runtime probe confirmed that `Plugin.registerEditorSuggest` appends to `workspace.editorSuggest.suggests`, and the manager stops at the first matching suggester; core claims `#` before a plugin can handle it. The plugin keeps core's order intact. Typing `@` at a word boundary opens the tag picker; selection removes the trigger and query. Frontmatter and cached code sections are excluded. Stale selections are rejected, and a failed property write restores the trigger when the editor has not changed meanwhile. New notes created before a later failure remain in the vault; no cleanup deletes user files.

### The migration

A one-shot command over the whole vault or one folder, with a **preview first** (every note it will change, every tag note it will create) and nothing written until the user confirms.

- **`#a/b`** becomes tag note `b` with `broader: [[a]]`, and tag note `a` if missing. A leaf name used under two different parents (`#x/b`, `#y/b`) becomes `b (x)` and `b (y)`, each with `b` as an alias, because two parents of one leaf usually mean two concepts; the user can merge them afterwards with any note-merging tool.
- **`tags:` values** move to the tags property as links, and are removed from `tags:`.
- **Inline `#tags`** add the link to the tags property and are, by default, replaced in place by a link to the tag note, so the sentence keeps its meaning (setting `inlineTagConversion`: keep, link, or remove).
- An existing note whose name matches a tag is reused as its tag note, and moved into the tag folder only when the user asks.
- Links are written in the user's own link format (`app.fileManager.generateMarkdownLink`), so wikilink and markdown-link vaults both get what they use.

### API

A hand-written, self-contained root `api.d.ts`, published through the plugin registry under the id `tag-notes`: whether a file is a tag note; the tag notes of a note; the notes tagged with a tag, with an `includeDescendants` switch (off by default, the narrow meaning); a tag's parents, children, ancestors and descendants; and the two counts. `Dataview` and script users call it; a Bases view can filter on the tags property directly, and a command copies a Bases filter that expands a tag's subtree into the explicit list of links.
