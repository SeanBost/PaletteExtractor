import { rgbToHex } from './palette.js';

const LAYOUT = {
  canvasW: 1200,
  pad: 48,
  thumbSize: 80,
  thumbRadius: 8,
  titleSize: 24,
  headerGap: 36,
  rowLabelSize: 11,
  swatchH: 130,
  swatchRadius: 8,
  swatchGap: 10,
  hexSize: 12,
  hexGap: 8,
  rowGap: 28,
  baseBorderOffset: 3,
};

export function downloadPng(palette, image, title) {
  const canvas = buildCanvas(palette, image, title);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = title.replace(/\s+/g, '_') + '.png';
  a.click();
}

function buildCanvas(palette, image, title) {
  const { canvasW, pad, thumbSize, swatchGap, swatchH, headerGap, rowGap, hexGap } = LAYOUT;

  const swatchW = (canvasW - pad * 2 - swatchGap * 4) / 5;
  const rowLabelH = 18;
  const hexTextH = 20;
  const rowH = rowLabelH + 8 + swatchH + hexGap + hexTextH;
  const paletteH = rowH * 3 + rowGap * 2;
  const canvasH = pad + thumbSize + headerGap + 1 + headerGap + paletteH + pad;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;

  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasW, canvasH);

  drawHeader(ctx, image, title, pad, thumbSize);

  let y = pad + thumbSize + headerGap;

  ctx.fillStyle = '#e5e4e2';
  ctx.fillRect(pad, y, canvasW - pad * 2, 1);

  y += 1 + headerGap;

  const roles = [
    ['PRIMARY', palette.primary],
    ['SECONDARY', palette.secondary],
    ['ACCENT', palette.accent],
  ];

  for (const [label, role] of roles) {
    drawRow(ctx, label, role, y, pad, swatchW, rowLabelH);
    y += rowH + rowGap;
  }

  return canvas;
}

function drawHeader(ctx, image, title, pad, thumbSize) {
  const { thumbRadius, titleSize } = LAYOUT;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, thumbSize, thumbSize, thumbRadius);
  ctx.clip();
  drawCroppedSquare(ctx, image, pad, pad, thumbSize);
  ctx.restore();

  ctx.fillStyle = '#1c1b1a';
  ctx.font = `600 ${titleSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(title, pad + thumbSize + 20, pad + thumbSize / 2);
}

function drawCroppedSquare(ctx, image, destX, destY, size) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const min = Math.min(w, h);
  const sx = (w - min) / 2;
  const sy = (h - min) / 2;
  ctx.drawImage(image, sx, sy, min, min, destX, destY, size, size);
}

function drawRow(ctx, label, role, y, pad, swatchW, rowLabelH) {
  const { swatchH, swatchGap, swatchRadius, hexGap, hexSize, baseBorderOffset, rowLabelSize } = LAYOUT;

  ctx.fillStyle = '#4a4846';
  ctx.font = `700 ${rowLabelSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(label, pad, y);

  const swatchY = y + rowLabelH + 8;

  role.variants.forEach((rgb, i) => {
    const x = pad + i * (swatchW + swatchGap);
    const [r, g, b] = rgb;
    const hex = rgbToHex(rgb).toUpperCase();

    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.roundRect(x, swatchY, swatchW, swatchH, swatchRadius);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, swatchY, swatchW, swatchH, swatchRadius);
    ctx.stroke();

    if (i === 2) {
      const o = baseBorderOffset;
      ctx.strokeStyle = '#1c1b1a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - o, swatchY - o, swatchW + o * 2, swatchH + o * 2, swatchRadius + o);
      ctx.stroke();
    }

    ctx.fillStyle = '#1c1b1a';
    ctx.font = `${i === 2 ? '600' : '400'} ${hexSize}px ui-monospace, "SFMono-Regular", Consolas, monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillText(hex, x + swatchW / 2, swatchY + swatchH + hexGap);
  });
}
