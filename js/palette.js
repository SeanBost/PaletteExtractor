const SAMPLE_SIZE = 100;
const DEFAULT_K = 8;
const MAX_ITERATIONS = 30;
const SAMENESS_THRESHOLD = 15;
const VARIANT_DELTAS = [-30, -15, 0, 15, 30];
const BASE_L_MIN = 35;
const BASE_L_MAX = 65;
const SAMPLE_COUNT = 5;
const LOW_CHROMA_THRESHOLD = 10;
const NEUTRAL_PAIR_SCORE = 90;

export function extractPixels(image) {
  const { width, height } = scaleToFit(
    image.naturalWidth,
    image.naturalHeight,
    SAMPLE_SIZE
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, width, height);

  const { data } = ctx.getImageData(0, 0, width, height);

  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  return pixels;
}

export function extractPalette(image, k = DEFAULT_K, samples = SAMPLE_COUNT) {
  const pixels = extractPixels(image);
  const labPoints = pixels.map(rgbToLab);

  let best = null;
  for (let i = 0; i < samples; i++) {
    const clusters = clusterize(labPoints, pixels.length, k);
    const palette = selectPalette(clusters);
    const score = paletteSpread(palette);
    if (best === null || score > best.score) {
      best = { palette, score };
    }
  }
  return best.palette;
}

function clusterize(labPoints, totalPixels, k) {
  const { centroids, sizes } = kmeans(labPoints, k);
  return centroids
    .map((lab, i) => ({
      lab,
      rgb: labToRgb(lab),
      weight: sizes[i] / totalPixels,
    }))
    .sort((a, b) => b.weight - a.weight);
}

function paletteSpread(palette) {
  const labs = [palette.primary.lab, palette.secondary.lab, palette.accent.lab];
  return Math.min(
    pairScore(labs[0], labs[1]),
    pairScore(labs[0], labs[2]),
    pairScore(labs[1], labs[2])
  );
}

function pairScore(a, b) {
  if (chroma(a) < LOW_CHROMA_THRESHOLD || chroma(b) < LOW_CHROMA_THRESHOLD) {
    return NEUTRAL_PAIR_SCORE;
  }
  return hueDistance(a, b);
}

function hueDistance(a, b) {
  const ha = ((Math.atan2(a[2], a[1]) * 180) / Math.PI + 360) % 360;
  const hb = ((Math.atan2(b[2], b[1]) * 180) / Math.PI + 360) % 360;
  const diff = Math.abs(ha - hb);
  return Math.min(diff, 360 - diff);
}

function selectPalette(clusters) {
  const primary = clusters[0];

  const secondary =
    clusters
      .slice(1)
      .find((c) => labDistance(c.lab, primary.lab) > SAMENESS_THRESHOLD) ??
    clusters[1];

  const accent = pickAccent(clusters, primary, secondary);

  return {
    primary: withVariants(primary),
    secondary: withVariants(secondary),
    accent: withVariants(accent),
  };
}

function withVariants(role) {
  const baseRgb = normalizeBase(role.rgb);
  return { ...role, rgb: baseRgb, variants: buildVariants(baseRgb) };
}

function normalizeBase(rgb) {
  const [h, s, l] = rgbToHsl(rgb);
  if (l >= BASE_L_MIN && l <= BASE_L_MAX) return rgb;
  return hslToRgb([h, s, clamp(l, BASE_L_MIN, BASE_L_MAX)]);
}

function buildVariants(rgb) {
  const [h, s, l] = rgbToHsl(rgb);
  return VARIANT_DELTAS.map((d) =>
    d === 0 ? rgb : hslToRgb([h, s, clamp(l + d, 0, 100)])
  );
}

export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function pickAccent(clusters, primary, secondary) {
  const distinct = clusters.filter(
    (c) =>
      c !== primary &&
      c !== secondary &&
      labDistance(c.lab, primary.lab) > SAMENESS_THRESHOLD &&
      labDistance(c.lab, secondary.lab) > SAMENESS_THRESHOLD
  );

  const pool =
    distinct.length > 0
      ? distinct
      : clusters.filter((c) => c !== primary && c !== secondary);

  return pool.reduce((best, c) => (chroma(c.lab) > chroma(best.lab) ? c : best));
}

function labDistance(a, b) {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dl * dl + da * da + db * db);
}

function chroma(lab) {
  return Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);
}

