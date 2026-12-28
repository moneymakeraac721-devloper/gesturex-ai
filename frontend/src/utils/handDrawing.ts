import type { HandData } from '../types/protocol';

export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const FINGERTIPS = new Set([4, 8, 12, 16, 20]);

export function drawHandsOnCanvas(
  ctx: CanvasRenderingContext2D,
  hands: HandData[],
  width: number,
  height: number,
): void {
  ctx.clearRect(0, 0, width, height);
  for (const hand of hands) {
    if (hand.landmarks.length < 21) continue;
    const stroke = hand.handedness === 'right' ? '#22d3ee' : '#c084fc';
    const glow = hand.handedness === 'right' ? 'rgba(34,211,238,0.45)' : 'rgba(192,132,252,0.45)';

    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;

    for (const [a, b] of HAND_CONNECTIONS) {
      const p1 = hand.landmarks[a];
      const p2 = hand.landmarks[b];
      ctx.beginPath();
      ctx.moveTo(p1.x * width, p1.y * height);
      ctx.lineTo(p2.x * width, p2.y * height);
      ctx.stroke();
    }

    hand.landmarks.forEach((pt, idx) => {
      const x = pt.x * width;
      const y = pt.y * height;
      const isTip = FINGERTIPS.has(idx);
      ctx.beginPath();
      ctx.arc(x, y, isTip ? 5.5 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#ffffff' : stroke;
      ctx.fill();
      if (isTip) {
        ctx.beginPath();
        ctx.arc(x, y, 8.5, 0, Math.PI * 2);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });
    ctx.restore();
  }
}
