// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ExportMenu } from '@/components/domain/ExportMenu';

const ADDRESS = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

describe('ExportMenu', () => {
  it('downloads the JSON under a safe file name', async () => {
    const user = userEvent.setup();
    const create = vi.fn(() => 'blob:test');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    const names: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    render(<ExportMenu address={ADDRESS} cluster="mainnet-beta" reportJson="{}" />);
    await user.click(screen.getByRole('button', { name: 'Download JSON' }));
    expect(names).toEqual([`lodemap-${ADDRESS}-mainnet-beta.json`]);
    expect(revoke).toHaveBeenCalledWith('blob:test');
    click.mockRestore();
    vi.unstubAllGlobals();
  });

  it('shows the CLI command for each other format', async () => {
    const user = userEvent.setup();
    render(<ExportMenu address={ADDRESS} cluster="mainnet-beta" reportJson="{}" />);
    await user.click(screen.getByText('Markdown, HTML, SARIF and CBOM'));
    expect(
      screen.getByText(`lodemap scan ${ADDRESS} --cluster mainnet-beta --format sarif`),
    ).toBeTruthy();
  });

  it('links to server downloads for a live scan and says each one scans again', () => {
    render(<ExportMenu address={ADDRESS} cluster="devnet" reportJson="{}" liveDownloads />);
    const link = screen.getByRole('link', { name: 'Download CycloneDX CBOM' });
    expect(link.getAttribute('href')).toBe(
      `/scan/live/download?address=${ADDRESS}&cluster=devnet&format=cbom`,
    );
    expect(screen.getByRole('link', { name: 'Download Markdown' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Download SARIF' })).toBeTruthy();
    expect(screen.getByText(/runs a new scan/)).toBeTruthy();
  });
  it('has no download links for a recorded report', () => {
    render(<ExportMenu address={ADDRESS} cluster="mainnet-beta" reportJson="{}" />);
    expect(screen.queryByRole('link', { name: /Download/ })).toBeNull();
  });
});
