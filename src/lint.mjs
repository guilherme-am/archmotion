// Full lint: schema errors, geometry warnings and profile rules.
import { normalizeSpec } from './spec.mjs';
import { layout, geometryWarnings } from './layout.mjs';
import { PROFILES } from './profiles.mjs';

export function lintSpec(input) {
  const { spec, errors, warnings } = normalizeSpec(input);
  if (errors.length) return { spec, errors, warnings, ok: false };
  const geom = layout(spec);
  const all = [...warnings, ...geometryWarnings(spec, geom), ...PROFILES[spec.profile].check(spec)];
  return { spec, errors, warnings: all, ok: true, geom };
}
