/**
 * @file
 *
 * Records the README's hero film: a note tagged by typing `@` in its body, the link landing in the note's
 * `keywords` property, and the tag tree beside it counting the note under the tag and every tag above it.
 *
 * It stages a small hierarchy of its own (`Projects` over `Home` over `Garden`, and `Work` and `Reading`), and
 * writes PNG frames and a manifest into `demo-films/tag-with-at/` through `startFilm()`. `npm run capture:films`
 * then encodes them into `images/films/` with `encode-demo-films`. The frames are ignored by git; the GIF, the
 * MP4 and the poster are committed.
 *
 * **The film ends on the frame it began with**, so the GIF does not jump when it repeats: the last step puts the
 * note's text back, which drops the property, and waits for the tree's counts to return. `encode-demo-films
 * --loop=fail` refuses the film otherwise.
 *
 * Excluded from `npm run test:integration` by its file name, and routed by file to the `capture-films:desktop`
 * project in `scripts/vitest-config.ts`.
 */

import { startFilm } from '@mnaoumov/obsidian-dev-toolkit/demo-films/film-recorder';
import { join } from 'node:path';
import process from 'node:process';
import {
  applyObsidianTheme,
  captureObsidianScreenshot,
  evalInObsidian,
  pollInObsidian,
  readPngDimensions
} from 'obsidian-integration-testing';
import { getTemporaryVault } from 'obsidian-integration-testing/vitest-global-setup-plugin';
import {
  beforeAll,
  describe,
  expect,
  it
} from 'vitest';

const PLUGIN_ID = 'tag-notes';

/**
 * The README film shape: 1200x720 CSS pixels, shown at width 600.
 */
const WIDTH_IN_PIXELS = 1200;
const HEIGHT_IN_PIXELS = 720;

const FILMS_DIRECTORY = join(process.cwd(), 'demo-films');
const FILM_NAME = 'tag-with-at';

const NOTE_PATH = 'Seed order.md';

/**
 * The note the film tags. The caret is put at its end, after a space, where the `@` trigger opens.
 */
const NOTE_CONTENT = '# Seed order\n\nOrder heirloom tomato seeds before March. ';

/**
 * The counts the tree shows for `Garden` before the note is tagged and after: direct / including descendants.
 */
const GARDEN_COUNTS_BEFORE = '1 / 1';
const GARDEN_COUNTS_AFTER = '2 / 2';

const SUGGESTION_SELECTOR = '.suggestion-container .suggestion-item';
const SELECTED_SUGGESTION_SELECTOR = '.suggestion-container .suggestion-item.is-selected';

/**
 * A render settle: a poll can say the state behind a frame has arrived, never that its pixels have.
 */
const SETTLE_DELAY_IN_MILLISECONDS = 900;

const WAIT_TIMEOUT_IN_MILLISECONDS = 60_000;

