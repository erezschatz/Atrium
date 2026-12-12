import packageJson from '../package.json' with { type: 'json' };

// The floor is written once, in package.json's `engines`, so that the floor pnpm
// reads at install and the one the command will check at start cannot disagree.
export const nodeFloor: string = packageJson.engines.node.replace('>=', '');

const parts = (version: string): number[] =>
  version.replace(/^v/, '').split('.').map((part) => Number.parseInt(part, 10) || 0);

export const meetsFloor = (version: string, floor: string = nodeFloor): boolean => {
  const have = parts(version);
  const need = parts(floor);
  for (let i = 0; i < 3; i += 1) {
    const a = have[i] ?? 0;
    const b = need[i] ?? 0;
    if (a !== b) return a > b;
  }
  return true;
};
