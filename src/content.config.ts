import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    status: z.enum(['live', 'wip', 'archived']),
    liveUrl: z.url().optional(),
    liveLabel: z.string().optional(),
    repoUrl: z.url().optional(),
    stack: z.array(z.string()).min(1),
    metrics: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
        })
      )
      .default([]),
    coverImage: z
      .union([
        z.string(),
        z.object({
          src: z.string(),
          alt: z.string(),
          caption: z.string().optional(),
        }),
      ])
      .optional(),
  }),
});

export const collections = { projects };
