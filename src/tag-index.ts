import type {
  App,
  CachedMetadata,
  TFile
} from 'obsidian';

import { ensureNonNullable } from '@mnaoumov/typescript-lib/type-guards';
import {
  parseLinktext,
  TExternalFile
} from 'obsidian';

import type {
  RedundantTag,
  TagCounts,
  TaggedNotesOptions,
  TagNotesApi
} from '../api.d.ts';
import type { PluginSettings } from './plugin-settings.ts';

import { createExcludedPathMatcher } from './excluded-paths.ts';
import { FileGroups } from './file-groups.ts';

/**
What the index read from one note, kept so that an update can compare it with the note's current state.
*/
interface IndexedNote {
  /**
  The names, as `getLinkName` gives them, of the files the links of both properties ask for, resolved or not. Only a
  file with one of these names can change where the links of an unedited note point.
  */
  readonly linkNames: ReadonlySet<string>;
  readonly parents: readonly TFile[];
  readonly path: string;
  readonly tags: readonly TFile[];
}

interface PropertyLinks {
  readonly names: readonly string[];
  readonly targets: readonly TFile[];
}

interface TagIndexConstructorParams {
  readonly app: App;
  readonly reportCycle: (paths: string[]) => void;
  readonly settings: () => PluginSettings;
}
type TagIndexGetTaggedNotesOptions = TaggedNotesOptions;
interface TagIndexReadLinksParams {
  readonly cache: CachedMetadata | null;
  readonly file: TFile;
  readonly property: string;
}

/**
Stands for a file that is not a note of the vault.
*/
const MISSING_NOTE: IndexedNote = { linkNames: new Set(), parents: [], path: '', tags: [] };
const NO_LINKS: PropertyLinks = { names: [], targets: [] };
const PATH_COLLATOR = new Intl.Collator();

/**
Derived data only: no vault writes, and callers receive independent arrays.

`rebuild` reads every note. `invalidate` and `update` then keep the index current by reading only the notes whose links
may have changed. The hierarchy is always derived whole from the links already read, so it is the same either way.
*/
export class TagIndex implements TagNotesApi {
  private readonly app: App;
  private readonly children = new Map<TFile, Set<TFile>>();
  private readonly descendants = new Map<TFile, Set<TFile>>();
  private readonly indexedNotes = new Map<TFile, IndexedNote>();
  private readonly invalidatedFiles = new Set<TFile>();
  private isExcluded = createExcludedPathMatcher([]);
  private isHierarchyStale = false;
  private readonly notesByLinkName = new FileGroups<string>();
  private parentPropertyName = '';
  /**
  The parents of each tag note. Its keys are all the tag notes, in path order.
  */
  private readonly parents = new Map<TFile, Set<TFile>>();
  private readonly reportCycle: (paths: string[]) => void;
  private reportedCycles = new Set<string>();
  private readonly settings: () => PluginSettings;
  private readonly tagFolderNotes = new Set<TFile>();
  private tagFolderPrefix = '';
  /**
  The notes tagged with each tag. A tag that no note links to has no group.
  */
  private readonly taggedNotes = new FileGroups<TFile>();
  private tagsPropertyName = '';

  public constructor(params: TagIndexConstructorParams) {
    this.app = params.app;
    this.settings = params.settings;
    this.reportCycle = params.reportCycle;
  }

  public getAncestors(tag: TFile): TFile[] {
    return [...this.collect(tag, this.parents)];
  }

  public getChildren(tag: TFile): TFile[] {
    return [...(this.children.get(tag) ?? [])];
  }

  public getCounts(tag: TFile): TagCounts {
    return {
      direct: this.taggedNotes.get(tag).size,
      withDescendants: this.collectTaggedNotes(tag).size
    };
  }

  public getDescendants(tag: TFile): TFile[] {
    return [...this.getDescendantSet(tag)];
  }

  public getParents(tag: TFile): TFile[] {
    return [...(this.parents.get(tag) ?? [])];
  }

  /**
  Adapted from the redundant-tag check of `Tag Ontology` (https://github.com/namhyeonko/obsidian-tag-ontology),
  `packages/tag-ontology/src/core/usage.ts`. Copyright (c) 2026 NamhyeonKo. MIT License.
  */
  public getRedundantTags(): RedundantTag[] {
    const result: RedundantTag[] = [];
    const notes = [...this.indexedNotes]
      .filter(([, indexedNote]) => indexedNote.tags.length > 1)
      .sort(([a], [b]) => compareByPath(a, b));
    for (const [note, indexedNote] of notes) {
      const tags = [...indexedNote.tags].sort(compareByPath);
      for (const tag of tags) {
        const descendants = this.getDescendantSet(tag);
        const narrower = tags.filter((other) => descendants.has(other));
        if (narrower.length > 0) {
          result.push({ narrower, note, tag });
        }
      }
    }
    return result;
  }

  public getTaggedNotes(tag: TFile, options: TagIndexGetTaggedNotesOptions = {}): TFile[] {
    const notes = options.includeDescendants ? this.collectTaggedNotes(tag) : this.taggedNotes.get(tag);
    return [...notes].sort(compareByPath);
  }

