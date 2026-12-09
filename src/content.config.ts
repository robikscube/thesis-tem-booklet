import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const wordCount = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

const genealogy = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/genealogy' }),
  schema: z.object({
    order: z.number().int().min(0),
    periodId: z.string().regex(/^01\.(?:0|[A-F])$/),
    letter: z.enum(['0', 'A', 'B', 'C', 'D', 'E', 'F']),
    dateSpan: z.string().min(1),
    title: z.string().min(1),
    specimen: z.object({
      sensed: z.string().min(1),
      persists: z.string().min(1),
      action: z.string().min(1),
      excluded: z.string().min(1),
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
        caption: z.string().refine(
          (val) => wordCount(val) <= 80,
          'Plate caption must be <= 80 words per STYLE_GUIDE.md',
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
          id: z.string().regex(/^01\.\d{2}[a-z]?$/),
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
