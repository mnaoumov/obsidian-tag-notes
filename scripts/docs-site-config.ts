/**
 * @file
 *
 * This plugin's documentation site, built from its demo vault, shared by `astro.config.ts` and the `docs:*` scripts.
 */

import type { PluginDocsSiteConfig } from '@mnaoumov/obsidian-dev-toolkit/docs-site/plugin-docs-site';

export const DOCS_SITE_CONFIG: PluginDocsSiteConfig = {
  codeBlockLanguages: {
    'tag-notes': 'yaml'
  },
  repo: 'obsidian-tag-notes',
  repoHomepage: 'set',
  title: 'Tag Notes'
};
