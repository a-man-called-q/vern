# Vern Docs

The website uses Astro Starlight and Pagefind. Run the commands below from the Vern repository root.

```sh
bun run docs:build
bun run docs:preview
```

Open the URL printed by Astro. Search is available in the built preview. For live editing, run `bun run docs:dev` after installing the website dependencies. Stop the preview with `bun run docs:preview stop`.

## Editing

Indonesian pages live in `website/src/content/docs/`. Add the matching English page under `en/` and register its slug once in `website/astro.config.mjs`. Keep both paths aligned and use links ending in a slash. Use the same localized paths for internal links. The content checker runs after each production build and fails for missing translations, broken links, missing headings and missing search assets.

## Static hosting

Keep the repository root as the working directory so the header can read the framework version from `packages/core/package.json`. Use Bun 1.5.0, the build command `bun run docs:build`, and output directory `website/dist` on a static host such as Cloudflare Pages or Vercel. Serve the output at the domain root. Set `DOCS_URL` to the public HTTPS origin when available to generate a sitemap. No application server or database credentials are required.
