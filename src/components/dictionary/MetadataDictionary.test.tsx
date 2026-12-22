import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import MetadataDictionary from '@/components/dictionary/MetadataDictionary';
import { localeData } from '@/data';
import type { Lang } from '@/i18n/utils';
import type { MetadataBlock } from '@/lib/metadata';

const blocks: MetadataBlock[] = [
  {
    id: 'citation',
    name: 'Citation Metadata',
    description: 'Core information used to identify and cite a dataset.',
    fields: [
      {
        id: 'authorName',
        name: 'Author Name',
        definition: 'Person responsible for creating the dataset.',
        type: 'Text',
        required: true,
        repeatable: true,
        example: 'Ada Lovelace',
      },
      {
        id: 'authorIdentifier',
        name: 'Author Identifier',
        definition: 'A globally unique identifier for the named author, such as an ORCID iD.',
        type: 'Text',
        required: false,
        repeatable: true,
        recommendation: 'Optional',
        example: 'https://orcid.org/0000-0002-1825-0097',
      },
      {
        id: 'authorIdentifierScheme',
        name: 'Author Identifier Scheme',
        definition: 'The system that issued or manages the author identifier.',
        type: 'Controlled Vocabulary',
        required: false,
        repeatable: true,
        recommendation: 'Optional',
        example: 'ORCID',
      },
      {
        id: 'otherId',
        name: 'Other Identifier',
        definition: 'An identifier other than the repository primary identifier.',
        type: 'Text',
        required: false,
        repeatable: true,
        recommendation: 'Optional',
        example: 'doi:10.1234/example',
      },
      {
        id: 'otherIdAgency',
        name: 'Other Identifier Agency',
        definition: 'The agency responsible for assigning the related identifier.',
        type: 'Text',
        required: false,
        repeatable: true,
        recommendation: 'Optional',
        example: 'DataCite',
      },
    ],
  },
  {
    id: 'geospatial',
    name: 'Geospatial Metadata',
    description: 'Spatial coverage and geographic boundaries associated with a dataset.',
    fields: [
      {
        id: 'geographicCoverage',
        name: 'Geographic Coverage',
        definition: 'A named geographic area covered by the data.',
        type: 'Text',
        required: false,
        repeatable: true,
        recommendation: 'Optional',
        example: 'Chesapeake Bay',
      },
      {
        id: 'westLongitude',
        name: 'Westernmost Longitude',
        definition: 'The westernmost longitude in decimal degrees.',
        type: 'Number',
        required: false,
        repeatable: false,
        recommendation: 'Optional',
        example: '-77.5',
      },
    ],
  },
];

// Dedicated fixture for the required / best-practice facets: covers a required field, both
// best-practice tiers, and a field with no recommendation at all, spread across two blocks.
const facetBlocks: MetadataBlock[] = [
  {
    id: 'alpha',
    name: 'Alpha Block',
    description: 'Alpha block description.',
    fields: [
      {
        id: 'alphaRequired',
        name: 'Alpha Required',
        definition: 'A required field.',
        type: 'Text',
        required: true,
        repeatable: false,
        recommendation: 'Required',
      },
      {
        id: 'alphaRecommended',
        name: 'Alpha Recommended',
        definition: 'A recommended field.',
        type: 'Text',
        required: false,
        repeatable: false,
        recommendation: 'Recommended',
      },
      {
        id: 'alphaOptional',
        name: 'Alpha Optional',
        definition: 'An optional field.',
        type: 'Text',
        required: false,
        repeatable: false,
        recommendation: 'Optional',
      },
    ],
  },
  {
    id: 'beta',
    name: 'Beta Block',
    description: 'Beta block description.',
    fields: [
      {
        id: 'betaOptional',
        name: 'Beta Optional',
        definition: 'Another optional field.',
        type: 'Text',
        required: false,
        repeatable: false,
        recommendation: 'Optional',
      },
      {
        id: 'betaPlain',
        name: 'Beta Plain',
        definition: 'A field with no best-practice recommendation.',
        type: 'Text',
        required: false,
        repeatable: false,
      },
    ],
  },
];

// jsdom keeps one URL for the whole file and the dictionary mirrors its filters into it, so reset it
// after every test or the next one starts pre-filtered.
afterEach(() => window.history.replaceState(null, '', '/'));

