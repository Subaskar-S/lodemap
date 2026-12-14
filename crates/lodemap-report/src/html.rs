//! HTML renderer: one static file, inline CSS, no JavaScript, no external requests.
use crate::text::{
    authority_key_text, basis_text, control_text, dependency_lines, factors_text, kebab,
    role_summary, score_text, target_kind_text, value_lines,
};
use lodemap_core::model::{Finding, Report};

const STYLE: &str = "\
:root{color-scheme:light dark;--fg:#16181d;--bg:#ffffff;--muted:#4a5060;--line:#c9ced8;--accent:#0b5cad}\
@media (prefers-color-scheme:dark){:root{--fg:#eef0f4;--bg:#14161b;--muted:#b4bac7;--line:#394050;--accent:#7db7f5}}\
body{font:16px/1.5 system-ui,sans-serif;color:var(--fg);background:var(--bg);max-width:72rem;margin:0 auto;padding:1.5rem}\
h1,h2,h3{line-height:1.25}\
table{border-collapse:collapse;width:100%;margin:1rem 0}\
th,td{border:1px solid var(--line);padding:.4rem .6rem;text-align:left;vertical-align:top}\
caption{text-align:left;font-weight:600;padding:.4rem 0}\
code{font:0.9em ui-monospace,monospace;word-break:break-all}\
.muted{color:var(--muted)}\
a{color:var(--accent)}";

/// Escapes text for HTML element content and attribute values.
fn esc(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

pub(crate) fn render(reports: &[Report]) -> String {
    let title = match reports {
        [only] => format!("Lodemap report for {}", only.target.address),
        _ => format!("Lodemap report for {} addresses", reports.len()),
    };
    let mut lines: Vec<String> = vec![
        "<!doctype html>".to_owned(),
        "<html lang=\"en\">".to_owned(),
        "<head>".to_owned(),
        "<meta charset=\"utf-8\">".to_owned(),
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">".to_owned(),
        format!("<title>{}</title>", esc(&title)),
        format!("<style>{STYLE}</style>"),
        "</head>".to_owned(),
        "<body>".to_owned(),
        "<main>".to_owned(),
    ];
    for (index, report) in reports.iter().enumerate() {
        lines.extend(section(report, index));
    }
    lines.push("</main>".to_owned());
    lines.push("</body>".to_owned());
    lines.push("</html>".to_owned());
    let mut out = lines.join("\n");
    out.push('\n');
    out
}

fn section(report: &Report, index: usize) -> Vec<String> {
    let id = format!("report-{index}");
    let mut lines = vec![
        format!("<section aria-labelledby=\"{id}\">"),
        format!(
            "<h1 id=\"{id}\">Lodemap report for <code>{}</code></h1>",
            esc(&report.target.address.to_string())
        ),
        "<ul>".to_owned(),
        format!("<li>Target kind: {}</li>", esc(&target_kind_text(report.target.kind))),
        format!("<li>Cluster: {}</li>", report.target.cluster.as_str()),
        format!("<li>Slot: {}</li>", report.slot.0),
        format!("<li>Tool version: {}</li>", esc(&report.tool_version)),
        format!("<li>Formula version: {}</li>", esc(&report.formula_version)),
        format!("<li>Schema version: {}</li>", esc(&report.schema_version)),
        "</ul>".to_owned(),
        "<h2>Findings</h2>".to_owned(),
    ];
    if report.findings.is_empty() {
        lines.push("<p>No authorities were found for this address.</p>".to_owned());
    } else {
        lines.push("<table>".to_owned());
        lines.push("<caption>Authorities, highest score first</caption>".to_owned());
        lines.push(
            "<thead><tr><th scope=\"col\">ID</th><th scope=\"col\">Role</th><th scope=\"col\">Authority</th><th scope=\"col\">Control</th><th scope=\"col\">Score</th><th scope=\"col\">Basis</th></tr></thead>"
                .to_owned(),
        );
        lines.push("<tbody>".to_owned());
        for finding in &report.findings {
            lines.push(format!(
                "<tr><th scope=\"row\">{}</th><td>{}</td><td><code>{}</code></td><td>{}</td><td>{}</td><td>{}</td></tr>",
                esc(&finding.id),
                esc(&kebab(&finding.authority.role)),
                esc(&authority_key_text(finding)),
                esc(&control_text(&finding.authority.control)),
                esc(&score_text(finding.score)),
                basis_text(finding.basis),
            ));
        }
        lines.push("</tbody>".to_owned());
        lines.push("</table>".to_owned());
        for finding in &report.findings {
            lines.extend(finding_detail(finding));
        }
    }
    lines.push("<h2>Migration plan</h2>".to_owned());
    if report.plan.is_empty() {
        lines.push("<p>No plan steps. Every authority is unset or scored zero.</p>".to_owned());
    } else {
        lines.push("<ol>".to_owned());
        for step in &report.plan {
            lines.push(format!(
                "<li><strong>{}</strong>: {}<br><span class=\"muted\">Why: {}</span></li>",
                esc(&step.finding_id),
                esc(&step.action),
                esc(&step.rationale)
            ));
        }
        lines.push("</ol>".to_owned());
    }
    if !report.signature_dependencies.is_empty() {
        lines.push("<h2>Signature dependencies</h2>".to_owned());
        for dependency in &report.signature_dependencies {
            lines.push(format!("<h3>{}</h3>", esc(&dependency.id)));
            lines.push("<ul>".to_owned());
            for line in dependency_lines(dependency) {
                lines.push(format!("<li>{}</li>", esc(&line)));
            }
            lines.push("</ul>".to_owned());
        }
    }
    lines.push("<h2>Limitations</h2>".to_owned());
    lines.push("<ul>".to_owned());
    for limitation in &report.limitations {
        lines.push(format!("<li>{}</li>", esc(limitation)));
    }
    lines.push("</ul>".to_owned());
    lines.push("</section>".to_owned());
    lines
}

fn finding_detail(finding: &Finding) -> Vec<String> {
    let mut lines = vec![
        format!("<h3>{}</h3>", esc(&finding.id)),
        "<ul>".to_owned(),
        format!("<li>{}</li>", esc(role_summary(finding.authority.role))),
        format!(
            "<li>Score: {} ({})</li>",
            esc(&score_text(finding.score)),
            basis_text(finding.basis)
        ),
        format!("<li>Factors: {}</li>", esc(&factors_text(finding.factors))),
    ];
    if let Some(value) = &finding.value {
        for line in value_lines(value) {
            lines.push(format!("<li>Value: {}</li>", esc(&line)));
        }
    }
    lines.push("<li>Evidence:<ul>".to_owned());
    if finding.authority.evidence.is_empty() {
        lines.push("<li>none recorded</li>".to_owned());
    }
    for item in &finding.authority.evidence {
        lines.push(format!(
            "<li><code>{}</code> on <code>{}</code> at slot {}: {}</li>",
            esc(&item.rpc_method),
            esc(&item.account.to_string()),
            item.slot.0,
            esc(&item.note)
        ));
    }
    lines.push("</ul></li>".to_owned());
    lines.push("</ul>".to_owned());
    lines
}
