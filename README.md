# anvil — forge pen product registry

Per-pen product enable/disable + alias resolution over each pen's
`products.registry.json` (`{products: {<name>: {enabled, aliases}}}`).
CLI and library in one file: `bin/anvil.ts` (Bun/TypeScript, no deps).

Extracted 2026-12-14 from the `forge` pen into its own private repo
(`toxicwind/anvil`), boundary-only `git init` in place — paths unchanged.
This README was authored at extraction from the code (the tree had none).
At extraction, `setEnabled` was defined (it was called by `enable`/`disable`
but never defined — those commands would have thrown `ReferenceError`).

## CLI

```bash
bun run bin/anvil.ts list    <pen>                 # products + enabled + aliases
bun run bin/anvil.ts enable  <pen> <product>
bun run bin/anvil.ts disable <pen> <product>
bun run bin/anvil.ts alias   <pen> <product> <a...>  # add aliases
bun run bin/anvil.ts resolve <pen> <token>         # token -> canonical product
```

`<pen>` is a directory name under the pens root (found by walking up from
this file to the ancestor named `pens`). Registry path:
`<pens>/<pen>/products.registry.json`.

## Library

- `registryPath(pen)` / `loadRegistry(pen)` / `saveRegistry(pen, registry)`
- `seedRegistry(pen)` — auto-seed from the pen's `product/` dir (legacy
  `products/` honoured): unregistered dirs enter enabled with no aliases.
- `addAliases(pen, product, aliases)` — registry-only entries allowed
  (daemons/binaries like rig/hephaistos have no product dir but their
  aliases must still resolve).
- `setEnabled(pen, product, enabled)`
- `resolveProduct(pen, token)` → `{product, via: canonical|alias} | null`:
  exact canonical, then case-insensitive alias, then Levenshtein ≤ 2 typo
  tolerance against names + aliases.

Consumers: pensctl/agents resolve aliases through `resolveProduct()`.
