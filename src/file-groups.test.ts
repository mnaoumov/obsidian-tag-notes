import type { TFile } from 'obsidian';

import { castTo } from '@mnaoumov/typescript-lib/object-utils';
import {
  expect,
  it
} from 'vitest';

import { FileGroups } from './file-groups.ts';

it('moves a file between groups and tells when a group came or went', () => {
  const groups = new FileGroups<string>();
  const first = castTo<TFile>({ path: 'first.md' });
  const second = castTo<TFile>({ path: 'second.md' });
  expect(groups.replaceKeys({ file: first, newKeys: ['a', 'b'], oldKeys: [] })).toBe(true);
  expect(groups.replaceKeys({ file: second, newKeys: ['a'], oldKeys: [] })).toBe(false);
  expect([...groups.get('a')]).toEqual([first, second]);
  expect(groups.replaceKeys({ file: first, newKeys: ['b'], oldKeys: ['a', 'b'] })).toBe(false);
  expect([...groups.get('a')]).toEqual([second]);
  expect(groups.replaceKeys({ file: second, newKeys: [], oldKeys: ['a', 'unknown'] })).toBe(true);
  expect(groups.getKeys()).toEqual(['b']);
  expect(groups.get('a').size).toBe(0);
  groups.clear();
  expect(groups.getKeys()).toEqual([]);
});