  public getTagNotes(): TFile[] {
    return [...this.parents.keys()];
  }

  public getTags(file: TFile): TFile[] {
    return [...(this.indexedNotes.get(file)?.tags ?? [])];
  }

  /**
  Marks a file whose links, path or existence may have changed. The next `update` reads it.

  @param file - The file.
  */
  public invalidate(file: TFile): void {
    this.invalidatedFiles.add(file);
  }

  public isTagNote(file: TFile): boolean {
    return this.parents.has(file);
  }

  /**
  Reads every note, with the current settings.
  */
  public rebuild(): void {
    this.indexedNotes.clear();
    this.invalidatedFiles.clear();
    this.notesByLinkName.clear();
    this.tagFolderNotes.clear();
    this.taggedNotes.clear();
    const settings = this.settings();
    const folder = settings.tagFolderPath.replaceAll(/^\/+|\/+$/gu, '');
    this.tagFolderPrefix = folder === '' ? '' : `${folder}/`;
    this.tagsPropertyName = settings.tagsPropertyName;
    this.parentPropertyName = settings.parentPropertyName;
    this.isExcluded = createExcludedPathMatcher(settings.excludedPaths);
    for (const file of this.app.vault.getMarkdownFiles()) {
      this.indexNote(file, this.readNote(file));
    }
    this.rebuildHierarchy();
  }

  /**
  Reads the invalidated files, and every note with a link that asks for the name of a file that appeared, moved or went.

  @returns Whether the tags, the hierarchy, a count or the path of a tag or tagged note changed.
  */
  public update(): boolean {
    const files = new Set(this.invalidatedFiles);
    for (const file of this.invalidatedFiles) {
      const oldPath = (this.indexedNotes.get(file) ?? MISSING_NOTE).path;
      // A file that is not a note counts too: the link `[[Node.js]]` leads to a file `Node.js` before a note `Node.js.md`.
      const newPath = this.checkInVault(file) ? file.path : MISSING_NOTE.path;
      if (oldPath === newPath) {
        continue;
      }

      for (const path of [oldPath, newPath]) {
        for (const note of this.notesByLinkName.get(getLinkName(path))) {
          files.add(note);
        }
      }
    }
    this.invalidatedFiles.clear();

    let isChanged = false;
    for (const file of files) {
      if (this.indexNote(file, file.extension === 'md' && this.checkInVault(file) ? this.readNote(file) : null)) {
        isChanged = true;
      }
    }
    if (this.isHierarchyStale) {
      this.rebuildHierarchy();
      isChanged = true;
    }
    return isChanged;
  }

  /**
  Checks whether a file still exists in the vault. A file opened from outside the vault fires the same events and is
  found by its path as well.

  @param file - The file.
  @returns Whether the file is in the vault.
  */
  private checkInVault(file: TFile): boolean {
    return !(file instanceof TExternalFile) && this.app.vault.getFileByPath(file.path) === file;
  }

  private collect(tag: TFile, edges: Map<TFile, Set<TFile>>): Set<TFile> {
    const result = new Set<TFile>();
    const pending = [...(edges.get(tag) ?? [])];
    for (let file = pending.pop(); file; file = pending.pop()) {
      if (result.has(file)) {
        continue;
      }

      result.add(file);
      pending.push(...ensureNonNullable(edges.get(file)));
    }
    return result;
  }

  private collectTaggedNotes(tag: TFile): Set<TFile> {
    const result = new Set(this.taggedNotes.get(tag));
    for (const descendant of this.getDescendantSet(tag)) {
      for (const note of this.taggedNotes.get(descendant)) {
        result.add(note);
      }
    }
    return result;
  }

  private findParentPath(start: TFile, target: TFile): null | TFile[] {
    const pending = [[start]];
    const visited = new Set<TFile>();
    for (let path = pending.pop(); path; path = pending.pop()) {
      const file = ensureNonNullable(path.at(-1));
      if (file === target) {
        return path;
      }
      if (visited.has(file)) {
        continue;
      }

      visited.add(file);
      for (const parent of ensureNonNullable(this.parents.get(file))) {
        pending.push([...path, parent]);
      }
    }
    return null;
  }

  private getDescendantSet(tag: TFile): Set<TFile> {
    let result = this.descendants.get(tag);
    if (!result) {
      result = this.collect(tag, this.children);
      this.descendants.set(tag, result);
    }
    return result;
  }

  /**
  The parents a tag note names, the ones that would close a cycle included.

  @param tag - The tag note.
  @returns The parents, none for a note that is linked to but not indexed yet.
  */
  private getParentLinks(tag: TFile): readonly TFile[] {
    return (this.indexedNotes.get(tag) ?? MISSING_NOTE).parents;
  }