function renderDictionary(fixture: MetadataBlock[] = blocks, lang: Lang = 'en') {
  return render(
    <MetadataDictionary blocks={fixture} facetDescriptions={localeData(lang).facetDescriptions} lang={lang} />,
  );
}

// Each block's section toggle shares its name with the block's facet chip, so chips are found in their group.
function blockChip(name: string) {
  return within(screen.getByRole('group', { name: 'Filter by metadata block' })).getByRole('button', { name });
}

// Priority buttons also carry a field count, e.g. "Required 1".
function priorityChip(name: string) {
  return screen.getByRole('button', { name: new RegExp(`^${name} \\d+$`) });
}

describe('MetadataDictionary', () => {
  it('renders the full dictionary with an accessible search input and summary', () => {
    renderDictionary();

    expect(screen.getByLabelText('Search metadata fields')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('7 fields · 2 metadata blocks');
    expect(screen.getByRole('heading', { name: 'Citation Metadata' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Geospatial Metadata' })).toBeInTheDocument();
  });

  it('narrows Citation to only its matching fields and marks both authoritative Fuse matches', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/?view=cards');
    renderDictionary();

    await user.type(screen.getByLabelText('Search metadata fields'), 'ORCID');

    expect(screen.getByRole('status')).toHaveTextContent('2 matching fields · 1 metadata block');
    // The exact-matches section shows even when there are no similar matches to set it apart from.
    expect(screen.getByRole('heading', { level: 2, name: 'Exact matches' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Similar matches' })).not.toBeInTheDocument();
    const citation = screen.getByRole('region', { name: 'Citation Metadata' });
    expect(within(citation).getAllByRole('button', { name: /view details for/i })).toHaveLength(2);
    expect(within(citation).getAllByText('Search match')).toHaveLength(2);
    expect(within(citation).queryByText('Author Name')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Geospatial Metadata' })).not.toBeInTheDocument();
  });

  it('lists near-miss spellings in a separate similar matches section', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/?view=cards');
    const contactBlocks: MetadataBlock[] = [
      {
        id: 'citation',
        name: 'Citation Metadata',
        description: 'Core information used to identify and cite a dataset.',
        fields: [
          {
            id: 'contactEmail',
            name: 'Contact Email',
            definition: 'The email address of the dataset contact.',
            type: 'Email',
            required: false,
            repeatable: false,
          },
          {
            id: 'grantNumber',
            name: 'Grant Number',
            definition: 'The grant or contract number of the funding agency.',
            type: 'Text',
            required: false,
            repeatable: false,
          },
        ],
      },
    ];
    renderDictionary(contactBlocks);

    await user.type(screen.getByLabelText('Search metadata fields'), 'contact');

    expect(screen.getByRole('status')).toHaveTextContent('1 matching field · 1 metadata block · 1 similar field');
    const similar = screen.getByRole('region', { name: 'Similar matches' });
    expect(within(similar).getByText('Grant Number')).toBeInTheDocument();
    expect(within(similar).getByText('Similar match')).toBeInTheDocument();
    // Both lists get their own h2, with their blocks nested one level below.
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Exact matches',
      'Similar matches',
    ]);
    const exact = screen.getByRole('region', { name: 'Exact matches' });
    expect(within(exact).getByRole('heading', { level: 3, name: 'Citation Metadata' })).toBeInTheDocument();
    expect(within(similar).getByRole('heading', { level: 3, name: 'Citation Metadata' })).toBeInTheDocument();
    expect(within(similar).getByRole('heading', { level: 4, name: 'Grant Number' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'On this page' })).getByRole('link', { name: 'Similar matches' }),
    ).toHaveAttribute('href', '#similar-matches');
    expect(within(similar).queryByText('Contact Email')).not.toBeInTheDocument();
    // The same block appears in both lists, so its heading ids must not collide.
    expect(document.querySelectorAll('[id="metadata-block-citation"]')).toHaveLength(1);
    expect(document.querySelectorAll('[id="similar-metadata-block-citation"]')).toHaveLength(1);
  });

  it('summarizes only the similar matches when nothing matches exactly', async () => {
    const user = userEvent.setup();
    renderDictionary();

    await user.type(screen.getByLabelText('Search metadata fields'), 'Westernmost Longitde');

    expect(screen.getByRole('status')).toHaveTextContent(/^1 similar field$/);
    expect(
      screen.getByText('No exact matches for “Westernmost Longitde”. These fields have a spelling close to it.'),
    ).toBeInTheDocument();
  });

  it('restores source-order blocks after clearing a search', async () => {
    const user = userEvent.setup();
    renderDictionary();
    const input = screen.getByLabelText('Search metadata fields');

    await user.type(input, 'ORCID');
    await user.clear(input);

    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Citation Metadata',
      'Geospatial Metadata',
    ]);
  });

  it('collapses a block from the toggle button inside its heading', async () => {
    const user = userEvent.setup();
    renderDictionary();
    const citation = screen.getByRole('region', { name: 'Citation Metadata' });
    const toggle = within(citation).getByRole('button', { name: 'Citation Metadata' });

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(citation).getByRole('heading', { level: 2 })).toContainElement(toggle);

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(citation).queryByRole('button', { name: /view details for/i })).not.toBeInTheDocument();
  });

  it('clears a no-results search and restores focus to the input', async () => {
    const user = userEvent.setup();
    renderDictionary();
    const input = screen.getByLabelText('Search metadata fields');

    await user.type(input, 'zzzz-no-field');

    expect(screen.getByRole('status')).toHaveTextContent('No metadata fields matched “zzzz-no-field”');
    const clearButton = screen.getByRole('button', { name: 'Clear search' });
    await user.click(clearButton);

    expect(screen.getByRole('status')).toHaveTextContent('7 fields · 2 metadata blocks');
    expect(input).toHaveFocus();
  });

  it('opens the selected field dialog and returns focus to its details button on Escape', async () => {
    const user = userEvent.setup();
    renderDictionary();
    const opener = screen.getByRole('button', { name: 'View details for Author Identifier' });

    await user.click(opener);

    expect(screen.getByRole('dialog', { name: 'Author Identifier' })).toHaveTextContent(
      'Citation Metadata › Author Identifier',
    );
    await user.keyboard('{Escape}');

    expect(opener).toHaveFocus();
  });

  it('filters to one block by clicking its facet chip, and toggles off on a second click', async () => {
    const user = userEvent.setup();
    renderDictionary();

    const chip = blockChip('Geospatial Metadata');
    await user.click(chip);

    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('2 fields · 1 metadata block');
    expect(screen.queryByRole('heading', { name: 'Citation Metadata' })).not.toBeInTheDocument();

    await user.click(chip);

    expect(chip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('heading', { name: 'Citation Metadata' })).toBeInTheDocument();
  });

  it('selects multiple facet chips at once', async () => {
    const user = userEvent.setup();
    renderDictionary();

    await user.click(blockChip('Citation Metadata'));
    await user.click(blockChip('Geospatial Metadata'));

    expect(screen.getByRole('status')).toHaveTextContent('7 fields · 2 metadata blocks');
    expect(screen.getByRole('heading', { name: 'Citation Metadata' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Geospatial Metadata' })).toBeInTheDocument();
  });

  it('combines the block facet with an active text search', async () => {
    const user = userEvent.setup();
    renderDictionary();

    await user.type(screen.getByLabelText('Search metadata fields'), 'ORCID');
    await user.click(blockChip('Geospatial Metadata'));

    expect(screen.getByRole('status')).toHaveTextContent('No metadata fields matched “ORCID”');
    const clearButton = screen.getByRole('button', { name: 'Clear search' });
    await user.click(clearButton);

    expect(blockChip('Geospatial Metadata')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('status')).toHaveTextContent('7 fields · 2 metadata blocks');
  });

  it('filters to required fields only, and back off on a second click', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks);

    const chip = priorityChip('Required');
    await user.click(chip);

    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('1 field · 1 metadata block');
    expect(screen.getByText('Alpha Required')).toBeInTheDocument();
    expect(screen.queryByText('Alpha Recommended')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Beta Block' })).not.toBeInTheDocument();

    await user.click(chip);

    expect(chip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('status')).toHaveTextContent('4 fields · 2 metadata blocks · 1 more in Cards');
  });

  it('filters by best-practice tier and combines with the block facet', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks);

    await user.click(priorityChip('Optional'));

    expect(screen.getByRole('status')).toHaveTextContent('2 fields · 2 metadata blocks');
    expect(screen.getByText('Alpha Optional')).toBeInTheDocument();
    expect(screen.getByText('Beta Optional')).toBeInTheDocument();
    expect(screen.queryByText('Alpha Required')).not.toBeInTheDocument();

    await user.click(blockChip('Alpha Block'));

    expect(screen.getByRole('status')).toHaveTextContent('1 field · 1 metadata block');
    expect(screen.queryByRole('heading', { name: 'Beta Block' })).not.toBeInTheDocument();
  });

  it('shows a filters-only empty state and clears it without touching an active search', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks);

    await user.click(blockChip('Beta Block'));
    await user.click(priorityChip('Required'));

    expect(screen.getByRole('status')).toHaveTextContent('No metadata fields match the selected filters');
    const clearButton = screen.getByRole('button', { name: 'Clear filters' });
    await user.click(clearButton);

    expect(screen.getByRole('status')).toHaveTextContent('4 fields · 2 metadata blocks · 1 more in Cards');
    expect(priorityChip('Required')).toHaveAttribute('aria-pressed', 'false');
    expect(blockChip('Beta Block')).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows the fields of every selected priority, not only those matching all of them', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks);

    await user.click(priorityChip('Required'));
    await user.click(priorityChip('Recommended'));

    expect(screen.getByRole('status')).toHaveTextContent('2 fields · 1 metadata block');
    expect(screen.queryByRole('heading', { name: /^Optional/ })).not.toBeInTheDocument();
  });

  it('lists fields by priority at a glance, leaving out unrated ones', () => {
    renderDictionary(facetBlocks);
    const alpha = within(screen.getByRole('region', { name: 'Alpha Block' }));
    const beta = within(screen.getByRole('region', { name: 'Beta Block' }));

    expect(alpha.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Required 1',
      'Recommended 1',
      'Optional 1',
    ]);
    expect(beta.getByRole('heading', { name: 'Required 0' })).toBeInTheDocument();
    expect(beta.queryByText('Beta Plain')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('4 fields · 2 metadata blocks · 1 more in Cards');
  });

  it('keeps a block without any priority fields at a glance, until a search or priority filter', async () => {
    const user = userEvent.setup();
    const [alpha, beta] = facetBlocks;
    renderDictionary([alpha, { ...beta, fields: beta.fields.filter((field) => !field.recommendation) }]);
    const betaRegion = () => screen.queryByRole('region', { name: 'Beta Block' });

    expect(
      within(betaRegion()!)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Required 0', 'Recommended 0', 'Optional 0']);
    expect(screen.getByRole('status')).toHaveTextContent('3 fields · 2 metadata blocks · 1 more in Cards');

    await user.click(priorityChip('Optional'));
    expect(betaRegion()).not.toBeInTheDocument();

    await user.click(priorityChip('Optional'));
    await user.type(screen.getByLabelText('Search metadata fields'), 'Alpha');
    expect(betaRegion()).not.toBeInTheDocument();
  });

  it('points to Cards when a search matches only fields without a priority', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks);

    await user.type(screen.getByLabelText('Search metadata fields'), 'no best-practice recommendation');

    expect(screen.getByRole('status')).toHaveTextContent('1 field without a priority, shown only in Cards');

    await user.click(screen.getByRole('button', { name: 'Show in Cards' }));

    expect(screen.getByRole('button', { name: 'View details for Beta Plain' })).toBeInTheDocument();
    expect(document.getElementById('results')).toHaveFocus();
  });

  it("groups a compound's children on one row and marks a conditionally required one", async () => {
    const user = userEvent.setup();
    const base = { definition: 'A field.', type: 'Text', required: false, repeatable: false, parent: 'Producer' };
    renderDictionary([
      {
        id: 'citation',
        name: 'Citation Metadata',
        fields: [
          {
            ...base,
            id: 'producer.name',
            name: 'Producer Name',
            recommendation: 'Recommended',
            requiredWithParent: true,
          },
          { ...base, id: 'producer.affiliation', name: 'Producer Affiliation', recommendation: 'Recommended' },
        ],
      },
    ]);

    expect(within(screen.getByRole('region', { name: 'Citation Metadata' })).getByRole('listitem')).toHaveTextContent(
      'Producer:NameRequired if you fill in ProducerAffiliation',
    );

    await user.click(screen.getByRole('button', { name: 'View details for Producer Name' }));

    expect(screen.getByRole('dialog', { name: 'Producer Name' })).toHaveTextContent('Required if you fill in Producer');
  });

  it('restores focus to the explicit details-button opener after an unfocused click', async () => {
    const user = userEvent.setup();
    renderDictionary();
    const opener = screen.getByRole('button', { name: 'View details for Author Identifier' });

    expect(opener).not.toHaveFocus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog', { name: 'Author Identifier' })).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(opener).toHaveFocus();
  });

  it('renders zh-HK chrome while still filtering on the canonical English tier tokens', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks, 'zh-hk');

    expect(screen.getByLabelText('搵元數據欄位')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('4 個欄位 · 2 個元數據區塊 · 另有 1 個喺「卡片」');

    // The recommendation values in the data stay English; only the button label is translated.
    await user.click(priorityChip('選填'));

    expect(screen.getByRole('status')).toHaveTextContent('2 個欄位 · 2 個元數據區塊');
    expect(screen.getAllByRole('button', { name: /^睇詳情：.+/ }).length).toBe(2);
  });
});

