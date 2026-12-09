# Profile: Generic system flow

Any system where something moves between parts. Use a specific profile when one fits.

Start from the bundled example: `node scripts/archmotion.mjs init generic spec.json` (also in the repo as examples/generic.json).

## Suggested lanes (top to bottom)

- Inputs (tone: blue)
- Core (tone: green)
- Outputs (tone: orange)

## Node kinds that fit

client, service, db, queue, external

## Patterns that make a good diagram of this kind

- 2 to 4 scenes, 3 to 7 steps each.
- One plain sentence per step in "say".

The linter checks the structural rules of this profile and prints advice as warnings.
