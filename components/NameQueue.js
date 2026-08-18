export default function NameQueue({ queue, onClickName }) {
  if (!queue || queue.length === 0) {
    return (
      <div className="text-sm text-gray-500 italic p-4 border rounded bg-white">
        Chưa có danh sách thứ tự bốc.
      </div>
    );
  }

  return (
    <div className="border rounded bg-white overflow-hidden">
      <div className="grid grid-cols-[auto_1fr_auto] bg-gray-100 text-xs font-semibold px-3 py-2 border-b">
        <span className="w-8">#</span>
        <span>Tên</span>
        <span>Trạng thái</span>
      </div>
      <div className="max-h-[560px] overflow-y-auto">
        {queue.map((p) => (
          <button
            key={p.name}
            onClick={() => onClickName(p)}
            className={`w-full grid grid-cols-[auto_1fr_auto] items-center px-3 py-2 text-sm text-left border-b last:border-b-0 hover:bg-blue-50 transition ${
              p.status === 'done'
                ? 'bg-green-50'
                : p.status === 'skipped'
                ? 'bg-yellow-50'
                : 'bg-white'
            }`}
          >
            <span className="w-8 text-gray-400">{p.orderNum}</span>
            <span className="font-medium truncate pr-2">{p.name}</span>
            <span className="text-xs">
              {p.status === 'done' && (
                <span className="text-green-700">Ghế {p.seatNumber}</span>
              )}
              {p.status === 'skipped' && <span className="text-yellow-700">Bỏ qua</span>}
              {p.status === 'pending' && <span className="text-gray-400">Chờ</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