describe('MetadataDictionary URL filters', () => {
  it('restores the search query from the URL', () => {
    window.history.replaceState(null, '', '/?q=ORCID');
    renderDictionary();

    expect(screen.getByLabelText('Search metadata fields')).toHaveValue('ORCID');
  });

  it('restores block and best-practice facets from the URL', () => {
    window.history.replaceState(null, '', '/?block=beta&bestPractice=Optional');
    renderDictionary(facetBlocks);

    expect(blockChip('Beta Block')).toHaveAttribute('aria-pressed', 'true');
    expect(blockChip('Alpha Block')).toHaveAttribute('aria-pressed', 'false');
    expect(priorityChip('Optional')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('1 field · 1 metadata block');
  });

  it('restores the required facet from the URL', () => {
    window.history.replaceState(null, '', '/?required=true');
    renderDictionary(facetBlocks);

    expect(priorityChip('Required')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('1 field · 1 metadata block');
  });

  it('switches to cards and keeps the choice in the URL', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks);

    await user.click(screen.getByRole('button', { name: 'Cards' }));

    expect(window.location.search).toBe('?view=cards');
    expect(screen.getByText('A recommended field.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'At a glance' }));

    expect(window.location.search).toBe('');
    expect(screen.queryByText('A recommended field.')).not.toBeInTheDocument();
  });

  it('ignores unknown block ids and tiers in the URL', () => {
    window.history.replaceState(null, '', '/?block=nonsense&bestPractice=Bogus');
    renderDictionary();

    expect(screen.getByRole('status')).toHaveTextContent('7 fields · 2 metadata blocks');
  });

  it('keeps the URL from the page load', () => {
    window.history.replaceState(null, '', '/?q=ORCID');
    renderDictionary();

    // The write effect also runs before the read effect's state lands; it must not wipe the URL.
    expect(window.location.search).toBe('?q=ORCID');
  });

  it('writes the search query to the URL as you type, keeping the hash', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/#results');
    renderDictionary();

    await user.type(screen.getByLabelText('Search metadata fields'), 'ORCID');

    expect(window.location.search).toBe('?q=ORCID');
    expect(window.location.hash).toBe('#results');
  });

  it('writes facets to the URL and removes the query string when everything is cleared', async () => {
    const user = userEvent.setup();
    renderDictionary(facetBlocks);

    await user.click(blockChip('Beta Block'));
    await user.click(priorityChip('Required'));
    await user.click(priorityChip('Optional'));

    expect(window.location.search).toBe('?block=beta&required=true&bestPractice=Optional');

    await user.click(screen.getByRole('button', { name: 'Clear all' }));

    expect(window.location.search).toBe('');
  });
});
