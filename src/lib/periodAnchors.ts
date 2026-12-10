import { getCollection } from 'astro:content';

/**
 * The period anchors the page actually renders. A period carrying
 * `hidden: true` is not mounted, so chips and cross-links that point at it
 * must not be emitted — otherwise they would jump nowhere.
 */
export async function livePeriods(): Promise<{ ids: Set<string>; anchors: Set<string> }> {
  const entries = await getCollection('genealogy');
  const visible = entries.filter((entry) => !entry.data.hidden);
  return {
    ids: new Set(visible.map((entry) => entry.data.periodId)),
    anchors: new Set(visible.map((entry) => `period-${entry.data.periodId.replace('.', '-')}`)),
  };
}
