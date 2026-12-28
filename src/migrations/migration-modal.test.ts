import { PluginNoticeComponent } from '@mnaoumov/obsidian-lib/components/plugin-notice-component';
// eslint-disable-next-line import-x/no-namespace -- Control the note picker the modal opens.
import * as selectItemModule from '@mnaoumov/obsidian-lib/modals/select-item';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import {
  App,
  Menu,
  Plugin as PluginHost
} from 'obsidian-test-mocks/obsidian';
import {
  afterEach,
  expect,
  it,
  vi
} from 'vitest';

import type { RunBulkOperationParams } from './migration-modal.ts';

import { PluginSettings } from '../plugin-settings.ts';
import { Plugin } from '../plugin.ts';
import { TAG_WRANGLER_MENU_EVENT } from './convert-tag-menus.ts';
import { MigrationModal } from './migration-modal.ts';
import { TagMigration } from './tag-migration.ts';

interface ModalHost {
  readonly isBusy: boolean;
  readonly run: (action: () => Promise<void>) => void;
}

afterEach(() => {
  vi.restoreAllMocks();
});

function click(modal: MigrationModal, label: string): void {
  const button = [...modal.contentEl.querySelectorAll('button')].find((entry) => entry.textContent === label);
  if (!button) {
    throw new Error(`Missing button ${label}`);
  }
  button.click();
}

async function passThrough(params: RunBulkOperationParams): Promise<void> {
  await params.operation();
}

it('requires a preview and explicit confirmation before changing notes, and ignores duplicate clicks', async () => {
  const app = App.createConfigured__({ files: { 'alpha.md': '#alpha/bravo' } });
  const showNotice = vi.fn();
  const modal = new MigrationModal({ app: app.asOriginalType__(), runBulkOperation: passThrough, settings: new PluginSettings(), showNotice });
  modal.onOpen();
  expect([...modal.contentEl.querySelectorAll('button')].some((button) => button.textContent === 'Convert')).toBe(false);
  click(modal, 'Preview');
  click(modal, 'Preview');
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('#alpha/bravo → Tags/bravo.md');
  });
  expect(app.vault.getMarkdownFiles()).toHaveLength(1);
  click(modal, 'Convert');
  await vi.waitFor(() => {
    expect(showNotice).toHaveBeenCalledWith('Converted tags. Updated notes: 1.');
  });
  expect(app.vault.getFileByPath('Tags/bravo.md')).not.toBeNull();
});

it('clears a preview when scope changes, handles empty folders and reports preview and write errors', async () => {
  const app = App.createConfigured__({ files: { 'alpha.md': '', 'Folder/note.md': '#alpha' } });
  const showNotice = vi.fn();
  const modal = new MigrationModal({ app: app.asOriginalType__(), runBulkOperation: passThrough, settings: new PluginSettings(), showNotice });
  modal.onOpen();
  const input = modal.contentEl.querySelector('input');
  if (!input) {
    throw new Error('Missing folder input');
  }
  input.value = 'Missing';
  input.dispatchEvent(new Event('input'));
  click(modal, 'Preview');
  await vi.waitFor(() => {
    expect(showNotice).toHaveBeenCalledWith(expect.stringContaining('existing vault folder'));
  });
  input.value = 'Folder';
  input.dispatchEvent(new Event('input'));
  click(modal, 'Preview');
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('Tag mapping');
  });
  vi.spyOn(TagMigration.prototype, 'apply').mockRejectedValue(new Error('Disk full'));
  click(modal, 'Convert');
  await vi.waitFor(() => {
    expect(showNotice).toHaveBeenCalledWith('Error: Disk full');
  });
  const file = app.vault.getFileByPath('Folder/note.md');
  if (!file) {
    throw new Error('Missing note');
  }
  await app.vault.modify(file, 'No tags');
  input.value = '';
  input.dispatchEvent(new Event('input'));
  expect(modal.contentEl.querySelector('.tag-notes-migration-preview')?.textContent).toBe('');
  click(modal, 'Preview');
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('No tags to convert');
  });
  const close = vi.spyOn(modal, 'close');
  click(modal, 'Cancel');
  expect(close).toHaveBeenCalledOnce();
});

it('lists reused parent and collision notes among the notes to update', async () => {
  const app = App.createConfigured__({ files: { 'bravo (alpha).md': '', 'charlie.md': '', 'source.md': '#alpha/bravo #charlie/bravo' } });
  const modal = new MigrationModal({ app: app.asOriginalType__(), runBulkOperation: passThrough, settings: new PluginSettings(), showNotice: vi.fn() });
  modal.onOpen();
  click(modal, 'Preview');
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('alias bravo');
  });
  expect(modal.contentEl.querySelector('ul')?.textContent).toContain('bravo (alpha).md');
  expect(modal.contentEl.textContent).toContain('(reuse)');
});

