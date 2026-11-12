// Indicadores del Pricing Lab: precio, beneficio, puntos y anormalidad.
// Solo muestra cadenas del backend con los formatos de presentación.

import type { Workspace } from "../../api/client";
import { Crossfade } from "../../components/ui";
import {
  discountPercentToRate,
  formatEurosExact,
  formatEurosHeadline,
  formatMaxPoints,
  formatPercent,
  formatPoints,
  formatSignedEurosExact,
} from "../../lib/format";
import { SourceCitations } from "./SourceCitations";
import { anomalyVerdictEs } from "./sources";
import { nombreImpuesto } from "../../lib/taxKind";
import type { PricingState } from "./usePricingState";

interface Props {
  workspace: Workspace;
  state: PricingState;
}

/** Plain anomaly sentence from real figures. One template per branch. */
function anomalySentence(
  branch: string | null,
  threshold: string,
  mean: string | null,
  flagged: boolean,
  absoluteClose: boolean
): string {
  const first =
    branch === "n1"
      ? `Con una sola oferta, la tuya es sospechosa si queda por debajo de ${threshold}.`
      : branch === "n2"
        ? `Con dos ofertas, la tuya es sospechosa si queda por debajo de ${threshold}.`
        : branch === "n3_trimmed"
          ? `Una oferta es sospechosa si queda por debajo de ${threshold}, un 10 % menos que la media (${mean}). La más alta no cuenta.`
          : branch === "n4_trimmed"
            ? `Una oferta es sospechosa si queda por debajo de ${threshold}, un 10 % menos que la media (${mean}). Las más altas no cuentan.`
            : branch === "n4_fallback_lowest3"
              ? `Una oferta es sospechosa si queda por debajo de ${threshold}. Ese umbral es un 10 % menos que la media de las tres más bajas (${mean}).`
              : mean !== null
                ? `Una oferta es sospechosa si queda por debajo de ${threshold}, un 10 % menos que la media (${mean}).`
                : `Una oferta es sospechosa si queda por debajo de ${threshold}.`;
  if (flagged && absoluteClose) {
    return `${first} Tu rebaja supera el 25 % sobre el presupuesto, y el pliego también la marca.`;
  }
  return first;
}

