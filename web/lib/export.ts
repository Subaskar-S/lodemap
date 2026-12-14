/** Formats the Rust CLI can write that the web app does not produce itself. */
export const CLI_FORMATS = ['md', 'html', 'sarif'] as const;
export type CliFormat = (typeof CLI_FORMATS)[number];

/** Clusters the CLI accepts through `--cluster`. */
const CLI_CLUSTERS = ['mainnet-beta', 'devnet'];

/** File name for the JSON download. Only characters that are safe in a file name are kept. */
export function reportFileName(address: string, cluster: string): string {
  const safe = (text: string) => text.replace(/[^A-Za-z0-9-]/g, '');
  return `lodemap-${safe(address)}-${safe(cluster)}.json`;
}

/**
 * The CLI command that writes another format. The web app does not reimplement the renderers: the
 * Rust crates are the only source of Markdown, HTML and SARIF output.
 */
export function cliCommand(address: string, cluster: string, format: CliFormat): string {
  const clusterFlag = CLI_CLUSTERS.includes(cluster) ? ` --cluster ${cluster}` : '';
  return `lodemap scan ${address}${clusterFlag} --format ${format}`;
}
