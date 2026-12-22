import { describe, expect, it } from 'vitest';

import { localeData } from '@/data';
import Metadata from '@/data/metadata.json';
import { buildMetadata, countFields, getFieldPath, validateMetadata } from '@/lib/metadata';

const valid = [
  {
    id: 'citation',
    name: 'Citation Metadata',
    description: 'Core information used to identify and cite a dataset.',
    fields: [
      {
        id: 'authorIdentifier',
        name: 'Author Identifier',
        definition: 'A globally unique identifier associated with the author.',
        type: 'Text',
        required: false,
        repeatable: true,
        example: 'https://orcid.org/0000-0002-1825-0097',
      },
    ],
  },
];

describe('validateMetadata', () => {
  it('returns valid metadata', () => {
    expect(validateMetadata(valid)).toEqual(valid);
  });

  it.each([
    ['an empty dataset', []],
    ['an empty block id', [{ ...valid[0], id: '' }]],
    ['a block without fields', [{ ...valid[0], fields: [] }]],
    ['a field with the wrong required type', [{ ...valid[0], fields: [{ ...valid[0].fields[0], required: 'no' }] }]],
  ])('rejects %s', (_label, input) => {
    expect(() => validateMetadata(input)).toThrow();
  });

  it('rejects duplicate identifiers across blocks', () => {
    const duplicateField = { ...valid[0], id: 'second' };
    expect(() => validateMetadata([...valid, duplicateField])).toThrow(/duplicate field id: authorIdentifier/i);
  });

  it('ignores override keys that match no field, even with the wrong shape', () => {
    const overrides = { noSuchField: { example: true } };
    expect(validateMetadata(valid, overrides)).toEqual(valid);
  });

  it('still applies overrides that do match a field', () => {
    const overrides = { authorIdentifier: { recommendation: 'Required' } };
    expect(validateMetadata(valid, overrides)[0].fields[0].recommendation).toBe('Required');
  });
});

it('counts fields across blocks and builds a hierarchy path', () => {
  const blocks = validateMetadata(valid);
  expect(countFields(blocks)).toBe(1);
  expect(getFieldPath(blocks[0], blocks[0].fields[0])).toEqual(['Citation Metadata', 'Author Identifier']);
});

it.each(['en', 'zh-hk'] as const)('validates the data source for %s', (lang) => {
  const { overrides, blockDescriptions } = localeData(lang);
  const blocks = buildMetadata(Metadata, overrides, blockDescriptions);
  expect(countFields(blocks)).toBeGreaterThan(blocks.length);
});

it('requires a compound child only when its parent is required too', () => {
  const leaf = { description: 'A field.', type: 'TEXT', multiple: false };
  const compound = (name: string, isRequired: boolean) => ({
    ...leaf,
    name,
    displayName: name,
    isRequired,
    childFields: { child: { ...leaf, name: `${name}Name`, displayName: `${name} Name`, isRequired: true } },
  });
  const raw = {
    data: [
      {
        name: 'citation',
        displayName: 'Citation Metadata',
        fields: { author: compound('author', true), producer: compound('producer', false) },
      },
    ],
  };

  const [author, producer] = buildMetadata(raw, {}, {})[0].fields;
  expect(author).toMatchObject({ parent: 'author', required: true });
  expect(author.requiredWithParent).toBeUndefined();
  expect(producer).toMatchObject({ parent: 'producer', required: false, requiredWithParent: true });
});
