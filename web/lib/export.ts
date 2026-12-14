/** Formats the Rust CLI can write that the web app does not produce itself. */
export const CLI_FORMATS = ['md', 'html', 'sarif', 'cbom'] as const;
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
/** File name extension for each format the API writes. */
const EXPORT_EXTENSIONS = {
  json: 'json',
  markdown: 'md',
  html: 'html',
  sarif: 'sarif',
  cbom: 'cbom.json',
} as const;
/** File name for an export. Only characters that are safe in a file name are kept. */
export function exportFileName(
  address: string,
  cluster: string,
  format: keyof typeof EXPORT_EXTENSIONS,
): string {
  const safe = (text: string) => text.replace(/[^A-Za-z0-9-]/g, '');
  return `lodemap-${safe(address)}-${safe(cluster)}.${EXPORT_EXTENSIONS[format]}`;
}
/** Path of the download route for one address, cluster and format. */
export function exportPath(
  address: string,
  cluster: string,
  format: keyof typeof EXPORT_EXTENSIONS,
): string {
  const query = new URLSearchParams({ address, cluster, format });
  return `/scan/live/download?${query.toString()}`;
}
