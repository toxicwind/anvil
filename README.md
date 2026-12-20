# anvil

Mutating per-pen product registry CLI and library (`bin/anvil.ts`, Bun/TypeScript, zero dependencies). Reads and writes `<pens>/<pen>/products.registry.json` (`{ "products": { "<name>": { "enabled": boolean, "aliases": string[] } } }`).

## What It Does

```bash
bun run bin/anvil.ts list    <pen>                    # list products, enabled state, and aliases
bun run bin/anvil.ts enable  <pen> <product>          # set enabled=true in products.registry.json
bun run bin/anvil.ts disable <pen> <product>          # set enabled=false in products.registry.json
bun run bin/anvil.ts alias   <pen> <product> <a...>   # add aliases (registry-only entries allowed)
bun run bin/anvil.ts resolve <pen> <token>            # resolve canonical, alias, or Levenshtein <= 2 typo
```

Library exports from `bin/anvil.ts`:
- `registryPath(pen)`, `loadRegistry(pen)`, `saveRegistry(pen, registry)`
- `seedRegistry(pen)` — seeds missing dirs from `<pens>/<pen>/product/` (legacy `products/` honored) and writes `products.registry.json`
- `addAliases(pen, product, aliases)` — adds aliases; creates registry-only entries (`enabled: false`) when no product directory exists
- `setEnabled(pen, product, enabled)` — toggles enabled state
- `resolveProduct(pen, token)` — returns `{ product, via: "canonical" | "alias" } | null`

## What It Does NOT Do

- Does **not** provide read-only `pens` topology, port collision scans, SSOT verification, broken-bin checks, or repo census — use `control-plane/product/fabric`.
- Does **not** scaffold, move, or delete pen/product directories — use `control-plane/product/stamp`.
- Does **not** probe live daemons or Tailscale Serve/Funnel drift — use `control-plane/product/osprey`.

## Limitations & Dependencies

- Runtime: Bun/TypeScript, no external dependencies.
- `pens/` root is discovered by walking upward from `bin/anvil.ts` to the ancestor named `pens` (throws if moved outside `pens/`).
- Every CLI verb (`list`, `enable`, `disable`, `alias`, `resolve`) calls `seedRegistry(pen)`, which **writes** `products.registry.json` as a side effect.
