# Architecture

An Nx integrated monorepo. The app is only a shell; everything else lives in small libraries with one barrel each, tagged by **type** and **scope** and guarded by `@nx/enforce-module-boundaries` and `scripts/check-structure.mjs`.

```
apps/showroom                                   type:app      main.ts reads content/store.json, then boots with the brand's tectra theme
libs/
  showroom-engine/                              three.js, no Angular
    core    @showroom-engine/core               type:util     types (looks, hotspots, framing), the recolour GLSL, look merging
    stage   @showroom-engine/stage              type:util     ShowroomStage: HDRI studio light, podium, soft shadow, orbit camera, product swaps, live recolouring, hotspots, snapshots
    scene   @showroom-engine/scene              type:util     SceneHost (renderer, loop, resize, models, HDRI light), rooms with windows, the sun by the hour
    planner @showroom-engine/planner            type:util     PlannerScene: editable room, drag and turn pieces, light by the hour, walk mode
    globe   @showroom-engine/globe              type:util     GlobeScene: day and night shader, city lights, clouds, atmosphere, cities, the space station
    sound   @showroom-engine/sound              type:util     SoundEngine (Web Audio groovebox) and VisualizerScene (bars, core, sparks, bloom)
    focus   @showroom-engine/focus              type:util     FocusScene (desk by a rainy window, lamp, sill plants) and RainSound
    postcard @showroom-engine/postcard          type:util     PostcardScene: a table, an opening card, decorations and particles
  showroom-pages/
    shared/app-core   @showroom-pages/shared/app-core   type:shared   provideShowroomCore(): router, tectra theme from the brand, icons, store, tab titles
    shared/store      @showroom-pages/shared/store      type:shared   StoreService (store.json), CartService (localStorage), StageService (the one 3D stage, lazy), pricing and order text
    shared/ui         @showroom-pages/shared/ui         type:shared   site header with the cart badge, footer, product card
    features/home     @showroom-pages/home              type:feature  hero with the live product and colour picker, blocks from store.json
    features/shop     @showroom-pages/shop              type:feature  catalog with categories and sorting
    features/product  @showroom-pages/product           type:feature  product stage with hotspots, configurator, details, related products
    features/cart     @showroom-pages/cart              type:feature  cart drawer, three-step checkout that prepares the order message
    features/links    @showroom-pages/links             type:feature  link-in-bio page
    features/apps     @showroom-pages/apps              type:feature  the apps launcher
    features/planner  @showroom-pages/planner           type:feature  room planner page: catalog, room, light, estimate, saved plan, share link
    features/globe     @showroom-pages/globe            type:feature  live globe page: cities, Open-Meteo weather, space station, layers, time
    features/studio   @showroom-pages/studio            type:feature  music studio page: transport, knobs, mixer, sequencer, presets, share link
    features/focus    @showroom-pages/focus             type:feature  focus room page: timer, tasks, notes, ambience
    features/postcard @showroom-pages/postcard          type:feature  postcard editor and viewer, share link
    shell             @showroom-pages/shell             type:shell    layout (header, outlet, footer, cart, checkout, toasts) and lazy routes
```

## Data flow

1. `main.ts` fetches `content/store.json` and passes it to `provideShowroomCore`, which builds the tectra preset from `brand.primary` and `brand.surface`.
2. `StoreService` holds the config; `CartService` keeps lines in `localStorage`; `StageService` creates one `ShowroomStage` on first use (three.js is a lazy chunk).
3. Pages attach the stage's canvas to their own host element (`attach`/`detach`): the home hero, the product page and the link page share the same renderer, environment and model cache. Product cards and cart lines ask the stage for snapshots, rendered off-screen in the picked colours.
4. A choice's `look` becomes recolour uniforms that ease towards their targets every frame, so colour changes fade instead of jumping.

## Dependency rules

- `type:app` → shell and shared; `type:shell` → features and shared; `type:feature` → shared and util; `type:shared` → shared and util; `type:util` → util.
- A feature never imports another feature. Code two features need goes into `shared`.

## Library rules

- One public barrel per library (`src/index.ts`).
- Components in `modules/<name>/` with `.ts`, `.html`, `.scss`; dialogs and drawers too.
- Types only in `types/*.interface.ts`, constants and tables in `data/*.data.ts`, pure helpers in `functions/*.function.ts`.
- Services are provided by the core provider, never `providedIn: 'root'` in page libraries.
- `inject()` in fields, signal inputs and outputs, `OnPush` everywhere.

## Checks

`npm run check` runs `scripts/check-structure.mjs`, ESLint (boundaries, Angular, Prettier) and the production build. CI runs the same on every push and pull request, and deploys `main`.

## The apps

Every app page loads its engine with a dynamic `import()` after the first render, so three.js and the app's code arrive only when you open it; pages import engine types with `import type`. Each engine extends `SceneHost` from `@showroom-engine/scene` and owns its canvas; the page attaches it, talks to it through plain methods and disposes it when you leave. Plans, beats and cards travel in the address after `#`, so sharing needs no server.
