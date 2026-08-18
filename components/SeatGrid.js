export default function SeatGrid({ seats, assignments }) {
  if (!seats || seats.length === 0) {
    return (
      <div className="text-sm text-gray-500 italic p-4 border rounded bg-white">
        Chưa có sơ đồ chỗ ngồi. Hãy nhập file ở Mục 1 và bấm "Lưu thay đổi".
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
    <div className="border rounded bg-white p-3">
      <div
        className="grid gap-1 w-full"
        style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
      >
        {cells.map(({ r, c, number }) => {
          if (number === undefined) {
            return <div key={`${r}-${c}`} className="seat-cell" />;
          }
          const name = assignments[String(number)];
          return (
            <div
              key={`${r}-${c}`}
              className={`seat-cell rounded border border-gray-200 flex flex-col items-start px-2 py-1 ${
                name ? 'bg-green-50' : 'bg-white'
              }`}
            >
              <span className="flex items-center gap-0.5 text-sm text-gray-700">
                {!name && (
                  <>
                    {number}
                    <svg className="w-3 h-3 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </>
                )}
              </span>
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
