"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";

const linkClass = "text-sm text-cold-white/70 transition-colors hover:text-gold";

function Label() {
  return (
    <>
      ← Voltar<span className="hidden sm:inline"> ao globo</span>
    </>
  );
}

function GlobeLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={linkClass}>
      {children}
    </Link>
  );
}

/** Volta ao globo com a entidade da página selecionada: o globo mostra onde fica o que se acabou de ler. */
function BackToEntity() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <GlobeLink href={`/?entidade=${encodeURIComponent(slug)}`}>
      <Label />
    </GlobeLink>
  );
}

// O slug só é conhecido na hora do acesso; na casca estática vai o link simples para o globo.
export function BackToGlobe() {
  return (
    <Suspense
      fallback={
        <GlobeLink href="/">
          <Label />
        </GlobeLink>
      }
    >
      <BackToEntity />
    </Suspense>
  );
}
