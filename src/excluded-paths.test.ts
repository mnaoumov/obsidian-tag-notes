import {
  describe,
  expect,
  it
} from 'vitest';

import {
  convertLegacyExcludedFolder,
  createExcludedPathMatcher,
  parseExcludedPaths
} from './excluded-paths.ts';

describe('createExcludedPathMatcher', () => {
  it('matches a plain path itself and paths under it, not a sibling sharing its prefix', () => {
    const isExcluded = createExcludedPathMatcher(['Templates']);
    expect(isExcluded('Templates/a.md')).toBe(true);
    expect(isExcluded('templates/sub/a.md')).toBe(true);
    expect(isExcluded('Templates')).toBe(true);
    expect(isExcluded('Templates2/a.md')).toBe(false);
  });

  it('matches globs and regular expressions', () => {
    const isExcluded = createExcludedPathMatcher(['*.draft.md', 'Archive/*/Old', String.raw`/^Daily\/\d{4}/`]);
    expect(isExcluded('a/b/plan.draft.md')).toBe(true);
    expect(isExcluded('Archive/2025/Old/a.md')).toBe(true);
    expect(isExcluded('Daily/2026-12-20.md')).toBe(true);
    expect(isExcluded('Daily/notes.md')).toBe(false);
  });

  it('matches nothing for an empty list or one holding an invalid entry', () => {
    expect(createExcludedPathMatcher([])('a.md')).toBe(false);
    expect(createExcludedPathMatcher(['Templates', '/(/'])('Templates/a.md')).toBe(false);
  });
});

describe('convertLegacyExcludedFolder', () => {
  it('keeps the meaning of an old entry, escaping the characters PathSettings reads as syntax', () => {
    expect(convertLegacyExcludedFolder(' /Templates/ ')).toBe('Templates');
    expect(convertLegacyExcludedFolder('[Archive] *?')).toBe(String.raw`\[Archive] \*\?`);
    expect(convertLegacyExcludedFolder(String.raw`a\b`)).toBe(String.raw`a\\b`);
    expect(convertLegacyExcludedFolder(' / ')).toBeNull();
    const isExcluded = createExcludedPathMatcher([convertLegacyExcludedFolder('[Archive]') ?? '']);
    expect(isExcluded('[Archive]/a.md')).toBe(true);
    expect(isExcluded('A/a.md')).toBe(false);
  });
});

describe('parseExcludedPaths', () => {
  it('reads one trimmed entry per line, dropping blanks and repeats', () => {
    expect(parseExcludedPaths(' Templates/ \n\n/^Archive/\nTemplates/\n \n')).toEqual(['Templates/', '/^Archive/']);
    expect(parseExcludedPaths('')).toEqual([]);
  });
});
