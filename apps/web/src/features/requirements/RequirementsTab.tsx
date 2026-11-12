import { useState, Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  checkEligibility,
  getCompany,
  type Citation,
  type RequirementGroup,
  type RequirementLeaf,
  type RequirementNode,
  type Workspace,
} from "../../api/client";
import { loadSession } from "../../lib/session";
import { slugForEvidenceKey } from "../../lib/evidenceFields";
import { formatEUR } from "../../lib/format";
import { Button, CiteButton } from "../../components/ui";
import { TechnicalDetails } from "../../components/TechnicalDetails";
import { EvidenceDrawer, type EvidenceTarget } from "../evidence/EvidenceDrawer";
import { ClarificationPanel } from "./ClarificationPanel";

interface Props {
  workspace: Workspace;
}

export function verdictEs(verdict: string): string {
  if (verdict === "met") return "Cumple";
  if (verdict === "not_met") return "No cumple";
  return "Por verificar";
}

/** Eligibility reason code -> plain fragment (uxgaps C1, exact strings). */
const MOTIVO_ES: Record<string, string> = {
  value_meets_threshold: "tu cifra alcanza lo exigido",
  value_below_threshold: "tu cifra está por debajo de lo exigido",
  value_above_threshold: "tu cifra supera el máximo permitido",
  value_differs: "tu dato no coincide con lo exigido",
  text_found: "dato localizado",
  text_not_found: "dato no localizado",
  rule_not_approved: "aún sin revisar",
  manual_review_required: "tienes que comprobarlo a mano",
  missing_company_evidence: "tu empresa no aportó este dato",
  evidence_not_reviewed: "dato de tu empresa aún sin revisar",
  unit_mismatch: "las unidades no coinciden",
  insufficient_period: "el periodo acreditado es demasiado corto",
  missing_threshold: "falta el valor exigido",
  threshold_unparseable: "no pudimos leer el valor exigido",
  value_unparseable: "no pudimos leer el dato de tu empresa",
};

export function motivoEs(code: string): string {
  return MOTIVO_ES[code] ?? "sin determinar";
}

/** Reason fragments read as a sentence: capital first letter, final stop. */
function frase(fragment: string): string {
  return fragment === "" ? "" : `${fragment.charAt(0).toUpperCase()}${fragment.slice(1)}.`;
}

function unidadEs(unit: string): string {
  switch (unit) {
    case "months":
      return "meses";
    case "points":
      return "puntos";
    case "rate":
      return "%";
    default:
      return unit;
  }
}

/** Protocol threshold -> display (uxgaps C2); euros use the canonical formatter. */
function umbralEs(threshold: string | null | undefined, unit: string | null | undefined): string {
  if (threshold == null || threshold === "") return "Sin cifra: compruébalo a mano";
  if (unit == null || unit === "EUR") return formatEUR(threshold);
  return `${threshold} ${unidadEs(unit)}`;
}

interface LeafRow {
  leaf: RequirementLeaf;
  groupLabel: string;
  groupOperator: "AND" | "OR" | null;
  depth: number;
}

function collectLeaves(
  node: RequirementNode,
  groupLabel: string,
  groupOperator: "AND" | "OR" | null,
  depth: number,
  out: LeafRow[],
): RequirementGroup | null {
  if (node.kind === "leaf") {
    out.push({ leaf: node, groupLabel, groupOperator, depth });
    return null;
  }
  for (const child of node.children) collectLeaves(child, node.label, node.operator, depth + 1, out);
  return node;
}

/**
 * Claim-key link: each requirement resolves its own claim by company_field.
 * Numeric matching is wrong here: turnover, insurance and estimated_value
 * share normalized 295840.00 with different meanings and pages (5, 6, 8).
 */
const CLAIM_KEY_BY_FIELD: Record<string, string> = {
  annual_turnover_best_3y_net: "turnover_threshold",
  professional_insurance_net: "insurance_threshold",
  annual_similar_services_best_3y_net: "technical_services_threshold",
};

export function citationsForLeaf(workspace: Workspace, leaf: RequirementLeaf): Citation[] {
  const key = CLAIM_KEY_BY_FIELD[leaf.company_field];
  if (!key) return [];
  const claim = workspace.claims.find((c) => c.key === key);
  if (!claim) return [];
  const matches: Citation[] = [];
  for (const proposal of claim.citations) {
    const full = workspace.citations.find(
      (c) =>
        c.document_id === proposal.document_id &&
        c.page_number === proposal.page_number &&
        (c.verbatim_excerpt === proposal.verbatim_excerpt ||
          proposal.verbatim_excerpt.startsWith(c.verbatim_excerpt.slice(0, 40)))
    );
    if (full && !matches.some((m) => m.id === full.id)) matches.push(full);
  }
  return matches;
}

export function requirementTestId(leafId: string): string | undefined {
  if (leafId === "req-tech-amount") return "requirement-tech-services";
  return undefined;
}

