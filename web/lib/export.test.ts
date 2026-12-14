import { describe, expect, it } from 'vitest';
import { cliCommand, reportFileName } from '@/lib/export';

const ADDRESS = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo';

describe('reportFileName', () => {
  it('joins the address and the cluster', () => {
    expect(reportFileName(ADDRESS, 'mainnet-beta')).toBe(`lodemap-${ADDRESS}-mainnet-beta.json`);
  });

  it('drops characters that are unsafe in a file name', () => {
    expect(reportFileName('../a b', 'x/y')).toBe('lodemap-ab-xy.json');
  });
});

describe('cliCommand', () => {
  it('names the format and the cluster', () => {
    expect(cliCommand(ADDRESS, 'devnet', 'sarif')).toBe(
      `lodemap scan ${ADDRESS} --cluster devnet --format sarif`,
    );
  });

  it('leaves out a cluster the CLI cannot take', () => {
    expect(cliCommand(ADDRESS, 'custom', 'md')).toBe(`lodemap scan ${ADDRESS} --format md`);
  });
});