function scaleToFit(w, h, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

function kmeans(points, k) {
  let centroids = kmeansPlusPlusInit(points, k);
  const assignments = new Array(points.length).fill(-1);

  for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
    let changed = false;

    for (let i = 0; i < points.length; i++) {
      let nearest = 0;
      let minDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = sqDist(points[i], centroids[c]);
        if (d < minDist) {
          minDist = d;
          nearest = c;
        }
      }
      if (assignments[i] !== nearest) {
        assignments[i] = nearest;
        changed = true;
      }
    }

    if (!changed) break;

    const sums = Array.from({ length: k }, () => [0, 0, 0]);
    const counts = new Array(k).fill(0);
    for (let i = 0; i < points.length; i++) {
      const a = assignments[i];
      sums[a][0] += points[i][0];
      sums[a][1] += points[i][1];
      sums[a][2] += points[i][2];
      counts[a]++;
    }

    centroids = sums.map((s, i) =>
      counts[i] === 0
        ? points[Math.floor(Math.random() * points.length)]
        : [s[0] / counts[i], s[1] / counts[i], s[2] / counts[i]]
    );
  }

  return { centroids, sizes: tally(assignments, k) };
}

function kmeansPlusPlusInit(points, k) {
  const centroids = [points[Math.floor(Math.random() * points.length)]];

  while (centroids.length < k) {
    const distances = points.map((p) => {
      let min = Infinity;
      for (const c of centroids) {
        const d = sqDist(p, c);
        if (d < min) min = d;
      }
      return min;
    });

    const total = distances.reduce((a, b) => a + b, 0);
    if (total === 0) break;

    let r = Math.random() * total;
    for (let i = 0; i < distances.length; i++) {
      r -= distances[i];
      if (r <= 0) {
        centroids.push(points[i]);
        break;
      }
    }
  }

  return centroids;
}

function sqDist(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return dx * dx + dy * dy + dz * dz;
}

function tally(assignments, k) {
  const counts = new Array(k).fill(0);
  for (const a of assignments) counts[a]++;
  return counts;
}

function rgbToLab([r, g, b]) {
  const lr = pivotSrgb(r / 255);
  const lg = pivotSrgb(g / 255);
  const lb = pivotSrgb(b / 255);

  const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
  const y = lr * 0.2126729 + lg * 0.7151522 + lb * 0.0721750;
  const z = (lr * 0.0193339 + lg * 0.1191920 + lb * 0.9503041) / 1.08883;

  const fx = pivotXyz(x);
  const fy = pivotXyz(y);
  const fz = pivotXyz(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function labToRgb([L, a, b]) {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const x = invPivotXyz(fx) * 0.95047;
  const y = invPivotXyz(fy);
  const z = invPivotXyz(fz) * 1.08883;

  let r = x * 3.2404542 + y * -1.5371385 + z * -0.4985314;
  let g = x * -0.9692660 + y * 1.8760108 + z * 0.0415560;
  let bl = x * 0.0556434 + y * -0.2040259 + z * 1.0572252;

  r = invPivotSrgb(r);
  g = invPivotSrgb(g);
  bl = invPivotSrgb(bl);

  return [
    Math.round(clamp(r * 255, 0, 255)),
    Math.round(clamp(g * 255, 0, 255)),
    Math.round(clamp(bl * 255, 0, 255)),
  ];
}

function pivotSrgb(c) {
  return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92;
}

function invPivotSrgb(c) {
  return c > 0.0031308 ? 1.055 * Math.pow(c, 1 / 2.4) - 0.055 : 12.92 * c;
}

function pivotXyz(c) {
  return c > 0.008856 ? Math.pow(c, 1 / 3) : 7.787 * c + 16 / 116;
}

function invPivotXyz(c) {
  const c3 = c * c * c;
  return c3 > 0.008856 ? c3 : (c - 16 / 116) / 7.787;
}

function clamp(x, min, max) {
  return Math.min(max, Math.max(min, x));
}

function rgbToHsl([r, g, b]) {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l * 100];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;

  return [h * 60, s * 100, l * 100];
}

function hslToRgb([h, s, l]) {
  s /= 100;
  l /= 100;

  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hk = h / 360;

  return [
    Math.round(hueToChannel(p, q, hk + 1 / 3) * 255),
    Math.round(hueToChannel(p, q, hk) * 255),
    Math.round(hueToChannel(p, q, hk - 1 / 3) * 255),
  ];
}

function hueToChannel(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}
