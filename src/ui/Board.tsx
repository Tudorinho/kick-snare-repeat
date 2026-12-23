import { memo } from "react";

const WIDTH = 1400;
const HEIGHT = 860;
const CHIPS = [
  [930, 330, 170, 80],
  [120, 360, 110, 100],
  [620, 720, 210, 70],
  [1180, 650, 110, 120],
  [430, 300, 80, 50],
] as const;

/** Paths that turn at 45 degrees, like the copper on a real board. Always the same ones. */
function drawTraces() {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sign = () => (random() > 0.5 ? 1 : -1);
  return Array.from({ length: 80 }, () => {
    const x = Math.round(60 + random() * (WIDTH - 120));
    const y = Math.round(50 + random() * (HEIGHT - 100));
    let path = `M${x} ${y}`;
    for (let turn = 0; turn < 3; turn++) {
      const way = sign();
      path += `h${Math.round(40 + random() * 150) * way}l${18 * way} ${18 * sign()}`;
    }
    return { x, y, path };
  });
}
const traces = drawTraces();

/** The circuit board that shows through the plastic. */
export const Board = memo(function Board() {
  return (
    <svg className="board" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g className="board-copper">
        {traces.map(({ x, y, path }) => (
          <g key={path}>
            <path d={path} fill="none" />
            <circle cx={x} cy={y} r="6" />
          </g>
        ))}
      </g>
      {CHIPS.map(([x, y, width, height]) => (
        <g key={x}>
          <path className="board-pins" d={`M${x + 8} ${y + height / 2}h${width - 16}`} strokeWidth={height + 18} />
          <rect className="board-chip" x={x} y={y} width={width} height={height} rx="4" />
        </g>
      ))}
    </svg>
  );
});