beforeAll(async () => {
  const vault = getTemporaryVault();

  vault.populate({
    'Book list.md': '---\nkeywords: "[[Reading]]"\n---\n# Book list\n',
    'Fix the fence.md': '---\nkeywords: "[[Home]]"\n---\n# Fix the fence\n',
    [NOTE_PATH]: NOTE_CONTENT,
    'Quarterly report.md': '---\nkeywords: "[[Work]]"\n---\n# Quarterly report\n',
    'Tags/Garden.md': '---\nbroader: "[[Home]]"\n---\n# Garden\n',
    'Tags/Home.md': '---\nbroader: "[[Projects]]"\n---\n# Home\n',
    'Tags/Projects.md': '# Projects\n',
    'Tags/Reading.md': '# Reading\n',
    'Tags/Work.md': '---\nbroader: "[[Projects]]"\n---\n# Work\n',
    'Tomato beds.md': '---\nkeywords: "[[Garden]]"\n---\n# Tomato beds\n'
  });
  await vault.syncToDevice();

  await applyObsidianTheme({ theme: 'dark', vaultPath: vaultPath() });

  await pollInObsidian({
    input: { pluginId: PLUGIN_ID },
    poll(): string {
      const row = [...document.querySelectorAll('.tag-notes-tree-row')].find((el) => el.querySelector('.tag-notes-tag')?.textContent === 'Garden');
      return row?.querySelector('.tag-notes-counts')?.textContent ?? '';
    },
    async start({ app, lib: { useVaultConfig }, pluginId }): Promise<void> {
      // Each note opens with its own `# H1`, so the inline title would print every name twice. The capture vault is
      // Thrown away after the run, so the override is never restored.
      await useVaultConfig({ values: { showInlineTitle: false } });
      app.workspace.rightSplit.collapse();
      for (const leaf of app.workspace.getLeavesOfType('file-explorer')) {
        leaf.detach();
      }
      app.commands.executeCommandById(`${pluginId}:open-tag-tree`);
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: 'the tag tree never counted Garden',
    until: (counts: string): boolean => counts === GARDEN_COUNTS_BEFORE,
    vaultPath: vaultPath()
  });
});

describe('desktop demo film', () => {
  it('tag-with-at - tag a note by typing @', async () => {
    await resetNote();

    const film = await startFilm({ filmsFolder: FILMS_DIRECTORY, name: FILM_NAME, theme: 'dark' });

    await film.shot(await shoot(), { caption: 'A note, and the tag tree beside it', hold: 1.5 });

    await typeAndWaitForSuggestion('@', '');
    await film.shot(await shoot(), { caption: 'Type @ to choose a tag note', hold: 1.2 });

    await typeAndWaitForSuggestion('gar', 'Garden');
    await film.shot(await shoot(), { caption: 'Type to narrow it down', hold: 1 });

    await pickAndWaitForTag();
    await film.shot(await shoot(), { caption: 'The link lands in keywords, and the tree counts the note', hold: 2.5 });

    await resetNote();
    await film.shot(await shoot(), { caption: 'A note, and the tag tree beside it', hold: 0.5 });

    const manifest = await film.finish();
    expect(manifest.frames).toHaveLength(5);
  });
});

/**
 * Presses Enter on the highlighted suggestion, and waits until the note's `keywords` holds the link and the tree
 * counts the note under `Garden`.
 */
async function pickAndWaitForTag(): Promise<void> {
  await evalInObsidian({
    async callback({ lib: { pressKey } }): Promise<void> {
      await pressKey({ key: 'Enter' });
    },
    vaultPath: vaultPath()
  });

  await pollInObsidian({
    input: { notePath: NOTE_PATH },
    poll({ app, notePath }): string {
      const file = app.vault.getFileByPath(notePath);
      const keywords: unknown = file ? app.metadataCache.getFileCache(file)?.frontmatter?.['keywords'] : undefined;
      const row = [...document.querySelectorAll('.tag-notes-tree-row')].find((el) => el.querySelector('.tag-notes-tag')?.textContent === 'Garden');
      const counts = row?.querySelector('.tag-notes-counts')?.textContent ?? '';
      return `${JSON.stringify(keywords ?? null)} ${counts}`;
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: 'the note was never tagged Garden',
    until: (state: string): boolean => state.includes('[[Garden]]') && state.endsWith(GARDEN_COUNTS_AFTER),
    vaultPath: vaultPath()
  });
  await settle();
}

/**
 * Closes any open suggestion, puts the note's text back in the one open tab, puts the caret at its end, and waits
 * until the tree counts `Garden` as before.
 */
async function resetNote(): Promise<void> {
  await pollInObsidian({
    input: { noteContent: NOTE_CONTENT, notePath: NOTE_PATH, suggestionSelector: SUGGESTION_SELECTOR },
    poll({ app, noteContent, suggestionSelector }): string {
      const value = app.workspace.activeEditor?.editor?.getValue() ?? '';
      const row = [...document.querySelectorAll('.tag-notes-tree-row')].find((el) => el.querySelector('.tag-notes-tag')?.textContent === 'Garden');
      const counts = row?.querySelector('.tag-notes-counts')?.textContent ?? '';
      const isSuggesting = document.querySelector(suggestionSelector) !== null;
      return value === noteContent && !isSuggesting ? counts : '';
    },
    async start({ app, noteContent, notePath }): Promise<void> {
      const note = app.vault.getFileByPath(notePath);
      if (!note) {
        throw new Error('The staged note is missing.');
      }

      for (const el of document.querySelectorAll('.notice')) {
        el.detach();
      }

      const leaf = app.workspace.getLeaf(false);
      if (app.workspace.getActiveFile()?.path !== notePath) {
        await leaf.openFile(note, { active: true, state: { mode: 'source', source: false } });
      }
      const editor = app.workspace.activeEditor?.editor;
      if (!editor) {
        throw new Error('The staged note has no editor.');
      }

      editor.setValue(noteContent);
      const lastLine = editor.lastLine();
      editor.setCursor({ ch: editor.getLine(lastLine).length, line: lastLine });
      editor.focus();
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: 'the staged note never showed its text with the tree counts back',
    until: (counts: string): boolean => counts === GARDEN_COUNTS_BEFORE,
    vaultPath: vaultPath()
  });

  await settle();
}

async function settle(): Promise<void> {
  await evalInObsidian({
    async callback({ settleDelayInMilliseconds }): Promise<void> {
      await sleep(settleDelayInMilliseconds);
    },
    input: { settleDelayInMilliseconds: SETTLE_DELAY_IN_MILLISECONDS },
    vaultPath: vaultPath()
  });
}

async function shoot(): Promise<Uint8Array> {
  const bytes = await captureObsidianScreenshot({
    heightInPixels: HEIGHT_IN_PIXELS,
    vaultPath: vaultPath(),
    widthInPixels: WIDTH_IN_PIXELS
  });

  expect(readPngDimensions(bytes)).toStrictEqual({
    heightInPixels: HEIGHT_IN_PIXELS,
    widthInPixels: WIDTH_IN_PIXELS
  });

  return bytes;
}

/**
 * Types the text into the editor one trusted key at a time, and waits until the inline suggester highlights the
 * expected tag note.
 *
 * @param text - The keys to press.
 * @param expectedSelectedSuggestion - The tag note the suggester should highlight, or `''` for any.
 */
async function typeAndWaitForSuggestion(text: string, expectedSelectedSuggestion: string): Promise<void> {
  await evalInObsidian({
    async callback({ lib: { pressKey }, text: keys }): Promise<void> {
      // Sequential on purpose: keystrokes are ordered, and pressing them in parallel would race the editor.
      for (const key of keys) {
        await pressKey({ key });
      }
    },
    input: { text },
    vaultPath: vaultPath()
  });

  await pollInObsidian({
    input: { selectedSuggestionSelector: SELECTED_SUGGESTION_SELECTOR },
    poll({ selectedSuggestionSelector }): string {
      return document.querySelector(selectedSuggestionSelector)?.textContent ?? '';
    },
    timeoutInMilliseconds: WAIT_TIMEOUT_IN_MILLISECONDS,
    timeoutMessage: `the suggester never highlighted ${expectedSelectedSuggestion || 'a tag note'}`,
    until: (suggestion: string): boolean => suggestion !== '' && suggestion.includes(expectedSelectedSuggestion),
    vaultPath: vaultPath()
  });
  await settle();
}

function vaultPath(): string {
  return getTemporaryVault().path;
}
