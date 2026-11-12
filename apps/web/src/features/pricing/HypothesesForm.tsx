// Entradas de hipótesis: tu rebaja, rivales supuestos y referencias por grupo.
// Los precios rivales son hipótesis declaradas, nunca distribución inferida.

import { Alert, Button, Card } from "../../components/ui";
import {
  PRECIO_INPUT_MODE,
  discountPercentToRate,
  formatEurosExact,
  formatEurosHeadline,
  formatPercent,
  parsePrecioInput,
} from "../../lib/format";
import { DISCOUNT_MAX, DISCOUNT_MIN, DISCOUNT_STEP } from "../../lib/validation";
import { nombreImpuesto } from "../../lib/taxKind";
import { SourceCitations } from "./SourceCitations";
import { branchEs, errorCodeOnly, variableEs } from "./sources";
import type { Hypotheses } from "./hypotheses";
import type { PricingState } from "./usePricingState";
import { DEFAULTS } from "./hypotheses";
import { OfferComposition } from "./OfferComposition";

interface Props {
  state: PricingState;
}

function clampDiscount(value: number): number {
  return Math.min(DISCOUNT_MAX, Math.max(DISCOUNT_MIN, Math.round(value * 10) / 10));
}

/** User-typed price -> exact display, or the raw text when unusable. */
function showRivalPrice(raw: string): string {
  if (raw.trim() === "") return "—";
  const norm = parsePrecioInput(raw);
  return norm === null ? raw : formatEurosExact(norm);
}

export function DiscountSection({ state }: Props) {
  const { h, setField, fieldErrors, pending, error, rawError, inputsValid } = state;
  const rawCode = errorCodeOnly(rawError);
  return (
    <Card aria-label="¿Cuánto quieres rebajar?">
      <h2>¿Cuánto quieres rebajar?</h2>
      <p data-testid="discount-readout" className="tnum mt-2 text-base font-semibold">
        Rebaja: {formatPercent(discountPercentToRate(h.discountPct))}
      </p>
      <div className="mt-2 flex items-center gap-3">
        <Button
          variant="secondary"
          data-testid="discount-minus"
          aria-label="Quitar un punto de rebaja"
          disabled={h.discountPct <= DISCOUNT_MIN}
          onClick={() => setField("discountPct", clampDiscount(h.discountPct - 1))}
          className="min-w-[48px] shrink-0 text-xl"
        >
          <span aria-hidden="true">−</span>
        </Button>
        <input
          type="range"
          data-testid="discount-slider"
          aria-label="Rebaja en tanto por ciento"
          min={DISCOUNT_MIN}
          max={DISCOUNT_MAX}
          step={DISCOUNT_STEP}
          value={h.discountPct}
          onChange={(e) => setField("discountPct", Number(e.target.value))}
          className="w-full"
        />
        <Button
          variant="secondary"
          data-testid="discount-plus"
          aria-label="Añadir un punto de rebaja"
          disabled={h.discountPct >= DISCOUNT_MAX}
          onClick={() => setField("discountPct", clampDiscount(h.discountPct + 1))}
          className="min-w-[48px] shrink-0 text-xl"
        >
          <span aria-hidden="true">+</span>
        </Button>
      </div>
      <label className="mt-3 block max-w-xs">
        <span className="text-sm font-medium">Escribe tu rebaja (%)</span>
        <input
          type="number"
          data-testid="discount-input"
          min={DISCOUNT_MIN}
          max={DISCOUNT_MAX}
          step={DISCOUNT_STEP}
          value={h.discountPct}
          onChange={(e) => setField("discountPct", Number(e.target.value))}
          className="tnum mt-1 w-full rounded-lg border border-border px-3 py-2 text-base"
          aria-invalid={fieldErrors.discount !== undefined}
          aria-describedby={fieldErrors.discount ? "discount-error" : undefined}
        />
      </label>
      {fieldErrors.discount && (
        <p role="alert" id="discount-error" className="mt-2 text-sm text-error">
          <span aria-hidden="true">⚠︎ </span>
          {fieldErrors.discount}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        Puedes probar rebajas de 0 a 40 %.{" "}
        {pending && (
          <span data-testid="updating">
            Actualizando…
          </span>
        )}
      </p>
      {state.result && <OfferComposition result={state.result} stale={state.resultStale} />}
      {error && inputsValid && (
        <Alert tone="error" className="mt-2">
          {error}
          {rawCode ? ` (código: ${rawCode})` : ""}
        </Alert>
      )}
    </Card>
  );
}

/** Demo shortcuts, kept apart from the rebate control so «Guardar» sits right under it. */
export function ExamplePresetsSection({ state }: Props) {
  return (
    <Card aria-label="Atajos del ejemplo">
      <fieldset className="example-presets">
        <legend>Atajos del ejemplo</legend>
        <p className="text-sm text-muted">
          Cada atajo cambia la rebaja o los rivales. Tu coste y tus pruebas guardadas no cambian.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { pct: 10, label: "Rebaja del 10 %", id: "demo-case-10" },
            { pct: 15, label: "Rebaja del 15 %", id: "demo-case-15" },
            { pct: 30, label: "Rebaja del 30 %", id: "demo-case-30" },
          ].map((example) => (
            <Button
              key={example.id}
              variant="secondary"
              data-testid={example.id}
              onClick={() => state.applyHypotheses({ ...DEFAULTS, discountPct: example.pct })}
            >
              {example.label}
            </Button>
          ))}
          <Button
            variant="secondary"
            data-testid="demo-case-incomplete"
            onClick={() => state.applyHypotheses({ ...DEFAULTS, complete: false })}
          >
            Faltan rivales
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted">
          Los dos rivales del ejemplo ofertan {formatEurosExact(DEFAULTS.rivalAPrice)} y{" "}
          {formatEurosExact(DEFAULTS.rivalBPrice)}. Un atajo no guarda ninguna prueba.
        </p>
      </fieldset>
    </Card>
  );
}

