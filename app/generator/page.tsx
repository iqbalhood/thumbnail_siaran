'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Pencil,
  Undo2,
  Download,
  Type,
  ImagePlus,
  Palette,
  Maximize,
  Check,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Plus,
  Minus,
  Settings2,
  ChevronRight,
  Upload,
  Users,
} from 'lucide-react';
import { draw, encode, initial, preparePhoto, type Design, type Item, type Box } from './drawing';
import Image from 'next/image';
import { Albert_Sans } from 'next/font/google';
import styles from './studio.module.css';

const albert = Albert_Sans({ subsets: ['latin'], display: 'swap' });
const colors = [
  ['Biru langit', '#0076e8'],
  ['Biru muda', '#00bcd6'],
  ['Biru tua', '#07276f'],
  ['Hijau limau', '#a7e51f'],
  ['Putih', '#ffffff'],
  ['Hitam', '#101827'],
  ['Merah', '#e2514c'],
  ['Ungu', '#6e20be'],
];
type Template = { id: string; name: string; url: string };
type Program = { id: string; name: string; templates: Template[] };
type Panel = 'Alat' | 'Ukuran' | 'Latar' | 'Teks' | 'Gambar';
const controls = [
  [ArrowLeft, 'Kiri', -16, 0],
  [ArrowUp, 'Atas', 0, -16],
  [ArrowDown, 'Bawah', 0, 16],
  [ArrowRight, 'Kanan', 16, 0],
] as const;
const tools = [
  [Type, 'Tambah teks', 'Teks'],
  [ImagePlus, 'Tambah gambar', 'Gambar'],
  [Palette, 'Latar & warna', 'Latar'],
  [Maximize, 'Ukuran', 'Ukuran'],
] as const;

