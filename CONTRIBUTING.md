# Contributing to InDiMarx.js

Thanks for contributing to `Aik3n InDiMarx.js`.

## Principles

- Keep the public API ergonomic and strongly typed.
- Prefer additive, composable APIs over one-off flags.
- Treat generated IDML correctness as a product feature, not an implementation detail.
- Keep browser compatibility in mind for every public surface.

## Local workflow

```bash
npm install
npm run typecheck
npm run build
npm run test
```

For playground or showcase work:

```bash
npm run build --workspace @aik3n/indimarx-playground
npm run build --workspace @aik3n/indimarx-showcase
```

## Pull request expectations

- include tests for core behavior changes
- update docs or examples when the public API changes
- keep generated fixtures and demo outputs intentional
- avoid unrelated formatting churn

## Architecture guidance

- `packages/core` owns IDML generation, packaging, registries, and render helpers
- `packages/contracts` owns serializable snapshot contracts
- `apps/playground` is for editing and inspection workflows
- `apps/showcase` is for curated enterprise-facing scenarios and product storytelling

## Good first contributions

- improve README examples
- expand serializer coverage with tests
- add new factory examples
- improve playground interactions without bypassing the public API
