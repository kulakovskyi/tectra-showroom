# Contributing to Showroom

Thanks for wanting to make Showroom better — new blocks, better recolouring, accessibility and fixes are all welcome.

## Run it

```bash
git clone https://github.com/kulakovskyi/tectra-showroom.git
cd tectra-showroom
npm install
npm start
```

The dev server runs on http://127.0.0.1:4700.

## Before you open a pull request

```bash
npm run check
```

runs the structure check, lint (module boundaries, Angular rules, Prettier) and a production build. CI runs the same.

## Where things go

- **`libs/showroom-engine/*`** — three.js code, no Angular: the stage, lighting, recolouring, hotspots and snapshots.
- **`libs/showroom-pages/*`** — Angular. A feature never imports another feature; shared code goes into a `shared/` library.
- **`apps/showroom/public/content/store.json`** — the store itself: brand, products, pages and checkout.
- Read [ARCHITECTURE.md](ARCHITECTURE.md) for the library rules.

## Models

Products are ready-made models with open licenses, not built in code. To add one from Poly Haven, add its id to `scripts/optimize-models.mjs`, run `npm run models -- <empty folder>`, credit it in `THIRD_PARTY_LICENSES.md` and `licenses/`, then add the product to `store.json`.

## Commits

Conventional commits (`feat: …`, `fix: …`), signed off with `git commit --signoff`.
