import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { checkMedia, formatReport } from './scripts/check-media.mjs';

/**
 * Run the §7 media check inside the build itself, so `astro build` — including a
 * direct call from CI — cannot ship a broken media reference just because the
 * npm script was skipped. `npm run check:media` runs the same function earlier,
 * which keeps the fast failure ahead of the type check.
 */
function mediaGuard() {
  return {
    name: 'media-guard',
    hooks: {
      'astro:build:start': async () => {
        const report = checkMedia();
        if (!formatReport(report, { quiet: true })) {
          throw new Error(`media-guard: ${report.errors.length} media reference problem(s) above`);
        }
      },
    },
  };
}

// GitHub Pages serves project sites from https://<owner>.github.io/<repo>/, while
// Vercel and local development serve from the domain root. Derive the base from
// the repository name unless an explicit override is provided.
const isGitHubActions = process.env.GITHUB_ACTIONS === 'true';
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? '';
const isUserSite = repoName.endsWith('.github.io');

const defaultBase =
  isGitHubActions && repoName && !isUserSite ? `/${repoName}/` : '/';
const basePath = process.env.PUBLIC_BASE_PATH || defaultBase;

const owner = process.env.GITHUB_REPOSITORY?.split('/')[0] ?? 'robikscube';
const siteUrl = process.env.PUBLIC_SITE_URL || `https://${owner}.github.io`;

export default defineConfig({
  output: 'static',
  site: siteUrl,
  base: basePath,
  trailingSlash: 'ignore',
  integrations: [
    react(),
    mdx({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
    mediaGuard(),
  ],
});
