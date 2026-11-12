// Shared top bar: the mock shell, exact markup (brand + portfolio link +
// font toggle + secondary link). No h1 here (pages own the single h1).
// Links point only at real routes; there is no help page to invent.

import { useState } from "react";
import { Link, useLocation } from "react-router-dom";

export function TopBar() {
  const { pathname } = useLocation();
  const [large, setLarge] = useState(
    () => document.documentElement.classList.contains("font-large")
  );

  function toggleFont() {
    const next = !large;
    setLarge(next);
    document.documentElement.classList.toggle("font-large", next);
  }

  return (
    <>
      <a className="skip" href="#main">
        Saltar al contenido
      </a>
      <header className="top">
        <Link to="/" className="brand">
          <span className="mark" aria-hidden="true">B</span>
          <span className="brand-name" translate="no">BidLab</span>
        </Link>
        <Link to="/" className="quiet" aria-current={pathname === "/" ? "page" : undefined}>
          Tus licitaciones
        </Link>
        <Link
          to="/nueva-licitacion"
          className="quiet secondary"
          aria-current={pathname === "/nueva-licitacion" ? "page" : undefined}
        >
          Nueva licitación
        </Link>
        <span className="grow" aria-hidden="true" />
        <button
          type="button"
          id="font"
          aria-pressed={large}
          title="Agranda todo el texto de BidLab"
          onClick={toggleFont}
        >
          <span aria-hidden="true" className="font-glyph">Aa</span> Letra grande
        </button>
      </header>
      {/* Trust statement first, in plain words: an older user's first
       * question about an AI tool is "where do my papers go?". Inside a
       * tender the answer is already given; the header there stays short. */}
      {!pathname.startsWith("/tenders/") && (
        <div className="disclosure">
          Todo se guarda en tu ordenador. La IA de Meta solo lee un pliego si tú lo autorizas.
        </div>
      )}
    </>
  );
}
