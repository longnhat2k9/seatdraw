export default function SeatGrid({ seats, assignments, highlightSeats }) {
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
      className="border rounded bg-white p-3 resize overflow-auto"
      style={{ minWidth: 280, minHeight: 220, width: '100%', height: 480 }}
    >
      <div
        className="grid gap-1 w-full"
        style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
      >
        {cells.map(({ r, c, number }) => {
          if (number === undefined) {
            return <div key={`${r}-${c}`} className="seat-cell" />;
          }
          const name = assignments[String(number)];
          const isHighlighted = highlightSeats?.has?.(number);
          return (
            <div
              key={`${r}-${c}`}
              className={`seat-cell rounded border border-gray-200 flex flex-col items-start px-2 py-1 transition-colors duration-500 ${
                isHighlighted ? 'bg-blue-200 border-blue-400' : name ? 'bg-green-50' : 'bg-white'
              }`}
            >
              <span className="text-sm text-gray-700">{!name && number}</span>
              {name && (
                <span className="text-sm font-medium text-gray-900 leading-snug whitespace-normal break-words mt-0.5">
                  {name}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
