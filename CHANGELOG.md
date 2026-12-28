# CHANGELOG

## 1.3.0

This release has 4 new features, 2 fixes and 2 documentation changes. 8 maintenance commits (tests, build, CI, refactoring, dependencies) are not listed.

### New

- Add feedback after hitting preview in a conversion process ([#1](https://github.com/mnaoumov/obsidian-tag-notes/issues/1))
- **notice:** say that the plugin waits for Obsidian indexing to finish
- **commands:** add `Request a feature` and `Start a discussion`
- **settings:** match excluded paths with PathSettings

### Fixed

- **settings:** never save the defaults over settings that could not be read
- **manifest:** give manifest.json the README's one-line description

### Documentation

- **agents:** say that a CI release runs both integration suites
- add .env.example with every key of .env

## 1.2.0

This release has 1 new feature, 1 improvement and 9 documentation changes. 12 maintenance commits (tests, build, CI, refactoring, dependencies) are not listed.

### New

- **settings:** link the update notice straight to the repository changelog

### Improved

- build the tag index once the metadata cache is ready

### Documentation

- say properties, glossed as the YAML frontmatter, in UI and docs
- say property, glossed as the YAML frontmatter, in the tag index note
- rewrite the README to the four-audience skeleton
- record the tag-with-at demo film
- build the documentation site from the demo vault
- **readme:** add the missing comma to the Debugging section
- write the remaining command names as code
- write bare command names as code
- write command names as one code span

## 1.1.0

This release has 6 new features, 1 fix and 3 documentation changes. 3 maintenance commits (tests, build, CI, refactoring, dependencies) are not listed.

### New

- excluded folders whose notes never count as tagged, adapted from Unified Tag Links
- move a tag in the tag tree by drag and drop, Ctrl adds a parent, adapted from Link Structure
- convert one #tag and its sub-tags to a tag note from its context menu, adapted from Unified Tag Links
- collapse or expand every tag tree branch, or every tag at one level, adapted from Tag Wrangler
- add Check redundant tags, listing notes that link a tag next to its descendant
- read a tag or parent property holding one link as text, and write one link as text

### Fixed

- **deps:** keep `obsidian-lib` 12, which `obsidian-dev-toolkit` 13 still requires as a peer

### Documentation

- say the Open demo vault command is desktop-only
- refresh the See also comparison table
- switch the README to the plugin badge line

## 1.0.1

This release has 1 fix and 2 documentation changes. 8 maintenance commits (tests, build, CI, refactoring, dependencies) are not listed.

### Fixed

- load again after an update or Hot Reload instead of failing on an already published API

### Documentation

- open the README install section on the community directory listing
- link the changelog from the README

## 1.0.0

First release of `Tag Notes`: make every tag a note. A note is tagged by linking a tag note from a list property, and the plugin brings back what `#tags` give: a hierarchy, a tree with counts, "tagged X or anything under X", fast tagging, and a one-shot migration from existing `#tags`.

- **Tag notes and their hierarchy**: a note's tags are the links in its `keywords` list, and a tag note lists its parents in `broader`. A tag may have several parents. A cycle is reported once and broken without editing any note. Every tag has a direct count and a count with descendants, each note counted once.
- **Tag tree**: a sidebar view like the core Tags pane, with both counts, a filter, sorting by name or count, the notes of a subtree, and rename, new child tag and reveal in the File explorer on a right-click.
- **Tag this note** and the `@` suggester: choose a tag note by name, path or alias, or create one, and the link lands in the tags property. The trigger is configurable.
- **Convert tags**: turn the `#tags` of the whole vault or one folder into tag notes, `#a/b` into `b` with `broader: [[a]]`, after a preview of every note it will change. Inline tags can be kept, replaced by links or removed. In a vault kept in `git`, each run can be one commit that **Undo a bulk operation...** reverts.
- **Queries and Bases**: a `tag-notes` code block lists the notes tagged with a tag, with or without its descendants, and **Copy Bases filter for tag subtree** exports a subtree as a core Bases filter.
- An API for other plugins (`api.d.ts`, version 1.0.0) answers tag membership, relationships and counts.
- A demo vault ships with the release, with an **Open demo vault** command and a **Report a bug** command.
