# Settings

Open **Settings → Community plugins → `Tag Notes`** to choose where the plugin reads tags and parents. Changes apply live.

## Property names

1. `tagsPropertyName` defaults to `keywords`. This must be a list containing links to tag notes.
2. `parentPropertyName` defaults to `broader`. A tag note lists its parents here.

The two properties must differ and cannot use the core `tags` name, which Obsidian treats as tag strings rather than links. Blank or invalid values show a validation message and use the default.

## Tag folder

`tagFolderPath` defaults to `Tags`. Notes in this folder and its subfolders appear as tag notes even before anything tags them. Linked tag notes outside the folder are included too. An empty folder path includes the vault root. Use a vault-relative path with forward slashes, without `.` or `..` segments.

## Excluded paths

`excludedPaths` defaults to an empty list. Enter one entry per line under **Excluded paths**. Every entry is matched case-insensitively against the vault-relative path, in one of three forms:

1. A plain path, such as `Templates`, matches that folder or note and everything inside it.
2. A glob, an entry holding `*`, `?` or `[`: `*` stays within one folder, `**` crosses folders, `?` is one character and `[abc]` a character class. A glob with no `/`, such as `*.draft.md`, matches a name at any depth; one with a `/`, such as `Archive/*/Old`, starts at the vault root.
3. A regular expression between slashes, such as `/^Daily\/\d{4}/`.

Write a literal `*`, `?`, `[` or `\` in a path with a backslash before it (`\[Drafts]`). An entry that is not a valid glob or regular expression shows a validation message, and the list is then ignored until it is fixed.

An excluded note, such as a template carrying `keywords`, never counts as a tagged note: it adds nothing to a tag's counts and never appears in a subtree list or a `tag-notes` block. A real note may still link it as a tag. `Convert tags` leaves excluded notes unchanged and never reuses one as a tag note.

A vault saved by an older version under `excludedFolders` is moved to `excludedPaths` on load, each folder written as a plain path so it matches what it matched before, apart from letter case.

## Inline tag conversion

`inlineTagConversion` controls how `Convert tags` handles body tags: `keep` leaves them in place, `link` replaces each with a link (the default), and `remove` deletes them. Every mode adds links to the note's tags property. The setting applies only to the migration, which requires a preview and confirmation.

## Undo with git

`shouldCommitBulkOperations` is desktop only and off by default. When the vault is inside a `git` repository, every `Convert tags` run is recorded as two commits: `chore: before OP<n>` with whatever was pending, then `OP<n>: Convert tags in <folder>` (or `in entire vault`) with the run's own changes. `Tag Notes: Undo a bulk operation...` lists those runs and reverts the one you pick with `git revert`; a conflict is left for you to resolve. It uses the system `git`, so the repository's own config, hooks and filters apply.

## Typing assistance

1. `suggestTrigger`
   1. defaults to `@`. Type it at a word boundary, followed by a tag name or alias. Core claims `#` before plugin suggestions, so choose another non-empty trigger without whitespace.
2. `insertBodyLink`
   1. defaults to `false`. When enabled, choosing a tag inserts a body mention instead of adding a property link. It applies to both the command and inline suggestions. Body mentions do not tag the note.

See [Tag this note](<./04 Tag this note.md>) to try both actions.

## Try a different property

```codescript-toolkit-button
---
caption: Use topics as the tags property
---
await require('/demoSetup.ts').setTagsPropertyName(app, 'topics');
```

Manual equivalent: enter `topics` under **Tags property**. Existing `keywords` lists no longer tag notes until you restore that setting; no note is rewritten.

```codescript-toolkit-button
---
caption: Restore keywords
---
await require('/demoSetup.ts').setTagsPropertyName(app, 'keywords');
```

Manual equivalent: enter `keywords` under **Tags property**.