export function KpiSection({ workspace, state }: Props) {
  const { result, pending, requestCount, resultStale } = state;
  const h = state.resultHypotheses ?? state.h;
  const rebate = formatPercent(discountPercentToRate(h.discountPct));
  const pblNet = workspace.tender.pbl_net;
  const impuesto = nombreImpuesto(workspace.tender.scopes[0]?.basis.tax_kind ?? "unknown");
  const flagged = result?.anomaly.status === "possible_justification_required";
  const scoreDefined = result?.score.status === "defined" && result.score.value !== null;
  const absoluteClose =
    flagged &&
    result.anomaly.reason_codes.includes("absolute_25_close") &&
    !result.anomaly.reason_codes.includes("below_relative_threshold");

  return (
    <section
      aria-label="Indicadores"
      aria-busy={pending || resultStale}
      className="kpis"
    >
      {resultStale && (
        <p
          data-testid="stale-result"
          className="rounded-lg border border-alert bg-warn-bg p-2 text-sm"
        >
          Actualizando con tu último cambio… Estas cifras son del cálculo anterior.
        </p>
      )}
      <span role="status" aria-live="polite" className="sr-only" key={requestCount}>
        {resultStale || pending
          ? "Actualizando. Conservamos las cifras del cálculo anterior."
          : result
          ? `Valores actualizados: precio ${formatEurosExact(result.price_net)}${flagged ? ". Zona de aviso: verifica el criterio de baja anormal" : ""}`
          : "Calculando tu resultado…"}
      </span>
      <div className="kpi kpi-price">
        <h3 className="kpi-label">Tu oferta sin {impuesto}</h3>
        <p data-testid="price-net" className="kpi-hero tnum">
          <Crossfade key={result ? result.price_net : "none"}>
            {result ? formatEurosExact(result.price_net) : "—"}
          </Crossfade>
        </p>
        <p className="mt-1 text-sm text-muted">
          {result ? `Con una rebaja del ${rebate}.` : "Sin resultado todavía."}
        </p>
        <p className="kpi-source">
          <span>
            Presupuesto de salida: {pblNet ? formatEurosHeadline(pblNet) : "—"} sin {impuesto}.
            {state.pblMeta ? (
              <>
                {" "}
                <a
                  href={state.pblMeta.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  Anuncio oficial
                </a>
              </>
            ) : null}
          </span>
          <SourceCitations citations={state.basisCitations} onSelect={state.openEvidence} emptyText="" />
        </p>
      </div>
      <div className="kpi">
        <h3 className="kpi-label">Tu beneficio</h3>
        <p data-testid="profit-net" className="kpi-value tnum">
          <Crossfade key={result?.profit_net ?? "none"}>
            {result?.profit_net ? formatSignedEurosExact(result.profit_net) : "—"}
          </Crossfade>
        </p>
        <p className="mt-1 text-sm text-muted">
          {result?.margin_rate
            ? `Margen del ${formatPercent(result.margin_rate)} sobre tu precio.`
            : "Margen sin determinar."}
        </p>
        <p className="mt-1 text-sm text-muted">
          {result?.cost_net
            ? `Tu coste: ${formatEurosExact(result.cost_net)}${state.companyName ? ` (${state.companyName})` : ""}. ${state.companySynthetic ? "Es un dato de ejemplo." : "Es el coste que declaraste."}`
            : "Tu coste está sin determinar."}
        </p>
      </div>
      <div className="kpi">
        <h3 className="kpi-label">Tus puntos por precio</h3>
        <p data-testid="economic-score" className="kpi-value tnum">
          <Crossfade key={result ? `${result.score.status}:${result.score.value ?? ""}` : "none"}>
            {result
              ? scoreDefined
                ? formatPoints(result.score.value as string, result.score.max_points)
                : "Sin determinar"
              : "—"}
          </Crossfade>
        </p>
        <p className="mt-1 text-sm text-muted">
          {!result
            ? "Sin resultado todavía."
            : scoreDefined
              ? "Cuanto más barata tu oferta, más puntos."
              : h.noRivals || !h.complete
                ? "Te faltan rivales por declarar."
                : "Te faltan datos para calcularlos."}
        </p>
        <p className="kpi-source">
          <span>
            Fórmula del pliego, hasta {result ? formatMaxPoints(result.score.max_points) : "—"} puntos.
          </span>
          <SourceCitations citations={state.ruleCitations} onSelect={state.openEvidence} />
        </p>
      </div>
      <div data-testid="anomaly-card" className={flagged ? "kpi kpi-flagged bg-warn-bg" : "kpi"}>
        <h3 className="kpi-label">
          {flagged && <span aria-hidden="true">⚠︎ </span>}¿Tu oferta parece sospechosamente baja?
        </h3>
        <p data-testid="anomaly-status" className="kpi-value">
          <Crossfade key={result ? result.anomaly.status : "none"}>
            {result ? anomalyVerdictEs(result.anomaly.status) : "—"}
          </Crossfade>
        </p>
        <div data-testid="anomaly-detail" className="tnum mt-1 text-sm text-muted">
          {!result && <p>Sin resultado todavía.</p>}
          {result && result.anomaly.threshold_net === null && (
            <p>
              {h.noRivals || !h.complete
                ? "Declara todos los rivales para valorarlo."
                : !h.groupsConfirmed
                  ? "Confirma los grupos para valorarlo."
                  : "Sin datos suficientes para valorarlo."}
            </p>
          )}
          {result && result.anomaly.threshold_net !== null && (
            <>
              <p>
                {anomalySentence(
                  result.anomaly.branch,
                  formatEurosHeadline(result.anomaly.threshold_net),
                  result.anomaly.reference_mean_net
                    ? formatEurosHeadline(result.anomaly.reference_mean_net)
                    : null,
                  flagged,
                  absoluteClose
                )}{" "}
                {!flagged
                  ? `Tu oferta (${formatEurosHeadline(result.price_net)}) queda por encima.`
                  : absoluteClose
                    ? `Tu oferta (${formatEurosHeadline(result.price_net)}) supera el 25 % de rebaja: parece sospechosa por el cierre absoluto.`
                    : `Tu oferta (${formatEurosHeadline(result.price_net)}) cae por debajo.`}
              </p>
              {flagged && (
                <p className="mt-1">
                  Si tu oferta cae aquí, la administración te pide que justifiques tus costes.
                </p>
              )}
              <p className="mt-1">
                Comparamos {result.anomaly.reference_offer_count} ofertas de referencia.
              </p>
            </>
          )}
        </div>
        <p className="mt-1 text-sm text-muted">
          La ley la llama presunción de anormalidad (art. 149 LCSP).
        </p>
        <p className="kpi-source">
          <span>Regla del pliego de condiciones (PCAP).</span>
          <SourceCitations citations={state.anomalyCitations} onSelect={state.openEvidence} />
        </p>
      </div>
    </section>
  );
}