  /**
  Replaces what the index holds of one file, and marks the hierarchy stale when its input changed.

  @param file - The file.
  @param newNote - What was read from it, or `null` when it is no longer a note of the vault.
  @returns Whether the note's tags changed, or the path of a tagged note.
  */
  private indexNote(file: TFile, newNote: IndexedNote | null): boolean {
    const oldNote = this.indexedNotes.get(file) ?? MISSING_NOTE;
    const { linkNames, parents, path, tags } = newNote ?? MISSING_NOTE;
    if (newNote) {
      this.indexedNotes.set(file, newNote);
    } else {
      this.indexedNotes.delete(file);
    }
    this.notesByLinkName.replaceKeys({ file, newKeys: linkNames, oldKeys: oldNote.linkNames });

    const isInTagFolder = newNote !== null && path.startsWith(this.tagFolderPrefix) && !this.isExcluded(path);
    if (isInTagFolder !== this.tagFolderNotes.has(file)) {
      this.isHierarchyStale = true;
      if (isInTagFolder) {
        this.tagFolderNotes.add(file);
      } else {
        this.tagFolderNotes.delete(file);
      }
    }

    const hasPathChanged = oldNote.path !== path;
    if (this.isTagNote(file) && (hasPathChanged || !haveSameFiles(oldNote.parents, parents))) {
      this.isHierarchyStale = true;
    }
    if (haveSameFiles(oldNote.tags, tags)) {
      return hasPathChanged && tags.length > 0;
    }
    if (this.taggedNotes.replaceKeys({ file, newKeys: tags, oldKeys: oldNote.tags })) {
      this.isHierarchyStale = true;
    }
    return true;
  }

  private readLinks(params: TagIndexReadLinksParams): PropertyLinks {
    const { cache, file, property } = params;
    const value: unknown = cache?.frontmatter?.[property];
    // A property holding one link may be a plain string; several links are a list.
    const isString = typeof value === 'string';
    if (!cache || (!isString && !Array.isArray(value))) {
      return NO_LINKS;
    }
    const names: string[] = [];
    const targets = new Set<TFile>();
    for (const link of cache.frontmatterLinks ?? []) {
      // Only the string itself or direct list entries: nested objects and body links are not tags.
      const suffix = link.key.slice(property.length);
      if (!link.key.startsWith(property) || (isString ? suffix !== '' : !/^\.\d+$/u.test(suffix))) {
        continue;
      }
      const { path } = parseLinktext(link.link);
      names.push(getLinkName(path));
      const target = this.app.metadataCache.getFirstLinkpathDest(path, file.path);
      if (target?.extension === 'md') {
        targets.add(target);
      }
    }
    return { names, targets: [...targets] };
  }

  private readNote(file: TFile): IndexedNote {
    const cache = this.app.metadataCache.getFileCache(file);
    const parentLinks = this.readLinks({ cache, file, property: this.parentPropertyName });
    // An excluded note (a template, say) is never a tagged note; a link from a real note still makes it a tag.
    const tagLinks = this.isExcluded(file.path) ? NO_LINKS : this.readLinks({ cache, file, property: this.tagsPropertyName });
    return {
      linkNames: new Set([...parentLinks.names, ...tagLinks.names]),
      parents: parentLinks.targets,
      path: file.path,
      tags: tagLinks.targets
    };
  }

  /**
  Derives the tag notes and their edges from the indexed notes. Edges are added in path order of the tags, and the edge
  that would close a cycle is left out, so the result does not depend on the order in which the notes were indexed.
  */
  private rebuildHierarchy(): void {
    this.isHierarchyStale = false;
    this.parents.clear();
    this.children.clear();
    this.descendants.clear();
    const tags = new Set<TFile>();
    // A parent is a tag too, and may lie outside the tag folder.
    const pending = [...this.tagFolderNotes, ...this.taggedNotes.getKeys()];
    for (let tag = pending.pop(); tag; tag = pending.pop()) {
      if (tags.has(tag)) {
        continue;
      }

      tags.add(tag);
      pending.push(...this.getParentLinks(tag));
    }
    const sortedTags = [...tags].sort(compareByPath);
    for (const tag of sortedTags) {
      this.parents.set(tag, new Set());
      this.children.set(tag, new Set());
    }
    const cycles = new Set<string>();
    for (const tag of sortedTags) {
      for (const parent of this.getParentLinks(tag)) {
        const path = this.findParentPath(parent, tag);
        if (path) {
          const paths = [tag.path, ...path.map((file) => file.path)];
          const key = [...new Set(paths)].sort().join('\n');
          cycles.add(key);
          if (!this.reportedCycles.has(key)) {
            this.reportCycle(paths);
          }
          continue;
        }
        ensureNonNullable(this.parents.get(tag)).add(parent);
        ensureNonNullable(this.children.get(parent)).add(tag);
      }
    }
    this.reportedCycles = cycles;
  }
}

function compareByPath(a: TFile, b: TFile): number {
  return PATH_COLLATOR.compare(a.path, b.path);
}

/**
The part of a file path or link path by which Obsidian looks up a link's target: the file name, in any letter case, with
or without `.md`.

@param path - The file path or link path.
@returns The name, the same for a link and for every note the link could point to.
*/
function getLinkName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1).toLowerCase().replace(/(?:\.md)+$/u, '');
}

function haveSameFiles(a: readonly TFile[], b: readonly TFile[]): boolean {
  return a.length === b.length && a.every((file, index) => file === b[index]);
}
