<div align="center">

<img src="./public/logo.jpg" alt="LifePalette logo" width="96" height="96">

# LifePalette

**Keep the colors and places that make up a life.**

[![Web: lpalette.cn](https://img.shields.io/badge/Web-lpalette.cn-536574?style=flat-square)](https://lpalette.cn/)
[![Mobile H5: h5.lpalette.cn](https://img.shields.io/badge/H5-h5.lpalette.cn-647F73?style=flat-square)](https://h5.lpalette.cn/)
![WeChat Mini Program: 拾色Life](https://img.shields.io/badge/WeChat-%E6%8B%BE%E8%89%B2Life-4B8065?style=flat-square)

**WeChat Mini Program:** Open WeChat and search for **拾色Life**.

[简体中文](./README.md) · English

</div>

## About LifePalette

Keep photos from a walk on your photo wall, or write a topic about a trip. When you want to look back, you don’t have to remember the date. Start with a color or find the place on the map.

## What you can do

| Feature                 | What it does                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Color gallery**       | Extract colors from photos, see the distribution on a color wheel, or browse by color.                                                             |
| **Photo wall**          | Upload a batch, set visibility and location per photo, or annotate a detail in the image.                                                          |
| **Topics**              | Write in rich text or Markdown and add photos, videos, and tags. Share a public topic by link, or interact through comments, reactions, and saves. |
| **Footprint map**       | See where geotagged photos were taken, revisit a trip route, or export a footprint poster.                                                         |
| **Media previews**      | Read photo metadata and EXIF, play Live Photos, and see annotations when zooming in.                                                               |
| **Profile and writing** | Customize your profile, view activity stats, switch themes, or use AI suggestions while writing.                                                   |

## Local development

This repository is the **desktop web app**. The mobile H5 and WeChat Mini Program source is in [Life-Palette/weapp](https://github.com/Life-Palette/weapp).

Use Node.js 24 and the pnpm version pinned in [package.json](./package.json):

```bash
git clone https://github.com/Life-Palette/LifePalette-Web.git
cd LifePalette-Web
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:9531](http://localhost:9531/). To use the local API and map app, create `.env.development.local` in the repository root:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:9530/api/v1
VITE_MAP_BASE_URL=http://localhost:9533
```

Start the local services from [Server](https://github.com/Life-Palette/server) and [Maps](https://github.com/Life-Palette/map). Restart the web development server after editing the environment file. See [the configuration example](./.env.example) for other settings.

| Command                                                     | Purpose                                               |
| ----------------------------------------------------------- | ----------------------------------------------------- |
| `pnpm lint`                                                 | Check code style                                      |
| `pnpm lint:fix`                                             | Apply automatic fixes                                 |
| `pnpm exec tsc --noEmit`                                    | Check TypeScript types                                |
| `node --experimental-strip-types --test scripts/test-*.mjs` | Run upload, location, and annotation regression tests |
| `pnpm build` / `pnpm preview`                               | Build and preview the production bundle               |

## Where to start in the code

- `src/routes` and `src/pages`: Routes and pages, including topic details and editing.
- `src/components` and `src/hooks`: Media previews, the photo wall, map embeds, and their interactions.
- `src/services` and `src/config`: API, uploads, and environment configuration.
- `scripts`: Local regression tests.

**Stack:** React, TypeScript, Vite, TanStack Router, Query, Form and Virtual, Tailwind CSS, and Radix UI. Rich text uses Plate and Slate. The media UI uses [EOS](https://github.com/IceyWu/eos) and [LifePalette UI](https://github.com/Life-Palette/packages).

[Changelog](./CHANGELOG.md) · [Releases](https://github.com/Life-Palette/LifePalette-Web/releases) · [Legacy Vue source](https://github.com/Life-Palette/LifePalette-Web/tree/vue)

MIT License
