import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const wordCount = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

const genealogy = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/genealogy' }),
  schema: z.object({
    order: z.number().int().min(0),
    // Period ids are sequential ("01.0", "02.0") and the older lettered periods
    // ("01.A" … "01.F") still validate while the genealogy is being renumbered.
    periodId: z.string().regex(/^\d{2}\.(?:\d|[A-F])$/),
    letter: z.string().max(1).default(''),
    title: z.string().min(1),
    // A withdrawn period stays authored and catalogued but is not mounted in
    // Band 01; its plate numbers keep their place so nothing renumbers.
    hidden: z.boolean().default(false),
    // The four-field specimen ledger, read as two opposed pairs:
    // what the apparatus lets in / what it keeps, and what it does with that
    // state / what it cannot admit. One agent per period, so periods compare.
    specimen: z.object({
      admits: z.string().min(1),
      retains: z.string().min(1),
      operates: z.string().min(1),
      refuses: z.string().min(1),
    }),
    citations: z.array(z.string()).default([]),
    interactivePlate: z
      .object({
        id: z.string().regex(/^01\.\d{2}$/),
        component: z.string().min(1),
        title: z.string().min(1),
        category: z.string().min(1),
        epistemicState: z.enum(['Observed', 'Retained', 'Inferred', 'Unknown']),
        theme: z.enum(['dark', 'light']).default('dark'),
        // The genealogy's interactive plate carries an essay-length ledger
        // note, so it gets its own (larger) ceiling; Band 03 spreads stay at 80.
        caption: z.string().refine(
          (val) => wordCount(val) <= 240,
          'Interactive plate caption must be <= 240 words',
        ),
        citations: z.array(z.string()).default([]),
        crossLinks: z
          .array(
            z.object({
              targetId: z.string().min(1),
              label: z.string().min(1),
            }),
          )
          .default([]),
        provenance: z.string().optional(),
      })
      .optional(),
    continuationMeta: z
      .object({
        label: z.string().min(1),
        title: z.string().min(1),
        crossLinks: z
          .array(
            z.object({
              targetId: z.string().min(1),
              label: z.string().min(1),
            }),
          )
          .default([]),
      })
      .optional(),
    table: z
      .object({
        caption: z.string().optional(),
        headers: z.array(z.string()),
        rows: z.array(z.array(z.string())),
      })
      .optional(),
    tableNote: z.string().optional(),
    bridgeTitle: z.string().optional(),
    bridgeParagraphs: z.array(z.string()).optional(),
    bridgeNext: z
      .object({
        targetId: z.string().min(1),
        label: z.string().min(1),
      })
      .optional(),
    plates: z
      .array(
        z.object({
          // `01.06a` is a sub-plate: a second view of an archival item that already
          // holds a number, so adding it never renumbers the plates that follow.
          // The prefix follows the period's own numbering (`02.01` for period 02.0),
          // matching how `periodId` above accepts any two-digit era.
          id: z.string().regex(/^\d{2}\.\d{2}[a-z]?$/),
          src: z.string().min(1),
          alt: z.string().min(1),
          captionTitle: z.string().min(1),
          captionDetail: z.string().min(1),
          year: z.string().min(1),
          // Turns the plate into a film tile: the still is the poster, and the whole
          // tile links out to the film. No video is downloaded and no iframe is embedded.
          videoUrl: z.string().url().optional(),
          credit: z.string().optional(),
          wide: z.boolean().optional(),
        }),
      )
      .default([]),
  }),
});

const plates = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/plates' }),
  schema: z.object({
    id: z.string().regex(/^03\.\d{2}$/),
    order: z.number().int().min(1),
    title: z.string().min(1),
    category: z.enum([
      'Space Syntax',
      'TEM',
      'Cue Codex',
      'Physical Model',
      'Projection',
    ]),
    epistemicState: z.enum(['Observed', 'Retained', 'Inferred', 'Unknown']),
    theme: z.enum(['dark', 'light']).default('dark'),
    mediaType: z.enum(['image', 'svg', 'video', 'three', 'interactive']),
    component: z.string().optional(),
    src: z.string().optional(),
    alt: z.string().optional(),
    thumbnail: z.string().optional(),
    caption: z.string().refine(
      (val) => wordCount(val) <= 80,
      'Band 03 plate captions must be <= 80 words per STYLE_GUIDE.md',
    ),
    citations: z.array(z.string()).default([]),
    crossLinks: z
      .array(
        z.object({
          targetId: z.string().min(1),
          label: z.string().min(1),
        }),
      )
      .default([]),
    provenance: z.string().optional(),
  }),
});

export const collections = { genealogy, plates };
