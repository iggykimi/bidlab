import { useEffect, useRef, useState } from "react";
import type { Workspace } from "../../api/client";
import { TechnicalDetails } from "../../components/TechnicalDetails";
import { CiteButton } from "../../components/ui";
import { citationName, textoEs } from "../../lib/citationNames";
import { formatFechaNormal } from "../../lib/format";
import { isOwnTender } from "../review/ownTender";
import { EvidenceDrawer, type EvidenceTarget } from "./EvidenceDrawer";

interface Props {
  workspace: Workspace;
}

/** Plain document title; the raw display_name stays in Detalles técnicos. */
function tituloDocumento(kind: string): string {
  return kind === "pcap" ? "Pliego de condiciones (PCAP)" : "Documento de la licitación";
}

function lineaDocumento(pages: number): string {
  return pages === 1 ? "1 página." : `${pages} páginas.`;
}

/**
 * Qué páginas hemos leído (BL-V2-07). Cuenta citas y páginas distintas
 * por documento desde el workspace; no inventa cobertura. La tarjeta
 * gemela de Revisar añade lo enviado al modelo cuando hay un trabajo.
 */
function CoverageCard({ workspace }: Props) {
  const lines = workspace.documents.map((doc) => {
    const cites = workspace.citations.filter((c) => c.document_id === doc.id);
    const pages = [...new Set(cites.map((c) => c.page_number))].sort((a, b) => a - b);
    return { doc, cites: cites.length, pages };
  });
  const totalCites = lines.reduce((n, line) => n + line.cites, 0);
  const own = isOwnTender(workspace.tender);
  return (
    <section aria-label="Cobertura de la revisión" data-testid="coverage-card" className="surface">
      <h2>¿Qué páginas hemos leído?</h2>
      {!own && <p className="text-sm">Es un ejemplo preparado a mano.</p>}
      <p className="mt-1 text-sm">
        {totalCites === 0
          ? "Aún no hay citas. Nadie ha revisado el pliego todavía."
          : `${totalCites} ${totalCites === 1 ? "cita" : "citas"} en total.`}
      </p>
      <ul className="mt-2 grid gap-1 text-sm">
        {lines.map(({ doc, cites, pages }) => (
          <li key={doc.id}>
            {doc.display_name}: {cites} {cites === 1 ? "cita" : "citas"} en {pages.length}{" "}
            {pages.length === 1 ? "página" : "páginas"} de {doc.pages_count}.
            {pages.length > 0 && ` Páginas: ${pages.join(", ")}.`}
          </li>
        ))}
      </ul>
      {workspace.documents.length > 0 && (
        <p className="mt-2 text-sm">
          Estas citas no cubren el pliego entero. Antes de presentarte, lee el PDF original y
          comprueba cada requisito.
        </p>
      )}
    </section>
  );
}

export function EvidenceTab({ workspace }: Props) {
  const [evidence, setEvidence] = useState<EvidenceTarget | null>(null);
  // BL-V2-04: the scroll hint shows only when the table truly overflows.
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollWidth > el.clientWidth + 2);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [workspace.citations.length]);

  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      <section aria-label="Dónde lo dice el pliego" className="surface">
        <h2>¿Dónde lo dice el pliego?</h2>
        <p className="text-sm text-muted">
          Cada dato lleva su página. Pulsa la página para leer la frase exacta del pliego.
        </p>
        {overflows && (
          <p className="mt-2 text-sm" data-testid="citations-scroll-hint">
            Desliza la tabla hacia la izquierda para ver todas las columnas.
          </p>
        )}
        <div
          ref={scrollRef}
          className="table-scroll mt-3 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Tabla de citas, desplázate horizontalmente"
        >
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr className="text-left">
                <th scope="col" className="border-b-2 border-ink p-2">
                  Dato
                </th>
                <th scope="col" className="border-b-2 border-ink p-2">
                  Página del pliego
                </th>
                <th scope="col" className="border-b-2 border-ink p-2">
                  Cómo se copió
                </th>
              </tr>
            </thead>
            <tbody>
              {workspace.citations.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-4 text-muted">
                    Aún no hay citas. Añade el pliego en Revisar para que cada cifra tenga su página.
                  </td>
                </tr>
              )}
              {workspace.citations.map((c) => (
                <tr key={c.id}>
                  <td className="max-w-md border-b border-line p-2 align-middle">{citationName(c.id)}</td>
                  <td className="border-b border-line p-2">
                    <CiteButton
                      page={c.page_number}
                      name={citationName(c.id)}
                      onClick={() => setEvidence({ citation: c })}
                    />
                  </td>
                  <td className="border-b border-line p-2 align-middle">{textoEs(c.match_status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">
          «Copiado tal cual» quiere decir que la cita repite el pliego palabra por palabra.
        </p>
        {workspace.tender.deadline_at && (
          <p className="mt-2 text-sm">
            El plazo ({formatFechaNormal(workspace.tender.deadline_at)}) no sale del pliego: sale
            del{" "}
            <a
              href={workspace.tender.source_url}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              anuncio oficial
            </a>
            .
          </p>
        )}
        {workspace.citations.length > 0 && (
          <TechnicalDetails
            className="mt-3"
            items={workspace.citations.map((c) => ({ label: citationName(c.id), value: c.id }))}
          />
        )}
      </section>

      <CoverageCard workspace={workspace} />

      <section aria-label="Documentos" className="surface">
        <h2>Documentos de esta licitación</h2>
        {workspace.documents.length === 0 && (
          <p className="text-sm">
            Aún no hay documentos. Añade el pliego en PDF desde Revisar.
          </p>
        )}
        <ul className="grid gap-3 text-sm">
          {workspace.documents.map((d) => (
            <li key={d.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
              <p className="font-bold">{tituloDocumento(d.kind)}</p>
              <p className="tnum">{lineaDocumento(d.pages_count)} BidLab muestra solo las citas, no el PDF completo.</p>
              {d.source_url && (
                <a
                  href={d.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[48px] items-center font-bold text-primary underline"
                >
                  Ver el documento en la web oficial
                </a>
              )}
              <TechnicalDetails
                className="mt-1"
                items={[
                  { label: "Tipo de documento", value: d.kind },
                  { label: "Derechos", value: d.rights_status },
                  { label: "Lectura", value: d.parse_status },
                  { label: "SHA-256", value: d.sha256 },
                  { label: "Identificador", value: d.id },
                ]}
              />
            </li>
          ))}
        </ul>
      </section>

      {evidence && (
        <EvidenceDrawer
          key={evidence.citation.id}
          workspace={workspace}
          target={evidence}
          onClose={() => setEvidence(null)}
        />
      )}
    </div>
  );
}
