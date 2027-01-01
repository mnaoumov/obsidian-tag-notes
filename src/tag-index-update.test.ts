import type {
  App,
  CachedMetadata,
  FrontmatterLinkCache,
  TFile
} from 'obsidian';

import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { ensureNonNullable } from '@mnaoumov/typescript-lib/type-guards';
import { TExternalFile } from 'obsidian';
import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { PluginSettings } from './plugin-settings.ts';
import { TagIndex } from './tag-index.ts';

interface IndexSnapshot {
  readonly notes: Record<string, unknown>;
  readonly redundantTags: unknown[];
  readonly tagNotes: string[];
}

interface NoteSnapshot {
  readonly tags: string[];
}

const LARGE_VAULT_NOTE_COUNT = 35_000;
const LARGE_VAULT_TIMEOUT_IN_MILLISECONDS = 60_000;

/**
A vault whose links resolve the way Obsidian resolves them: by file name, then by path suffix, the shortest path first.
*/
class TestVault {
  public readonly files: TFile[] = [];
  private readonly caches = new Map<TFile, CachedMetadata>();
  public readonly getFileCache = vi.fn((file: TFile): CachedMetadata | null => this.caches.get(file) ?? null);
  public readonly getMarkdownFiles = vi.fn((): TFile[] => this.files.filter((file) => file.extension === 'md'));
  public readonly settings = new PluginSettings();
  private readonly app: App;
  private readonly filesByName = new Map<string, Set<TFile>>();
  private readonly filesByPath = new Map<string, TFile>();

  public constructor() {
    this.app = castTo<App>({
      metadataCache: {
        getFileCache: this.getFileCache,
        // eslint-disable-next-line unicorn/name-replacements -- Obsidian's API spelling.
        getFirstLinkpathDest: (path: string): null | TFile => this.resolve(path)
      },
      vault: {
        getFileByPath: (path: string): null | TFile => this.filesByPath.get(path) ?? null,
        getMarkdownFiles: this.getMarkdownFiles
      }
    });
  }

  public add(path: string, properties: Record<string, string[]> = {}): TFile {
    const file = castTo<TFile>({ extension: path.slice(path.lastIndexOf('.') + 1), path });
    this.files.push(file);
    this.link(file);
    this.edit(file, properties);
    return file;
  }

  /**
  Opens a file from outside the vault, which Obsidian finds by its path but does not list.
  */
  public addExternal(path: string, properties: Record<string, string[]>): TFile {
    const file = castTo<TFile>(Object.assign(castTo<object>(Object.create(TExternalFile.prototype)), { extension: 'md', path }));
    this.filesByPath.set(path, file);
    this.edit(file, properties);
    return file;
  }

  public createIndex(): TagIndex {
    return new TagIndex({ app: this.app, reportCycle: vi.fn(), settings: () => this.settings });
  }

  public edit(file: TFile, properties: Record<string, string[]>): void {
    const frontmatterLinks: FrontmatterLinkCache[] = Object.entries(properties)
      .flatMap(([key, links]) => links.map((link, index) => ({ key: `${key}.${String(index)}`, link, original: link })));
    this.caches.set(file, { frontmatter: properties, frontmatterLinks });
  }

  public has(path: string): boolean {
    return this.filesByPath.has(path);
  }

  public remove(file: TFile): void {
    this.unlink(file);
    this.files.splice(this.files.indexOf(file), 1);
  }

  public rename(file: TFile, path: string): void {
    this.unlink(file);
    file.path = path;
    this.link(file);
  }

  public snapshot(index: TagIndex): IndexSnapshot {
    const notes: Record<string, unknown> = {};
    for (const file of [...this.files].sort((a, b) => a.path.localeCompare(b.path))) {
      notes[file.path] = {
        ancestors: toPaths(index.getAncestors(file)),
        children: toPaths(index.getChildren(file)),
        counts: index.getCounts(file),
        descendants: toPaths(index.getDescendants(file)),
        isTagNote: index.isTagNote(file),
        parents: toPaths(index.getParents(file)),
        subtreeNotes: toPaths(index.getTaggedNotes(file, { includeDescendants: true })),
        taggedNotes: toPaths(index.getTaggedNotes(file)),
        tags: toPaths(index.getTags(file))
      };
    }
    return {
      notes,
      redundantTags: index.getRedundantTags().map(({ narrower, note, tag }) => [note.path, tag.path, toPaths(narrower)]),
      tagNotes: toPaths(index.getTagNotes())
    };
  }

  private link(file: TFile): void {
    const name = getName(file.path);
    this.filesByPath.set(file.path, file);
    this.filesByName.set(name, (this.filesByName.get(name) ?? new Set()).add(file));
  }

  private resolve(path: string): null | TFile {
    const [exactFile] = this.filesByName.get(getName(path)) ?? [];
    if (exactFile) {
      return exactFile;
    }
    const candidates = [...(this.filesByName.get(getName(`${path}.md`)) ?? [])];
    const suffix = `${path}.md`.toLowerCase();
    return candidates.find((file) => file.path.toLowerCase() === suffix)
      ?? candidates
        .filter((file) => file.path.toLowerCase().endsWith(suffix))
        .sort((a, b) => a.path.length - b.path.length || a.path.localeCompare(b.path))[0]
      ?? null;
  }

