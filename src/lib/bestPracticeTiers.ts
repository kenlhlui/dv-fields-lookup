import type { MetadataField } from '@/lib/metadata';

// Canonical tokens as authored in metadata.overrides.yaml, never translated in the data —
// filtering and badge colours match on them. Display labels come from the tier.* keys.
export const bestPracticeTiers = ['Recommended', 'Optional'] as const;

export const priorities = ['Required', ...bestPracticeTiers] as const;
export type Priority = (typeof priorities)[number];

/** The one priority a field is listed under, or undefined when the guide doesn't rate it. */
export function getPriority(field: MetadataField): Priority | undefined {
  return field.required ? 'Required' : priorities.find((priority) => priority === field.recommendation);
}

export function countByPriority(fields: MetadataField[], priority: Priority): number {
  return fields.filter((field) => getPriority(field) === priority).length;
}

// Text colours, so callers paint with bg-current or border-current. Same hues as the card badges.
export const priorityColor: Record<Priority, string> = {
  Required: 'text-[#cf222e] dark:text-[#f85149]',
  Recommended: 'text-[#1a7f37] dark:text-[#3fb950]',
  Optional: 'text-[#656d76] dark:text-[#9198a1]',
};
