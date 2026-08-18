import { useState, useEffect } from 'react';

export default function AssignPopup({ person, onCancel, onSkip, onSave, error }) {
  const [value, setValue] = useState('');

  useEffect(() => {
    setValue(person?.seatNumber != null ? String(person.seatNumber) : '');
  }, [person]);

  if (!person) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-sm p-5">
        <h3 className="text-lg font-semibold mb-3">{person.name}</h3>

        <label className="block text-sm text-gray-600 mb-1">Nhập số vị trí chỗ ngồi</label>
        <input
          type="number"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-full border rounded px-3 py-2 mb-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          placeholder="VD: 12"
        />
        {error && <p className="text-red-600 text-sm mb-2">{error}</p>}

        <div className="flex justify-between gap-2 mt-4">
          <button
            onClick={onCancel}
            className="flex-1 px-3 py-2 rounded border text-gray-700 hover:bg-gray-100"
          >
            Hủy
          </button>
          <button
            onClick={() => onSkip(person)}
            className="flex-1 px-3 py-2 rounded border border-yellow-400 text-yellow-700 hover:bg-yellow-50"
          >
            Bỏ qua
          </button>
          <button
            onClick={() => onSave(person, value)}
            className="flex-1 px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