  private unlink(file: TFile): void {
    this.filesByPath.delete(file.path);
    this.filesByName.get(getName(file.path))?.delete(file);
  }
}

describe('TagIndex.update', () => {
  it.each([1, 2, 3, 4, 5])('matches a full rebuild after every random batch of edits, moves, creations and deletions (seed %i)', (seed) => {
    const STEP_COUNT = 150;
    const FOLDERS = ['Tags/', 'Tags/Sub/', 'Other/', 'Templates/', ''];
    const NAMES = ['a', 'b', 'c', 'd', 'e', 'f'];
    const MAX_BATCH_SIZE = 3;
    const random = createRandom(seed);
    const vault = new TestVault();
    vault.settings.excludedPaths = ['Templates'];
    for (const name of NAMES) {
      vault.add(`Tags/${name}.md`, pickProperties());
    }
    const index = vault.createIndex();
    index.rebuild();
    let previous = vault.snapshot(index);
    let unchangedCount = 0;
    for (let step = 0; step < STEP_COUNT; step++) {
      const batchSize = 1 + random(MAX_BATCH_SIZE);
      for (let index_ = 0; index_ < batchSize; index_++) {
        index.invalidate(mutate());
      }
      const isChanged = index.update();
      const actual = vault.snapshot(index);
      const rebuilt = vault.createIndex();
      rebuilt.rebuild();
      expect(actual).toEqual(vault.snapshot(rebuilt));
      if (!isChanged) {
        unchangedCount++;
        // A note that is neither a tag nor tagged may still have come, gone or moved.
        expect(getTagState(actual)).toEqual(getTagState(previous));
      }
      previous = actual;
    }
    expect(unchangedCount).toBeGreaterThan(0);
    expect(unchangedCount).toBeLessThan(STEP_COUNT);

    function mutate(): TFile {
      const OPERATION_COUNT = 6;
      const operation = random(OPERATION_COUNT);
      const file = vault.files[random(vault.files.length)];
      const path = `${pick(FOLDERS) + pick(NAMES)}.md`;
      if (!file || operation === 0) {
        return vault.has(path) ? editAny() : vault.add(path, pickProperties());
      }
      if (operation === 1) {
        vault.remove(file);
      } else if (operation === 2 && !vault.has(path)) {
        vault.rename(file, path);
      } else {
        vault.edit(file, pickProperties());
      }
      return file;
    }

    function editAny(): TFile {
      const file = ensureNonNullable(vault.files[0]);
      vault.edit(file, pickProperties());
      return file;
    }

    function pick(values: readonly string[]): string {
      return ensureNonNullable(values[random(values.length)]);
    }

    function pickLinks(): string[] {
      const MAX_LINK_COUNT = 3;
      // Some links name a folder, so that a move changes which note they lead to, or whether they lead to one.
      return Array.from({ length: random(MAX_LINK_COUNT) }, () => pick(['', '', 'Tags/', 'Sub/', 'Other/']) + pick([...NAMES, 'A']));
    }

    function pickProperties(): Record<string, string[]> {
      return { broader: pickLinks(), keywords: pickLinks() };
    }
  });

  it('reads only the notes an event can affect in a vault of 35,000 notes', () => {
    const TAG_COUNT = 500;
    const vault = new TestVault();
    for (let index = 0; index < TAG_COUNT; index++) {
      vault.add(`Tags/tag-${String(index)}.md`, { broader: index === 0 ? [] : [`tag-${String(Math.floor(index / 2))}`] });
    }
    for (let index = TAG_COUNT; index < LARGE_VAULT_NOTE_COUNT; index++) {
      vault.add(`Notes/note-${String(index)}.md`, { keywords: [`tag-${String(index % TAG_COUNT)}`] });
    }
    const index = vault.createIndex();
    index.rebuild();
    expect(vault.getFileCache).toHaveBeenCalledTimes(LARGE_VAULT_NOTE_COUNT);
    vault.getMarkdownFiles.mockClear();

    const note = ensureNonNullable(vault.files.at(-1));
    expect(getReadCount(note, () => {
      vault.edit(note, { keywords: ['tag-1'] });
    })).toBe(1);
    expect(index.getTags(note).map((tag) => tag.path)).toEqual(['Tags/tag-1.md']);

    // A tag's own edit does not read the notes tagged with it.
    const tag = ensureNonNullable(vault.files[TAG_COUNT - 1]);
    expect(getReadCount(tag, () => {
      vault.edit(tag, { broader: [] });
    })).toBe(1);
    expect(index.getParents(tag)).toEqual([]);

    // Its rename reads those notes, and nothing else.
    const taggedNoteCount = index.getCounts(tag).direct;
    expect(getReadCount(tag, () => {
      vault.rename(tag, 'Tags/renamed.md');
    })).toBe(1 + taggedNoteCount);
    expect(index.getCounts(tag).direct).toBe(0);
    expect(vault.getMarkdownFiles).not.toHaveBeenCalled();

    function getReadCount(file: TFile, change: () => void): number {
      vault.getFileCache.mockClear();
      change();
      index.invalidate(file);
      index.update();
      return vault.getFileCache.mock.calls.length;
    }
  }, LARGE_VAULT_TIMEOUT_IN_MILLISECONDS);

  it('reports a change only when a tag, an edge, a count or a shown path changed', () => {
    const vault = new TestVault();
    const tag = vault.add('Tags/tag.md');
    const tagged = vault.add('tagged.md', { keywords: ['tag'] });
    const other = vault.add('other.md');
    const index = vault.createIndex();
    index.rebuild();
    expect(index.update()).toBe(false);
    expect(checkChanged(tagged)).toBe(false);
    expect(checkChanged(tag)).toBe(false);
    vault.rename(other, 'moved.md');
    expect(checkChanged(other)).toBe(false);
    vault.edit(other, { broader: ['tag'] });
    expect(checkChanged(other)).toBe(false);
    vault.remove(other);
    expect(checkChanged(other)).toBe(false);
    vault.rename(tagged, 'renamed.md');
    expect(checkChanged(tagged)).toBe(true);
    vault.rename(tag, 'Elsewhere/tag.md');
    expect(checkChanged(tag)).toBe(true);
    vault.add('Tags/child.md', { broader: ['tag'] });
    expect(checkChanged(ensureNonNullable(vault.files.at(-1)))).toBe(true);

    function checkChanged(file: TFile): boolean {
      index.invalidate(file);
      return index.update();
    }
  });

  it('follows links that lead elsewhere after another note of the same name moved, came or went', () => {
    const vault = new TestVault();
    const near = vault.add('Tags/topic.md');
    const note = vault.add('note.md', { keywords: ['Area/topic', 'later'] });
    const index = vault.createIndex();
    index.rebuild();
    expect(index.getTags(note)).toEqual([]);
    vault.rename(near, 'Area/topic.md');
    index.invalidate(near);
    index.update();
    expect(index.getTags(note)).toEqual([near]);
    const later = vault.add('Elsewhere/Later.md');
    index.invalidate(later);
    index.update();
    expect(index.getTags(note)).toEqual([near, later]);
    vault.remove(near);
    index.invalidate(near);
    index.update();
    expect(index.getTags(note)).toEqual([later]);
  });

  it('notices a file that is not a note and takes over a link by its exact name', () => {
    const vault = new TestVault();
    const tag = vault.add('Tags/Node.js.md');
    const note = vault.add('note.md', { keywords: ['Node.js'] });
    const script = vault.add('script.js');
    const index = vault.createIndex();
    index.rebuild();
    expect(index.getTags(note)).toEqual([tag]);
    vault.rename(script, 'Node.js');
    index.invalidate(script);
    expect(index.update()).toBe(true);
    expect(index.getTags(note)).toEqual([]);
    expect(index.isTagNote(script)).toBe(false);
  });

  it('never indexes a file opened from outside the vault', () => {
    const vault = new TestVault();
    vault.settings.tagFolderPath = '';
    const tag = vault.add('tag.md');
    const index = vault.createIndex();
    index.rebuild();
    const external = vault.addExternal('file:///C:/Other/note.md', { keywords: ['tag'] });
    index.invalidate(external);
    expect(index.update()).toBe(false);
    expect(index.getTags(external)).toEqual([]);
    expect(index.getTagNotes()).toEqual([tag]);
  });

  it('accepts a link to a note whose own event has not come yet, and a file that is not a note', () => {
    const vault = new TestVault();
    const note = vault.add('note.md');
    const index = vault.createIndex();
    index.rebuild();
    const root = vault.add('Root.md');
    const fresh = vault.add('Fresh.md', { broader: ['Root'] });
    vault.edit(note, { keywords: ['Fresh'] });
    index.invalidate(note);
    index.update();
    expect(index.getTags(note)).toEqual([fresh]);
    expect(index.getParents(fresh)).toEqual([]);
    index.invalidate(fresh);
    expect(index.update()).toBe(true);
    expect(index.getParents(fresh)).toEqual([root]);
    const image = castTo<TFile>({ extension: 'png', path: 'Fresh.png' });
    index.invalidate(image);
    expect(index.update()).toBe(false);
  });
});

/**
The minimal standard generator of Park and Miller, so that a failing sequence repeats.

@param seed - The seed.
@returns A function that returns a whole number from 0 up to, not including, its argument.
*/
function createRandom(seed: number): (limit: number) => number {
  const MULTIPLIER = 48_271;
  const MODULUS = 2_147_483_647;
  let state = seed;
  return (limit) => {
    state = state * MULTIPLIER % MODULUS;
    return state % limit;
  };
}

function getName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1).toLowerCase();
}

function getTagState(snapshot: IndexSnapshot): unknown {
  const notes = Object.entries(snapshot.notes).filter(([path, note]) => snapshot.tagNotes.includes(path) || castTo<NoteSnapshot>(note).tags.length > 0);
  return { ...snapshot, notes };
}

function toPaths(files: readonly TFile[]): string[] {
  return files.map((file) => file.path);
}
