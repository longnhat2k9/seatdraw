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
      <table className="border-collapse mx-auto">
        <tbody>
          {rowsArr.map(({ r, cols }) => (
            <tr key={r}>
              {cols.map(({ c, number }) => {
                if (number === undefined) {
                  return <td key={c} className="seat-cell" />;
                }
                const name = assignments[String(number)];
                return (
                  <td key={c} className="seat-cell p-0.5">
                    <div
                      className={`w-full h-full rounded border flex flex-col items-center justify-center leading-tight ${
                        name ? 'bg-green-100 border-green-400' : 'bg-gray-50 border-gray-300'
                      }`}
                      title={name ? `${number} - ${name}` : `Chỗ ${number}`}
                    >
                      <span className="text-[10px] text-gray-500">{number}</span>
                      {name && (
                        <span className="text-[10px] font-medium text-green-800 truncate max-w-[48px]">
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
