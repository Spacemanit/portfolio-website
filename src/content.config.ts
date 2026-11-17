import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One file per project in src/content/projects.
// Projects with caseStudy: true get a page at /work/<file name>.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // "product" or "brand". Use a [placeholder] string until it is known.
      type: z.string(),
      role: z.string(),
      line: z.string(),
      years: z.string(),
      order: z.number(),
      size: z.enum(['feature', 'standard', 'small']),
      caseStudy: z.boolean().default(false),
      cover: image().optional(),
      coverAlt: z.string().optional(),
    }),
});

export const collections = { projects };
