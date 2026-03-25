# Release Checklist

## InDiMarx.js `0.0.1-alpha.0`

## Before publish

- Confirm the repository remote and package metadata are correct
- Confirm the npm scope `@aik3n` exists and publish permissions are available
- Confirm you are logged in with `npm login`
- Review the current diff and commit the intended release state
- Review [CHANGELOG.md](/Users/pandora/Desktop/Lewald/Kalender/Konfigurator/MainCode/CHANGELOG.md)

## Verification

```bash
npm install
npm run lint
npm run format:check
npm run release:check
```

## Publish order

Publish contracts first so the core package can resolve its dependency immediately.

```bash
npm publish --workspace @aik3n/indimarx-contracts --tag alpha
npm publish --workspace @aik3n/indimarx --tag alpha
```

## After publish

- Verify package pages on npm
- Verify the `alpha` dist-tag is present
- Test install in a clean folder:

```bash
npm init -y
npm install @aik3n/indimarx@alpha
```

- Run a quick smoke import:

```bash
node -e "import('@aik3n/indimarx').then(m => console.log(Object.keys(m)))"
```

## Notes

- `OpenIDML` remains available as a compatibility alias, but `InDiMarx` is the preferred public entry point.
- The playground app is intentionally not a published package target for this alpha release.
- `apps/showcase` is also not a published package target; it exists as a local product and stakeholder demo surface.