/** Reason codes the user can fix by contributing company data. */
const APORTABLE = new Set(["missing_company_evidence", "evidence_not_reviewed", "value_unparseable"]);

const COST_LINK = "?tab=precio#tu-coste" as const;

export function RequirementsTab({ workspace }: Props) {
  const [evidence, setEvidence] = useState<EvidenceTarget | null>(null);
  const [asking, setAsking] = useState<{ leaf: RequirementLeaf; citation: Citation } | null>(null);
  const navigate = useNavigate();
  const session = loadSession();
  const scope = workspace.tender.scopes[0] ?? null;
  const companyId = session?.company_id ?? null;

  const companyQuery = useQuery({
    queryKey: ["company", companyId],
    queryFn: ({ signal }) => getCompany(companyId ?? "", signal),
    enabled: companyId !== null,
  });

  const companyRevision = companyQuery.data?.revision;
  const eligibilityQuery = useQuery({
    queryKey: ["eligibility", workspace.tender.id, scope?.id, companyId, companyRevision, workspace.interpretation_revision],
    queryFn: ({ signal }) =>
      checkEligibility(
        {
          tender_id: workspace.tender.id,
          scope_id: scope?.id ?? "",
          company_id: companyId ?? "",
          company_revision: companyRevision ?? 1,
          interpretation_revision: workspace.interpretation_revision,
        },
        signal
      ),
    enabled: companyId !== null && companyRevision !== undefined && workspace.interpretation_revision >= 1 && scope !== null,
  });

  const rows: LeafRow[] = [];
  const groups: RequirementGroup[] = [];
  for (const node of workspace.requirements) {
    const group = collectLeaves(node, "", null, 0, rows);
    if (group) groups.push(group);
  }

  const verdictById = new Map((eligibilityQuery.data?.items ?? []).map((i) => [i.requirement_id, i]));

  if (!session || !companyId) {
    return (
      <section aria-label="Requisitos" className="surface">
        <p role="status" className="text-sm">
          Para comprobar los requisitos, carga antes el ejemplo desde Tus licitaciones.
        </p>
        <Button onClick={() => navigate("/")} className="mt-3">
          Ir a Tus licitaciones
        </Button>
      </section>
    );
  }

  const assessed = eligibilityQuery.data?.assessed_count ?? 0;
  const total = assessed + (eligibilityQuery.data?.unassessed_count ?? 0);
  const rawReasons = [...new Set((eligibilityQuery.data?.items ?? []).flatMap((i) => i.reason_codes))];

  return (
    <section aria-label="Requisitos" className="surface">
      <h2>¿Puedes presentarte?</h2>
      {companyQuery.isPending || eligibilityQuery.isPending ? (
        <p className="mt-2 text-sm" role="status">
          Comprobando si tu empresa cumple los requisitos…
        </p>
      ) : null}
      {companyQuery.isError || eligibilityQuery.isError ? (
        <div className="mt-2">
          <p role="alert" className="text-sm text-error">
            No pudimos comprobar si tu empresa cumple los requisitos. Comprueba tu conexión e
            inténtalo de nuevo.
          </p>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={() => {
              companyQuery.refetch();
              eligibilityQuery.refetch();
            }}
          >
            Reintentar
          </Button>
        </div>
      ) : null}
      {eligibilityQuery.data && (
        <p className="mt-2 text-sm" data-testid="eligibility-summary">
          Resultado: <strong>{verdictEs(eligibilityQuery.data.verdict)}</strong>. BidLab ha
          comprobado {assessed} de {total} requisitos
          {eligibilityQuery.data.hypothetical_company
            ? " con los datos de una empresa ficticia de ejemplo."
            : " con los datos de tu empresa."}
        </p>
      )}

      {/* relative: containing block para los spans sr-only (absolutos) de "Tu acción";
          sin ancestro posicionado escapan al viewport y desbordan la página en móvil (T30). */}
      <div
        className="table-scroll relative mt-3 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Tabla de requisitos, desplázate horizontalmente"
      >
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="text-left">
              <th scope="col" className="border-b border-border p-2">
                Lo que te piden
              </th>
              <th scope="col" className="border-b border-border p-2">
                Página del pliego de condiciones (PCAP)
              </th>
              <th scope="col" className="border-b border-border p-2">
                Mínimo exigido
              </th>
              <th scope="col" className="border-b border-border p-2">
                ¿Cumples?
              </th>
              <th scope="col" className="border-b border-border p-2">
                Qué puedes hacer
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-muted">
                  Esta licitación aún no tiene requisitos revisados.
                </td>
              </tr>
            )}
            {rows.map(({ leaf, groupLabel, groupOperator }, index) => {
              const item = verdictById.get(leaf.id);
              const citations = citationsForLeaf(workspace, leaf);
              const apartado = groupLabel;
              const firstCitation = citations[0];
              // Miller/H6 chunking: one band per criterion group; the old
              // Apartado column moves here so rows stop repeating it.
              const prevGroup = index === 0 ? null : (rows[index - 1]?.groupLabel ?? null);
              const showGroup = groupLabel !== "" && groupLabel !== prevGroup;
              return (
                <Fragment key={leaf.id}>
                {showGroup && (
                  <tr className="req-group">
                    <th scope="rowgroup" colSpan={5}>
                      {groupLabel}
                      {groupOperator === "OR" && !/basta con cumplir/i.test(groupLabel)
                        ? " (basta con cumplir una)"
                        : ""}
                    </th>
                  </tr>
                )}
                <tr data-testid={requirementTestId(leaf.id)} data-requirement-id={leaf.id}>
                  <td className="border-b border-line p-2 font-medium">{leaf.label}</td>
                  <td className="border-b border-line p-2">
                    {citations.length === 0 ? (
                      <span className="text-muted">Sin página del pliego localizada</span>
                    ) : (
                      <span className="flex flex-wrap gap-2">
                        {citations.map((c) => (
                          <CiteButton
                            key={c.id}
                            page={c.page_number}
                            name={leaf.label}
                            onClick={() => setEvidence({ citation: c })}
                          />
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="tnum border-b border-line p-2">
                    {umbralEs(leaf.threshold, leaf.unit)}
                  </td>
                  <td className="border-b border-line p-2">
                    {item ? (
                      <>
                        <strong>{verdictEs(item.verdict)}</strong>
                        {item.reason_codes.length > 0 && (
                          <span className="block text-sm text-muted">
                            {frase(item.reason_codes.map(motivoEs).join("; "))}
                          </span>
                        )}
                      </>
                    ) : (
                      "…"
                    )}
                  </td>
                  <td className="border-b border-line p-2">
                    {!item ? (
                      "…"
                    ) : item.verdict === "met" ? (
                      "—"
                    ) : item.reason_codes.some((c) => APORTABLE.has(c)) &&
                      leaf.company_field !== "manual" ? (
                      <Link
                        to={`?tab=precio&campo=${slugForEvidenceKey(leaf.company_field)}#tu-coste`}
                        className="text-primary underline"
                      >
                        Añade tu dato <span className="sr-only">para {leaf.label}</span>
                      </Link>
                    ) : item.verdict === "not_met" ? (
                      groupOperator === "OR" ? (
                        <>No cumples esta vía. Revisa las demás opciones de «{apartado}».</>
                      ) : (
                        "No cumples este requisito con tus datos actuales."
                      )
                    ) : (
                      "Compruébalo tú en el pliego."
                    )}
                    {/* An open requirement with a cited page can become a formal
                        question to the contracting body (ClarificationPanel). */}
                    {item && item.verdict !== "met" && firstCitation && (
                      <button
                        type="button"
                        className="pressable mt-1 block min-h-[44px] text-left text-primary underline hover:text-primary-ink"
                        data-testid={`clarify-${leaf.id}`}
                        onClick={() => setAsking({ leaf, citation: firstCitation })}
                      >
                        Pedir aclaración <span className="sr-only">sobre {leaf.label}</span>
                      </button>
                    )}
                  </td>
                </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">
        El resultado solo cuenta los requisitos ya comprobados. Si un apartado da varias
        opciones, te basta con cumplir una.
      </p>
      {companyQuery.data && (
        <p className="mt-2 text-sm text-muted">
          {companyQuery.data.synthetic ? (
            <>
              Usas la empresa de ejemplo. Cambia sus datos en{" "}
              <Link to={COST_LINK} className="text-primary underline">
                tu coste, dentro de Precio
              </Link>
              .
            </>
          ) : (
            <>
              Usas los datos de tu empresa. Puedes cambiarlos en{" "}
              <Link to={COST_LINK} className="text-primary underline">
                tu coste, dentro de Precio
              </Link>
              .
            </>
          )}
        </p>
      )}
      <TechnicalDetails
        className="mt-3"
        items={[
          {
            label: "Requisitos evaluados",
            value: rows.map((r) => r.leaf.id).join(", ") || "ninguno",
          },
          {
            label: "Empresa evaluada",
            value:
              companyRevision !== undefined
                ? `${companyId} rev. ${companyRevision}`
                : String(companyId),
          },
          { label: "Revisión de interpretación", value: String(workspace.interpretation_revision) },
          { label: "Ámbito", value: scope?.id ?? "sin ámbito" },
          ...(rawReasons.length > 0
            ? [{ label: "Motivos internos", value: rawReasons.join(", ") }]
            : []),
        ]}
      />

      {asking && (
        <ClarificationPanel
          key={`${asking.leaf.id}:${asking.citation.id}`}
          tenderId={workspace.tender.id}
          leaf={asking.leaf}
          citation={asking.citation}
          onClose={() => setAsking(null)}
        />
      )}

      {evidence && (
        <EvidenceDrawer
          key={evidence.citation.id}
          workspace={workspace}
          target={evidence}
          onClose={() => setEvidence(null)}
        />
      )}
    </section>
  );
}
