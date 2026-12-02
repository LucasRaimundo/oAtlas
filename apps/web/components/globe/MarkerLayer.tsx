"use client";

import { useEffect, useRef, useState } from "react";

import type { GlobeFrame } from "@/domain/geography/globe";
import {
  groupMarkers,
  isFacingCamera,
  isTierVisible,
  showsLabel,
  type GlobeMarker,
  type MarkerGroup,
  type PlacedMarker,
} from "@/domain/geography/markers";
import type { Entity } from "@/lib/api/entities";
import { entityTypeLabel } from "@/lib/entity/format";

import { useGlobe } from "./GlobeContext";

// Agrupar a cada quadro seria desperdício: a rotação move a câmera o tempo todo, mas os grupos mudam devagar.
const REGROUP_INTERVAL_MS = 150;
// Área de toque do marcador (44 px, mínimo recomendado); o ponto fica no centro dela.
const HIT_SIZE = 44;

type View = { groups: MarkerGroup[]; labelled: Set<string>; signature: string };

const EMPTY_VIEW: View = { groups: [], labelled: new Set(), signature: "" };

function viewOf(placed: PlacedMarker[], cameraHeight: number): View {
  const groups = groupMarkers(placed);
  const labelled = new Set(
    groups.filter((g) => g.members.length === 1 && showsLabel(g.members[0].tier, cameraHeight)).map(anchorKey),
  );
  // Só renderiza de novo quando a composição muda; a posição vai direto para o DOM a cada quadro.
  const signature = groups.map((g) => `${g.members.map((m) => m.slug).join("+")}${labelled.has(anchorKey(g)) ? "*" : ""}`).join("|");
  return { groups, labelled, signature };
}

const anchorKey = (group: MarkerGroup) => group.members[0].slug;

// O tipo vem da API, já validado pelo contrato; o domínio o guarda como texto para não depender dela.
const typeLabel = (entityType: string) => entityTypeLabel(entityType as Entity["entity_type"]);

function groupName(group: MarkerGroup): string {
  const names = group.members.map((m) => m.name);
  return `${names.length} entidades: ${names.join(", ")}`;
}

function shortNames(group: MarkerGroup): string {
  const names = group.members.map((m) => m.name);
  return names.length > 3 ? `${names.slice(0, 3).join(" · ")} +${names.length - 3}` : names.join(" · ");
}

function SingleMarker({ marker, labelled }: { marker: GlobeMarker; labelled: boolean }) {
  const isMain = marker.tier !== "secundario";
  return (
    <>
      <span className="flex size-11 flex-none items-center justify-center">
        {marker.tier === "especial" && <span className="absolute size-7 rounded-full border border-gold/60" />}
        <span
          className={
            isMain
              ? "size-3.5 rounded-full bg-gold shadow-[0_0_0_5px_rgb(197_161_91/0.25)]"
              : "size-3 rounded-full bg-cold-white shadow-[0_0_0_4px_rgb(220_229_239/0.2)]"
          }
        />
      </span>
      {labelled && (
        <span
          className={`rounded-[3px] px-3 py-1.5 text-left whitespace-nowrap ${
            isMain ? "border border-gold/40 bg-deep-blue/90" : "bg-space-black/70"
          }`}
        >
          <span className={`block leading-tight ${isMain ? "font-serif text-xl" : "text-[13px]"}`}>{marker.name}</span>
          {isMain && (
            <span className="block text-[11px] tracking-[0.15em] text-gold uppercase">
              {typeLabel(marker.entityType)}
            </span>
          )}
        </span>
      )}
    </>
  );
}

function GroupMarker({ group }: { group: MarkerGroup }) {
  return (
    <>
      <span className="flex size-11 flex-none items-center justify-center rounded-full border-[1.5px] border-gold bg-deep-blue/85 text-[15px] font-semibold text-gold">
        {group.members.length}
      </span>
      <span className="rounded-[3px] bg-space-black/70 px-2.5 py-1 text-[13px] whitespace-nowrap">{shortNames(group)}</span>
    </>
  );
}

/** Marcadores das entidades sobre o globo: botões HTML posicionados a cada quadro (plano da exploração, §1.3). */
export function MarkerLayer({ markers }: { markers: GlobeMarker[] }) {
  const globe = useGlobe();
  const [view, setView] = useState<View>(EMPTY_VIEW);
  const elements = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    if (!globe) return;
    let lastGroupedAt = Number.NEGATIVE_INFINITY;
    let signature = "";
    let anchors: MarkerGroup[] = [];

    const onFrame = (frame: GlobeFrame) => {
      const now = performance.now();
      if (now - lastGroupedAt >= REGROUP_INTERVAL_MS) {
        lastGroupedAt = now;
        const placed: PlacedMarker[] = [];
        for (const marker of markers) {
          if (!isTierVisible(marker.tier, frame.cameraHeight)) continue;
          if (!isFacingCamera(marker.longitude, marker.latitude, frame.camera)) continue;
          const point = frame.project(marker.longitude, marker.latitude);
          if (point) placed.push({ marker, ...point });
        }
        const next = viewOf(placed, frame.cameraHeight);
        anchors = next.groups;
        if (next.signature !== signature) {
          signature = next.signature;
          setView(next);
        }
      }
      // Entre um agrupamento e outro, cada grupo acompanha a posição atual do seu marcador âncora.
      for (const group of anchors) {
        const anchor = group.members[0];
        const element = elements.current.get(anchor.slug);
        if (!element) continue;
        const point = isFacingCamera(anchor.longitude, anchor.latitude, frame.camera)
          ? frame.project(anchor.longitude, anchor.latitude)
          : null;
        if (!point) {
          element.style.visibility = "hidden";
          continue;
        }
        element.style.visibility = "visible";
        element.style.transform = `translate3d(${point.x - HIT_SIZE / 2}px, ${point.y - HIT_SIZE / 2}px, 0)`;
      }
    };
    return globe.onFrame(onFrame);
  }, [globe, markers]);

  if (!globe) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {view.groups.map((group) => {
        const key = anchorKey(group);
        const isGroup = group.members.length > 1;
        const single = group.members[0];
        return (
          <button
            key={key}
            type="button"
            ref={(element) => {
              if (element) elements.current.set(key, element);
              else elements.current.delete(key);
            }}
            aria-label={isGroup ? groupName(group) : `${single.name}, ${typeLabel(single.entityType).toLowerCase()}`}
            // Escondido até o primeiro quadro posicioná-lo; o transform é escrito direto no DOM.
            style={{ visibility: "hidden" }}
            className="pointer-events-auto absolute top-0 left-0 flex items-center gap-2.5 text-cold-white will-change-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {isGroup ? <GroupMarker group={group} /> : <SingleMarker marker={single} labelled={view.labelled.has(key)} />}
          </button>
        );
      })}
    </div>
  );
}