export function HypothesesForm({ state }: Props) {
  const { h, setField, fieldErrors } = state;
  const result = state.resultStale ? null : state.result;
  const impuesto = nombreImpuesto(state.scope?.basis.tax_kind ?? "unknown");
  return (
    <Card aria-label="Precios de los rivales">
      <h2>¿Cuánto ofertarán tus rivales?</h2>
      <p className="text-sm text-muted">
        Escribe los precios que crees probables. BidLab no adivina rivales: usa los tuyos.
      </p>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={h.noRivals}
          onChange={(e) => setField("noRivals", e.target.checked)}
          className="mt-1"
        />
        <span>
          <strong>Probar sin rivales.</strong> Verás tu precio y tu beneficio, pero no tus
          puntos.
        </span>
      </label>
      <fieldset disabled={h.noRivals} className="mt-3 grid gap-3 disabled:opacity-50">
        <legend className="sr-only">Precios rivales supuestos</legend>
        <label className="block text-sm">
          <span className="font-medium">Precio del rival A sin {impuesto} (€, coma o punto)</span>
          <input
            type="text"
            inputMode={PRECIO_INPUT_MODE}
            data-testid="rival-a-price"
            value={h.rivalAPrice}
            onChange={(e) => setField("rivalAPrice", e.target.value)}
            className="tnum mt-1 w-full rounded-lg border border-border px-3 py-2 text-base"
            aria-invalid={fieldErrors.rivalA !== undefined}
            aria-describedby={fieldErrors.rivalA ? "rival-a-error" : undefined}
          />
        </label>
        {fieldErrors.rivalA && (
          <p role="alert" id="rival-a-error" className="text-sm text-error">
            <span aria-hidden="true">⚠︎ </span>
            {fieldErrors.rivalA}
          </p>
        )}
        <label className="block text-sm">
          <span className="font-medium">Precio del rival B sin {impuesto} (€, coma o punto)</span>
          <input
            type="text"
            inputMode={PRECIO_INPUT_MODE}
            data-testid="rival-b-price"
            value={h.rivalBPrice}
            onChange={(e) => setField("rivalBPrice", e.target.value)}
            className="tnum mt-1 w-full rounded-lg border border-border px-3 py-2 text-base"
            aria-invalid={fieldErrors.rivalB !== undefined}
            aria-describedby={fieldErrors.rivalB ? "rival-b-error" : undefined}
          />
        </label>
        {fieldErrors.rivalB && (
          <p role="alert" id="rival-b-error" className="text-sm text-error">
            <span aria-hidden="true">⚠︎ </span>
            {fieldErrors.rivalB}
          </p>
        )}
        <label className="block text-sm">
          <span className="font-medium">¿Qué son estos precios?</span>
          <select
            data-testid="rival-state"
            value={h.rivalState}
            onChange={(e) => setField("rivalState", e.target.value as Hypotheses["rivalState"])}
            className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-base"
          >
            <option value="assumed">Un supuesto mío</option>
            <option value="unspecified">Aún no lo sé</option>
          </select>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            data-testid="rivals-complete"
            checked={h.complete}
            onChange={(e) => setField("complete", e.target.checked)}
            className="mt-1"
          />
          <span>Son todos los rivales que se presentan</span>
        </label>
        <details className="rounded-lg border border-border p-3">
          <summary className="flex min-h-[48px] cursor-pointer items-center text-sm font-semibold">
            ¿Algún rival es de la misma empresa?
          </summary>
          <p className="mt-2 text-sm text-muted">
            La ley cuenta como una sola oferta las de un mismo grupo de empresas. Escribe la
            misma letra a los que compartan grupo.
          </p>
          <div className="mt-2 grid gap-3">
            <label className="block text-sm">
              <span className="font-medium">Grupo del rival A</span>
              <input
                type="text"
                data-testid="rival-a-group"
                value={h.rivalAGroup}
                onChange={(e) => setField("rivalAGroup", e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-base"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Grupo del rival B</span>
              <input
                type="text"
                data-testid="rival-b-group"
                value={h.rivalBGroup}
                onChange={(e) => setField("rivalBGroup", e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-base"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Tu grupo</span>
              <input
                type="text"
                data-testid="own-group"
                value={h.ownGroup}
                onChange={(e) => setField("ownGroup", e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-base"
              />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                data-testid="groups-confirmed"
                checked={h.groupsConfirmed}
                onChange={(e) => setField("groupsConfirmed", e.target.checked)}
                className="mt-1"
              />
              <span>Cada rival es de una empresa distinta</span>
            </label>
          </div>
        </details>
      </fieldset>
      <div
        data-testid="rival-completeness"
        role="status"
        className="mt-3 rounded-lg bg-surface p-3 text-sm"
      >
        {!result && <p>Calculando tu resultado…</p>}
        {result && (h.noRivals || !h.complete) && (
          <p>
            <strong>Te faltan rivales.</strong> Tus puntos están sin determinar.
            {result.score.unknown_variables.length > 0 &&
              ` Te falta: ${result.score.unknown_variables.map(variableEs).join(", ")}.`}{" "}
            Tu precio y tu beneficio siguen disponibles.
          </p>
        )}
        {result && !h.noRivals && h.complete && (
          <p>
            <strong>Cuentas con todos los rivales.</strong> Tus puntos usan todas las
            ofertas, incluida la tuya
            {result.score.status !== "defined" ? ", pero siguen sin determinar." : "."}
          </p>
        )}
        {result && !h.noRivals && (
          <p className="mt-1">
            {h.groupsConfirmed ? (
              <>Para la oferta sospechosa cuenta la más barata de cada grupo.</>
            ) : (
              <>
                <strong>Te falta confirmar los grupos.</strong> Sin eso no sabemos si tu oferta
                parece sospechosa. Tus puntos no dependen de los grupos.
              </>
            )}
          </p>
        )}
      </div>
    </Card>
  );
}

export function GroupReferencesSection({ state }: Props) {
  const { result, anomalyCitations, openEvidence } = state;
  const h = state.resultHypotheses ?? state.h;
  return (
    <Card aria-label="Referencias de oferta sospechosa por grupo">
      <h2>¿Qué ofertas cuentan para la oferta sospechosa?</h2>
      {!result && <p className="mt-2 text-sm">Calculando tu resultado…</p>}
      {result && (
        <div data-testid="group-references" className="mt-2 grid gap-3 text-sm">
          <div>
            <h3 className="text-sm font-semibold">Cómo las agrupas tú</h3>
            <ul className="tnum mt-1 space-y-1 text-xs">
              <li>Tu oferta: grupo «{h.ownGroup.trim() || "sin letra"}»</li>
              {h.noRivals ? (
                <li>Vas sin rivales: no hay ofertas rivales.</li>
              ) : (
                <>
                  <li>
                    Rival A: {showRivalPrice(h.rivalAPrice)}, grupo «
                    {h.rivalAGroup.trim() || "sin letra"}»
                  </li>
                  <li>
                    Rival B: {showRivalPrice(h.rivalBPrice)}, grupo «
                    {h.rivalBGroup.trim() || "sin letra"}»
                  </li>
                </>
              )}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Mínimos por grupo</h3>
            {result.anomaly.status === "unknown" ||
            result.anomaly.status === "not_applicable" ? (
              <p className="mt-1 text-xs text-muted">
                Referencias sin determinar.{" "}
                {h.noRivals || !h.complete
                  ? "Declara todos los rivales para calcularlas."
                  : !h.groupsConfirmed
                    ? "Confirma los grupos para calcularlas."
                    : "Te faltan datos para calcularlas."}
              </p>
            ) : (
              <dl className="tnum mt-1 grid gap-1 text-xs">
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Ofertas de referencia (mínimos por grupo)</dt>
                  <dd data-testid="reference-count" className="font-semibold">
                    {result.anomaly.reference_offer_count}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Media de referencia</dt>
                  <dd className="break-all font-semibold">
                    {result.anomaly.reference_mean_net
                      ? formatEurosHeadline(result.anomaly.reference_mean_net)
                      : "—"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Umbral</dt>
                  <dd className="break-all font-semibold">
                    {result.anomaly.threshold_net
                      ? formatEurosHeadline(result.anomaly.threshold_net)
                      : "—"}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-muted">Caso aplicado</dt>
                  <dd className="font-semibold">{branchEs(result.anomaly.branch)}</dd>
                </div>
              </dl>
            )}
          </div>
          <p className="text-xs text-muted">
            La ley cuenta solo la oferta más barata de cada grupo (art. 149 LCSP). Tus puntos
            conservan todas las ofertas.
          </p>
          <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
            <span>Fuente de la regla: </span>
            <SourceCitations citations={anomalyCitations} onSelect={openEvidence} />
          </p>
        </div>
      )}
    </Card>
  );
}
