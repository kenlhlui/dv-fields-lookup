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

// Text colours, so callers paint with bg-current or border-current. U of T brand colours: Warm Red,
// U of T Blue (Cool Blue on dark, where U of T Blue is too dark to see) and Cool Gray.
// https://brand.utoronto.ca/document/13#/colours/colours
export const priorityColor: Record<Priority, string> = {
  Required: 'text-[#DC4633]',
  Recommended: 'text-[#1E3765] dark:text-[#6FC7EA]',
  Optional: 'text-[#D0D1C9]',
};
