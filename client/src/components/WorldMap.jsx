import { useCallback, useRef, useState } from 'react';
import Icon from './Icons.jsx';

const MIN_SCALE = 1;
const MAX_SCALE = 6;

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

export default function WorldMap({
  companies = [],
  editable = false,
  selectedPoint = null, // { map_x, map_y }
  activeCompanyId = null,
  onPickPoint,
  onSelectCompany,
}) {
  const svgRef = useRef(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 }); // x, y em unidades do viewBox (1000x500)

  const pointersRef = useRef(new Map());
  const dragRef = useRef(null);
  const movedRef = useRef(false);

  const clampView = useCallback((scale, x, y) => {
    const s = clamp(scale, MIN_SCALE, MAX_SCALE);
    const maxOffsetX = 0;
    const minOffsetX = 1000 - 1000 * s;
    const maxOffsetY = 0;
    const minOffsetY = 500 - 500 * s;
    return {
      scale: s,
      x: clamp(x, minOffsetX, maxOffsetX),
      y: clamp(y, minOffsetY, maxOffsetY),
    };
  }, []);

  const zoomAt = useCallback((nextScale, svgX = 500, svgY = 250) => {
    setView((prev) => {
      const s = clamp(nextScale, MIN_SCALE, MAX_SCALE);
      if (s === 1) return { scale: 1, x: 0, y: 0 };
      const ratio = s / prev.scale;
      const nx = svgX - (svgX - prev.x) * ratio;
      const ny = svgY - (svgY - prev.y) * ratio;
      return clampView(s, nx, ny);
    });
  }, [clampView]);

  const clientToSvg = (clientX, clientY) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { sx: 500, sy: 250 };
    return {
      sx: ((clientX - rect.left) / rect.width) * 1000,
      sy: ((clientY - rect.top) / rect.height) * 500,
    };
  };

  const handlePointerDown = (e) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movedRef.current = false;

    if (pointersRef.current.size === 1) {
      dragRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origView: view,
      };
    } else if (pointersRef.current.size === 2) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midClient = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const midSvg = clientToSvg(midClient.x, midClient.y);
      dragRef.current = {
        mode: 'pinch',
        startDist: Math.max(dist, 1),
        midSvg,
        origView: view,
      };
    }
  };

  const handlePointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const d = dragRef.current;
    if (!d) return;

    if (d.mode === 'pinch' && pointersRef.current.size === 2) {
      movedRef.current = true;
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextScale = clamp(d.origView.scale * (dist / d.startDist), MIN_SCALE, MAX_SCALE);
      const ratio = nextScale / d.origView.scale;
      const nx = d.midSvg.sx - (d.midSvg.sx - d.origView.x) * ratio;
      const ny = d.midSvg.sy - (d.midSvg.sy - d.origView.y) * ratio;
      setView(clampView(nextScale, nx, ny));
      return;
    }

    if (d.mode === 'pan' && pointersRef.current.size === 1) {
      const dxPx = e.clientX - d.startX;
      const dyPx = e.clientY - d.startY;
      if (Math.hypot(dxPx, dyPx) > 4) movedRef.current = true;
      if (d.origView.scale <= 1) return;
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const dxSvg = (dxPx / rect.width) * 1000;
      const dySvg = (dyPx / rect.height) * 500;
      setView(clampView(d.origView.scale, d.origView.x + dxSvg, d.origView.y + dySvg));
    }
  };

  const handlePointerUp = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      dragRef.current = null;
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const { sx, sy } = clientToSvg(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.25 : 0.8;
    zoomAt(view.scale * factor, sx, sy);
  };

  const handleClick = (e) => {
    if (movedRef.current) return;
    if (!editable || !onPickPoint || !svgRef.current) return;
    const { sx, sy } = clientToSvg(e.clientX, e.clientY);
    const mapX = (sx - view.x) / view.scale / 1000;
    const mapY = (sy - view.y) / view.scale / 500;
    onPickPoint({
      map_x: Number(clamp(mapX, 0, 1).toFixed(4)),
      map_y: Number(clamp(mapY, 0, 1).toFixed(4)),
    });
  };

  const located = companies.filter((c) => c.map_x != null && c.map_y != null);
  const pinInvScale = 1 / Math.pow(view.scale, 0.72);

  return (
    <div className="world-map-wrap">
      <svg
        ref={svgRef}
        viewBox="0 0 1000 500"
        className={`world-map-svg ${editable ? 'is-editable' : ''} ${view.scale > 1 ? 'is-zoomed' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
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
        <rect x="0" y="0" width="1000" height="500" fill="url(#oceanGrad)" />
        <rect x="0" y="0" width="1000" height="500" fill="url(#oceanLight)" />

        <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
          {/* Grade geográfica sutil */}
          <g stroke="rgba(148, 163, 184, 0.14)" strokeWidth={0.8 / view.scale}>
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
                strokeDasharray={hy === 250 ? `${4 / view.scale} ${4 / view.scale}` : undefined}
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
                  transform={`translate(${cx} ${cy}) scale(${pinInvScale})`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!movedRef.current) onSelectCompany?.(c);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCompany?.(c);
                    }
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
              transform={`translate(${selectedPoint.map_x * 1000} ${selectedPoint.map_y * 500}) scale(${pinInvScale})`}
              style={{ pointerEvents: 'none' }}
            >
              <circle r="18" className="world-pin-halo" />
              <circle r="7" className="world-pin-dot" />
            </g>
          )}
        </g>
      </svg>

      {/* Controles de zoom (essenciais em dispositivos móveis e desktop) */}
      <div className="world-zoom-controls" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="world-zoom-btn"
          onClick={() => zoomAt(view.scale * 1.4)}
          disabled={view.scale >= MAX_SCALE}
          title="Aproximar mapa"
          aria-label="Aproximar mapa"
        >
          <Icon name="plus" size={16} />
        </button>
        <button
          type="button"
          className="world-zoom-btn"
          onClick={() => zoomAt(view.scale / 1.4)}
          disabled={view.scale <= MIN_SCALE}
          title="Afastar mapa"
          aria-label="Afastar mapa"
        >
          <Icon name="minus" size={16} />
        </button>
        {view.scale > 1 && (
          <button
            type="button"
            className="world-zoom-btn"
            onClick={() => setView({ scale: 1, x: 0, y: 0 })}
            title="Ajustar mapa inteiro"
            aria-label="Ajustar mapa inteiro"
          >
            <Icon name="fit" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
