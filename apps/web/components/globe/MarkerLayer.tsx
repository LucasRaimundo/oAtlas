"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import type { GlobeFrame, ScreenPoint } from "@/domain/geography/globe";
import {
  aimBeside,
  boundsOf,
  facingTest,
  groupMarkers,
  isSameCity,
  isTierVisible,
  isUnderSelectedLabel,
  selectionHeight,
  showsLabel,
  type GlobeMarker,
  type MarkerGroup,
  type PlacedMarker,
} from "@/domain/geography/markers";
import type { Entity } from "@/lib/api/entities";
import { entityTypeLabel } from "@/lib/entity/format";

import { useGlobe } from "./GlobeContext";
import { PreviewPanel } from "./PreviewPanel";

// Agrupar a cada quadro seria desperdício: a rotação move a câmera o tempo todo, mas os grupos mudam devagar.
const REGROUP_INTERVAL_MS = 150;
// Área de toque do marcador (44 px, mínimo recomendado); o ponto fica no centro dela.
const HIT_SIZE = 44;
const CLICK_TOLERANCE_PX = 5;
const SELECTION_PARAM = "entidade";
// Campo de visão padrão do Cesium (não alterado no globo), aplicado à maior dimensão da tela.
const FIELD_OF_VIEW = Math.PI / 3;
// Área coberta pela prévia: painel de 420 px + margem de 24 px no desktop; folha de até 60% da altura no celular.
const DESKTOP_MIN_WIDTH = 1024;
const PANEL_COVER_PX = 444;
const SHEET_COVER_RATIO = 0.6;

function coveredByPreview(): { right: number; bottom: number } {
  return window.innerWidth >= DESKTOP_MIN_WIDTH
    ? { right: PANEL_COVER_PX, bottom: 0 }
    : { right: 0, bottom: window.innerHeight * SHEET_COVER_RATIO };
}

type View = { groups: MarkerGroup[]; labelled: Set<string>; signature: string };
/** Para que lado a lista do grupo abre, conforme o espaço até a borda da tela. */
type ListPlacement = { right: boolean; below: boolean };
const LIST_WIDTH = 256;
const LIST_MAX_HEIGHT = 320;

const EMPTY_VIEW: View = { groups: [], labelled: new Set(), signature: "" };

const anchorKey = (group: MarkerGroup) => group.members[0].slug;

// O tipo vem da API, já validado pelo contrato; o domínio o guarda como texto para não depender dela.
const typeLabel = (entityType: string) => entityTypeLabel(entityType as Entity["entity_type"]);

/**
 * Agrupa os marcadores visíveis. O selecionado fica sempre sozinho e com etiqueta: ele é o assunto da tela.
 */
function viewOf(placed: PlacedMarker[], selected: PlacedMarker | null, cameraHeight: number): View {
  const groups = [...(selected ? [{ x: selected.x, y: selected.y, members: [selected.marker] }] : []), ...groupMarkers(placed)];
  const hasLabel = (group: MarkerGroup) => {
    if (selected && group.members[0] === selected.marker) return true;
    if (selected && isUnderSelectedLabel(selected, group)) return false;
    return group.members.length > 1 || showsLabel(group.members[0].tier, cameraHeight);
  };
  const labelled = new Set(groups.filter(hasLabel).map(anchorKey));
  // Só renderiza de novo quando a composição muda; a posição vai direto para o DOM a cada quadro.
  const signature = groups
    .map((g) => `${g.members.map((m) => m.slug).join("+")}${labelled.has(anchorKey(g)) ? "*" : ""}`)
    .join("|");
  return { groups, labelled, signature };
}

function groupName(group: MarkerGroup): string {
  const names = group.members.map((m) => m.name);
  return `${names.length} entidades: ${names.join(", ")}`;
}

function shortNames(group: MarkerGroup): string {
  const names = group.members.map((m) => m.name);
  return names.length > 3 ? `${names.slice(0, 3).join(" · ")} +${names.length - 3}` : names.join(" · ");
}

