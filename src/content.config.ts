import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const wordCount = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

const genealogy = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/genealogy' }),
  schema: z.object({
    order: z.number().int().min(1),
    periodId: z.string().regex(/^01\.[A-F]$/),
    letter: z.enum(['A', 'B', 'C', 'D', 'E', 'F']),
    dateSpan: z.string().min(1),
    title: z.string().min(1),
    specimen: z.object({
      sensed: z.string().min(1),
      persists: z.string().min(1),
      action: z.string().min(1),
      excluded: z.string().min(1),
    }),
    citations: z.array(z.string()).default([]),
    table: z
      .object({
        caption: z.string().optional(),
        headers: z.array(z.string()),
        rows: z.array(z.array(z.string())),
      })
      .optional(),
    plates: z
      .array(
        z.object({
          id: z.string().regex(/^01\.\d{2}$/),
          src: z.string().min(1),
          alt: z.string().min(1),
          captionTitle: z.string().min(1),
          captionDetail: z.string().min(1),
          year: z.string().min(1),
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
