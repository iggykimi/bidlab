// Incoherence radar (T20): pairwise observation mismatches with both
// evidences and a neutral question. The backend compares; this view only
// presents. The tool asks, the review decides.

import type {
  ConsistencyEvidence,
  ConsistencyFinding,
  ConsistencyReport,
} from "../../api/client";
import { Alert, Card } from "../../components/ui";
import { consistencyFieldLabel } from "./radarCopy";

interface Props {
  report: ConsistencyReport;
}

function Evidence({ evidence, testid }: { evidence: ConsistencyEvidence; testid: string }) {
  return (
    <div data-testid={testid} className="rounded-lg bg-surface p-2 text-sm">
      <p className="text-xs text-muted">
        {`Documento ${evidence.document_id}. Página ${evidence.physical_page}`}
      </p>
      {evidence.value !== null && <p className="mt-1 text-base font-semibold">{evidence.value}</p>}
      {evidence.verbatim_excerpt !== null ? (
        <p className="mt-1 whitespace-pre-wrap">«{evidence.verbatim_excerpt}»</p>
      ) : (
        <p className="mt-1 text-xs text-muted">Sin cita literal.</p>
      )}
    </div>
  );
}

function FindingCard({ finding, testid }: { finding: ConsistencyFinding; testid: string }) {
  return (
    <li data-testid={testid} className="rounded-lg border border-line p-3">
      <p className="text-sm font-semibold">{consistencyFieldLabel(finding.field)}</p>
      <div className="mt-2 grid gap-2">
        <Evidence evidence={finding.evidence_a} testid={`${testid}-a`} />
        <Evidence evidence={finding.evidence_b} testid={`${testid}-b`} />
      </div>
      <Alert tone="warn" className="mt-2">
        {finding.question}
      </Alert>
    </li>
  );
}

export function RadarSection({ report }: Props) {
  return (
    <Card aria-label="Radar de incoherencias">
      <h2>¿Se contradicen tus documentos?</h2>
      <p className="text-sm text-muted">
        Si dos documentos dan cifras distintas para lo mismo, lo verás aquí con las dos citas.
        Tú decides cuál vale.
      </p>
      {report.items.length === 0 ? (
        <p data-testid="radar-empty" className="mt-3 rounded-lg bg-surface p-3 text-sm">
          Ninguna contradicción por ahora. Aún no hay dos datos que hablen de lo mismo.
        </p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {report.items.map((finding, index) => (
            <FindingCard key={index} finding={finding} testid={`radar-item-${index}`} />
          ))}
        </ul>
      )}
      <div className="mt-4 border-t border-line pt-3">
        <h3 data-testid="radar-synthetic-badge">Ejemplo inventado: así se ve un aviso</h3>
        <ul className="mt-2 grid gap-3">
          <FindingCard finding={report.synthetic_example} testid="radar-synthetic" />
        </ul>
        <p className="mt-2 text-sm text-muted">
          Estos datos no salen de tus documentos.
        </p>
      </div>
    </Card>
  );
}
