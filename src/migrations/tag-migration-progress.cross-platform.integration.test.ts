import { evalInObsidian } from 'obsidian-integration-testing';
import {
  afterAll,
  expect,
  it
} from 'vitest';

const BATCH_SIZE = 20;
const NOTE_COUNT = 60;

// The other suites share this vault, and a whole-vault preview of theirs would read all these notes too.
afterAll(async () => {
  await evalInObsidian({
    async callback({ app }) {
      const folder = app.vault.getFolderByPath('Progress');
      if (folder) {
        await app.fileManager.trashFile(folder);
      }
    }
  });
});

it('paints a moving progress bar while the preview reads the notes, and removes it with the result', async () => {
  // Written in batches: a phone writes slowly, and one call may take 30 seconds at most.
  for (let start = 0; start < NOTE_COUNT; start += BATCH_SIZE) {
    await evalInObsidian({
      async callback({ app, count, first }) {
        if (first === 0) {
          await app.vault.createFolder('Progress');
        }
        for (let index = first; index < first + count; index++) {
          await app.vault.create(`Progress/Note ${String(index)}.md`, `#ProgressTag\n\n${'Text. '.repeat(100)}`);
        }
      },
      input: { count: BATCH_SIZE, first: start }
    });
  }
  const result = await evalInObsidian({
    async callback({ app, lib: { waitUntil }, noteCount }) {
      const timeoutInMilliseconds = 5000;
      app.commands.executeCommandById('tag-notes:convert-tags');
      await waitUntil({ message: 'migration dialog', predicate: () => document.querySelector('.tag-notes-migration') !== null, timeoutInMilliseconds });
      const modal = document.querySelector<HTMLElement>('.tag-notes-migration');
      const input = modal?.querySelector<HTMLInputElement>('input');
      if (!modal || !input) {
        throw new Error('Missing migration dialog');
      }
      input.value = 'Progress';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const painted: number[] = [];
      let label = '';
      let maximum = 0;
      let width = 0;
      let isWatching = true;
      function sample(): void {
        const bar = modal?.querySelector<HTMLProgressElement>(':scope .tag-notes-migration-progress progress');
        if (bar?.position !== undefined && bar.position >= 0 && bar.max === noteCount) {
          painted.push(bar.value);
          label = bar.parentElement?.textContent ?? '';
          maximum = bar.max;
          width = bar.getBoundingClientRect().width;
        }
        if (isWatching) {
          requestAnimationFrame(sample);
        }
      }
      requestAnimationFrame(sample);
      // Each read takes at least one frame, as on slow storage, so how many frames see the bar does not depend on how busy the machine is.
      const readNote = app.vault.read.bind(app.vault);
      app.vault.read = async (file): Promise<string> => {
        await new Promise((resolve) => {
          requestAnimationFrame(resolve);
        });
        return await readNote(file);
      };
      try {
        // These are plugin-owned click handlers with no trusted-input gate; this also runs on Android.
        [...modal.querySelectorAll('button')].find((button) => button.textContent === 'Preview')?.click();
        await waitUntil({ message: 'migration preview', predicate: () => modal.textContent.includes('Tags/ProgressTag.md'), timeoutInMilliseconds: 15_000 });
      } finally {
        isWatching = false;
        // The original sits on the prototype, so dropping the own property restores it.
        Reflect.deleteProperty(app.vault, 'read');
      }
      const isBarGone = modal.querySelector(':scope .tag-notes-migration-progress progress') === null;
      [...modal.querySelectorAll('button')].find((button) => button.textContent === 'Cancel')?.click();
      await waitUntil({ message: 'cancelled dialog closed', predicate: () => document.querySelector('.tag-notes-migration') === null, timeoutInMilliseconds: 4000 });
      return { isBarGone, label, maximum, painted, width };
    },
    input: { noteCount: NOTE_COUNT }
  });
  expect(new Set(result.painted).size).toBeGreaterThan(2);
  expect(result.painted).toEqual([...result.painted].sort((a, b) => a - b));
  expect(result.label).toMatch(/^Reading notes: \d+ of 60$/u);
  expect(result.maximum).toBe(NOTE_COUNT);
  expect(result.width).toBeGreaterThan(100);
  expect(result.isBarGone).toBe(true);
});
