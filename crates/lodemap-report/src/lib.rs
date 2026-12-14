//! Report rendering for Lodemap: JSON, Markdown, HTML, SARIF 2.1.0 and `CycloneDX` 1.6 CBOM.
//!
//! Every renderer is a pure function of the [`Report`]s it receives. Output never depends
//! on the clock, the machine or randomness, so the same reports give the same bytes.
//! Text that comes from reports is escaped for the target format.
mod cbom;
mod html;
mod markdown;
mod sarif;
mod text;

use lodemap_core::model::Report;

/// Output formats.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub enum Format {
    /// Schema-versioned JSON. The primary format.
    Json,
    /// Markdown for pull requests and issues.
    Markdown,
    /// One static HTML file. No JavaScript.
    Html,
    /// SARIF 2.1.0 for code scanning tools.
    Sarif,
    /// `CycloneDX` 1.6 cryptographic bill of materials (ADR 0005).
    Cbom,
}

/// Settings that change how a report is rendered.
#[derive(Debug, Clone, Default)]
#[non_exhaustive]
pub struct RenderOptions {
    /// JSON only. Write an array of reports even when there is one report.
    pub batch: bool,
    /// SARIF only. Repo-relative file to attach to every result as its physical location,
    /// for example the file that lists the scanned addresses. Code scanning services
    /// may need a physical location to show a result.
    pub sarif_artifact_uri: Option<String>,
}

impl RenderOptions {
    /// Sets batch mode (see [`RenderOptions::batch`]).
    #[must_use]
    pub const fn with_batch(mut self, batch: bool) -> Self {
        self.batch = batch;
        self
    }

    /// Sets the SARIF physical location (see [`RenderOptions::sarif_artifact_uri`]).
    #[must_use]
    pub fn with_sarif_artifact_uri(mut self, uri: impl Into<String>) -> Self {
        self.sarif_artifact_uri = Some(uri.into());
        self
    }
}

/// Errors from rendering.
#[derive(Debug, thiserror::Error)]
#[non_exhaustive]
pub enum ReportError {
    /// There was nothing to render.
    #[error("no reports to render; scan at least one address")]
    NoReports,
    /// The report could not be encoded as JSON.
    #[error("cannot encode the report as JSON: {0}")]
    Encode(#[from] serde_json::Error),
    /// A repo-relative SARIF artifact path was not acceptable.
    #[error(
        "invalid SARIF artifact path {0:?}; use a relative path without \"..\", backslashes or a scheme"
    )]
    InvalidArtifactUri(String),
}

/// Renders `reports` in `format`.
///
/// A single report renders as a JSON object unless `options.batch` is set. Several reports
/// render as a JSON array, as sections of one Markdown or HTML document, or as one SARIF run.
///
/// # Errors
///
/// Returns [`ReportError::NoReports`] for an empty slice, [`ReportError::Encode`] if JSON
/// encoding fails, and [`ReportError::InvalidArtifactUri`] for an unacceptable SARIF path.
pub fn render(
    reports: &[Report],
    format: Format,
    options: &RenderOptions,
) -> Result<String, ReportError> {
    if reports.is_empty() {
        return Err(ReportError::NoReports);
    }
    match format {
        Format::Json => {
            let mut out = match reports {
                [only] if !options.batch => serde_json::to_string_pretty(only)?,
                _ => serde_json::to_string_pretty(reports)?,
            };
            out.push('\n');
            Ok(out)
        }
        Format::Markdown => Ok(markdown::render(reports)),
        Format::Html => Ok(html::render(reports)),
        Format::Sarif => sarif::render(reports, options.sarif_artifact_uri.as_deref()),
        Format::Cbom => cbom::render(reports),
    }
}

/// Highest score in basis points over all findings, or 0 when there are none.
#[must_use]
pub fn max_score(reports: &[Report]) -> u16 {
    reports
        .iter()
        .flat_map(|report| report.findings.iter())
        .map(|finding| finding.score.get())
        .max()
        .unwrap_or(0)
}
