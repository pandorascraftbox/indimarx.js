# InDiMarx Playground

This app is a lightweight snapshot playground for Aik3n InDiMarx.js.

It intentionally stays decoupled from raw XML generation and is meant to visualize document snapshots, guides, grid settings, and placed frames without reaching into the internal serializer pipeline.

## Current scope

- Static browser app with no UI framework
- Generates a real demo snapshot and SVG preview through `@aik3n/indimarx`
- Visualizes pages, guides, document grid, text frames, image frames, and rectangles through the shared core renderer
- Serves as the future base for a richer grid editor or live preview

## Commands

```bash
npm run build --workspace @aik3n/indimarx-playground
npm run serve --workspace @aik3n/indimarx-playground
npm run typecheck --workspace @aik3n/indimarx-playground
```

Then open `http://localhost:4173`.
