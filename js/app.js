import { extractPalette, rgbToHex } from './palette.js';
import { downloadPng } from './render.js';

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const browseBtn = document.getElementById('browseBtn');
const preview = document.getElementById('preview');
const thumbnail = document.getElementById('thumbnail');
const imageName = document.getElementById('imageName');
const resetBtn = document.getElementById('resetBtn');
const downloadBtn = document.getElementById('downloadBtn');
const paletteRows = document.getElementById('paletteRows');
const paletteHint = document.getElementById('paletteHint');

let currentPalette = null;

const ROLE_LABELS = [
  ['Primary', 'primary'],
  ['Secondary', 'secondary'],
  ['Accent', 'accent'],
];

function prettyNameFromFile(file) {
  const base = file.name.replace(/\.[^.]+$/, '');
  return `${base} Palette`;
}

function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    alert('Please choose an image file.');
    return;
  }

  const url = URL.createObjectURL(file);
  thumbnail.onload = () => {
    URL.revokeObjectURL(url);
    imageName.textContent = prettyNameFromFile(file);
    thumbnail.alt = prettyNameFromFile(file);
    currentPalette = extractPalette(thumbnail);
    renderPalette(currentPalette);
    applyBackground(currentPalette);
  };
  thumbnail.src = url;

  dropzone.hidden = true;
  preview.hidden = false;
}

function applyBackground(palette) {
  const [r1, g1, b1] = palette.primary.variants[4];
  const [r2, g2, b2] = palette.secondary.variants[4];
  document.body.style.setProperty('--gradient-start', `rgb(${r1},${g1},${b1})`);
  document.body.style.setProperty('--gradient-end', `rgb(${r2},${g2},${b2})`);
}

downloadBtn.addEventListener('click', () => {
  if (!currentPalette) return;
  downloadPng(currentPalette, thumbnail, imageName.textContent);
});

function renderPalette(palette) {
  paletteRows.innerHTML = '';
  for (const [label, key] of ROLE_LABELS) {
    paletteRows.appendChild(buildRow(label, palette[key]));
  }
  paletteHint.hidden = false;
}

function buildRow(label, role) {
  const row = document.createElement('div');
  row.className = 'palette-row';

  const heading = document.createElement('p');
  heading.className = 'palette-row-label';
  heading.textContent = label;
  row.appendChild(heading);

  const swatches = document.createElement('div');
  swatches.className = 'swatches';

  role.variants.forEach((rgb, i) => {
    const hex = rgbToHex(rgb);
    const swatch = document.createElement('div');
    swatch.className = 'swatch';

    const color = document.createElement('div');
    color.className = 'swatch-color' + (i === 2 ? ' is-base' : '');
    color.style.background = hex;
    swatch.appendChild(color);

    const hexLabel = document.createElement('p');
    hexLabel.className = 'swatch-hex';
    hexLabel.textContent = hex.toUpperCase();
    swatch.appendChild(hexLabel);

    swatch.addEventListener('click', () => {
      navigator.clipboard.writeText(hex.toUpperCase()).then(() => {
        hexLabel.textContent = 'Copied!';
        setTimeout(() => { hexLabel.textContent = hex.toUpperCase(); }, 1100);
      }).catch(() => {});
    });

    swatches.appendChild(swatch);
  });

  row.appendChild(swatches);
  return row;
}

dropzone.addEventListener('click', (e) => {
  if (e.target === browseBtn) return;
  fileInput.click();
});

browseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});

fileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleFile(file);
});

['dragenter', 'dragover'].forEach((event) => {
  dropzone.addEventListener(event, (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
});

['dragleave', 'drop'].forEach((event) => {
  dropzone.addEventListener(event, (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
  });
});

dropzone.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) handleFile(file);
});

resetBtn.addEventListener('click', () => {
  fileInput.value = '';
  fileInput.click();
});
