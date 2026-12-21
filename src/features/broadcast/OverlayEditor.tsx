import { Check, ImageUp, RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { sportPhoto } from '../../components/ui/photos.ts';
import { OverlayScoreboard } from '../live/OverlayScoreboard.tsx';
import {
  DEFAULT_OVERLAY,
  OVERLAY_THEMES,
  type OverlayBackground,
  type OverlayCorner,
  type OverlayDesign,
  type OverlayFont,
  type OverlayMargin,
  type OverlayShape,
  type OverlaySize,
} from '../live/overlayDesign.ts';
import { logoColours, logoPairs } from './logoColours.ts';
import { overlayDemo } from './overlayDemo.ts';

/** The editor's parts, one at a time (the options don't fit in one column on a phone). */
type Part = 'place' | 'colours' | 'style' | 'content';

const PARTS: { value: Part; label: string }[] = [
  { value: 'place', label: 'Lugar' },
  { value: 'colours', label: 'Colores' },
  { value: 'style', label: 'Estilo' },
  { value: 'content', label: 'Contenido' },
];

const CORNERS: { value: OverlayCorner; label: string; place: string }[] = [
  { value: 'top-left', label: 'Arriba a la izquierda', place: 'top-1 left-1' },
  { value: 'top-right', label: 'Arriba a la derecha', place: 'top-1 right-1' },
  { value: 'bottom-left', label: 'Abajo a la izquierda', place: 'bottom-1 left-1' },
  { value: 'bottom-right', label: 'Abajo a la derecha', place: 'bottom-1 right-1' },
];

const SIZES: { value: OverlaySize; label: string }[] = [
  { value: 'small', label: 'Pequeño' },
  { value: 'medium', label: 'Mediano' },
  { value: 'large', label: 'Grande' },
];

const MARGINS: { value: OverlayMargin; label: string }[] = [
  { value: 'small', label: 'Pegado' },
  { value: 'medium', label: 'Normal' },
  { value: 'large', label: 'Amplio' },
];

const BACKGROUNDS: { value: OverlayBackground; label: string }[] = [
  { value: 'solid', label: 'Sólido' },
  { value: 'translucent', label: 'Translúcido' },
];

const SHAPES: { value: OverlayShape; label: string }[] = [
  { value: 'rounded', label: 'Redondeadas' },
  { value: 'square', label: 'Rectas' },
];

const FONTS: { value: OverlayFont; label: string }[] = [
  { value: 'sans', label: 'Normal' },
  { value: 'condensed', label: 'Condensada' },
];

type Toggle =
  | 'showMoment'
  | 'showDelegations'
  | 'showCards'
  | 'showSetScores'
  | 'showServe'
  | 'uppercase'
  | 'showAccentBar';

const CONTENT: { key: Toggle; label: string; hint: string }[] = [
  {
    key: 'showMoment',
    label: 'Pestaña de estado',
    hint: 'Punto de set, punto de partido, final o la fase.',
  },
  { key: 'showServe', label: 'Quién saca', hint: 'Una pelota antes del nombre.' },
  { key: 'showDelegations', label: 'Delegación', hint: 'Junto al nombre de cada lado.' },
  { key: 'showCards', label: 'Tarjetas', hint: 'En la fila y el aviso cuando se saca una.' },
  { key: 'showSetScores', label: 'Sets al terminar', hint: 'El marcador de cada set, al final.' },
];

const STYLE_TOGGLES: { key: Toggle; label: string; hint: string }[] = [
  { key: 'uppercase', label: 'Nombres en mayúsculas', hint: 'JUAN PÉREZ en vez de Juan Pérez.' },
  {
    key: 'showAccentBar',
    label: 'Barra de color',
    hint: 'Una franja del color de los detalles en el borde.',
  },
];

const same = (a: OverlayDesign, b: OverlayDesign) => JSON.stringify(a) === JSON.stringify(b);

/**
 * «Diseño del overlay»: where the scoreboard sits on the video (corner, size, margin), its
 * colours (ready-made, from a logo, or by hand; solid or see-through), its style (corners,
 * letters, capitals, the accent bar) and what it shows, with a live preview over a photo (a
 * match being played, or finished). Saved for every table of the tournament; the overlays open
 * in OBS change at once.
 */
export function OverlayEditor({
  open,
  design,
  sport,
  onClose,
  onSave,
}: {
  open: boolean;
  /** The design saved now. */
  design: OverlayDesign;
  sport: string;
  onClose: () => void;
  onSave: (design: OverlayDesign) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(design);
  const [part, setPart] = useState<Part>('place');
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  // Each time it opens, it starts from the design saved.
  const [openedWith, setOpenedWith] = useState<OverlayDesign | null>(null);
  if (open && openedWith === null) {
    setOpenedWith(design);
    setDraft(design);
  } else if (!open && openedWith !== null) {
    setOpenedWith(null);
  }

  const set = <K extends keyof OverlayDesign>(key: K, value: OverlayDesign[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };
  const setColours = (base: string, accent: string) => {
    setDraft((current) => ({ ...current, base, accent }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Diseño del overlay"
      description="Para todas las mesas del torneo. El overlay que ya está en OBS cambia solo al guardar."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <Preview design={draft} finished={finished} sport={sport} />
          <Segmented
            label="Partido de ejemplo"
            options={[
              { value: false, label: 'En juego' },
              { value: true, label: 'Terminado' },
            ]}
            value={finished}
            onChange={setFinished}
            className="self-start"
          />
        </div>

        <div className="flex flex-col gap-5">
          <Segmented
            label="Parte del diseño"
            options={PARTS}
            value={part}
            onChange={setPart}
            className="w-full"
            wide
          />

          {part === 'place' && (
            <>
              <Group title="Posición">
                <div className="grid grid-cols-2 gap-2">
                  {CORNERS.map((corner) => (
                    <button
                      key={corner.value}
                      type="button"
                      aria-pressed={draft.corner === corner.value}
                      onClick={() => {
                        set('corner', corner.value);
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                        draft.corner === corner.value
                          ? 'border-primary-400 bg-primary-500/15 text-white'
                          : 'border-white/10 text-neutral-300 hover:border-white/30'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="relative aspect-video w-10 shrink-0 rounded-sm bg-neutral-800 ring-1 ring-white/15"
                      >
                        <span
                          className={`absolute h-1.5 w-4 rounded-[1px] bg-primary-300 ${corner.place}`}
                        />
                      </span>
                      {corner.label}
                    </button>
                  ))}
                </div>
              </Group>
              <Group title="Tamaño">
                <Segmented
                  label="Tamaño"
                  options={SIZES}
                  value={draft.size}
                  onChange={(value) => {
                    set('size', value);
                  }}
                  wide
                />
              </Group>
              <Group title="Distancia al borde del video">
                <Segmented
                  label="Distancia al borde"
                  options={MARGINS}
                  value={draft.margin}
                  onChange={(value) => {
                    set('margin', value);
                  }}
                  wide
                />
              </Group>
            </>
          )}

          {part === 'colours' && (
            <>
              <Group title="Combinaciones">
                <div className="flex flex-wrap gap-2">
                  {OVERLAY_THEMES.map((theme) => (
                    <Swatch
                      key={theme.name}
                      name={theme.name}
                      base={theme.base}
                      accent={theme.accent}
                      chosen={draft.base === theme.base && draft.accent === theme.accent}
                      onChoose={() => {
                        setColours(theme.base, theme.accent);
                      }}
                    />
                  ))}
                </div>
              </Group>
              <LogoColours
                draft={draft}
                onChoose={(base, accent) => {
                  setColours(base, accent);
                }}
              />
              <Group title="A mano">
                <div className="grid grid-cols-2 gap-2">
                  <ColourField
                    label="Filas"
                    value={draft.base}
                    onChange={(value) => {
                      set('base', value);
                    }}
                  />
                  <ColourField
                    label="Detalles"
                    value={draft.accent}
                    onChange={(value) => {
                      set('accent', value);
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setColours(draft.accent, draft.base);
                  }}
                  className="mt-2 text-xs font-medium text-primary-300 hover:underline"
                >
                  Intercambiar los dos colores
                </button>
              </Group>
              <Group title="Fondo de las filas">
                <Segmented
                  label="Fondo de las filas"
                  options={BACKGROUNDS}
                  value={draft.background}
                  onChange={(value) => {
                    set('background', value);
                  }}
                  wide
                />
                <p className="mt-1.5 text-xs text-neutral-500">
                  Translúcido deja ver un poco el video detrás de los nombres.
                </p>
              </Group>
            </>
          )}

          {part === 'style' && (
            <>
              <Group title="Esquinas">
                <Segmented
                  label="Esquinas"
                  options={SHAPES}
                  value={draft.shape}
                  onChange={(value) => {
                    set('shape', value);
                  }}
                  wide
                />
              </Group>
              <Group title="Letra de los nombres">
                <Segmented
                  label="Letra de los nombres"
                  options={FONTS}
                  value={draft.nameFont}
                  onChange={(value) => {
                    set('nameFont', value);
                  }}
                  wide
                />
              </Group>
              <Group title="Detalles">
                <Toggles items={STYLE_TOGGLES} draft={draft} onChange={set} />
              </Group>
            </>
          )}

          {part === 'content' && (
            <Group title="Qué se muestra">
              <Toggles items={CONTENT} draft={draft} onChange={set} />
            </Group>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
        <Button
          variant="ghost"
          disabled={same(draft, DEFAULT_OVERLAY)}
          onClick={() => {
            setDraft(DEFAULT_OVERLAY);
          }}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Volver al de siempre
        </Button>
        <span className="flex-1" />
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={saving || same(draft, design)}
          onClick={() => {
            setSaving(true);
            void onSave(draft).then((saved) => {
              setSaving(false);
              if (saved) onClose();
            });
          }}
        >
          <Check className="size-4" aria-hidden="true" />
          Guardar diseño
        </Button>
      </div>
    </Modal>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 font-display text-sm font-semibold text-white">{title}</legend>
      {children}
    </fieldset>
  );
}

/** A row of choices, one pressed (`wide`: they share the width equally). */
function Segmented<T extends string | boolean>({
  label,
  options,
  value,
  onChange,
  className = '',
  wide = false,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  wide?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      style={
        wide
          ? { gridTemplateColumns: `repeat(${String(options.length)}, minmax(0, 1fr))` }
          : undefined
      }
      className={`${wide ? 'grid' : 'flex'} gap-1 rounded-xl border border-white/10 p-1 ${className}`}
    >
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => {
            onChange(option.value);
          }}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            value === option.value ? 'bg-white/15 text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Toggles({
  items,
  draft,
  onChange,
}: {
  items: { key: Toggle; label: string; hint: string }[];
  draft: OverlayDesign;
  onChange: (key: Toggle, value: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((item) => (
        <label key={item.key} className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={draft[item.key]}
            onChange={(event) => {
              onChange(item.key, event.target.checked);
            }}
            className="mt-0.5 size-4 shrink-0 accent-primary-500"
          />
          <span className="text-sm text-neutral-200">
            {item.label}
            <span className="block text-xs text-neutral-500">{item.hint}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/** A colour pair to choose: the rows' colour on the left, the accent on the right. */
function Swatch({
  name,
  base,
  accent,
  chosen,
  onChoose,
}: {
  name: string;
  base: string;
  accent: string;
  chosen: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      title={name}
      aria-label={name}
      aria-pressed={chosen}
      onClick={onChoose}
      className={`relative flex size-9 overflow-hidden rounded-full ring-2 transition-shadow ${
        chosen ? 'ring-white' : 'ring-white/15 hover:ring-white/40'
      }`}
    >
      <span className="h-full w-1/2" style={{ background: base }} />
      <span className="h-full w-1/2" style={{ background: accent }} />
      {chosen && (
        <Check
          className="absolute inset-0 m-auto size-4 text-white drop-shadow"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

/**
 * Colours from a logo: the image chosen is read in the browser (never uploaded), its main
 * colours shown, and the pairs they make offered as combinations.
 */
function LogoColours({
  draft,
  onChoose,
}: {
  draft: OverlayDesign;
  onChoose: (base: string, accent: string) => void;
}) {
  const inputId = useId();
  const [colours, setColours] = useState<string[] | null>(null);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const pairs = colours ? logoPairs(colours) : [];

  return (
    <Group title="Desde un logo">
      <label
        htmlFor={inputId}
        className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/20 px-3 py-2.5 text-sm text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/5"
      >
        <ImageUp className="size-4 shrink-0 text-primary-300" aria-hidden="true" />
        {reading ? 'Leyendo los colores…' : 'Elegir el logo (PNG, JPG o SVG)'}
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          setReading(true);
          setFailed(false);
          logoColours(file).then(
            (found) => {
              setColours(found);
              setReading(false);
              const first = logoPairs(found).at(0);
              if (first) onChoose(first.base, first.accent);
            },
            () => {
              setColours(null);
              setReading(false);
              setFailed(true);
            },
          );
        }}
      />
      <p className="mt-1.5 text-xs text-neutral-500">
        El logo no se sube: los colores se sacan aquí, en tu navegador.
      </p>
      {failed && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          No se pudo leer esa imagen. Prueba con un PNG o JPG.
        </p>
      )}
      {colours && (
        <div className="mt-3 flex flex-col gap-2.5">
          {colours.length === 0 ? (
            <p className="text-xs text-neutral-400">
              No se encontraron colores (¿es todo blanco o gris?).
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Colores del logo">
                {colours.map((colour) => (
                  <span
                    key={colour}
                    title={colour}
                    className="size-6 rounded-md ring-1 ring-white/15"
                    style={{ background: colour }}
                  />
                ))}
              </div>
              {pairs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {pairs.map((pair) => (
                    <Swatch
                      key={`${pair.base}-${pair.accent}`}
                      name={`Filas ${pair.base}, detalles ${pair.accent}`}
                      base={pair.base}
                      accent={pair.accent}
                      chosen={draft.base === pair.base && draft.accent === pair.accent}
                      onChoose={() => {
                        onChoose(pair.base, pair.accent);
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Group>
  );
}

function ColourField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 px-2.5 py-2 text-sm text-neutral-200 hover:border-white/30">
      <input
        type="color"
        value={value}
        onChange={(event) => {
          onChange(event.target.value.toLowerCase());
        }}
        className="size-7 shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0"
      />
      <span className="min-w-0">
        {label}
        <span className="block font-mono text-xs text-neutral-500 uppercase">{value}</span>
      </span>
    </label>
  );
}

/**
 * The overlay as it will look on a 1920 × 1080 video: drawn on a 120rem-wide stage (the size
 * the overlay is designed at) over a photo, scaled down to the box's width.
 */
function Preview({
  design,
  finished,
  sport,
}: {
  design: OverlayDesign;
  finished: boolean;
  sport: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const outer = box.current;
    const inner = stage.current;
    if (!outer || !inner) return;
    const fit = () => {
      setScale(outer.clientWidth / inner.offsetWidth);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(outer);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={box}
      aria-label="Vista previa del overlay"
      role="img"
      className="relative aspect-video w-full overflow-hidden rounded-2xl bg-neutral-950 ring-1 ring-white/10"
    >
      <img
        src={sportPhoto(sport)}
        alt=""
        className="absolute inset-0 size-full object-cover opacity-70"
      />
      <div
        ref={stage}
        aria-hidden="true"
        style={{ scale: String(scale), visibility: scale > 0 ? 'visible' : 'hidden' }}
        className="absolute top-0 left-0 h-[67.5rem] w-[120rem] origin-top-left text-[1rem]"
      >
        <OverlayScoreboard match={overlayDemo(finished)} design={design} stage />
      </div>
    </div>
  );
}
