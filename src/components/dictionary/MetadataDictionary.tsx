import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { BlockNav } from '@/components/dictionary/BlockNav';
import { FieldDetailsDialog, type SelectedField } from '@/components/dictionary/FieldDetailsDialog';
import { MetadataBlockSection } from '@/components/dictionary/MetadataBlockSection';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import type { FacetDescriptions } from '@/data';
import { plural, useTranslations, type Lang } from '@/i18n/utils';
import { bestPracticeTiers, countByPriority, getPriority, priorities } from '@/lib/bestPracticeTiers';
import type { MetadataBlock, MetadataField } from '@/lib/metadata';
import { createMetadataSearch, getVisibleFields, type SearchBlock } from '@/lib/search';
import { parseFiltersFromUrl, serializeFilters, type View } from '@/lib/urlFilters';
import { cn, toggleInSet } from '@/lib/utils';

interface MetadataDictionaryProps {
  blocks: MetadataBlock[];
  // Locale-resolved on the server and passed in, so the yaml parser stays out of the client bundle.
  facetDescriptions: FacetDescriptions;
  lang: Lang;
}

export default function MetadataDictionary({ blocks, facetDescriptions, lang }: MetadataDictionaryProps) {
  const t = useTranslations(lang);
  const [query, setQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState<ReadonlySet<string>>(new Set());
  const [priorityFilter, setPriorityFilter] = useState<ReadonlySet<string>>(new Set());
  const [layout, setLayout] = useState<View>('glance');
  const [selected, setSelected] = useState<SelectedField | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const metadataSearch = useMemo(() => createMetadataSearch(blocks), [blocks]);
  const view = useMemo(() => metadataSearch.search(query), [metadataSearch, query]);

  // Read filters from the URL after hydration. The page is pre-rendered without a URL, so reading
  // it during the first render would make the client HTML differ from the server HTML.
  useEffect(() => {
    const {
      q,
      block,
      required,
      bestPractice,
      view: urlView,
    } = parseFiltersFromUrl(
      window.location.search,
      blocks.map((b) => b.id),
      bestPracticeTiers,
    );
    setQuery(q);
    setBlockFilter(new Set(block));
    setPriorityFilter(new Set([...(required ? ['Required'] : []), ...bestPractice]));
    setLayout(urlView);
  }, []);

  // Mirror the filters into the URL so the view can be shared or bookmarked. Declared after the read
  // effect, which must see the URL before this first run clears it. replaceState, not pushState, so
  // typing doesn't add a Back-button step per keystroke; the #hash is kept for the skip link.
  useEffect(() => {
    const search = serializeFilters({
      q: query,
      block: [...blockFilter],
      required: priorityFilter.has('Required'),
      bestPractice: bestPracticeTiers.filter((tier) => priorityFilter.has(tier)),
      view: layout,
    });
    const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', url);
  }, [query, blockFilter, priorityFilter, layout]);

  function fieldFilter(field: MetadataField): boolean {
    const priority = getPriority(field);
    // At a glance sorts by priority, so a field without one is listed only in Cards.
    return priorityFilter.size === 0 ? layout === 'cards' || !!priority : priorityFilter.has(priority ?? '');
  }

  function visible(results: SearchBlock[]): SearchBlock[] {
    const blockFiltered = blockFilter.size > 0 ? results.filter((result) => blockFilter.has(result.block.id)) : results;
    // Browsing at a glance keeps a block with nothing to list, so people can see that it exists.
    if (layout === 'glance' && priorityFilter.size === 0 && !view.isSearching) return blockFiltered;
    return blockFiltered.filter((result) => getVisibleFields(result, fieldFilter).length > 0);
  }

  function countVisibleFields(results: SearchBlock[], filter = fieldFilter): number {
    return results.reduce((total, result) => total + getVisibleFields(result, filter).length, 0);
  }

  const allFields = blocks.flatMap((block) => block.fields);
  const shownPriorities = priorities.filter((priority) => priorityFilter.size === 0 || priorityFilter.has(priority));
  const visibleBlocks = visible(view.blocks);
  const visibleSimilarBlocks = visible(view.similarBlocks);
  const isEmpty = visibleBlocks.length === 0 && visibleSimilarBlocks.length === 0;

  const fieldCount = countVisibleFields(visibleBlocks);
  const similarFieldCount = countVisibleFields(visibleSimilarBlocks);
  // Matches At a glance leaves out, so a search for one says where it is instead of finding nothing.
  const cardsOnlyCount =
    layout === 'glance' && priorityFilter.size === 0
      ? countVisibleFields(
          [...view.blocks, ...view.similarBlocks].filter(
            (result) => blockFilter.size === 0 || blockFilter.has(result.block.id),
          ),
          (field) => !getPriority(field),
        )
      : 0;
  // With only similar matches, "0 matching fields · 0 metadata blocks" would just be noise.
  const summary = [
    (fieldCount > 0 || similarFieldCount === 0) &&
      t(view.isSearching ? 'summary.searching' : 'summary.browsing', {
        fields: fieldCount,
        fieldWord: plural(t, fieldCount, 'count.field.one', 'count.field.other'),
        blocks: visibleBlocks.length,
        blockWord: plural(t, visibleBlocks.length, 'count.block.one', 'count.block.other'),
      }),
    similarFieldCount > 0 &&
      t('summary.similar', {
        fields: similarFieldCount,
        fieldWord: plural(t, similarFieldCount, 'count.field.one', 'count.field.other'),
      }),
    cardsOnlyCount > 0 && t('summary.moreInCards', { fields: cardsOnlyCount }),
  ]
    .filter(Boolean)
    .join(' · ');
  let emptyMessage = view.isSearching
    ? t('search.emptyQuery', { query: view.normalizedQuery })
    : t('search.emptyFilters');
  if (cardsOnlyCount > 0) {
    emptyMessage = t('summary.cardsOnly', {
      fields: cardsOnlyCount,
      fieldWord: plural(t, cardsOnlyCount, 'count.field.one', 'count.field.other'),
    });
  }
  const hasActiveFilters = query || blockFilter.size > 0 || priorityFilter.size > 0;

  // While searching, exact and similar results each get their own labelled section and heading, so the
  // layout stays the same whether or not similar matches exist, and screen-reader users navigating by
  // heading or landmark can tell the two apart. Browsing keeps the plain block list.

  function groupHeader(id: string, title: string, description: string, borderStyle: string) {
    return (
      <div className={cn('space-y-2 rounded-lg border p-4', borderStyle)}>
        <h2 id={id} className="text-2xl font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-muted-foreground">{description}</p>
      </div>
    );
  }

  function blockSections(results: SearchBlock[], options: { headingLevel?: 2 | 3; similar?: boolean } = {}) {
    return results.map((result) => (
      <MetadataBlockSection
        key={result.block.id}
        result={result}
        onSelectField={selectField}
        fieldFilter={fieldFilter}
        lang={lang}
        view={layout}
        shownPriorities={shownPriorities}
        {...options}
      />
    ));
  }

  function selectField(block: MetadataBlock, field: MetadataField, opener: HTMLButtonElement) {
    restoreFocusRef.current = opener;
    setSelected({ block, field });
  }

  function clearSearch() {
    setQuery('');
    setBlockFilter(new Set());
    setPriorityFilter(new Set());
    searchInputRef.current?.focus();
  }

  function showCards() {
    setLayout('cards');
    // The button that was clicked goes away, so keep focus at the results it brings up.
    resultsRef.current?.focus();
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <label htmlFor="metadata-search" className="text-xl font-medium gap-1 flex items-center">
          {t('search.label')}
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchInputRef}
              id="metadata-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('search.placeholder')}
              className="h-10 pl-9"
            />
          </div>
          {hasActiveFilters && (
            <Button type="button" variant="outline" className="h-10" onClick={clearSearch}>
              {t('search.clearAll')}
            </Button>
          )}
        </div>
        <div className="space-y-1">
          <p className="text-md font-medium text-muted-foreground">{t('facet.priority')}</p>
          <p className="text-sm text-muted-foreground">
            {t('tier.Required')}: {facetDescriptions.required}
          </p>
          {/* ponytail: static, repo-authored yaml, not user input — safe to render as HTML */}
          <p
            className="text-sm text-muted-foreground"
            dangerouslySetInnerHTML={{ __html: facetDescriptions.bestPractice }}
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('facet.filterByPriority')}>
            {priorities.map((priority) => (
              <Button
                key={priority}
                type="button"
                variant={priorityFilter.has(priority) ? 'default' : 'outline'}
                size="sm"
                aria-pressed={priorityFilter.has(priority)}
                onClick={() => setPriorityFilter((current) => toggleInSet(current, priority))}
              >
                {t(`tier.${priority}`)} <span className="font-normal">{countByPriority(allFields, priority)}</span>
              </Button>
            ))}
          </div>
        </div>
        <Separator />
        <div className="space-y-1">
          <p className="text-md font-medium text-muted-foreground">{t('facet.metadataBlock')}</p>
          <p className="text-sm text-muted-foreground">{facetDescriptions.metadataBlock}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('facet.filterByBlock')}>
            {blocks.map((block) => (
              <Button
                key={block.id}
                type="button"
                variant={blockFilter.has(block.id) ? 'default' : 'outline'}
                size="sm"
                aria-pressed={blockFilter.has(block.id)}
                onClick={() => setBlockFilter((current) => toggleInSet(current, block.id))}
              >
                {block.name}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            {isEmpty ? emptyMessage : summary}
          </p>
          <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label={t('view.label')}>
            {(['glance', 'cards'] as const).map((option) => (
              <Button
                key={option}
                type="button"
                variant={layout === option ? 'default' : 'ghost'}
                size="sm"
                aria-pressed={layout === option}
                onClick={() => setLayout(option)}
              >
                {t(`view.${option}`)}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* The skip link's target. tabIndex -1 so focus actually lands here and the next Tab
          continues into the block nav or first result; it's a container, so no ring. */}
      <div
        ref={resultsRef}
        id="results"
        tabIndex={-1}
        className="outline-none xl:grid xl:grid-cols-[14rem_minmax(0,1fr)] xl:gap-8"
      >
        <BlockNav
          blocks={visibleBlocks.map((result) => result.block)}
          similarMatches={visibleSimilarBlocks.length > 0}
          lang={lang}
        />
        {/* A container, so the field grid sizes to the space left beside the sidebar, not the viewport. */}
        <div className="@container min-w-0 xl:col-start-2">
          {isEmpty ? (
            <div className="rounded-lg border p-6">
              <p>{emptyMessage}</p>
              {cardsOnlyCount > 0 ? (
                <Button className="mt-4" variant="outline" onClick={showCards}>
                  {t('view.showCards')}
                </Button>
              ) : (
                <>
                  <p className="text-muted-foreground">
                    {view.isSearching ? t('search.emptyQueryHint') : t('search.emptyFiltersHint')}
                  </p>
                  <Button className="mt-4" variant="outline" onClick={clearSearch}>
                    {view.isSearching ? t('search.clearSearch') : t('search.clearFilters')}
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-12">
              {visibleBlocks.length > 0 &&
                (view.isSearching ? (
                  <section aria-labelledby="exact-matches" className="space-y-12">
                    {groupHeader(
                      'exact-matches',
                      t('search.exactHeading'),
                      t('search.exactDescription', { query: view.normalizedQuery }),
                      'border-solid',
                    )}
                    {blockSections(visibleBlocks, { headingLevel: 3 })}
                  </section>
                ) : (
                  blockSections(visibleBlocks)
                ))}
              {visibleSimilarBlocks.length > 0 && (
                // Kept below and apart from the exact results so a near-miss spelling is never
                // mistaken for what was typed.
                <section aria-labelledby="similar-matches" className="space-y-12">
                  {groupHeader(
                    'similar-matches',
                    t('search.similarHeading'),
                    t(visibleBlocks.length > 0 ? 'search.similarDescription' : 'search.similarOnlyDescription', {
                      query: view.normalizedQuery,
                    }),
                    'border-dashed',
                  )}
                  {blockSections(visibleSimilarBlocks, { headingLevel: 3, similar: true })}
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      <FieldDetailsDialog
        selected={selected}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
          }
        }}
        restoreFocusRef={restoreFocusRef}
        lang={lang}
      />
    </div>
  );
}
