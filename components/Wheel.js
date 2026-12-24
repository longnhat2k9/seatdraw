import { useEffect, useMemo, useRef, useState } from 'react';

const CX = 200;
const CY = 200;
const R = 180;
const HUB = 46;

function polar(r, deg) {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)];
}

function easeOutQuart(p) {
  return 1 - Math.pow(1 - p, 4);
}

// spin: { from_angle, to_angle, started_at, duration_ms } (giờ server), serverOffset = giờ server - giờ máy
export default function Wheel({
  items = [],
  spin,
  serverOffset = 0,
  result = null,
  centerLabel = '',
  onCenterClick,
  onRevealChange,
}) {
  const gRef = useRef(null);
  const offsetRef = useRef(serverOffset);
  offsetRef.current = serverOffset;
  const onRevealRef = useRef(onRevealChange);
  onRevealRef.current = onRevealChange;
  const revealedRef = useRef(false);
  const [revealed, setRevealed] = useState(false);

  function setRevealedBoth(v) {
    if (revealedRef.current === v) return;
    revealedRef.current = v;
    setRevealed(v);
    if (onRevealRef.current) onRevealRef.current(v);
  }

  const from = spin?.from_angle ?? 0;
  const to = spin?.to_angle ?? 0;
  const startedAt = spin?.started_at ?? null;
  const duration = spin?.duration_ms ?? 6000;

  useEffect(() => {
    let raf;
    const g = gRef.current;
    function frame() {
      if (!g) return;
      const now = Date.now() + offsetRef.current;
      const p = startedAt == null ? 1 : (now - startedAt) / duration;
      if (p >= 1) {
        g.setAttribute('transform', `rotate(${to} ${CX} ${CY})`);
        setRevealedBoth(true);
        return;
      }
      const angle = from + (to - from) * easeOutQuart(Math.max(0, p));
      g.setAttribute('transform', `rotate(${angle} ${CX} ${CY})`);
      setRevealedBoth(false);
      raf = requestAnimationFrame(frame);
    }
    frame();
    return () => cancelAnimationFrame(raf);
  }, [from, to, startedAt, duration]);

  const n = items.length;
  const itemsKey = items.join('\u0001');

  const slices = useMemo(() => {
    if (n === 0) return null;
    const s = 360 / n;
    return items.map((label, i) => {
      const color = `hsl(${(i * 137.5) % 360} 70% 66%)`;
      const a0 = i * s;
      const a1 = (i + 1) * s;
      const mid = a0 + s / 2;
      const textR = HUB + (R - HUB) / 2 + 6;
      const arcLen = (textR * s * Math.PI) / 180;
      const maxByWidth = (R - HUB - 24) / (Math.max(1, label.length) * 0.62);
      const font = Math.max(6, Math.min(22, arcLen * 0.7, maxByWidth));

      let shape;
      if (n === 1) {
        shape = <circle cx={CX} cy={CY} r={R} fill={color} />;
      } else {
        const [x0, y0] = polar(R, a0);
        const [x1, y1] = polar(R, a1);
        const large = s > 180 ? 1 : 0;
        shape = (
          <path
            d={`M ${CX} ${CY} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`}
            fill={color}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        );
      }
      return (
        <g key={i}>
          {shape}
          <text
            transform={`rotate(${mid - 90} ${CX} ${CY})`}
            x={CX + textR}
            y={CY}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={font}
            fontWeight="700"
            fill="#111827"
          >
            {label}
          </text>
        </g>
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  const showResult = revealed && result != null;
  const hubText = showResult ? String(result) : centerLabel;
  const hubFont = showResult
    ? Math.max(11, Math.min(40, 80 / (Math.max(1, hubText.length) * 0.6)))
    : 20;

  return (
    <svg viewBox="0 0 400 400" style={{ width: '100%', height: 'auto', display: 'block' }}>
      <g ref={gRef}>
        {n === 0 ? (
          <>
            <circle cx={CX} cy={CY} r={R} fill="#e5e7eb" />
            <text x={CX} y={CY - 70} textAnchor="middle" fontSize="18" fill="#6b7280">
              Chưa có nội dung
            </text>
          </>
        ) : (
          slices
        )}
      </g>
      <circle cx={CX} cy={CY} r={R} fill="none" stroke="#374151" strokeWidth="4" />

      {/* Mũi tên cố định ở trên cùng */}
      <polygon points="184,6 216,6 200,40" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />

      {/* Nút giữa: bấm để quay, kết quả hiện ở đây */}
      <g
        onClick={onCenterClick}
        style={{ cursor: onCenterClick ? 'pointer' : 'default' }}
      >
        <circle cx={CX} cy={CY} r={HUB} fill="#ffffff" stroke="#374151" strokeWidth="3" />
        <text
          x={CX}
          y={CY}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={hubFont}
          fontWeight="800"
          fill={showResult ? '#1d4ed8' : '#374151'}
          style={{ userSelect: 'none' }}
        >
          {hubText}
        </text>
      </g>
    </svg>
  );
}
