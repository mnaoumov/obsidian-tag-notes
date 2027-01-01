import type {
  MarkdownPostProcessorContext,
  MarkdownRenderChild,
  TFile
} from 'obsidian';

import { CommandHandlerComponent } from '@mnaoumov/obsidian-lib/command-handlers/command-handler-component';
import { UndoBulkOperationCommandHandler } from '@mnaoumov/obsidian-lib/command-handlers/undo-bulk-operation-command-handler';
import { BulkOperationCommitComponent } from '@mnaoumov/obsidian-lib/components/bulk-operation-commit-component';
import { PluginNoticeComponent } from '@mnaoumov/obsidian-lib/components/plugin-notice-component';
// eslint-disable-next-line import-x/no-namespace -- Spy on the real prompt without replacing the module.
import * as prompts from '@mnaoumov/obsidian-lib/modals/prompt';
import { findPluginApi } from '@mnaoumov/obsidian-lib/plugin/plugin-api';
import { sleep } from '@mnaoumov/typescript-lib/async';
import { noop } from '@mnaoumov/typescript-lib/function';
import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import { ensureNonNullable } from '@mnaoumov/typescript-lib/type-guards';
import { waitForAllAsyncOperations } from '@mnaoumov/typescript-test-toolkit/async-operation-tracking';
import { Plugin as ObsidianPlugin } from 'obsidian';
import {
  App,
  MarkdownView,
  Plugin as PluginHost
} from 'obsidian-test-mocks/obsidian';
import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { TagNotesApi } from '../api.d.ts';
import type { RunBulkOperation } from './migrations/migration-modal.ts';

import { RedundantTagsModal } from './checks/redundant-tags-modal.ts';
import { MigrationModal } from './migrations/migration-modal.ts';
import { PluginSettingsComponent } from './plugin-settings-component.ts';
import { Plugin } from './plugin.ts';
import { BasesFilterModal } from './queries/bases-filter-modal.ts';
import { TagNotesBlock } from './queries/tag-notes-block.ts';
import { TagIndex } from './tag-index.ts';
import {
  TAG_TREE_VIEW_TYPE,
  TagTreeView
} from './tag-tree-view.ts';
import { TagPicker } from './tagging/tag-picker.ts';
import { TagSuggest } from './tagging/tag-suggest.ts';

interface ChildHost {
  readonly createChild: (tag: TFile) => Promise<void>;
  readonly showNotice: (message: string) => void;
}
interface IsEnabledHost {
  readonly isEnabled: () => boolean;
}
interface RunBulkOperationHost {
  readonly runBulkOperation: RunBulkOperation;
}
interface SettingsHost {
  readonly pluginSettingsComponent: PluginSettingsComponent;
}
interface ShowErrorHost {
  readonly showError: (error: unknown) => void;
}

const plugins: Plugin[] = [];
afterEach(() => {
  for (const plugin of plugins.splice(0)) {
    plugin.unload();
  }
  vi.restoreAllMocks();
});

