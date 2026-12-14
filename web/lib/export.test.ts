import { describe, expect, it } from 'vitest';
import { cliCommand, exportFileName, exportPath, reportFileName } from '@/lib/export';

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

describe('exportFileName', () => {
  it('uses one extension per format', () => {
    expect(exportFileName(ADDRESS, 'devnet', 'markdown')).toBe(`lodemap-${ADDRESS}-devnet.md`);
    expect(exportFileName(ADDRESS, 'devnet', 'cbom')).toBe(`lodemap-${ADDRESS}-devnet.cbom.json`);
  });
  it('drops characters that are unsafe in a file name', () => {
    expect(exportFileName('../a b', 'x/y', 'html')).toBe('lodemap-ab-xy.html');
  });
});

describe('exportPath', () => {
  it('encodes the three values as a query', () => {
    expect(exportPath(ADDRESS, 'mainnet-beta', 'sarif')).toBe(
      `/scan/live/download?address=${ADDRESS}&cluster=mainnet-beta&format=sarif`,
    );
  });
});