export default function Studio() {
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    document.fonts.load('800 40px ' + albert.style.fontFamily).then(
      () => setFontReady(true),
      () => setFontReady(true),
    );
  }, []);
  const [design, setDesign] = useState(initial);
  const [history, setHistory] = useState<Design[]>([]);
  const [panel, setPanel] = useState<Panel>('Alat');
  const [id, select] = useState<number>();
  const [busy, setBusy] = useState('');
  const [message, notify] = useState('');
  const [warning, warn] = useState('');
  const [library, setLibrary] = useState<{ full_name: string; photo_url: string }[]>();
  const [programs, setPrograms] = useState<Program[]>();
  const [programId, setProgramId] = useState('');
  const program = programs?.find((p) => p.id === programId);
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const nextId = useRef(6);
  const boxes = useRef(new Map<number, Box>());
  const [outline, setOutline] = useState<Box>();
  const drag = useRef<{ item: Item; x: number; y: number; moved: boolean }>();
  const typing = useRef(false);
  const item = design.items.find((i) => i.id === id);
  const width = design.width;
  const dimensions = width + ' × ' + (width * 9) / 16;

  useEffect(() => {
    const element = canvas.current!;
    boxes.current = draw(element, design, albert.style.fontFamily);
    setOutline(id ? boxes.current.get(id) : undefined);
    const crowded = design.items.some((i) => i.title && boxes.current.get(i.id)!.h > 323);
    const outside = design.items.some((i) => {
      const b = boxes.current.get(i.id)!;
      return i.text !== undefined && (b.x + b.w > 1281 || b.y + b.h > 721);
    });
    warn(
      outside
        ? 'Teks terpotong. Geser atau kecilkan teks sebelum mengunduh.'
        : crowded
          ? 'Judul terlalu panjang. Singkat judul agar jadwal tetap terbaca.'
          : '',
    );
  }, [design, id, fontReady]);

  function remember() {
    setHistory((list) => {
      const recent = [...list.slice(-9), design];
      // Avoid retaining a full set of old camera photos after repeated replacements.
      const active = new Set(design.items.map((i) => i.photo));
      active.add(design.template?.photo);
      const retired = new Set<HTMLImageElement>();
      for (let k = recent.length - 1; k >= 0; k--) {
        for (const i of recent[k].items) if (i.photo && !active.has(i.photo)) retired.add(i.photo);
        const oldBackground = recent[k].template?.photo;
        if (oldBackground && !active.has(oldBackground)) retired.add(oldBackground);
        if (retired.size > 1) return recent.slice(k + 1);
      }
      return recent;
    });
  }
  function change(data: Partial<Design>, record = true) {
    if (record) remember();
    notify('');
    setDesign((old) => ({ ...old, ...data }));
  }
  function edit(target: Item, patch: Partial<Item>, record = true) {
    change({ items: design.items.map((i) => (i.id === target.id ? { ...i, ...patch } : i)) }, record);
  }
  function open(view: Panel, target?: Item) {
    typing.current = false;
    setPanel(view);
    select(target?.id);
    notify('');
    setLibrary(undefined);
    if (window.innerWidth <= 900) window.scrollTo(0, 0);
  }
  function openItem(target: Item) {
    open(target.text === undefined ? 'Gambar' : 'Teks', target);
  }
  function addText() {
    const added = {
      id: nextId.current++,
      x: 85,
      y: 472,
      size: 52,
      color: design.background === '#ffffff' ? '#101827' : '#ffffff',
      text: 'Teks baru',
    };
    change({ items: [...design.items, added] });
    openItem(added);
    requestAnimationFrame(() => input.current?.select());
  }
  function undo() {
    if (!history.length) return;
    setDesign(history[history.length - 1]);
    setHistory(history.slice(0, -1));
    open('Alat');
  }
  function move(target: Item, x: number, y: number, record = true) {
    const box = boxes.current.get(target.id)!;
    edit(
      target,
      {
        x: Math.max(0, Math.min(1280 - box.w, Math.round(x))),
        y: Math.max(0, Math.min(720 - box.h, Math.round(y))),
      },
      record,
    );
  }
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * 1280) / rect.width,
      y: ((e.clientY - rect.top) * 720) / rect.height,
    };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || busy) return;
    const p = point(e);
    const target = [...design.items].reverse().find((i) => {
      const b = boxes.current.get(i.id)!;
      return p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 6 && p.y <= b.y + b.h + 6;
    });
    if (!target) {
      open('Alat');
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { item: target, ...p, moved: false };
    openItem(target);
  }
  function slide(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || !e.isPrimary) return;
    const p = point(e),
      dx = p.x - d.x,
      dy = p.y - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    move(d.item, d.item.x + dx, d.item.y + dy, !d.moved);
    d.moved = true;
  }
  async function loadPrograms() {
    setBusy('Memuat daftar template…');
    notify('');
    try {
      const result = await fetch('/api/backgrounds', { cache: 'no-store' });
      if (result.status === 401) {
        notify('Masuk kembali untuk membuka template.');
        return;
      }
      if (!result.ok) throw Error('programs');
      const data: Program[] = await result.json();
      setPrograms(data);
      setProgramId(data[0]?.id ?? '');
    } catch {
      notify('Daftar template gagal dimuat. Coba lagi.');
    } finally {
      setBusy('');
    }
  }
  async function applyTemplate(template: Template) {
    setBusy('Menyiapkan latar…');
    notify('');
    try {
      const res = await fetch(template.url);
      if (!res.ok) throw Error('background');
      const photo = await preparePhoto(await res.blob());
      change({
        template: { id: template.id, name: template.name, photo },
        items: design.items.filter((i) => i.id !== 1 || i.photo),
      });
      open('Alat');
      notify('Latar diterapkan • ' + template.name);
    } catch {
      notify('Latar gagal dibuka. Pilih lagi atau coba template lain.');
    } finally {
      setBusy('');
    }
  }
  async function showLibrary() {
    setBusy('Memuat koleksi…');
    notify('');
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data, error } = await supabase
        .from('speakers')
        .select('full_name,photo_url')
        .not('photo_url', 'is', null)
        .order('full_name');
      if (error) throw error;
      setLibrary(data as { full_name: string; photo_url: string }[]);
    } catch {
      notify('Koleksi belum tersedia. Coba lagi atau pilih foto dari HP.');
    } finally {
      setBusy('');
    }
  }
  async function insert(source: File | string) {
    setBusy('Menyiapkan foto…');
    notify('');
    try {
      const photo = await preparePhoto(
        typeof source === 'string' ? await fetch(source).then((r) => r.blob()) : source,
      );
      const ratio = photo.naturalWidth / photo.naturalHeight;
      // The first upload fills the sample microphone slot.
      const slot = item ?? design.items.find((i) => i.id === 1 && !i.photo);
      const size = Math.min(slot?.size ?? 455, 620 * ratio);
      const added = {
        id: slot?.id ?? nextId.current++,
        photo,
        color: '',
        size,
        x: Math.min(slot?.x ?? 770, 1280 - size),
        y: Math.min(slot?.y ?? 60, 720 - size / ratio),
      };
      if (slot) edit(slot, added);
      else change({ items: [...design.items, added] });
      openItem(added);
    } catch {
      notify('Foto gagal dibuka. Coba lagi dengan foto JPG atau PNG.');
    } finally {
      setBusy('');
    }
  }
  async function download() {
    setBusy('Menyiapkan gambar…');
    notify('');
    const output = document.createElement('canvas');
    try {
      output.width = width;
      output.height = (width * 9) / 16;
      draw(output, design, albert.style.fontFamily);
      const url = URL.createObjectURL(await encode(output));
      const link = document.createElement('a');
      link.download = 'siaran-' + width + 'x' + output.height + '.png';
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      notify('PNG siap. Periksa folder Unduhan.');
    } catch {
      notify('Unduhan gagal. Coba lagi dengan ukuran 1280 × 720.');
    } finally {
      output.width = 0;
      setBusy('');
    }
  }
  function palette(value: string, apply: (color: string) => void) {
    return (
      <div className={styles.colors}>
        {colors.map(([name, color]) => (
          <button
            key={color}
            title={name}
            aria-label={name}
            aria-pressed={value === color}
            style={{ background: color }}
            onClick={() => apply(color)}
          >
            {value === color && <Check />}
          </button>
        ))}
        <label>
          Warna lain
          <input
            type="color"
            value={value || design.background}
            onChange={(e) => apply(e.target.value)}
          />
        </label>
      </div>
    );
  }
  const save = (
    <button className={styles.primary} disabled={!!busy || !!warning} onClick={download}>
      <Download />
      Unduh PNG
    </button>
  );
  return (
    <main className={styles.app + ' ' + albert.className}>
      <header>
        <div className={styles.brand}>
          <Image src="/images/rri-brand.png" width={116} height={72} alt="RRI" priority unoptimized />
          <div>
            Studio Siaran<small>Banda Aceh</small>
          </div>
        </div>
        <button
          className={styles.undo}
          disabled={!history.length || !!busy}
          onClick={undo}
          aria-label="Urungkan"
        >
          <Undo2 />
          <span>Urungkan</span>
        </button>

        {save}
      </header>
      <div className={styles.workspace}>
        <section className={styles.stage} aria-label="Pratinjau thumbnail">
          <div className={styles.paper}>
            <div className={styles.caption}>
              <strong>Thumbnail Siaran</strong>
              <span>{dimensions} px</span>
            </div>
            <div className={styles.frame}>
              <canvas
                width={1280}
                height={720}
                ref={canvas}
                aria-label="Desain siaran. Pilih teks atau gambar untuk mengedit."
                onPointerDown={start}
                onPointerMove={slide}
                onLostPointerCapture={() => {
                  drag.current = undefined;
                }}
              />
              {outline && (
                <div
                  className={styles.outline}
                  style={{
                    left: outline.x / 12.8 + '%',
                    top: outline.y / 7.2 + '%',
                    width: outline.w / 12.8 + '%',
                    height: outline.h / 7.2 + '%',
                  }}
                />
              )}
            </div>
            <div className={styles.status} role="status">
              {busy || warning || message || 'Ketuk bagian yang ingin diubah.'}
            </div>
          </div>
        </section>
        <fieldset className={styles.panel} disabled={!!busy}>
          <div className={styles.heading} hidden={panel === 'Alat'}>
            <h1>{panel === 'Alat' ? 'Alat desain' : panel}</h1>
            {panel !== 'Alat' && (
              <button onClick={() => open('Alat')}>
                <Check />
                Selesai
              </button>
            )}
          </div>
          {panel === 'Alat' && (
            <>
              <div className={styles.tools}>
                {tools.map(([Icon, label, view]) => (
                  <button
                    key={label}
                    aria-label={label}
                    onClick={() => (view === 'Teks' ? addText() : open(view))}
                  >
                    <Icon aria-hidden="true" />
                    {view}
                  </button>
                ))}
              </div>
              {save}
              <h2>Isi Thumbnail</h2>
              {design.items.map((i) => (
                <button key={i.id} className={styles.row} onClick={() => openItem(i)}>
                  {i.text !== undefined ? <Type /> : <ImagePlus />}
                  <span>{i.text ?? (i.photo ? 'Foto' : 'Ilustrasi mikrofon')}</span>
                  <Pencil size={18} aria-hidden="true" />
                </button>
              ))}
              <a className={styles.legacy} href="/generator/lengkap">
                <Settings2 />
                Generator lama
                <ChevronRight />
              </a>
            </>
          )}
          {panel === 'Ukuran' &&
            [1280, 2560].map((w) => (
              <button
                key={w}
                className={styles.row}
                aria-pressed={width === w}
                onClick={() => change({ width: w })}
              >
                {w} × {(w * 9) / 16} px {width === w && <Check />}
              </button>
            ))}
          {panel === 'Latar' && (
            <>
              {!programs?.length && (
                <button className={styles.row} onClick={loadPrograms}>
                  <ImagePlus />
                  Template lama
                  <ChevronRight />
                </button>
              )}
              {programs?.length === 0 && <p>Belum ada latar 16:9 untuk program Anda.</p>}
              {program && (
                <>
                  <label>
                    Program
                    <select
                      className={styles.program}
                      value={programId}
                      onChange={(e) => setProgramId(e.target.value)}
                    >
                      {programs?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className={styles.library}>
                    {program.templates.map((t) => (
                      <button
                        key={t.id}
                        className={styles.row}
                        aria-pressed={design.template?.id === t.id}
                        onClick={() => applyTemplate(t)}
                      >
                        <ImagePlus />
                        <span>{t.name}</span>
                        {design.template?.id === t.id && <Check />}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {design.template && (
                <button className={styles.row} onClick={() => change({ template: undefined })}>
                  <Trash2 />
                  Lepas latar
                </button>
              )}
              <h2>Warna latar</h2>
              {palette(design.template ? '' : design.background, (background) =>
                change({ background, template: undefined }),
              )}
            </>
          )}
          {panel === 'Teks' && item && (
            <textarea
              key={id}
              aria-label="Isi teks"
              ref={input}
              rows={2}
              maxLength={350}
              value={item.text}
              onFocus={(e) => {
                const field = e.currentTarget;
                setTimeout(() => field.scrollIntoView({ block: 'nearest' }), 300);
              }}
              onBlur={() => {
                typing.current = false;
              }}
              onChange={(e) => {
                edit(item, { text: e.target.value }, !typing.current);
                typing.current = true;
              }}
            />
          )}
          {panel === 'Gambar' && (
            <>
              <input
                type="file"
                accept="image/*"
                hidden
                ref={file}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void insert(f);
                  e.target.value = '';
                }}
              />
              <button className={styles.row} onClick={() => file.current?.click()}>
                <Upload />
                {item ? 'Ganti gambar' : 'Pilih gambar'}
              </button>
              <button className={styles.row} onClick={showLibrary}>
                <Users />
                Koleksi pembicara
              </button>
              {library && (
                <div className={styles.library}>
                  {!library.length && 'Koleksi kosong.'}
                  {library.map((p) => (
                    <button className={styles.row} key={p.photo_url} onClick={() => insert(p.photo_url)}>
                      {p.full_name}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {item && (
            <>
              <div className={styles.adjust}>
                <span>Ukuran</span>
                {[-1, 1].map((n) => {
                  const size = Math.min(
                    item.title
                      ? 144
                      : item.text !== undefined
                        ? 240
                        : Math.min(
                            1280,
                            720 *
                              (item.photo
                                ? item.photo.naturalWidth / item.photo.naturalHeight
                                : 1 / 1.34),
                          ),
                    Math.max(16, item.size + n * (item.text !== undefined ? 4 : 24)),
                  );
                  return (
                    <button
                      key={n}
                      aria-label={n < 0 ? 'Kecilkan' : 'Besarkan'}
                      onClick={() => {
                        const box = boxes.current.get(item.id)!;
                        edit(item, {
                          size,
                          x: Math.max(0, Math.min(item.x, 1280 - (box.w * size) / item.size)),
                          y: Math.max(0, Math.min(item.y, 720 - (box.h * size) / item.size)),
                        });
                      }}
                    >
                      {n < 0 ? <Minus /> : <Plus />}
                    </button>
                  );
                })}
              </div>
              <div className={styles.adjust}>
                <span>Geser</span>
                {controls.map(([Icon, label, x, y]) => (
                  <button
                    key={label}
                    aria-label={label}
                    onClick={() => move(item, item.x + x, item.y + y)}
                  >
                    <Icon />
                  </button>
                ))}
              </div>
              {item.text !== undefined && (
                <>
                  <h2>Warna teks</h2>
                  {palette(item.color, (color) => edit(item, { color, accent: undefined }))}
                </>
              )}
              <button
                className={styles.remove}
                onClick={() => {
                  change({ items: design.items.filter((i) => i.id !== id) });
                  open('Alat');
                }}
              >
                <Trash2 />
                Hapus {item.text === undefined ? 'gambar' : 'teks'}
              </button>
            </>
          )}
        </fieldset>
      </div>
    </main>
  );
}
