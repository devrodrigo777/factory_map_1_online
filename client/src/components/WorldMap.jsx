import { useRef, useState } from 'react';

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
          <filter id="countryShadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#020617" floodOpacity="0.38" />
          </filter>
          <radialGradient id="oceanLight" cx="50%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#173854" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#091a2c" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Oceano */}
        <rect x="0" y="0" width="1000" height="500" fill="url(#oceanGrad)" rx="10" />
        <rect x="0" y="0" width="1000" height="500" fill="url(#oceanLight)" rx="10" />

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

        {/* Mapa real de países */}
        <image
          href="/world.svg"
          x="0"
          y="0"
          width="1000"
          height="500"
          preserveAspectRatio="none"
          filter="url(#countryShadow)"
        />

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
