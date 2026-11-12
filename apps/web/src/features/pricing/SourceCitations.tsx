// Citation deep-links for price-tab figures (T24). Buttons open the shared
// evidence drawer; every label comes from workspace data, never computed.

import type { Citation } from "../../api/client";
import { CiteButton } from "../../components/ui";
import { citationName, fuenteEs } from "../../lib/citationNames";

interface Props {
  citations: Citation[];
  onSelect: (citation: Citation) => void;
  emptyText?: string;
}

/** «Página N» page tabs, the same control as the requirements and citations tables. */
export function SourceCitations({ citations, onSelect, emptyText }: Props) {
  if (citations.length === 0) {
    return <span className="text-xs text-muted">{emptyText ?? "Sin citas vinculadas"}</span>;
  }
  return (
    <span className="inline-flex flex-wrap gap-2" role="group" aria-label="Citas que respaldan esta cifra">
      {citations.map((c) => (
        <CiteButton
          key={c.id}
          page={c.page_number}
          name={citationName(c.id)}
          onClick={() => onSelect(c)}
          title={`${citationName(c.id)}, ${fuenteEs(c.match_status)}`}
        />
      ))}
    </span>
  );
}
