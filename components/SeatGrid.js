import { useRef, useState } from 'react';

const DEFAULT_WIDTH = '100%';
const DEFAULT_HEIGHT = 480;
const MIN_WIDTH = 280;
const MIN_HEIGHT = 220;

export default function SeatGrid({ seats, assignments, highlightSeats, expandEnabled = true, transparent = false }) {
  const containerRef = useRef(null);
  const dragRef = useRef(null);
  const [size, setSize] = useState({ width: null, height: DEFAULT_HEIGHT });

  function handleDragStart(e) {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const point = e.touches ? e.touches[0] : e;

    dragRef.current = {
      startX: point.clientX,
      startY: point.clientY,
      startWidth: rect.width,
      startHeight: rect.height,
    };

    window.addEventListener('mousemove', handleDragMove);
    window.addEventListener('mouseup', handleDragEnd);
    window.addEventListener('touchmove', handleDragMove, { passive: false });
    window.addEventListener('touchend', handleDragEnd);
  }

  function handleDragMove(e) {
    if (!dragRef.current) return;
    if (e.touches) e.preventDefault();
    const point = e.touches ? e.touches[0] : e;
    const { startX, startY, startWidth, startHeight } = dragRef.current;

    const newWidth = Math.max(MIN_WIDTH, startWidth + (point.clientX - startX));
    const newHeight = Math.max(MIN_HEIGHT, startHeight + (point.clientY - startY));

    setSize({ width: newWidth, height: newHeight });
  }

  function handleDragEnd() {
    dragRef.current = null;
    window.removeEventListener('mousemove', handleDragMove);
    window.removeEventListener('mouseup', handleDragEnd);
    window.removeEventListener('touchmove', handleDragMove);
    window.removeEventListener('touchend', handleDragEnd);
  }

  if (!seats || seats.length === 0) {
    return (
      <div className="text-sm text-gray-500 italic p-4 border rounded bg-white">
        Chưa có sơ đồ chỗ ngồi. Hãy nhập file ở Mục 1 và bấm "Lưu".
      </div>
    );
  }

  const maxRow = Math.max(...seats.map((s) => s.row));
  const maxCol = Math.max(...seats.map((s) => s.col));
  const colCount = maxCol + 1;
  const rowCount = maxRow + 1;

  const grid = {};
  seats.forEach((s) => {
    grid[`${s.row}-${s.col}`] = s.number;
  });

  const cells = [];
  for (let r = 0; r <= maxRow; r++) {
    for (let c = 0; c <= maxCol; c++) {
      cells.push({ r, c, number: grid[`${r}-${c}`] });
    }
  }

  return (
    <div
      ref={containerRef}
      className={`relative p-3 overflow-auto ${transparent ? '' : 'border rounded bg-white'}`}
      style={{
        width: size.width ?? DEFAULT_WIDTH,
        height: size.height,
        minWidth: MIN_WIDTH,
        minHeight: MIN_HEIGHT,
      }}
    >
      <div
        className="grid gap-1 w-full h-full"
        style={{
          gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`,
        }}
      >
        {cells.map(({ r, c, number }) => {
          if (number === undefined) {
            return (
              <div
                key={`${r}-${c}`}
                className="seat-cell"
                style={{ gridRow: r + 1, gridColumn: c + 1 }}
              />
            );
          }
          const name = assignments[String(number)];
          const isHighlighted = highlightSeats?.has?.(number);
          return (
            <div
              key={`${r}-${c}`}
              style={{ gridRow: r + 1, gridColumn: c + 1 }}
              className={`seat-cell rounded border border-gray-200 flex flex-col items-center justify-center text-center px-1.5 py-1 transition-colors duration-500 ${
                isHighlighted ? 'bg-blue-200 border-blue-400' : name ? 'bg-green-50' : 'bg-white'
              }`}
            >
              <span className="seat-number text-gray-700">{!name && number}</span>
              {name && <span className="seat-name font-medium text-gray-900">{name}</span>}
            </div>
          );
        })}

        {/* Ô vừa được xếp chỗ: dãn ra che hết các ô cùng bàn (cùng hàng, liền nhau), hiển thị tên thay cho số ghế */}
        {cells.map(({ r, c, number }) => {
          if (!expandEnabled || number === undefined || !highlightSeats?.has?.(number)) return null;
          const name = assignments[String(number)];
          if (!name) return null;

          // "Bàn" = dãy ô có số liền nhau trên cùng hàng, bị ngắt bởi ô trống (lối đi)
          let start = c;
          let end = c;
          while (start > 0 && grid[`${r}-${start - 1}`] !== undefined) start--;
          while (end < maxCol && grid[`${r}-${end + 1}`] !== undefined) end++;

          return (
            <div
              key={`hl-${r}-${c}`}
              style={{ gridRow: r + 1, gridColumn: `${start + 1} / ${end + 2}`, zIndex: 10 }}
              className="seat-cell seat-expanded rounded border border-blue-400 bg-blue-200 flex items-center justify-center text-center px-3 shadow-md"
            >
              <span className="seat-name-big font-semibold text-gray-900">{name}</span>
            </div>
          );
        })}
      </div>

      {/* Tay kéo co giãn kích thước - hoạt động cả chuột lẫn chạm trên điện thoại */}
      <div
        onMouseDown={handleDragStart}
        onTouchStart={handleDragStart}
        className="absolute bottom-0 right-0 w-6 h-6 flex items-end justify-end p-0.5 cursor-nwse-resize touch-none select-none"
        style={{ touchAction: 'none' }}
        title="Kéo để thay đổi kích thước bảng"
      >
        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-gray-400">
          <path
            fill="currentColor"
            d="M14 14H12V12H14V14ZM14 10H12V8H14V10ZM10 14H8V12H10V14ZM14 6H12V4H14V6ZM10 10H8V8H10V10ZM6 14H4V12H6V14Z"
          />
        </svg>
      </div>
    </div>
  );
}
