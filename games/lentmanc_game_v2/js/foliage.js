import * as T from 'three';

// Reusable alpha cutouts. All the branches have real depth and cast shadows,
// but each spray of leaves or grass can be drawn with just two triangles.
function paint(size, draw) {
  const image = document.createElement('canvas');
  image.width = image.height = size;
  draw(image.getContext('2d'), AdventureField.random(37));
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function canopy() {
  return paint(512, (ctx, rand) => {
    function stem(x, y, a, length, radius, level) {
      const dx = Math.cos(a) * length,
        dy = Math.sin(a) * length;
      ctx.lineWidth = radius;
      ctx.strokeStyle = '#a18b71';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
      for (let j = 0; j < 6; j++) {
        const t = 0.17 + j * 0.14;
        const u = x + dx * t,
          v = y + dy * t;
        const direction = a + (j % 2 ? 1 : -1) * (0.37 + rand() * 0.79);
        if (level > 0) stem(u, v, direction, length * 0.41, radius * 0.54, level - 1);
        else
          for (let i = 0; i < 5; i++) {
            const angle = direction + rand() * 3.8 - 1.9;
            const light = 46 + rand() * 54;
            ctx.fillStyle = 'hsl(61 16% ' + light + '%)';
            ctx.beginPath();
            ctx.ellipse(
              u + Math.cos(angle) * rand() * 38,
              v + Math.sin(angle) * rand() * 41,
              6 + rand() * 8,
              3 + rand() * 4,
              angle,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
      }
    }
    stem(256, 510, -1.56, 351, 10, 2);
    stem(256, 494, -1.98, 294, 7, 2);
    stem(256, 505, -1.16, 295, 7, 2);
  });
}

export function tuft() {
  return paint(128, (ctx, rand) => {
    for (let i = 0; i < 23; i++) {
      const x = 11 + rand() * 106,
        h = 39 + rand() * 88,
        lean = (x - 64) * 0.52 + (rand() - 0.5) * 30;
      const gradient = ctx.createLinearGradient(0, 128, 0, 128 - h);
      gradient.addColorStop(0, '#4b4832');
      gradient.addColorStop(1, rand() > 0.5 ? '#fff9c9' : '#c7d798');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(x - 1.45, 128);
      ctx.quadraticCurveTo(x - 0.83, 128 - h * 0.57, x + lean, 128 - h);
      ctx.quadraticCurveTo(x + 1.7, 128 - h * 0.58, x + 1.45, 128);
      ctx.fill();
    }
  });
}
