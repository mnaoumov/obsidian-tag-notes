/**
 * @file
 *
 * The excluded paths setting: notes it matches, a templates folder for example, are never tagged notes and the tag
 * migration leaves them alone. Entries take the `PathSettings` syntax of `obsidian-lib`: a plain path (that folder or
 * note and everything inside it), a glob or a `/regular expression/`, all matched case-insensitively.
 *
 * The setting was first adapted from the Excluded folders setting of `Unified Tag Links`
 * (https://github.com/theboyroy05/Obsidian-Unified-Tag-Links), `src/settings.ts` (`isInFolders`) and
 * `src/ui/settings-tab.ts`. Copyright (c) 2026 Issac Roy. MIT License: Permission is hereby granted, free of charge, to
 * any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the
 * Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished
 * to do so, subject to the following conditions: The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY
 * OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
 * PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 * CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

import { PathSettings } from '@mnaoumov/obsidian-lib/path-settings';

/**
 * Converts one entry of the old `excludedFolders` setting to an `excludedPaths` entry of the same meaning, letter case
 * aside, since `PathSettings` always matches case-insensitively. The old setting trimmed an entry, dropped leading and
 * trailing slashes and matched the folder itself and every path inside it, with every character literal.
 *
 * @param folder - The entry as saved.
 * @returns The plain-path entry, with `*`, `?`, `[` and `\` escaped, or `null` for an entry that matched nothing.
 */
export function convertLegacyExcludedFolder(folder: string): null | string {
  const normalized = folder.trim().replaceAll(/^\/+|\/+$/gu, '');
  return normalized === '' ? null : normalized.replaceAll(/[*?[\\]/gu, String.raw`\$&`);
}

/**
 * Builds the matcher for the excluded paths. Build it once per pass over the vault: it compiles every entry.
 *
 * @param entries - The entries, in the `PathSettings` syntax.
 * @returns Whether a vault path is excluded. A list holding an entry that does not compile matches nothing.
 */
export function createExcludedPathMatcher(entries: readonly string[]): (path: string) => boolean {
  if (entries.length === 0) {
    return () => false;
  }
  const pathSettings = new PathSettings();
  pathSettings.excludePaths = [...entries];
  return (path) => pathSettings.isPathIgnored(path);
}

/**
 * Parses the one-entry-per-line text of the setting.
 *
 * @param text - The text, one entry per line.
 * @returns The non-empty entries, trimmed, each once.
 */
export function parseExcludedPaths(text: string): string[] {
  return [...new Set(text.split('\n').map((line) => line.trim()).filter((entry) => entry !== ''))];
}