it('registers the conversion command and opens its modal through the plugin', async () => {
  const app = App.createConfigured__();
  const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
  const onload = vi.spyOn(plugin, 'onload');
  plugin.load();
  await onload.mock.results[0]?.value;
  const open = vi.spyOn(MigrationModal.prototype, 'open');
  PluginHost.fromOriginalType2__(plugin).commands__.get('convert-tags')?.callback?.();
  expect(open).toHaveBeenCalledOnce();
  const instance = open.mock.instances[0];
  if (!instance) {
    throw new Error('Modal missing');
  }
  const modal = castTo<MigrationModal>(instance);
  const host = castTo<ModalHost>(modal);
  const notice = vi.spyOn(PluginNoticeComponent.prototype, 'showNotice');
  host.run(() => Promise.reject(new Error('Command test')));
  await vi.waitFor(() => {
    expect(notice).toHaveBeenCalledWith('Error: Command test');
  });
  modal.close();
  const menu = Menu.create2__();
  app.workspace.trigger(TAG_WRANGLER_MENU_EVENT, menu.asOriginalType2__(), 'alpha');
  menu.menuItems__[0]?.onClick__?.(new MouseEvent('click'));
  expect(open).toHaveBeenCalledTimes(2);
  const tagModal = castTo<MigrationModal>(open.mock.instances[1]);
  expect(tagModal.contentEl.textContent).toContain('Converts #alpha');
  tagModal.close();
  plugin.unload();
});

it('converts one tag into a chosen existing note, and goes back to the default note on request', async () => {
  const app = App.createConfigured__({ files: { 'Concepts/Alpha concept.md': '', 'source.md': '#alpha #bravo' } });
  const showNotice = vi.fn();
  const runBulkOperation = vi.fn(passThrough);
  const chosen = app.vault.getFileByPath('Concepts/Alpha concept.md');
  if (!chosen) {
    throw new Error('Missing note');
  }
  const select = vi.spyOn(selectItemModule, 'selectItem').mockResolvedValueOnce(null).mockResolvedValueOnce(chosen.asOriginalType2__());
  const modal = new MigrationModal({ app: app.asOriginalType__(), runBulkOperation, settings: new PluginSettings(), showNotice, tag: 'alpha' });
  modal.onOpen();
  expect(modal.contentEl.textContent).toContain('Converts #alpha and the tags under it');
  expect(modal.contentEl.textContent).toContain('Reuse the note named after the tag');
  click(modal, 'Choose existing note');
  await vi.waitFor(() => {
    expect(castTo<ModalHost>(modal).isBusy).toBe(false);
  });
  expect(modal.contentEl.textContent).toContain('Reuse the note named after the tag');
  click(modal, 'Choose existing note');
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('Use Concepts/Alpha concept.md.');
  });
  const options = select.mock.calls[0]?.[0];
  expect(options?.placeholder).toBe('Note for #alpha');
  expect(options?.items.map((file) => options.itemTextFunction(file))).toEqual(['Concepts/Alpha concept.md', 'source.md']);
  click(modal, 'Preview');
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('#alpha → Concepts/Alpha concept.md (reuse); alias alpha');
  });
  expect(modal.contentEl.textContent).toContain('removes #alpha and the tags under it from the core tags property');
  expect(modal.contentEl.textContent).not.toContain('#bravo →');
  click(modal, 'Use default');
  expect(modal.contentEl.querySelector('.tag-notes-migration-preview')?.textContent).toBe('');
  expect(modal.contentEl.textContent).toContain('Reuse the note named after the tag');
  click(modal, 'Preview');
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('#alpha → Tags/alpha.md (create)');
  });
  click(modal, 'Convert');
  await vi.waitFor(() => {
    expect(showNotice).toHaveBeenCalledWith('Converted #alpha. Updated notes: 1.');
  });
  expect(runBulkOperation).toHaveBeenCalledWith(expect.objectContaining({ summary: 'Convert #alpha in entire vault' }));
});