describe('TagNotes', () => {
  it('shows the indexing notice while Obsidian indexes', async () => {
    const showNoticeAfterDelay = vi.spyOn(PluginNoticeComponent.prototype, 'showNoticeAfterDelay');
    const plugin = new Plugin(createReadyApp().asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    await plugin.onload();
    await waitForFirstBuild();
    expect(showNoticeAfterDelay).toHaveBeenCalledOnce();
  });

  it('registers live query blocks, detaches unloaded blocks and opens the Bases picker', async () => {
    const app = createReadyApp({ files: { 'Tags/Query.md': '' } });
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    const host = PluginHost.fromOriginalType2__(plugin);
    const element = createDiv();
    const blocks: MarkdownRenderChild[] = [];
    host.markdownCodeBlockProcessors__.get('tag-notes')?.(
      'tag: Tags/Query',
      element,
      castTo<MarkdownPostProcessorContext>({
        addChild: (child: MarkdownRenderChild): void => {
          blocks.push(child);
          child.load();
        },
        sourcePath: 'Source.md'
      })
    );
    expect(element.textContent).toBe('No tagged notes.');
    const component = castTo<SettingsHost>(plugin).pluginSettingsComponent;
    await component.editAndSave((settings) => {
      settings.tagFolderPath = 'Elsewhere';
    });
    expect(element.textContent).toBe('Tag note not found: Tags/Query');
    for (const block of blocks) {
      block.unload();
    }
    await component.editAndSave((settings) => {
      settings.tagFolderPath = 'Tags';
    });
    expect(element.textContent).toBe('Tag note not found: Tags/Query');
    const open = vi.spyOn(BasesFilterModal.prototype, 'open').mockImplementation(noop);
    host.commands__.get('copy-bases-filter')?.callback?.();
    expect(open).toHaveBeenCalledOnce();
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    const notice = vi.spyOn(PluginNoticeComponent.prototype, 'showNotice');
    const tag = plugin.api.getTagNotes()[0];
    if (!tag) {
      throw new Error('Missing tag');
    }
    castTo<BasesFilterModal>(open.mock.instances[0]).onChooseSuggestion(tag);
    await vi.waitFor(() => {
      expect(notice).toHaveBeenCalledWith(expect.stringContaining('Bases filter copied'));
    });
    vi.unstubAllGlobals();
  });
  it('opens Tag this note only for a saved editor and reports selection errors', async () => {
    const app = createReadyApp({ files: { 'Source.md': 'Text ', 'Tags/Alpha.md': '' } });
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    const host = PluginHost.fromOriginalType2__(plugin);
    const command = host.commands__.get('tag-this-note');
    const view = new MarkdownView(app.workspace.getLeaf(false));
    const open = vi.spyOn(TagPicker.prototype, 'open').mockImplementation(noop);
    command?.editorCallback?.(view.editor.asOriginalType__(), view.asOriginalType7__());
    expect(open).not.toHaveBeenCalled();
    view.file = app.vault.getFileByPath('Source.md');
    view.editor.setValue('Text ');
    command?.editorCallback?.(view.editor.asOriginalType__(), view.asOriginalType7__());
    expect(open).toHaveBeenCalledOnce();
    const suggest = castTo<TagSuggest>(host.editorSuggests__[0]);
    const notice = vi.spyOn(PluginNoticeComponent.prototype, 'showNotice');
    if (!view.file) {
      throw new Error('Source missing');
    }
    suggest.context = { editor: view.editor.asOriginalType__(), end: { ch: 0, line: 0 }, file: view.file.asOriginalType2__(), query: 'Alpha', start: { ch: 0, line: 0 } };
    suggest.selectSuggestion({ file: null, name: 'Alpha' });
    await vi.waitFor(() => {
      expect(notice).toHaveBeenCalledWith(expect.stringContaining('note changed'));
    });
  });
  it('opens the redundant tags check and reports its errors through the plugin notice component', async () => {
    const app = createReadyApp({ files: { 'Note.md': '' } });
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    const open = vi.spyOn(RedundantTagsModal.prototype, 'open').mockImplementation(noop);
    PluginHost.fromOriginalType2__(plugin).commands__.get('check-redundant-tags')?.callback?.();
    expect(open).toHaveBeenCalledOnce();
    const notice = vi.spyOn(PluginNoticeComponent.prototype, 'showNotice');
    castTo<ShowErrorHost>(open.mock.instances[0]).showError(new Error('Cannot open'));
    expect(notice).toHaveBeenCalledWith('Error: Cannot open');
    expect(plugin.api.getRedundantTags()).toEqual([]);
  });
  it('registers the community commands', async () => {
    const app = createReadyApp();
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    expect(PluginHost.fromOriginalType2__(plugin).commands__.get('report-bug')).toBeDefined();
    expect(PluginHost.fromOriginalType2__(plugin).commands__.get('request-feature')).toBeDefined();
    expect(PluginHost.fromOriginalType2__(plugin).commands__.get('start-discussion')).toBeDefined();
  });
  it('runs Convert tags through bulk-operation commits and offers their undo while the setting is on', async () => {
    const app = createReadyApp();
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const registerCommandHandlers = vi.spyOn(CommandHandlerComponent.prototype, 'registerCommandHandlers');
    const addChild = vi.spyOn(plugin, 'addChild');
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    const bulkOperationCommitComponent = addChild.mock.calls.map(([child]) => child).find((child) => child instanceof BulkOperationCommitComponent);
    const undoCommandHandler = registerCommandHandlers.mock.calls
      .flatMap(([getHandlers]) => getHandlers())
      .find((handler) => handler instanceof UndoBulkOperationCommandHandler);
    if (!bulkOperationCommitComponent || !undoCommandHandler) {
      throw new Error('The plugin did not wire up bulk-operation commits.');
    }
    const isCommitEnabled = castTo<IsEnabledHost>(bulkOperationCommitComponent).isEnabled;
    const isUndoEnabled = castTo<IsEnabledHost>(undoCommandHandler).isEnabled;
    expect(isCommitEnabled()).toBe(false);
    expect(isUndoEnabled()).toBe(false);
    await castTo<SettingsHost>(plugin).pluginSettingsComponent.editAndSave((settings) => {
      settings.shouldCommitBulkOperations = true;
    });
    expect(isCommitEnabled()).toBe(true);
    expect(isUndoEnabled()).toBe(true);

    const open = vi.spyOn(MigrationModal.prototype, 'open').mockImplementation(noop);
    PluginHost.fromOriginalType2__(plugin).commands__.get('convert-tags')?.callback?.();
    const runBulkOperation = vi.spyOn(bulkOperationCommitComponent, 'runBulkOperation').mockResolvedValue(undefined);
    const params = { operation: vi.fn(), summary: 'Convert tags in entire vault' };
    await castTo<RunBulkOperationHost>(open.mock.instances[0]).runBulkOperation(params);
    expect(runBulkOperation).toHaveBeenCalledWith(params);
  });
  it('registers and reuses the sidebar view, refreshes it on rebuild and handles an unavailable sidebar', async () => {
    const app = createReadyApp({ files: { 'Tags/tag.md': '' } });
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    const command = PluginHost.fromOriginalType2__(plugin).commands__.get('open-tag-tree');
    command?.callback?.();
    await vi.waitFor(() => {
      expect(app.workspace.getLeavesOfType(TAG_TREE_VIEW_TYPE)).toHaveLength(1);
    });
    const leaf = app.workspace.getLeavesOfType(TAG_TREE_VIEW_TYPE)[0];
    if (!leaf || !(leaf.view instanceof TagTreeView)) {
      throw new Error('Tree missing');
    }
    const refresh = vi.spyOn(leaf.view, 'refresh');
    const component = castTo<SettingsHost>(plugin).pluginSettingsComponent;
    await component.editAndSave((settings) => {
      settings.tagFolderPath = 'Other';
    });
    expect(refresh).toHaveBeenCalled();
    expect(leaf.view.contentEl.textContent).toContain('No tag notes yet.');
    command?.callback?.();
    await vi.waitFor(() => {
      expect(app.workspace.getLeavesOfType(TAG_TREE_VIEW_TYPE)).toHaveLength(1);
    });
    const notice = vi.spyOn(PluginNoticeComponent.prototype, 'showNotice');
    const creator = PluginHost.fromOriginalType2__(plugin).views__.get(TAG_TREE_VIEW_TYPE);
    const other = creator?.(app.workspace.getLeaf(false).asOriginalType3__());
    if (!(other instanceof TagTreeView)) {
      throw new TypeError('Creator missing');
    }
    await other.onOpen();
    const open = vi.spyOn(app.workspace.getLeaf(false), 'openFile').mockRejectedValue(new Error('Cannot open'));
    await component.editAndSave((settings) => {
      settings.tagFolderPath = 'Tags';
    });
    other.refresh();
    other.contentEl.querySelector('button.tag-notes-tag')?.dispatchEvent(new MouseEvent('click'));
    await vi.waitFor(() => {
      expect(notice).toHaveBeenCalledWith('Error: Cannot open');
    });
    castTo<ChildHost>(other).showNotice('Drop refused');
    expect(notice).toHaveBeenCalledWith('Drop refused');
    open.mockRestore();
    vi.spyOn(prompts, 'prompt').mockResolvedValue('New');
    const parent = app.vault.getFileByPath('Tags/tag.md');
    if (!parent) {
      throw new Error('Tag missing');
    }
    await castTo<ChildHost>(other).createChild(parent.asOriginalType2__());
    expect(app.vault.getFileByPath('Tags/New.md')).not.toBeNull();
    vi.spyOn(app.workspace, 'getLeavesOfType').mockReturnValue([app.workspace.getLeaf(false)]);
    await component.editAndSave((settings) => {
      settings.tagFolderPath = 'Other';
    });
    vi.mocked(app.workspace.getLeavesOfType).mockReturnValue([]);
    vi.spyOn(app.workspace, 'getLeftLeaf').mockReturnValue(null);
    command?.callback?.();
    await new Promise((resolve) => {
      window.setTimeout(resolve, 0);
    });
  });
  it('reports hierarchy cycles through the plugin notice component', async () => {
    const app = createReadyApp({ files: { 'Tags/a.md': '', 'Tags/b.md': '' } });
    vi.spyOn(app.metadataCache, 'getFileCache').mockImplementation((file) => {
      const link = file.path === 'Tags/a.md' ? 'Tags/b' : 'Tags/a';
      return { frontmatter: { broader: [link] }, frontmatterLinks: [{ key: 'broader.0', link, original: link }] };
    });
    const showNotice = vi.spyOn(PluginNoticeComponent.prototype, 'showNotice');
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    expect(showNotice).toHaveBeenCalledWith('Tag hierarchy cycle ignored: Tags/b.md → Tags/a.md → Tags/b.md');
    plugin.unload();
    showNotice.mockRestore();
  });
  it('loads its index, settings and registered API and removes listeners on unload', async () => {
    const app = createReadyApp({ files: { 'Tags/tag.md': '' } });
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    await waitForFirstBuild();
    expect(plugin.api.getTagNotes().map((file) => file.path)).toEqual(['Tags/tag.md']);
    expect(findPluginApi<TagNotesApi>({ apiVersionRange: '^1', pluginId: 'tag-notes' })?.getTagNotes().length).toBe(1);
    const component = castTo<SettingsHost>(plugin).pluginSettingsComponent;
    await component.editAndSave((settings) => {
      settings.tagFolderPath = 'Elsewhere';
    });
    expect(plugin.api.getTagNotes()).toEqual([]);
    plugin.unload();
    expect(findPluginApi({ apiVersionRange: '^1', pluginId: 'tag-notes' })).toBeNull();
  });
  it('builds nothing while the metadata cache indexes, then builds once when it is ready', async () => {
    const app = App.createConfigured__({ files: { 'Tags/tag.md': '' } });
    app.workspace.setLayoutReady__();
    Object.assign(app.metadataCache, { initialized: false, isCacheClean: (): boolean => true });
    const rebuild = vi.spyOn(TagIndex.prototype, 'rebuild');
    const didUpdate = vi.spyOn(TagIndex.prototype, 'update');
    const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
    plugins.push(plugin);
    const onload = vi.spyOn(plugin, 'onload');
    plugin.load();
    await onload.mock.results[0]?.value;
    // The first build is still waiting for the metadata cache, so only the deferred layout-ready task is awaited.
    await sleep({ milliseconds: 0 });
    const file = app.vault.getFileByPath('Tags/tag.md');
    if (!file) {
      throw new Error('Tag missing');
    }
    for (let index = 0; index < 20; index++) {
      app.metadataCache.trigger('changed', file, '', {});
    }
    app.metadataCache.trigger('resolve', file);
    await sleep({ milliseconds: 300 });
    expect(rebuild).not.toHaveBeenCalled();
    expect(didUpdate).not.toHaveBeenCalled();
    expect(plugin.api.getTagNotes()).toEqual([]);

    Object.assign(app.metadataCache, { initialized: true });
    app.metadataCache.trigger('finished');
    await vi.waitFor(() => {
      expect(rebuild).toHaveBeenCalledTimes(1);
    });
    expect(plugin.api.getTagNotes().map((tag) => tag.path)).toEqual(['Tags/tag.md']);
  });
  it('coalesces a burst of metadata events after the first build into one update, without a rebuild', async () => {
    const app = createReadyApp({ files: { 'Tags/tag.md': '' } });
    const plugin = await loadPlugin(app);
    const rebuild = vi.spyOn(TagIndex.prototype, 'rebuild');
    const didUpdate = vi.spyOn(TagIndex.prototype, 'update');
    const file = getFile(app, 'Tags/tag.md');
    for (let index = 0; index < 20; index++) {
      app.metadataCache.trigger('changed', file, '', {});
    }
    app.metadataCache.trigger('deleted', file, null);
    app.metadataCache.trigger('resolve', file);
    app.vault.trigger('rename', file, 'Tags/old.md');
    app.vault.trigger('create', file);
    expect(didUpdate).not.toHaveBeenCalled();
    await vi.waitFor(() => {
      expect(didUpdate).toHaveBeenCalledTimes(1);
    });
    await sleep({ milliseconds: 300 });
    expect(didUpdate).toHaveBeenCalledTimes(1);
    app.metadataCache.trigger('resolved');
    app.vault.trigger('rename', app.vault.getFolderByPath('Tags'), 'Old');
    await sleep({ milliseconds: 300 });
    expect(didUpdate).toHaveBeenCalledTimes(1);
    app.metadataCache.trigger('changed', file, '', {});
    plugin.unload();
    await sleep({ milliseconds: 300 });
    expect(didUpdate).toHaveBeenCalledTimes(1);
    expect(rebuild).not.toHaveBeenCalled();
  });
  it('refreshes query blocks and the tag tree after an event only when the index changed', async () => {
    const app = createReadyApp({ files: { 'Note.md': '', 'Tags/tag.md': '' } });
    const plugin = await loadPlugin(app);
    const host = PluginHost.fromOriginalType2__(plugin);
    const refreshBlock = vi.spyOn(TagNotesBlock.prototype, 'refresh');
    const refreshTree = vi.spyOn(TagTreeView.prototype, 'refresh');
    const element = createDiv();
    host.markdownCodeBlockProcessors__.get('tag-notes')?.(
      'tag: tag',
      element,
      castTo<MarkdownPostProcessorContext>({
        addChild: (child: MarkdownRenderChild): void => {
          child.load();
        },
        sourcePath: 'Source.md'
      })
    );
    host.commands__.get('open-tag-tree')?.callback?.();
    await vi.waitFor(() => {
      expect(refreshTree).toHaveBeenCalled();
    });
    expect(element.textContent).toBe('No tagged notes.');
    const didUpdate = vi.spyOn(TagIndex.prototype, 'update');
    refreshBlock.mockClear();
    refreshTree.mockClear();
    const note = getFile(app, 'Note.md');

    await triggerChanged();
    expect(didUpdate).toHaveLastReturnedWith(false);
    expect(refreshBlock).not.toHaveBeenCalled();
    expect(refreshTree).not.toHaveBeenCalled();

    vi.spyOn(app.metadataCache, 'getFileCache').mockImplementation((file) => file.path === 'Note.md' ? { frontmatter: { keywords: 'tag' }, frontmatterLinks: [{ key: 'keywords', link: 'tag', original: '[[tag]]' }] } : null);
    await triggerChanged();
    expect(didUpdate).toHaveLastReturnedWith(true);
    expect(refreshBlock).toHaveBeenCalledOnce();
    expect(refreshTree).toHaveBeenCalledOnce();
    expect(element.textContent).toBe('Note');

    async function triggerChanged(): Promise<void> {
      const callCount = didUpdate.mock.calls.length;
      app.metadataCache.trigger('changed', note, '', {});
      await vi.waitFor(() => {
        expect(didUpdate).toHaveBeenCalledTimes(callCount + 1);
      });
    }
  });
  it('extends the Obsidian Plugin class', () => {
    expect(Plugin.prototype).toBeInstanceOf(ObsidianPlugin);
  });
});

function createReadyApp(...arguments_: Parameters<typeof App.createConfigured__>): App {
  const app = App.createConfigured__(...arguments_);
  app.workspace.setLayoutReady__();
  markMetadataCacheReady(app);
  return app;
}

function getFile(app: App, path: string): TFile {
  return ensureNonNullable(app.vault.getFileByPath(path)).asOriginalType2__();
}

async function loadPlugin(app: App): Promise<Plugin> {
  const plugin = new Plugin(app.asOriginalType__(), { author: 'test', description: 'test', id: 'tag-notes', minAppVersion: '1.14.4', name: 'Tag Notes', version: '0.0.0' });
  plugins.push(plugin);
  const onload = vi.spyOn(plugin, 'onload');
  plugin.load();
  await onload.mock.results[0]?.value;
  await waitForFirstBuild();
  return plugin;
}

function markMetadataCacheReady(app: App): void {
  Object.assign(app.metadataCache, { initialized: true, isCacheClean: (): boolean => true });
}

async function waitForFirstBuild(): Promise<void> {
  // `LayoutReadyComponent` defers its handler by one task, and the metadata-cache wait is tracked async work after it.
  await sleep({ milliseconds: 0 });
  await waitForAllAsyncOperations();
}
