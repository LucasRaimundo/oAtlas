"use client";

import { useEffect, useRef, useState } from "react";

import { activeSectionIndex } from "@/lib/entity/toc";

export type NavItem = { id: string; title: string };

// Linha de leitura: logo abaixo da barra superior (64 px) e, no celular, do sumário recolhido.
const READING_LINE = 140;

function useActiveSection(items: NavItem[]): number {
  const [active, setActive] = useState(-1);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const tops = items.map((item) => document.getElementById(item.id)?.getBoundingClientRect().top ?? Infinity);
      const { scrollHeight, clientHeight } = document.documentElement;
      const atBottom = window.scrollY > 0 && window.scrollY >= scrollHeight - clientHeight - 2;
      setActive(activeSectionIndex(tops, { line: READING_LINE, atBottom }));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items]);
  return active;
}

function Items({ items, active, onNavigate }: { items: NavItem[]; active: number; onNavigate?: () => void }) {
  return (
    <ol className="flex flex-col gap-0.5 text-sm">
      {items.map((item, index) => {
        const current = index === active;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={onNavigate}
              aria-current={current ? "location" : undefined}
              className={`flex gap-2.5 border-l-2 py-1.5 pl-3 transition-colors ${
                current
                  ? "border-gold text-gold"
                  : "border-cold-white/10 text-cold-white/70 hover:border-cold-white/40 hover:text-cold-white"
              }`}
            >
              <span className="w-5 flex-none font-serif lining-nums">{index + 1}</span>
              <span>{item.title}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Sumário numerado. `sidebar`: lista fixa ao lado do texto (desktop). `collapsible`: menu recolhível fixo no topo
 * do texto, com a seção atual no rótulo (telas menores).
 */
export function SectionNav({ items, variant }: { items: NavItem[]; variant: "sidebar" | "collapsible" }) {
  const active = useActiveSection(items);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const current = items[active];

  if (variant === "sidebar") {
    return (
      <nav aria-label="Seções" className="sticky top-24">
        <p className="mb-4 text-xs tracking-[0.2em] text-cold-white/60 uppercase">Nesta página</p>
        <Items items={items} active={active} />
      </nav>
    );
  }
  return (
    <details
      ref={detailsRef}
      className="sticky top-[66px] z-10 -mx-4 border-b border-cold-white/10 bg-deep-blue/95 px-4 backdrop-blur sm:-mx-8 sm:px-8 xl:hidden"
    >
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 text-sm">
        <span className="truncate">
          <span className="text-cold-white/60">Nesta página</span>
          {current && <span className="text-gold"> · {current.title}</span>}
        </span>
        <span aria-hidden="true" className="text-cold-white/60">
          ▾
        </span>
      </summary>
      <nav aria-label="Seções" className="max-h-[60vh] overflow-y-auto pb-4">
        <Items
          items={items}
          active={active}
          onNavigate={() => {
            if (detailsRef.current) detailsRef.current.open = false;
          }}
        />
      </nav>
    </details>
  );
}