it('discards a preview if the folder changes while it is still being built', async () => {
  const app = App.createConfigured__({ files: { 'alpha.md': '#alpha', 'Folder/note.md': '' } });
  const plan = await new TagMigration({ app: app.asOriginalType__(), settings: new PluginSettings() }).preview('');
  let resolvePlan: (value: typeof plan) => void = vi.fn();
  const pending = new Promise<typeof plan>((resolve) => {
    resolvePlan = resolve;
  });
  vi.spyOn(TagMigration.prototype, 'preview').mockReturnValue(pending);
  const modal = new MigrationModal({ app: app.asOriginalType__(), runBulkOperation: passThrough, settings: new PluginSettings(), showNotice: vi.fn() });
  modal.onOpen();
  click(modal, 'Preview');
  const input = modal.contentEl.querySelector('input');
  if (!input) {
    throw new Error('Missing scope');
  }
  input.value = 'Folder';
  input.dispatchEvent(new Event('input'));
  resolvePlan(plan);
  await vi.waitFor(() => {
    expect(castTo<ModalHost>(modal).isBusy).toBe(false);
  });
  expect(modal.contentEl.querySelector('.tag-notes-migration-preview')?.textContent).toBe('');
  expect([...modal.contentEl.querySelectorAll('button')].some((button) => button.textContent === 'Convert')).toBe(false);
});

it('shows the progress of the preview and of the conversion, and removes the bar once each ends', async () => {
  const app = App.createConfigured__({ files: { 'alpha.md': '#alpha', 'bravo.md': '#bravo' } });
  const modal = new MigrationModal({ app: app.asOriginalType__(), runBulkOperation: passThrough, settings: new PluginSettings(), showNotice: vi.fn() });
  modal.onOpen();
  const progress = modal.contentEl.querySelector<HTMLElement>('.tag-notes-migration-progress');
  if (!progress) {
    throw new Error('Missing progress');
  }
  const seen: string[] = [];
  function record(): void {
    const bar = progress?.querySelector('progress');
    seen.push(`${progress?.textContent ?? ''} [${String(bar?.value)}/${String(bar?.max)}]`);
  }
  const { apply, preview } = TagMigration.prototype;
  vi.spyOn(TagMigration.prototype, 'preview').mockImplementation(function previewRecorded(this: TagMigration, folder, options) {
    return preview.call(this, folder, {
      ...options,
      onProgress: (report) => {
        options?.onProgress?.(report);
        record();
      }
    });
  });
  vi.spyOn(TagMigration.prototype, 'apply').mockImplementation(function applyRecorded(this: TagMigration, plan, onProgress) {
    return apply.call(this, plan, (report) => {
      onProgress?.(report);
      record();
    });
  });
  click(modal, 'Preview');
  expect(progress.querySelector('progress')).not.toBeNull();
  await vi.waitFor(() => {
    expect(modal.contentEl.textContent).toContain('Tag mapping');
  });
  expect(seen.slice(0, 3)).toEqual(['Reading notes: 0 of 2 [0/2]', 'Reading notes: 1 of 2 [1/2]', 'Reading notes: 2 of 2 [2/2]']);
  expect(progress.childElementCount).toBe(0);
  seen.length = 0;
  click(modal, 'Convert');
  expect(progress.querySelector('progress')).not.toBeNull();
  await vi.waitFor(() => {
    expect(castTo<ModalHost>(modal).isBusy).toBe(false);
  });
  expect(seen).toContain('Checking notes: 1 of 2 [1/2]');
  expect(seen).toContain('Preparing tag notes: 1 of 2 [1/2]');
  expect(seen.at(-1)).toMatch(/^Updating notes: (?<total>\d+) of \k<total> /u);
  expect(progress.childElementCount).toBe(0);
});

it('stops reading notes, without a notice, when the folder changes or the dialog closes during a preview', async () => {
  const app = App.createConfigured__({ files: { 'alpha.md': '#alpha', 'bravo.md': '#bravo', 'charlie.md': '#charlie' } });
  const showNotice = vi.fn();
  const modal = new MigrationModal({ app: app.asOriginalType__(), runBulkOperation: passThrough, settings: new PluginSettings(), showNotice });
  modal.onOpen();
  const read = vi.spyOn(app.vault, 'read');
  const input = modal.contentEl.querySelector('input');
  if (!input) {
    throw new Error('Missing scope');
  }
  click(modal, 'Preview');
  input.dispatchEvent(new Event('input'));
  await vi.waitFor(() => {
    expect(castTo<ModalHost>(modal).isBusy).toBe(false);
  });
  expect(read).toHaveBeenCalledTimes(1);
  click(modal, 'Preview');
  modal.onClose();
  await vi.waitFor(() => {
    expect(castTo<ModalHost>(modal).isBusy).toBe(false);
  });
  expect(read).toHaveBeenCalledTimes(2);
  expect(modal.contentEl.querySelector('.tag-notes-migration-preview')?.textContent).toBe('');
  expect(showNotice).not.toHaveBeenCalled();
});
