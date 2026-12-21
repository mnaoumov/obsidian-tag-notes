import type { DataHandler } from '@mnaoumov/obsidian-lib/data-handler';
import type { PluginEventSource } from '@mnaoumov/obsidian-lib/plugin/plugin-event-source';

import { PluginSettingsComponentBase } from '@mnaoumov/obsidian-lib/components/plugin-settings-component';
import { pathsValidator } from '@mnaoumov/obsidian-lib/path-settings';

import { convertLegacyExcludedFolder } from './excluded-paths.ts';
import { PluginSettings } from './plugin-settings.ts';

interface PluginSettingsComponentConstructorParams {
  readonly dataHandler: DataHandler;
  readonly pluginEventSource: PluginEventSource;
}

/**
 * Settings an older version of the plugin saved under another name.
 */
class LegacySettings {
  /**
   * Folders whose notes were excluded, until the release after 1.2.0 renamed the setting to `excludedPaths` and
   * moved it onto the `PathSettings` syntax.
   */
  public excludedFolders: string[] = [];
}

/**
 * Owns the plugin's settings: loading them from `data.json`, saving them back, and telling the rest of
 * the plugin when they change.
 *
 * Override `onLoadRecord` here to migrate settings written by an older version of the plugin, and
 * `onLoadSettings` / `onSaveSettings` to react to a value changing.
 */
export class PluginSettingsComponent extends PluginSettingsComponentBase<PluginSettings> {
  public constructor(params: PluginSettingsComponentConstructorParams) {
    super({
      ...params,
      pluginSettingsClass: PluginSettings
    });
    this.registerValidator('tagsPropertyName', (value, settings) => {
      return !value.trim() || value.toLowerCase() === 'tags' || value === settings.parentPropertyName ? 'Choose a non-empty property other than tags or the parent property.' : undefined;
    });
    this.registerValidator('parentPropertyName', (value, settings) => {
      return !value.trim() || value.toLowerCase() === 'tags' || value === settings.tagsPropertyName ? 'Choose a non-empty property other than tags or the tags property.' : undefined;
    });
    this.registerValidator('tagFolderPath', (value) => {
      return value.split('/').some((part) => part === '..' || part === '.') || /[\\:*?"<>|]/u.test(value) ? 'Use a vault-relative folder path with forward slashes.' : undefined;
    });
    this.registerValidator('excludedPaths', (value) => pathsValidator(value));
    this.registerValidator('inlineTagConversion', (value) => {
      return ['keep', 'link', 'remove'].includes(value) ? undefined : 'Choose keep, link or remove.';
    });
    this.registerValidator('suggestTrigger', (value) => {
      return !value || /[\s\p{Cc}]/u.test(value) ? 'Choose a non-empty trigger without spaces.' : undefined;
    });
  }

  /**
   * Moves a saved `excludedFolders` to `excludedPaths`, escaping each folder so it keeps its meaning.
   */
  protected override registerLegacySettingsConverters(): void {
    super.registerLegacySettingsConverters();
    this.registerLegacySettingsConverter(LegacySettings, (legacySettings) => {
      if (legacySettings.excludedFolders === undefined) {
        return;
      }
      if (legacySettings.excludedPaths === undefined && Array.isArray(legacySettings.excludedFolders)) {
        legacySettings.excludedPaths = legacySettings.excludedFolders
          .filter((folder) => typeof folder === 'string')
          .map((folder) => convertLegacyExcludedFolder(folder))
          .filter((entry) => entry !== null);
      }
      delete legacySettings.excludedFolders;
    });
  }
}
