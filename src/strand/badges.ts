import * as THREE from 'three';

/**
 * The remove affordance rides on the bead as a camera-facing sprite rather than
 * a DOM overlay: it stays inside the same pointer graph as the bead, so moving
 * the cursor onto it never drops the hover that revealed it.
 */
let removeBadge: THREE.CanvasTexture | null = null;

export function getRemoveBadgeTexture() {
  if (removeBadge) return removeBadge;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5484d';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  const inset = size * 0.35;
  ctx.beginPath();
  ctx.moveTo(inset, inset);
  ctx.lineTo(size - inset, size - inset);
  ctx.moveTo(size - inset, inset);
  ctx.lineTo(inset, size - inset);
  ctx.stroke();

  removeBadge = new THREE.CanvasTexture(canvas);
  removeBadge.colorSpace = THREE.SRGBColorSpace;
  return removeBadge;
}
