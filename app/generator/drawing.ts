export type Item = {
  id: number;
  x: number;
  y: number;
  size: number;
  text?: string;
  color: string;
  photo?: HTMLImageElement;
  title?: boolean;
  accent?: string;
};
export type Design = {
  template?: { id: string; name: string; photo: HTMLImageElement };
  background: string;
  width: number;
  items: Item[];
};
export type Box = { x: number; y: number; w: number; h: number };
export const initial: Design = {
  background: '#07276f',
  width: 1280,
  items: [
    { id: 1, x: 785, y: 52, size: 455, color: '' },
    { id: 2, x: 76, y: 70, size: 34, text: 'RRI PRO 1   /   97.7 FM', color: '#ffffff' },
    {
      id: 3,
      x: 70,
      y: 194,
      size: 121,
      text: 'Banda Aceh\nMenyapa',
      color: '#ffffff',
      title: true,
      accent: '#a7e51f',
    },
    { id: 5, x: 76, y: 555, size: 39, text: 'Senin  •  09.00 – 10.00 WIB', color: '#ffffff' },
  ],
};

type Context = CanvasRenderingContext2D;
// The microphone is one replaceable illustration, drawn locally even when offline.
function microphone(c: Context) {
  c.save();
  c.translate(230, 300);
  c.scale(0.9, 0.9);
  const signal = c.createLinearGradient(-160, -230, 150, 210);
  signal.addColorStop(0, '#00bcd6');
  signal.addColorStop(1, '#a7e51f');
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.arc(0, -15, 163 + i * 20, 0, Math.PI * 2);
    c.lineWidth = 8;
    c.strokeStyle = signal;
    c.stroke();
  }
  c.rotate(0.25);
  function bar(x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.fill();
  }
  function steel(w: number) {
    const g = c.createLinearGradient(-w, 0, w, 0);
    ['#487597', '#d7fbff', '#93b4cd', '#ffffff', '#9cbbce', '#33516d', '#c6f8ff'].forEach((v, i) =>
      g.addColorStop(i / 6, v),
    );
    return g;
  }
  bar(-25, 185, 50, 159, 10, steel(25));
  bar(-40, 206, 80, 52, 9, steel(40));
  bar(-170, -34, 340, 249, 110, steel(170));
  bar(-143, -35, 286, 222, 94, '#102a46');
  bar(-127, -242, 254, 375, 94, steel(127));
  bar(-116, -226, 232, 350, 86, '#071936');
  for (let i = 0; i < 13; i++) {
    const inset = Math.max(0, Math.abs(i - 6) - 4) ** 2 * 11;
    bar(-120 + inset, -199 + i * 24, 240 - 2 * inset, 12, 6, steel(120));
  }
  bar(-21, -238, 42, 363, 15, steel(21));
  bar(-40, -95, 80, 92, 18, '#081c36');
  for (let i = -2; i <= 2; i++) {
    const h = [58, 36, 19][Math.abs(i)];
    bar(i * 12 - 3, -49 - h / 2, 6, h, 3, '#a7e51f');
  }
  for (const x of [-174, 130]) bar(x, -49, 44, 66, 10, steel(170));
  c.restore();
}

function lines(c: Context, text: string, max: number) {
  const result: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      if (line && c.measureText(line + ' ' + word).width > max) {
        result.push(line);
        line = '';
      }
      if (line) line += ' ';
      if (c.measureText(word).width <= max) {
        line += word;
        continue;
      }
      for (const char of word) {
        if (line && c.measureText(line + char).width > max) {
          result.push(line);
          line = '';
        }
        line += char;
      }
    }
    result.push(line);
  }
  return result;
}

export function draw(canvas: HTMLCanvasElement, design: Design, family = 'Arial, sans-serif') {
  const c = canvas.getContext('2d')!;
  c.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
  c.fillStyle = design.background;
  c.fillRect(0, 0, 1280, 720);
  if (design.background === initial.background) {
    const g = c.createLinearGradient(0, 720, 1200, 0);
    g.addColorStop(0.25, '#07276f');
    g.addColorStop(1, '#0076e8');
    c.fillStyle = g;
    c.fillRect(0, 0, 1280, 720);
    c.fillStyle = '#00bcd6';
    c.beginPath();
    c.arc(1280, 720, 248, Math.PI, 1.5 * Math.PI);
    c.lineTo(1280, 720);
    c.fill();
    c.fillStyle = '#a7e51f';
    c.fillRect(1180, 620, 100, 100);
  }
  if (design.template) {
    // Match xMidYMid slice in the existing 16:9 SVG.
    const { photo } = design.template;
    const scale = Math.max(1280 / photo.naturalWidth, 720 / photo.naturalHeight);
    const w = photo.naturalWidth * scale,
      h = photo.naturalHeight * scale;
    c.drawImage(photo, (1280 - w) / 2, (720 - h) / 2, w, h);
  }
  const boxes = new Map<number, Box>();
  for (const item of design.items) {
    const { x, y, size, text, photo } = item;
    let w = size,
      h = size * 1.34;
    if (text !== undefined) {
      // Keep the template title within the space above the schedule.
      let fontSize = size;
      const available = item.title ? 710 : Math.max(240, 1280 - x);
      const layout = () => {
        c.font = (item.title ? '800 ' : '700 ') + fontSize + 'px ' + family;
        return lines(c, text, available);
      };
      let rows = layout();
      while (item.title && rows.length * fontSize * 1.1 > 322 && fontSize > 28) {
        fontSize = Math.max(28, Math.floor(fontSize * 0.92));
        rows = layout();
      }
      c.textBaseline = 'top';
      h = rows.length * fontSize * 1.1;
      w = Math.max(60, ...rows.map((row) => c.measureText(row).width));
      rows.forEach((row, index) => {
        c.fillStyle = index === 1 && item.accent ? item.accent : item.color;
        c.fillText(row, x, y + index * fontSize * 1.1 + fontSize * 0.06);
      });
    } else if (photo) {
      h = (w * photo.naturalHeight) / photo.naturalWidth;
      c.drawImage(photo, x, y, w, h);
    } else {
      c.save();
      c.translate(x, y);
      c.scale(w / 455, w / 455);
      microphone(c);
      c.restore();
    }
    boxes.set(item.id, { x, y, w, h });
  }
  return boxes;
}

// Only the resized blob is kept for editing. Release the full camera bitmap immediately.
export async function preparePhoto(blob: Blob) {
  if (!blob.type.startsWith('image/') || blob.type.includes('svg')) throw Error('format');
  const bitmap = await createImageBitmap(blob);
  const buffer = document.createElement('canvas');
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    buffer.width = Math.max(1, Math.round(bitmap.width * scale));
    buffer.height = Math.max(1, Math.round(bitmap.height * scale));
    buffer.getContext('2d')!.drawImage(bitmap, 0, 0, buffer.width, buffer.height);
  } finally {
    bitmap.close();
  }
  const small = await encode(buffer, blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/png');
  buffer.width = 0;
  const url = URL.createObjectURL(small);
  const photo = new Image();
  try {
    photo.src = url;
    await photo.decode();
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function encode(canvas: HTMLCanvasElement, type = 'image/png') {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('PNG'))), type, 0.93),
  );
}
