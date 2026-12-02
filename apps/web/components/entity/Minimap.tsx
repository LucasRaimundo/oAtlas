import { minimapTiles, TILE_SIZE } from "@/lib/entity/minimap";

type MinimapProps = {
  coordinates: [number, number];
  label: string;
  /** Altura da caixa em px; a largura acompanha o espaço disponível, até `maxWidth`. */
  height: number;
  maxWidth: number;
  /** Ampliação dos blocos: 1 mostra cerca de 60° numa caixa de 340 px; 2 aproxima a região. */
  scale?: number;
  className?: string;
};

/** Mapa estático da região com o ponto em dourado. Sem JavaScript: blocos posicionados a partir do centro. */
export function Minimap({ coordinates, label, height, maxWidth, scale = 1, className = "" }: MinimapProps) {
  const tiles = minimapTiles(coordinates, { width: maxWidth, height, scale });
  const size = TILE_SIZE * scale;
  return (
    <div
      role="img"
      aria-label={label}
      style={{ height }}
      className={`relative overflow-hidden bg-space-black ${className}`}
    >
      {tiles.map((tile) => (
        // Blocos de 256 px já prontos; next/image os reprocessaria sem ganho.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${tile.src}@${tile.left}`}
          src={tile.src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="absolute max-w-none opacity-80 saturate-[.85]"
          style={{ left: `calc(50% + ${tile.left}px)`, top: `calc(50% + ${tile.top}px)`, width: size, height: size }}
        />
      ))}
      {/* Escurece as bordas para o mapa assentar no fundo azul da página. */}
      <div aria-hidden="true" className="absolute inset-0 shadow-[inset_0_0_48px_24px_var(--color-space-black)]" />
      <div aria-hidden="true" className="absolute top-1/2 left-1/2 size-8 -translate-1/2 rounded-full bg-gold/20" />
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 size-2.5 -translate-1/2 rounded-full bg-gold ring-2 ring-space-black"
      />
    </div>
  );
}