function SingleMarker({ marker, labelled, selected }: { marker: GlobeMarker; labelled: boolean; selected: boolean }) {
  const isMain = marker.tier !== "secundario";
  const isGold = isMain || selected;
  return (
    <>
      <span className="relative flex size-11 flex-none items-center justify-center">
        {selected && (
          <span className="absolute size-20 rounded-full border border-gold/45">
            <span className="absolute inset-5 rounded-full bg-gold/20" />
          </span>
        )}
        {marker.tier === "especial" && !selected && <span className="absolute size-7 rounded-full border border-gold/60" />}
        <span
          className={
            selected
              ? "relative size-4 rounded-full bg-gold"
              : isMain
                ? "size-3.5 rounded-full bg-gold shadow-[0_0_0_5px_rgb(197_161_91/0.25)]"
                : "size-3 rounded-full bg-cold-white shadow-[0_0_0_4px_rgb(220_229_239/0.2)]"
          }
        />
      </span>
      {labelled && (
        <span
          className={`rounded-[3px] px-3 py-1.5 text-left whitespace-nowrap ${
            isGold ? "border border-gold/40 bg-deep-blue/90" : "bg-space-black/70"
          }`}
        >
          <span className={`block leading-tight ${isGold ? "font-serif text-xl" : "text-[13px]"}`}>{marker.name}</span>
          {isGold && (
            <span className="block text-[11px] tracking-[0.15em] text-gold uppercase">{typeLabel(marker.entityType)}</span>
          )}
        </span>
      )}
    </>
  );
}

function GroupMarker({ group, labelled }: { group: MarkerGroup; labelled: boolean }) {
  return (
    <>
      <span className="flex size-11 flex-none items-center justify-center rounded-full border-[1.5px] border-gold bg-deep-blue/85 text-[15px] font-semibold text-gold">
        {group.members.length}
      </span>
      {labelled && (
        <span className="rounded-[3px] bg-space-black/70 px-2.5 py-1 text-[13px] whitespace-nowrap">{shortNames(group)}</span>
      )}
    </>
  );
}

