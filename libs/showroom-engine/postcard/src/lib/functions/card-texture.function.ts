import * as THREE from 'three';

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (context.measureText(test).width > width && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
  }
  return lines;
}

/** The inside page of the card: greeting, message and signature in ink on paper. */
export function cardTexture(to: string, message: string, from: string, paper: string, ink: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 680;
  canvas.height = 920;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = paper;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = ink;
    context.globalAlpha = 0.18;
    context.lineWidth = 3;
    context.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
    context.globalAlpha = 1;
    context.fillStyle = ink;
    context.textAlign = 'center';
    context.font = 'italic 500 52px Fraunces, Georgia, serif';
    context.fillText(to || 'Dear you,', canvas.width / 2, 150);
    context.font = '400 36px Fraunces, Georgia, serif';
    const lines = wrap(context, message || 'Thinking of you.', canvas.width - 140).slice(0, 12);
    lines.forEach((line, index) => context.fillText(line, canvas.width / 2, 260 + index * 52));
    context.font = 'italic 400 40px Fraunces, Georgia, serif';
    context.fillText(from ? `— ${from}` : '', canvas.width / 2, canvas.height - 110);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A soft round sprite for particles. */
export function dotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

/** A petal-shaped sprite. */
export function petalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.ellipse(32, 32, 14, 26, 0.6, 0, Math.PI * 2);
    context.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

/** A small square sprite for confetti. */
export function squareTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#ffffff';
    context.fillRect(6, 10, 20, 12);
  }
  return new THREE.CanvasTexture(canvas);
}

/** The front of the card: the scene's colours, a soft glow and "For you". */
export function coverTexture(top: string, bottom: string, paper: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 680;
  canvas.height = 920;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const glow = context.createRadialGradient(340, 380, 0, 340, 380, 260);
    glow.addColorStop(0, 'rgba(255,255,255,0.55)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = paper;
    for (let i = 0; i < 60; i++) {
      context.globalAlpha = 0.3 + ((i * 37) % 70) / 100;
      context.beginPath();
      context.arc((i * 151) % canvas.width, (i * 263) % (canvas.height * 0.7), 2 + (i % 3), 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.strokeStyle = paper;
    context.lineWidth = 3;
    context.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
    context.textAlign = 'center';
    context.font = 'italic 500 96px Fraunces, Georgia, serif';
    context.fillText('For you', canvas.width / 2, canvas.height - 200);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
