import { useTranslations, type Lang } from '@/i18n/utils';
import { getPriority, priorities, priorityColor, type Priority } from '@/lib/bestPracticeTiers';
import { groupByParent, type MetadataField } from '@/lib/metadata';
import { cn } from '@/lib/utils';

interface FieldGlanceProps {
  fields: MetadataField[];
  shownPriorities?: readonly Priority[];
  onSelect(field: MetadataField, opener: HTMLButtonElement): void;
  lang: Lang;
  headingLevel: 3 | 4;
}

/** Field names only, in one column per priority, for looking up what a block asks for. */
export function FieldGlance({ fields, shownPriorities = priorities, onSelect, lang, headingLevel }: FieldGlanceProps) {
  const t = useTranslations(lang);
  const Heading = `h${headingLevel}` as const;
  const unrated = fields.filter((field) => !getPriority(field));

  const fieldButton = (field: MetadataField, label = field.name) => (
    <button
      type="button"
      aria-label={t('card.viewDetailsFor', { name: field.name })}
      onClick={(event) => onSelect(field, event.currentTarget)}
      className="cursor-pointer py-1 text-left underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current"
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6 text-sm">
      {unrated.length < fields.length && (
        <div className="grid gap-x-10 gap-y-6 @3xl:grid-cols-3">
          {shownPriorities.map((priority) => {
            const matching = fields.filter((field) => getPriority(field) === priority);
            // A compound's children share a row under its name; a lone child reads better by its full name.
            const rows = groupByParent(matching).flatMap((group) =>
              group.parent && group.fields.length > 1
                ? [group]
                : group.fields.map((field) => ({ parent: undefined, fields: [field] })),
            );
            return (
              <div
                key={priority}
                className={cn('border-t-3 pt-2', matching.length > 0 && ['border-current', priorityColor[priority]])}
              >
                <div className="space-y-1 text-foreground">
                  <Heading className="text-base font-semibold">
                    {t(`tier.${priority}`)} <span className="font-normal text-muted-foreground">{matching.length}</span>
                  </Heading>
                  {rows.length === 0 ? (
                    <p className="py-1 text-muted-foreground">{t('tier.empty')}</p>
                  ) : (
                    <ul>
                      {rows.map(({ parent, fields: rowFields }) => (
                        <li key={rowFields[0].id} className="flex items-baseline gap-3">
                          {parent && <span className="max-w-[45%] py-1 text-muted-foreground">{parent}:</span>}
                          <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3.5">
                            {rowFields.map((field) => (
                              <span key={field.id}>
                                {fieldButton(
                                  field,
                                  parent && field.name.startsWith(`${parent} `)
                                    ? field.name.slice(parent.length + 1)
                                    : field.name,
                                )}
                                {field.requiredWithParent && field.parent && (
                                  <span className="ml-2 text-xs text-[#cf222e] dark:text-[#f85149]">
                                    {t('card.requiredWithParent', { parent: field.parent })}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {unrated.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-4">
          <Heading className="py-1 font-medium text-muted-foreground">
            {t('tier.none')} {unrated.length}
          </Heading>
          {unrated.map((field) => (
            <span key={field.id}>{fieldButton(field)}</span>
          ))}
        </div>
      )}
    </div>
  );
}
