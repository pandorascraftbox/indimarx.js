# Aik3n InDiMarx.js

InDiMarx.js is Aik3n's TypeScript-first, browser-compatible framework for generating Adobe InDesign Markup Language (IDML) packages without forcing application developers to understand the full Adobe package graph.

Current release target: `0.0.1-alpha.0`

## Quickstart

```ts
import { InDiMarx } from '@aik3n/indimarx';

const doc = new InDiMarx({ unit: 'mm', bleed: 3 });
doc.addSwatch('BrandRed', [0, 100, 100, 0]);

const page = doc.addPage(841, 1189);
page.addTextFrame({
  content: 'Kalender 2026',
  bounds: [10, 10, 200, 50],
  fillColor: 'BrandRed'
});

const buffer = await doc.save();
```

## Structured Text

`InDiMarx` supports a simple text-frame path through `content`, but it can also serialize structured paragraphs with inline runs when you need multiple character-style ranges inside a single paragraph.

```ts
import { InDiMarx } from '@aik3n/indimarx';

const doc = new InDiMarx({ unit: 'mm' });

doc.addCharacterStyle('Body', {
  fillColor: 'Black'
});

doc.addCharacterStyle('Accent', {
  fillColor: 'Black',
  underline: true
});

doc.addParagraphStyle('BodyCopy', {
  spaceAfter: 3
});

doc.addPage(210, 297).addTextFrame({
  bounds: [20, 20, 80, 120],
  characterStyle: 'Body',
  paragraphStyle: 'BodyCopy',
  paragraphs: [
    {
      runs: [
        { content: 'Hello ' },
        { content: 'InDiMarx', characterStyle: 'Accent' }
      ]
    },
    {
      content: 'Second paragraph with the default body style.'
    }
  ]
});
```

This produces multiple `CharacterStyleRange` nodes inside `Story.xml` while keeping the previous one-string `content` API fully valid.

## Architecture Decisions

- Headless core package with no UI dependency, designed for Node.js and browser runtimes.
- All layout geometry is normalized to points internally while exposing a millimeter-friendly API.
- Cross-file references are driven by a single UID and part registry instead of ad hoc string linking.
- XML serialization is isolated from the fluent API so output generation remains testable and extensible.
- Plugins and higher-level content factories are first-class extension points for reusable print modules.

## Why InDiMarx.js?

- It turns a multi-file XML packaging format into a fluent developer API.
- It stays close to native IDML concepts without leaking raw XML plumbing into application code.
- It is print-oriented by default: point-based geometry, bleed support, and CMYK swatches.
- It leaves room for specialized packages such as calendar generators, QR-code factories, and layout assistants.

## Repository Layout

- `packages/core`: headless InDiMarx engine, XML generators, registries, packaging layer, and tests.
- `packages/contracts`: serializable snapshot types for future playground/editor integrations.
- `apps/playground`: browser editor for import, inspection, drag/resize, and IDML roundtrips.
- `apps/showcase`: curated enterprise-facing scenarios that demonstrate production-oriented use cases.

## Playground

The playground lives in [apps/playground](/Users/pandora/Desktop/Lewald/Kalender/Konfigurator/MainCode/apps/playground) and stays separate from XML serialization internals. It now supports browser-side import/export, grid toggles, frame dragging/resizing, multi-page previews, and lightweight visual editing workflows on top of the public API.

```bash
npm run build --workspace @aik3n/indimarx-playground
npm run serve --workspace @aik3n/indimarx-playground
```

Open `http://localhost:4173`.

## Showcase

The enterprise-facing showcase lives in [apps/showcase](/Users/pandora/Desktop/Lewald/Kalender/Konfigurator/MainCode/apps/showcase). It is the place for polished reference scenarios such as posters, labels, and calendar foundations that product, design, and enterprise stakeholders can review without diving into low-level XML or implementation details.

```bash
npm run build --workspace @aik3n/indimarx-showcase
npm run serve --workspace @aik3n/indimarx-showcase
```

Open `http://localhost:4174`.

## Browser and Node.js

`@aik3n/indimarx` returns `Uint8Array` from `save()`, so the same API can be used in a server process, browser worker, or client-side application.

## Extensibility

Plugins can register document-level behavior through the core plugin interfaces. Complex modules should compose the public API and registries rather than bypassing them.

```ts
import { InDiMarx, createDocumentFactory } from '@aik3n/indimarx';

const titleFactory = createDocumentFactory({
  name: 'TitleFactory',
  build({ api }) {
    api.addPage(210, 297).addTextFrame({
      content: 'Generated headline',
      bounds: [10, 10, 40, 90]
    });
  }
});

const doc = new InDiMarx({ unit: 'mm' }).useFactory(titleFactory);
```

```ts
import {
  InDiMarx,
  createDocumentFactory,
  createDocumentPlugin,
  composeDocumentFactories
} from '@aik3n/indimarx/plugins';

const calendarFactory = createDocumentFactory({
  name: 'CalendarBase',
  async build(api) {
    api.addSwatch('CalendarBlack', [0, 0, 0, 100]);
    api.addPage(841, 1189);
  }
});

const auditPlugin = createDocumentPlugin({
  name: 'AuditTrail',
  apply({ document, snapshot }) {
    console.info(document.name, snapshot.pages.length);
  }
});

const doc = new InDiMarx({ unit: 'mm' });
doc.useFactory(composeDocumentFactories(calendarFactory));
doc.use(auditPlugin);
```

Factories are the right place for reusable content modules that need to compose pages, swatches, or layout primitives before serialization starts. Plugins are best for post-build inspection, registry decoration, or packaging-time orchestration.

## Example Workflow

- Install dependencies with `npm install`
- Build packages with `npm run build`
- Run linting with `npm run lint`
- Check formatting with `npm run format:check`
- Run the full release gate with `npm run release:check`
- Use `examples/quickstart.mjs` as a Node-side export example
- Use `examples/structured-text.mjs` for paragraph and inline-run composition
- Use `doc.toSnapshot()` to hand a serializable document model to a future browser playground

`OpenIDML` remains exported as a compatibility alias during the transition, but the preferred public entry point is `InDiMarx`.

## Release

The project is prepared for `0.0.1-alpha.0`.

- Published packages:
  - `@aik3n/indimarx`
  - `@aik3n/indimarx-contracts`
- Alpha publish metadata is defined via `publishConfig.tag = "alpha"`
- CI runs `typecheck`, `build`, and `test` on pushes and pull requests
- Changelog is tracked in [CHANGELOG.md](/Users/pandora/Desktop/Lewald/Kalender/Konfigurator/MainCode/CHANGELOG.md)
- Contribution and project policy docs live in [CONTRIBUTING.md](/Users/pandora/Desktop/Lewald/Kalender/Konfigurator/MainCode/CONTRIBUTING.md), [SECURITY.md](/Users/pandora/Desktop/Lewald/Kalender/Konfigurator/MainCode/SECURITY.md), and [CODEOWNERS](/Users/pandora/Desktop/Lewald/Kalender/Konfigurator/MainCode/CODEOWNERS)

## Current Scope

The initial implementation focuses on a minimal, structurally correct document flow:

- document configuration
- swatch registration
- page creation
- text frame placement
- `Story.xml`, `Spread.xml`, and `designmap.xml` generation
- ZIP packaging as `.idml`
