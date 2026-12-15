import { useRef, useState } from 'react';

// Projeção equiretangular simplificada (viewBox 0 0 1000 500) com continentes e regiões principais
const CONTINENTS = [
  // América do Norte
  'M60,88 L105,68 L155,58 L215,52 L255,66 L282,92 L298,118 L272,142 L252,165 L230,192 L205,212 L192,228 L175,214 L158,196 L138,180 L118,160 L96,136 L75,112 Z',
  // Groenlândia
  'M318,28 L385,20 L422,42 L405,82 L365,98 L335,84 L315,58 Z',
  // América Central & Caribe
  'M192,228 L218,242 L238,262 L252,276 L244,284 L224,270 L205,252 L188,236 Z',
  'M245,232 L278,236 L285,244 L250,242 Z',
  // América do Sul
  'M252,276 L288,270 L328,288 L368,318 L384,348 L368,386 L340,420 L315,456 L296,474 L284,458 L280,418 L272,374 L258,334 L248,298 Z',
  // Europa
  'M452,82 L495,62 L542,58 L578,72 L592,102 L575,134 L555,152 L528,160 L495,158 L468,148 L452,126 Z',
  // Reino Unido e Irlanda
  'M438,98 L450,94 L452,116 L438,118 Z',
  // África
  'M458,176 L508,168 L552,174 L588,204 L615,236 L608,276 L592,316 L568,364 L544,394 L518,388 L502,348 L490,304 L468,268 L446,232 L444,198 Z',
  // Madagascar
  'M612,326 L624,322 L622,360 L608,362 Z',
  // Ásia & Oriente Médio
  'M588,102 L642,68 L715,52 L795,48 L868,62 L922,82 L942,106 L908,132 L878,158 L852,190 L822,216 L792,248 L758,258 L732,232 L702,242 L674,218 L636,210 L605,192 L585,160 L578,130 Z',
  // Japão
  'M882,134 L896,124 L904,146 L888,164 L876,154 Z',
  // Sudeste Asiático / Indonésia / Filipinas
  'M788,268 L818,276 L832,292 L805,296 L782,282 Z',
  'M838,266 L872,272 L878,292 L846,294 Z',
  'M864,224 L876,222 L878,246 L866,248 Z',
  // Austrália
  'M798,334 L854,322 L904,344 L922,382 L904,418 L862,424 L816,408 L792,374 Z',
  // Nova Zelândia
  'M940,418 L954,410 L956,436 L938,448 Z',
];

export default function WorldMap({
  companies = [],
  editable = false,
  selectedPoint = null, // { map_x, map_y }
  activeCompanyId = null,
  onPickPoint,
  onSelectCompany,
  height = 380,
}) {
  const svgRef = useRef(null);
  const [hoveredId, setHoveredId] = useState(null);

  const handleClick = (e) => {
    if (!editable || !onPickPoint || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const y = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);
    onPickPoint({ map_x: Number(x.toFixed(4)), map_y: Number(y.toFixed(4)) });
  };

  const located = companies.filter((c) => c.map_x != null && c.map_y != null);

  return (
    <div className="world-map-wrap" style={{ minHeight: height }}>
      <svg
        ref={svgRef}
        viewBox="0 0 1000 500"
        className={`world-map-svg ${editable ? 'is-editable' : ''}`}
        onClick={handleClick}
        role="img"
        aria-label="Mapa Mundi das Unidades"
      >
        <defs>
          <linearGradient id="oceanGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f2942" />
            <stop offset="100%" stopColor="#091a2c" />
          </linearGradient>
        </defs>

        {/* Oceano */}
        <rect x="0" y="0" width="1000" height="500" fill="url(#oceanGrad)" rx="10" />

        {/* Grade geográfica sutil */}
        <g stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.8">
          {[100, 200, 300, 400, 500, 600, 700, 800, 900].map((vx) => (
            <line key={`vx-${vx}`} x1={vx} y1="0" x2={vx} y2="500" />
          ))}
          {[100, 200, 250, 300, 400].map((hy) => (
            <line
              key={`hy-${hy}`}
              x1="0"
              y1={hy}
              x2="1000"
              y2={hy}
              strokeDasharray={hy === 250 ? '4 4' : undefined}
            />
          ))}
        </g>

        {/* Continentes */}
        <g fill="#2b4c6f" stroke="#47729c" strokeWidth="1.2" strokeLinejoin="round">
          {CONTINENTS.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>

        {/* Marcações das empresas (modo visualização) */}
        {!editable &&
          located.map((c) => {
            const cx = c.map_x * 1000;
            const cy = c.map_y * 500;
            const isActive = activeCompanyId === c.id;
            const isHover = hoveredId === c.id;
            return (
              <g
                key={c.id}
                className={`world-pin ${isActive ? 'is-active' : ''}`}
                transform={`translate(${cx} ${cy})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCompany?.(c);
                }}
                onPointerEnter={() => setHoveredId(c.id)}
                onPointerLeave={() => setHoveredId(null)}
                role="button"
                tabIndex={0}
                aria-label={`Abrir mapa de ${c.name}`}
              >
                <circle r={isHover || isActive ? 18 : 13} className="world-pin-halo" />
                <circle r={isHover || isActive ? 7.5 : 6} className="world-pin-dot" />
                <g transform="translate(0, -14)">
                  <rect
                    x={-Math.max(54, c.name.length * 4.1)}
                    y="-18"
                    width={Math.max(108, c.name.length * 8.2)}
                    height="20"
                    rx="5"
                    className="world-pin-pill"
                  />
                  <text textAnchor="middle" y="-4" className="world-pin-label">
                    {c.name}
                  </text>
                </g>
              </g>
            );
          })}

        {/* Ponto selecionado (modo edição no cadastro da empresa) */}
        {editable && selectedPoint?.map_x != null && selectedPoint?.map_y != null && (
          <g
            className="world-pin is-active"
            transform={`translate(${selectedPoint.map_x * 1000} ${selectedPoint.map_y * 500})`}
            style={{ pointerEvents: 'none' }}
          >
            <circle r="18" className="world-pin-halo" />
            <circle r="7" className="world-pin-dot" />
          </g>
        )}
      </svg>
    </div>
  );
}
