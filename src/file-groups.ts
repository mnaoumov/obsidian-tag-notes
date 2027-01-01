import type { TFile } from 'obsidian';

interface FileGroupsReplaceKeysParams<Key> {
  readonly file: TFile;
  readonly newKeys: Iterable<Key>;
  readonly oldKeys: Iterable<Key>;
}

const EMPTY_GROUP: ReadonlySet<TFile> = new Set<TFile>();

/**
Files grouped by a key, where one file may stand in several groups. A group exists only while it holds a file.
*/
export class FileGroups<Key> {
  private readonly groups = new Map<Key, Set<TFile>>();

  public clear(): void {
    this.groups.clear();
  }

  public get(key: Key): ReadonlySet<TFile> {
    return this.groups.get(key) ?? EMPTY_GROUP;
  }

  public getKeys(): Key[] {
    return [...this.groups.keys()];
  }

  /**
  Moves a file from the groups of its old keys to those of its new keys.

  @param params - The file and its keys.
  @returns Whether a group came into being or went away.
  */
  public replaceKeys(params: FileGroupsReplaceKeysParams<Key>): boolean {
    const { file } = params;
    const newKeys = new Set(params.newKeys);
    let haveKeysChanged = false;
    for (const key of params.oldKeys) {
      const group = this.groups.get(key);
      if (newKeys.has(key) || !group) {
        continue;
      }

      group.delete(file);
      if (group.size > 0) {
        continue;
      }

      this.groups.delete(key);
      haveKeysChanged = true;
    }
    for (const key of newKeys) {
      const group = this.groups.get(key);
      if (group) {
        group.add(file);
      } else {
        this.groups.set(key, new Set([file]));
        haveKeysChanged = true;
      }
    }
    return haveKeysChanged;
  }
}
