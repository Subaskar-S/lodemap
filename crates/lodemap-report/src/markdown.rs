//! Markdown renderer.
use crate::text::{
    authority_key_text, basis_text, control_text, dependency_lines, factors_text, role_summary,
    score_text, target_kind_text, value_lines,
};
use lodemap_core::model::{Finding, Report};

/// Renders one section per report, separated by a horizontal rule.
pub(crate) fn render(reports: &[Report]) -> String {
    let sections: Vec<String> = reports.iter().map(section).collect();
    let mut out = sections.join("\n---\n\n");
    if !out.ends_with('\n') {
        out.push('\n');
    }
    out
}

/// Escapes text for a table cell or inline use.
fn cell(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        match ch {
            '|' | '\\' | '`' | '*' | '_' | '<' | '>' | '[' | ']' => {
                out.push('\\');
                out.push(ch);
            }
            '\n' | '\r' => out.push(' '),
            _ => out.push(ch),
        }
    }
    out
}

/// Inline code. Backticks inside the text are replaced because they would end the span.
fn code(text: &str) -> String {
    format!("`{}`", text.replace(['`', '\n', '\r'], "'"))
}

fn section(report: &Report) -> String {
    let mut lines: Vec<String> = Vec::new();
    lines.push(format!("# Lodemap report for {}", code(&report.target.address.to_string())));
    lines.push(String::new());
    lines.push(format!("- Target kind: {}", target_kind_text(report.target.kind)));
    lines.push(format!("- Cluster: {}", report.target.cluster.as_str()));
    lines.push(format!("- Slot: {}", report.slot.0));
    lines.push(format!("- Tool version: {}", cell(&report.tool_version)));
    lines.push(format!("- Formula version: {}", cell(&report.formula_version)));
    lines.push(format!("- Schema version: {}", cell(&report.schema_version)));
    lines.push(String::new());
    lines.push("## Findings".to_owned());
    lines.push(String::new());
    if report.findings.is_empty() {
        lines.push("No authorities were found for this address.".to_owned());
        lines.push(String::new());
    } else {
        lines.push("| ID | Role | Authority | Control | Score | Basis |".to_owned());
        lines.push("|---|---|---|---|---|---|".to_owned());
        for finding in &report.findings {
            lines.push(format!(
                "| {} | {} | {} | {} | {} | {} |",
                finding.id,
                crate::text::kebab(&finding.authority.role),
                code(&authority_key_text(finding)),
                cell(&control_text(&finding.authority.control)),
                score_text(finding.score),
                basis_text(finding.basis),
            ));
        }
        lines.push(String::new());
        for finding in &report.findings {
            lines.extend(finding_detail(finding));
        }
    }
    lines.push("## Migration plan".to_owned());
    lines.push(String::new());
    if report.plan.is_empty() {
        lines.push("No plan steps. Every authority is unset or scored zero.".to_owned());
    } else {
        for step in &report.plan {
            lines.push(format!("{}. **{}**: {}", step.order, step.finding_id, cell(&step.action)));
            lines.push(format!("   - Why: {}", cell(&step.rationale)));
        }
    }
    lines.push(String::new());
    if !report.signature_dependencies.is_empty() {
        lines.push("## Signature dependencies".to_owned());
        lines.push(String::new());
        for dependency in &report.signature_dependencies {
            lines.push(format!("### {}", dependency.id));
            lines.push(String::new());
            for line in dependency_lines(dependency) {
                lines.push(format!("- {}", cell(&line)));
            }
            lines.push(String::new());
        }
    }
    lines.push("## Limitations".to_owned());
    lines.push(String::new());
    for limitation in &report.limitations {
        lines.push(format!("- {}", cell(limitation)));
    }
    lines.push(String::new());
    lines.join("\n")
}

fn finding_detail(finding: &Finding) -> Vec<String> {
    let mut lines = vec![
        format!("### {}", finding.id),
        String::new(),
        format!("- {}", role_summary(finding.authority.role)),
        format!("- Score: {} ({})", score_text(finding.score), basis_text(finding.basis)),
        format!("- Factors: {}", factors_text(finding.factors)),
    ];
    if let Some(value) = &finding.value {
        for line in value_lines(value) {
            lines.push(format!("- Value: {}", cell(&line)));
        }
    }
    lines.push("- Evidence:".to_owned());
    if finding.authority.evidence.is_empty() {
        lines.push("  - none recorded".to_owned());
    }
    for item in &finding.authority.evidence {
        lines.push(format!(
            "  - {} on {} at slot {}: {}",
            code(&item.rpc_method),
            code(&item.account.to_string()),
            item.slot.0,
            cell(&item.note)
        ));
    }
    lines.push(String::new());
    lines
}