/** Lista de um grupo na mesma cidade: aproximar não separa os membros, então a pessoa escolhe aqui. */
function GroupList({
  group,
  placement,
  onChoose,
  onClose,
}: {
  group: MarkerGroup;
  placement: ListPlacement;
  onChoose: (marker: GlobeMarker) => void;
  onClose: () => void;
}) {
  const firstRef = useRef<HTMLButtonElement>(null);
  // Sem rolar: o foco num item perto da borda rolaria a camada inteira e descolaria os marcadores do mapa.
  useEffect(() => firstRef.current?.focus({ preventScroll: true }), []);
  const titleId = `lista-${anchorKey(group)}`;
  return (
    <div
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
      className={`pointer-events-auto absolute w-64 rounded border ${placement.below ? "top-12" : "bottom-12"} ${
        placement.right ? "left-0" : "right-0"
      } border-cold-white/15 bg-deep-blue/95 p-2 shadow-[0_16px_48px_rgb(0_0_0/0.5)] backdrop-blur`}
    >
      <p id={titleId} className="px-2 pt-1 pb-2 text-xs tracking-[0.2em] text-gold uppercase">
        {group.members.length} entidades aqui
      </p>
      <ul>
        {group.members.map((marker, index) => (
          <li key={marker.slug}>
            <button
              ref={index === 0 ? firstRef : undefined}
              type="button"
              onClick={() => onChoose(marker)}
              className="flex min-h-11 w-full flex-col justify-center rounded px-2 text-left hover:bg-cold-white/5 focus-visible:outline-2 focus-visible:outline-gold"
            >
              <span className="font-serif text-lg leading-tight">{marker.name}</span>
              <span className="text-[11px] tracking-[0.15em] text-cold-white/60 uppercase">{typeLabel(marker.entityType)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Marcadores das entidades sobre o globo: botões HTML posicionados a cada quadro (plano da exploração, §1.3). */
export function MarkerLayer({ markers }: { markers: GlobeMarker[] }) {
  const globe = useGlobe();
  const [view, setView] = useState<View>(EMPTY_VIEW);
  // A seleção mora no endereço (`/?entidade=slug`): o voltar do navegador, um link compartilhado e a volta de
  // uma página passam pelo mesmo caminho. Slug sem marcador (inexistente ou sem lugar) é ignorado.
  const selectedSlug = useSearchParams().get(SELECTION_PARAM);
  const selected = markers.find((marker) => marker.slug === selectedSlug) ?? null;
  // Se fomos nós que empilhamos a entrada com a seleção, fechar volta no histórico em vez de empilhar outra.
  const pushedSelection = useRef(false);
  // Entidade para onde a câmera já voou, para não repetir o voo a cada renderização.
  const flownTo = useRef<string | null>(null);

  const close = () => {
    if (pushedSelection.current) {
      pushedSelection.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", "/");
    }
  };
  const [hasExplored, setHasExplored] = useState(false);
  const [openList, setOpenList] = useState<{ key: string; placement: ListPlacement } | null>(null);
  const elements = useRef(new Map<string, HTMLElement>());
  const groupButtons = useRef(new Map<string, HTMLButtonElement>());
  const cameraHeight = useRef(Number.POSITIVE_INFINITY);
  // Último estado escrito em cada elemento (posição e visibilidade), para não repetir escritas no DOM.
  const lastWritten = useRef(new Map<string, { x: number; y: number; visible: boolean }>());

  // Teste de lado visível preparado uma vez por marcador: a cada quadro sobra um produto escalar.
  const facing = useMemo(() => new Map(markers.map((m) => [m.slug, facingTest(m.longitude, m.latitude)])), [markers]);

  useEffect(() => {
    if (!globe) return;
    let lastGroupedAt = Number.NEGATIVE_INFINITY;
    let signature = "";
    let anchors: MarkerGroup[] = [];
    const written = lastWritten.current;

    const positionOf = (marker: GlobeMarker, frame: GlobeFrame): ScreenPoint | null =>
      facing.get(marker.slug)?.(frame.camera) ? frame.project(marker.longitude, marker.latitude) : null;

    const onFrame = (frame: GlobeFrame) => {
      cameraHeight.current = frame.cameraHeight;
      // Projeções já feitas neste quadro pelo agrupamento, reaproveitadas no posicionamento.
      const projected = new Map<string, ScreenPoint | null>();
      const now = performance.now();
      if (now - lastGroupedAt >= REGROUP_INTERVAL_MS) {
        lastGroupedAt = now;
        let placedSelected: PlacedMarker | null = null;
        const placed: PlacedMarker[] = [];
        for (const marker of markers) {
          const isSelected = marker.slug === selected?.slug;
          if (!isSelected && !isTierVisible(marker.tier, frame.cameraHeight)) continue;
          const point = positionOf(marker, frame);
          projected.set(marker.slug, point);
          if (!point) continue;
          if (isSelected) placedSelected = { marker, ...point };
          else placed.push({ marker, ...point });
        }
        const next = viewOf(placed, placedSelected, frame.cameraHeight);
        anchors = next.groups;
        if (next.signature !== signature) {
          signature = next.signature;
          setView(next);
        }
      }
      // Entre um agrupamento e outro, cada grupo acompanha a posição atual do seu marcador âncora. O DOM só é
      // tocado quando a visibilidade muda ou o ponto anda mais de meio pixel.
      for (const group of anchors) {
        const anchor = group.members[0];
        const element = elements.current.get(anchor.slug);
        if (!element) continue;
        const cached = projected.get(anchor.slug);
        const point = cached === undefined ? positionOf(anchor, frame) : cached;
        const last = written.get(anchor.slug);
        if (!point) {
          if (last?.visible !== false) {
            element.style.visibility = "hidden";
            written.set(anchor.slug, { x: last?.x ?? Number.NaN, y: last?.y ?? Number.NaN, visible: false });
          }
          continue;
        }
        const moved = !last || Math.abs(last.x - point.x) > 0.5 || Math.abs(last.y - point.y) > 0.5;
        if (last?.visible !== true) element.style.visibility = "visible";
        if (moved) {
          element.style.transform = `translate3d(${point.x - HIT_SIZE / 2}px, ${point.y - HIT_SIZE / 2}px, 0)`;
        }
        if (moved || last?.visible !== true) {
          written.set(anchor.slug, moved ? { ...point, visible: true } : { x: last.x, y: last.y, visible: true });
        }
      }
    };
    return globe.onFrame(onFrame);
  }, [globe, markers, selected, facing]);

  // Ao fechar a prévia (botão, Esc ou clique no globo), o foco volta ao marcador que estava selecionado.
  const previouslySelected = useRef<GlobeMarker | null>(null);
  useEffect(() => {
    const previous = previouslySelected.current;
    previouslySelected.current = selected;
    if (previous && !selected) {
      elements.current.get(previous.slug)?.querySelector("button")?.focus({ preventScroll: true });
    }
  }, [selected]);

  // Com uma entidade selecionada ou a lista de um grupo aberta, o globo para de girar: o que a pessoa está olhando
  // não pode sair da tela, nem o grupo se refazer com outros membros enquanto ela escolhe.
  const isHoldingRotation = selected !== null || openList !== null;
  useEffect(() => {
    globe?.holdRotation(isHoldingRotation);
  }, [globe, isHoldingRotation]);

  // Desfaz a seleção com Esc ou com um clique no globo fora dos marcadores. Arrastar para girar não conta.
  useEffect(() => {
    if (!selected) return;
    let pressedAt: { x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      pressedAt = event.target instanceof HTMLCanvasElement ? { x: event.clientX, y: event.clientY } : null;
    };
    const onPointerUp = (event: PointerEvent) => {
      if (pressedAt && Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) < CLICK_TOLERANCE_PX) {
        close();
      }
      pressedAt = null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [selected]);

  // Voa até a entidade escolhida, venha a escolha de um clique, de um link ou do histórico.
  useEffect(() => {
    if (!selected) {
      flownTo.current = null;
      pushedSelection.current = false;
      return;
    }
    if (!globe || flownTo.current === selected.slug) return;
    flownTo.current = selected.slug;
    const height = selectionHeight(globe.getCamera().height);
    const view = { height, width: window.innerWidth, screenHeight: window.innerHeight, fieldOfView: FIELD_OF_VIEW };
    globe.flyTo({ ...aimBeside(selected, view, coveredByPreview()), height });
  }, [globe, selected]);

  if (!globe) return null;

  const select = (marker: GlobeMarker) => {
    setOpenList(null);
    setHasExplored(true);
    const url = `/?${SELECTION_PARAM}=${encodeURIComponent(marker.slug)}`;
    // Trocar de uma entidade para outra substitui a entrada: fechar a prévia sempre volta ao globo sem seleção.
    if (selected) {
      window.history.replaceState(null, "", url);
    } else {
      window.history.pushState(null, "", url);
      pushedSelection.current = true;
    }
  };

  const openGroup = (group: MarkerGroup) => {
    if (!isSameCity(group.members)) {
      globe.flyToBounds(boundsOf(group.members));
      return;
    }
    const key = anchorKey(group);
    const box = elements.current.get(key)?.getBoundingClientRect();
    const layer = elements.current.get(key)?.offsetParent?.getBoundingClientRect();
    const placement = {
      right: !box || !layer || box.left + LIST_WIDTH < layer.right,
      below: !box || !layer || box.top + HIT_SIZE + LIST_MAX_HEIGHT < layer.bottom,
    };
    setOpenList((current) => (current?.key === key ? null : { key, placement }));
  };

  const closeList = (group: MarkerGroup) => {
    setOpenList(null);
    groupButtons.current.get(anchorKey(group))?.focus({ preventScroll: true });
  };

  return (
    // `clip`, não `hidden`: uma camada com overflow hidden ainda pode ser rolada por código (foco), o que
    // descolaria os marcadores do mapa.
    <div className="pointer-events-none absolute inset-0 overflow-clip">
      {view.groups.map((group) => {
        const key = anchorKey(group);
        const isGroup = group.members.length > 1;
        const single = group.members[0];
        const isSelected = !isGroup && single.slug === selected?.slug;
        const isDimmed = selected !== null && !isSelected;
        return (
          <div
            key={key}
            ref={(element) => {
              // Elemento novo começa escondido (style abaixo): esquece o que foi escrito no anterior.
              lastWritten.current.delete(key);
              if (element) elements.current.set(key, element);
              else elements.current.delete(key);
            }}
            // Escondido até o primeiro quadro posicioná-lo; o transform é escrito direto no DOM.
            style={{ visibility: "hidden" }}
            className={`absolute top-0 left-0 will-change-transform ${isSelected ? "z-10" : ""} ${
              openList?.key === key ? "z-20" : ""
            }`}
          >
            <button
              type="button"
              ref={(element) => {
                if (element && isGroup) groupButtons.current.set(key, element);
                else groupButtons.current.delete(key);
              }}
              onClick={() => (isGroup ? openGroup(group) : select(single))}
              aria-label={isGroup ? groupName(group) : `${single.name}, ${typeLabel(single.entityType).toLowerCase()}`}
              aria-pressed={isGroup ? undefined : isSelected}
              aria-expanded={isGroup && isSameCity(group.members) ? openList?.key === key : undefined}
              className={`pointer-events-auto flex items-center gap-2.5 text-cold-white transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                isDimmed ? "opacity-50" : ""
              }`}
            >
              {isGroup ? (
                <GroupMarker group={group} labelled={view.labelled.has(key)} />
              ) : (
                <SingleMarker marker={single} labelled={view.labelled.has(key)} selected={isSelected} />
              )}
            </button>
            {openList?.key === key && (
              <GroupList
                group={group}
                placement={openList.placement}
                onChoose={select}
                onClose={() => closeList(group)}
              />
            )}
          </div>
        );
      })}
      {selected && <PreviewPanel key={selected.slug} marker={selected} onClose={close} />}
      {!hasExplored && !selected && view.groups.length > 0 && (
        <p className="absolute bottom-8 left-1/2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full border border-cold-white/12 bg-deep-blue/85 px-4.5 py-2.5 text-center text-[13px] text-cold-white/85">
          Toque num marcador para explorar · números agrupam entidades no mesmo lugar
        </p>
      )}
    </div>
  );
}
