import { useEffect, useState, useRef } from 'react';
import SeatGrid from '../components/SeatGrid';
import NameQueue from '../components/NameQueue';
import AssignPopup from '../components/AssignPopup';
import { parseSeatLayoutFile, parseDrawOrderFile } from '../lib/parseXlsx';

export default function Home() {
  // Cấu hình đã lưu (mục 1)
  const [savedSeats, setSavedSeats] = useState([]);
  const [savedDrawOrder, setSavedDrawOrder] = useState([]);

  // Dữ liệu đang được nhập (chưa lưu)
  const [stagedSeats, setStagedSeats] = useState(null);
  const [stagedDrawOrder, setStagedDrawOrder] = useState(null);
  const seatFileRef = useRef(null);
  const orderFileRef = useRef(null);

  // Trạng thái mục 2
  const [queue, setQueue] = useState([]);
  const [assignments, setAssignments] = useState({});

  const [popupPerson, setPopupPerson] = useState(null);
  const [popupError, setPopupError] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [queueCollapsed, setQueueCollapsed] = useState(false);

  // Mục 3: Nhạc nền (chỉ điều khiển, phát thật ở trang /display)
  const [musicUrlInput, setMusicUrlInput] = useState('');
  const [musicState, setMusicState] = useState({ url: '', is_playing: false, replay_token: 0 });

  async function loadAll() {
    setLoading(true);
    const [cfgRes, stateRes, musicRes] = await Promise.all([
      fetch('/api/config').then((r) => r.json()),
      fetch('/api/state').then((r) => r.json()),
      fetch('/api/music').then((r) => r.json()),
    ]);
    setSavedSeats(cfgRes.seats || []);
    setSavedDrawOrder(cfgRes.draw_order || []);
    setQueue(stateRes.queue || []);
    setAssignments(stateRes.assignments || {});
    setMusicState(musicRes);
    setMusicUrlInput(musicRes.url || '');
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  // Polling realtime: đồng bộ khi có người khác cùng thao tác
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const [stateRes, musicRes] = await Promise.all([
          fetch('/api/state').then((r) => r.json()),
          fetch('/api/music').then((r) => r.json()),
        ]);
        setQueue(stateRes.queue || []);
        setAssignments(stateRes.assignments || {});
        setMusicState(musicRes);
      } catch (err) {
        // bỏ qua lỗi mạng tạm thời
      }
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  function flash(msg) {
    setMessage(msg);
    setTimeout(() => setMessage(''), 3000);
  }

  async function handleSeatFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    try {
      const { seats } = parseSeatLayoutFile(buf);
      setStagedSeats(seats);
    } catch (err) {
      flash('Không đọc được file sơ đồ chỗ ngồi. Kiểm tra lại định dạng .xlsx');
    }
  }

  async function handleOrderFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    try {
      const order = parseDrawOrderFile(buf);
      setStagedDrawOrder(order);
    } catch (err) {
      flash('Không đọc được file thứ tự bốc. Kiểm tra lại định dạng .xlsx');
    }
  }

  function handleCancelChanges() {
    setStagedSeats(null);
    setStagedDrawOrder(null);
    if (seatFileRef.current) seatFileRef.current.value = '';
    if (orderFileRef.current) orderFileRef.current.value = '';
    flash('Đã hủy các thay đổi chưa lưu');
  }

  async function handleSaveChanges() {
    const seatsToSave = stagedSeats ?? savedSeats;
    const orderToSave = stagedDrawOrder ?? savedDrawOrder;

    if (seatsToSave.length === 0 || orderToSave.length === 0) {
      flash('Cần có cả sơ đồ chỗ ngồi và thứ tự bốc trước khi lưu');
      return;
    }

    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: seatsToSave, draw_order: orderToSave }),
    });

    if (res.ok) {
      setStagedSeats(null);
      setStagedDrawOrder(null);
      if (seatFileRef.current) seatFileRef.current.value = '';
      if (orderFileRef.current) orderFileRef.current.value = '';
      await loadAll();
      flash('Đã lưu thay đổi. Mục 2 đã được đặt lại theo cấu hình mới.');
    } else {
      flash('Lưu thất bại, thử lại sau');
    }
  }

  async function handleReset() {
    if (!confirm('Đặt lại toàn bộ trạng thái xếp chỗ về ban đầu?')) return;
    const res = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    });
    const data = await res.json();
    if (res.ok) {
      setQueue(data.queue);
      setAssignments(data.assignments);
      flash('Đã đặt lại trạng thái xếp chỗ');
    }
  }

  async function handleShuffle() {
    if (!confirm('Xáo trộn ngẫu nhiên thứ tự những người chưa bốc?')) return;
    const res = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'shuffle' }),
    });
    const data = await res.json();
    if (res.ok) {
      setQueue(data.queue);
      flash('Đã xáo trộn thứ tự bốc');
    } else {
      flash(data.message || data.error || 'Xáo trộn thất bại');
    }
  }

  async function handleLoadMusic() {
    const url = musicUrlInput.trim();
    if (!url) return;
    const res = await fetch('/api/music', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'load', url }),
    });
    const data = await res.json();
    if (res.ok) {
      setMusicState(data);
      flash('Đã tải nhạc, đang phát trên trang xem');
    }
  }

  async function togglePlay() {
    const res = await fetch('/api/music', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: musicState.is_playing ? 'pause' : 'play' }),
    });
    const data = await res.json();
    if (res.ok) setMusicState(data);
  }

  async function handleReplay() {
    const res = await fetch('/api/music', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'replay' }),
    });
    const data = await res.json();
    if (res.ok) setMusicState(data);
  }

  function openPopup(person) {
    setPopupError('');
    setPopupPerson(person);
  }

  async function handleSave(person, value) {
    const seatNumber = Number(value);
    if (!value || Number.isNaN(seatNumber)) {
      setPopupError('Vui lòng nhập một số hợp lệ');
      return;
    }
    const res = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'assign', name: person.name, seatNumber }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPopupError(data.message || data.error || 'Lỗi không xác định');
      return;
    }
    setQueue(data.queue);
    setAssignments(data.assignments);
    setPopupPerson(null);
  }

  async function handleSkip(person) {
    const res = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'skip', name: person.name }),
    });
    const data = await res.json();
    if (res.ok) {
      setQueue(data.queue);
      setAssignments(data.assignments);
      setPopupPerson(null);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Đang tải...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-8 space-y-10">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-gray-800">Xếp chỗ ngồi bốc thăm</h1>
        <a
          href="/display"
          target="_blank"
          rel="noreferrer"
          className="text-sm px-3 py-1.5 rounded border border-blue-400 text-blue-700 hover:bg-blue-50"
        >
          Mở trang hiển thị riêng ↗
        </a>
      </div>

      {message && (
        <div className="bg-blue-50 border border-blue-300 text-blue-800 text-sm px-4 py-2 rounded">
          {message}
        </div>
      )}

      {/* MỤC 1 */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-700">Mục 1: Nhập dữ liệu</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-white border rounded p-4">
            <label className="block font-medium mb-1">Sơ đồ vị trí chỗ ngồi (.xlsx)</label>
            <p className="text-xs text-gray-500 mb-2">
              File Excel có các ô đã đánh số sẵn theo đúng vị trí không gian của chỗ ngồi.
            </p>
            <input ref={seatFileRef} type="file" accept=".xlsx" onChange={handleSeatFile} />
            {stagedSeats && (
              <p className="text-xs text-green-700 mt-1">Đã đọc {stagedSeats.length} chỗ (chưa lưu)</p>
            )}
            {!stagedSeats && savedSeats.length > 0 && (
              <p className="text-xs text-gray-500 mt-1">Hiện có {savedSeats.length} chỗ đã lưu</p>
            )}
          </div>

          <div className="bg-white border rounded p-4">
            <label className="block font-medium mb-1">Thứ tự bốc (.xlsx)</label>
            <p className="text-xs text-gray-500 mb-2">
              Mỗi hàng gồm 2 cột: số thứ tự bốc và tên.
            </p>
            <input ref={orderFileRef} type="file" accept=".xlsx" onChange={handleOrderFile} />
            {stagedDrawOrder && (
              <p className="text-xs text-green-700 mt-1">Đã đọc {stagedDrawOrder.length} người (chưa lưu)</p>
            )}
            {!stagedDrawOrder && savedDrawOrder.length > 0 && (
              <p className="text-xs text-gray-500 mt-1">Hiện có {savedDrawOrder.length} người đã lưu</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleCancelChanges}
            className="px-4 py-2 rounded border text-gray-700 hover:bg-gray-100"
          >
            Hủy thay đổi
          </button>
          <button
            onClick={handleSaveChanges}
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
          >
            Lưu thay đổi
          </button>
          <button
            onClick={handleReset}
            className="px-4 py-2 rounded border border-red-400 text-red-600 hover:bg-red-50"
          >
            Reset
          </button>
        </div>
      </section>

      {/* MỤC 2 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-semibold text-gray-700">Mục 2: Xếp chỗ</h2>
          <button
            type="button"
            onClick={handleShuffle}
            className="px-3 py-1.5 text-sm rounded border border-purple-400 text-purple-700 hover:bg-purple-50"
          >
            🔀 Xáo trộn danh sách bốc
          </button>
        </div>
        <div
          className={`grid gap-4 items-start transition-all ${
            queueCollapsed ? 'md:grid-cols-[1fr_auto]' : 'md:grid-cols-[1fr_340px]'
          }`}
        >
          <SeatGrid seats={savedSeats} assignments={assignments} />

          <div className="flex md:items-start gap-2">
            <button
              type="button"
              onClick={() => setQueueCollapsed((v) => !v)}
              title={queueCollapsed ? 'Mở rộng danh sách tên' : 'Thu gọn danh sách tên'}
              className="shrink-0 h-9 w-9 flex items-center justify-center rounded border bg-white text-gray-600 hover:bg-gray-100"
            >
              {queueCollapsed ? '\u2039' : '\u203A'}
            </button>
            {!queueCollapsed && (
              <div className="flex-1 min-w-0">
                <NameQueue queue={queue} onClickName={openPopup} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* MỤC 3 */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-700">Mục 3: Nhạc nền</h2>
        <p className="text-xs text-gray-500 -mt-2">
          Nhạc chỉ phát trên{' '}
          <a href="/display" target="_blank" rel="noreferrer" className="text-blue-600 underline">
            trang hiển thị riêng
          </a>
          , trang điều khiển này chỉ dùng để ra lệnh.
        </p>
        <div className="bg-white border rounded p-4 max-w-xl space-y-3">
          <div>
            <label className="block font-medium mb-1">Link nhạc</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={musicUrlInput}
                onChange={(e) => setMusicUrlInput(e.target.value)}
                placeholder="https://.../nhac.mp3"
                className="flex-1 border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
              <button
                onClick={handleLoadMusic}
                className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
              >
                Tải nhạc
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Dán link file nhạc phát trực tiếp được (.mp3, .wav, .ogg...)
            </p>
          </div>

          {musicState.url && (
            <>
              <p className="text-xs text-gray-500 truncate">Đang tải: {musicState.url}</p>
              <div className="flex gap-3">
                <button
                  onClick={togglePlay}
                  className="px-4 py-2 rounded border text-gray-700 hover:bg-gray-100"
                >
                  {musicState.is_playing ? '⏸ Tạm dừng' : '▶️ Phát'}
                </button>
                <button
                  onClick={handleReplay}
                  className="px-4 py-2 rounded border text-gray-700 hover:bg-gray-100"
                >
                  ⏮ Replay
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      <AssignPopup
        person={popupPerson}
        error={popupError}
        onCancel={() => setPopupPerson(null)}
        onSkip={handleSkip}
        onSave={handleSave}
      />
    </div>
  );
}
