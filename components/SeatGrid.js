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

  const grid = {};
  seats.forEach((s) => {
    grid[`${s.row}-${s.col}`] = s.number;
  });

  const rowsArr = [];
  for (let r = 0; r <= maxRow; r++) {
    const cols = [];
    for (let c = 0; c <= maxCol; c++) {
      const number = grid[`${r}-${c}`];
      cols.push({ c, number });
    }
    rowsArr.push({ r, cols });
  }

  return (
    <div className="overflow-auto border rounded bg-white p-3">
      <table className="border-collapse mx-auto table-fixed">
        <tbody>
          {rowsArr.map(({ r, cols }) => (
            <tr key={r}>
              {cols.map(({ c, number }) => {
                if (number === undefined) {
                  return <td key={c} className="seat-cell border border-transparent" />;
                }
                const name = assignments[String(number)];
                return (
                  <td key={c} className="seat-cell border border-gray-200 p-1 align-top">
                    <div
                      className={`w-full h-full rounded flex flex-col items-start px-2 py-1 ${
                        name ? 'bg-green-50' : 'bg-white'
                      }`}
                    >
                      <span className="flex items-center gap-0.5 text-sm text-gray-700">
                        {number}
                        <svg className="w-3 h-3 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                          <path
                            fillRule="evenodd"
                            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </span>
                      {name && (
                        <span className="text-sm font-medium text-gray-900 leading-snug whitespace-normal break-words mt-0.5">
                          {name}
                        </span>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
