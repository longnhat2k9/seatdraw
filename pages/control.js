import { useEffect, useState, useRef } from 'react';
import SeatGrid from '../components/SeatGrid';
import NameQueue from '../components/NameQueue';
import AssignPopup from '../components/AssignPopup';
import Wheel from '../components/Wheel';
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
  const [swapA, setSwapA] = useState('');
  const [swapB, setSwapB] = useState('');
  const [showTurnBoxes, setShowTurnBoxes] = useState(true);
  const [expandSeats, setExpandSeats] = useState(true);

  // Mục 3: Vòng quay
  const [wheelText, setWheelText] = useState('');
  const [wheel, setWheel] = useState(null);
  const [wheelOffset, setWheelOffset] = useState(0);
  const [wheelRevealed, setWheelRevealed] = useState(false);
  const wheelLoadedRef = useRef(false);

  function parseItems(text) {
    return text
      .split(/[\n,;]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  }

  function applyWheel(data) {
    setWheel(data);
    setWheelOffset(data.server_now - Date.now());
  }

  useEffect(() => {
    let cancelled = false;
    async function refreshWheel(initial) {
      try {
        const data = await fetch('/api/wheel').then((r) => r.json());
        if (cancelled || !data || data.error) return;
        applyWheel(data);
        if (initial) {
          setWheelText((data.items || []).join('\n'));
          wheelLoadedRef.current = true;
        }
      } catch (err) {
        // bỏ qua lỗi mạng tạm thời
      }
    }
    refreshWheel(true);
    const timer = setInterval(() => refreshWheel(false), 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Tự lưu nội dung vòng quay sau khi ngừng gõ để trang xem thấy ngay
  useEffect(() => {
    if (!wheelLoadedRef.current) return;
    const t = setTimeout(() => {
      fetch('/api/wheel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_items', items: parseItems(wheelText) }),
      }).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [wheelText]);
  const [highlightSeats, setHighlightSeats] = useState(new Set());

  const prevAssignmentsRef = useRef({});
  const highlightTimeoutsRef = useRef({});
  const HIGHLIGHT_DURATION_MS = 3000;

  // Cập nhật assignments + tự phát hiện ô vừa được điền tên để nháy xanh 3s
  function applyAssignments(newAssignments) {
    const prevAssignments = prevAssignmentsRef.current;
    const newlyFilled = Object.keys(newAssignments).filter(
      (seatKey) => newAssignments[seatKey] && !prevAssignments[seatKey]
    );

    if (newlyFilled.length > 0) {
      setHighlightSeats((prev) => {
        const next = new Set(prev);
        newlyFilled.forEach((k) => next.add(Number(k)));
        return next;
      });

      newlyFilled.forEach((seatKey) => {
        const numKey = Number(seatKey);
        if (highlightTimeoutsRef.current[numKey]) {
          clearTimeout(highlightTimeoutsRef.current[numKey]);
        }
        highlightTimeoutsRef.current[numKey] = setTimeout(() => {
          setHighlightSeats((prev) => {
            const next = new Set(prev);
            next.delete(numKey);
            return next;
          });
          delete highlightTimeoutsRef.current[numKey];
        }, HIGHLIGHT_DURATION_MS);
      });
    }

    prevAssignmentsRef.current = newAssignments;
    setAssignments(newAssignments);
  }

  async function loadAll() {
    setLoading(true);
    const [cfgRes, stateRes, settingsRes] = await Promise.all([
      fetch('/api/config').then((r) => r.json()),
      fetch('/api/state').then((r) => r.json()),
      fetch('/api/settings').then((r) => r.json()),
    ]);
    setSavedSeats(cfgRes.seats || []);
    setSavedDrawOrder(cfgRes.draw_order || []);
    setQueue(stateRes.queue || []);
    prevAssignmentsRef.current = stateRes.assignments || {};
    setAssignments(stateRes.assignments || {});
    setShowTurnBoxes(settingsRes.show_turn_boxes);
        setExpandSeats(settingsRes.expand_seats !== false);
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    return () => {
      Object.values(highlightTimeoutsRef.current).forEach(clearTimeout);
    };
  }, []);

  // Polling realtime: đồng bộ khi có người khác cùng thao tác
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const [stateRes, settingsRes] = await Promise.all([
          fetch('/api/state').then((r) => r.json()),
          fetch('/api/settings').then((r) => r.json()),
        ]);
        setQueue(stateRes.queue || []);
        applyAssignments(stateRes.assignments || {});
        setShowTurnBoxes(settingsRes.show_turn_boxes);
        setExpandSeats(settingsRes.expand_seats !== false);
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
      const { seats } = parseSeatLayoutFile(buf, file.name);
      setStagedSeats(seats);
    } catch (err) {
      flash('Không đọc được file sơ đồ chỗ ngồi. Kiểm tra lại định dạng .xlsx hoặc .csv');
    }
  }

  async function handleOrderFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    try {
      const order = parseDrawOrderFile(buf, file.name);
      setStagedDrawOrder(order);
    } catch (err) {
      flash('Không đọc được file thứ tự bốc. Kiểm tra lại định dạng .xlsx hoặc .csv');
    }
  }

  async function handleSaveSeats() {
    if (!stagedSeats) {
      flash('Chưa chọn file sơ đồ chỗ ngồi mới');
      return;
    }
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: stagedSeats }),
    });
    if (res.ok) {
      setStagedSeats(null);
      if (seatFileRef.current) seatFileRef.current.value = '';
      await loadAll();
      flash('Đã lưu sơ đồ chỗ ngồi. Mục 2 đã được đặt lại.');
    } else {
      flash('Lưu thất bại, thử lại sau');
    }
  }

  async function handleSaveOrder() {
    if (!stagedDrawOrder) {
      flash('Chưa chọn file thứ tự bốc mới');
      return;
    }
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ draw_order: stagedDrawOrder }),
    });
    if (res.ok) {
      setStagedDrawOrder(null);
      if (orderFileRef.current) orderFileRef.current.value = '';
      await loadAll();
      flash('Đã lưu thứ tự bốc. Mục 2 đã được đặt lại.');
    } else {
      flash('Lưu thất bại, thử lại sau');
    }
  }

  async function handleShuffleSeats() {
    if (!confirm('Xáo trộn ngẫu nhiên số của tất cả các ghế trên sơ đồ?')) return;
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shuffle_seats: true }),
    });
    const data = await res.json();
    if (res.ok) {
      setSavedSeats(data.seats);
      flash('Đã xáo trộn số ghế');
    } else {
      flash(data.message || data.error || 'Xáo trộn thất bại');
    }
  }

  async function handleSwapSeats() {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ swap: { a: swapA, b: swapB } }),
    });
    const data = await res.json();
    if (res.ok) {
      setSavedSeats(data.seats);
      flash(`Đã hoán đổi số ghế ${swapA} và ${swapB}`);
      setSwapA('');
      setSwapB('');
    } else {
      flash(data.message || data.error || 'Hoán đổi thất bại');
    }
  }

  function handleCheckReady() {
    const missing = [];
    if (savedSeats.length === 0) missing.push('Sơ đồ vị trí chỗ ngồi');
    if (savedDrawOrder.length === 0) missing.push('Thứ tự bốc');

    if (missing.length === 0) {
      flash('✅ Đã đủ điều kiện, có thể bắt đầu xếp chỗ!');
    } else {
      flash(`❌ Còn thiếu: ${missing.join(', ')}`);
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
      Object.values(highlightTimeoutsRef.current).forEach(clearTimeout);
      highlightTimeoutsRef.current = {};
      setHighlightSeats(new Set());
      prevAssignmentsRef.current = data.assignments;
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

  async function handleToggleTurnBoxes() {
    const next = !showTurnBoxes;
    setShowTurnBoxes(next); // cập nhật ngay trên UI cho mượt
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ show_turn_boxes: next }),
    });
    if (!res.ok) {
      setShowTurnBoxes(!next); // rollback nếu lưu thất bại
      flash('Không cập nhật được, thử lại sau');
    }
  }

  async function handleToggleExpand() {
    const next = !expandSeats;
    setExpandSeats(next);
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expand_seats: next }),
    });
    if (!res.ok) {
      setExpandSeats(!next);
      flash('Không cập nhật được, thử lại sau');
    }
  }

  // Nối thêm các giá trị mới vào ô nhập vòng quay, bỏ qua giá trị đã có sẵn
  function appendWheelItems(values, label) {
    const existing = new Set(parseItems(wheelText));
    const toAdd = [];
    values.forEach((v) => {
      const str = String(v);
      if (!existing.has(str)) {
        existing.add(str);
        toAdd.push(str);
      }
    });
    if (toAdd.length === 0) {
      flash(`Không có ${label} nào cần thêm (đã có hết hoặc không còn)`);
      return;
    }
    const base = wheelText.trimEnd();
    setWheelText((base ? base + '\n' : '') + toAdd.join('\n'));
    flash(`Đã thêm ${toAdd.length} ${label} vào vòng quay`);
  }

  // Người chưa có chỗ = chưa xếp hoặc đã bấm bỏ qua; thêm số thứ tự bốc của họ
  function handleAddUnseatedPeople() {
    const nums = queue
      .filter((p) => p.status !== 'done')
      .sort((a, b) => a.orderNum - b.orderNum)
      .map((p) => p.orderNum);
    appendWheelItems(nums, 'số thứ tự');
  }

  // Ghế trống = ghế trên sơ đồ chưa có ai
  function handleAddEmptySeats() {
    const nums = savedSeats
      .map((s) => s.number)
      .filter((n) => !assignments[String(n)])
      .sort((a, b) => a - b);
    appendWheelItems(nums, 'số ghế');
  }

  async function handleSpin() {
    if (wheel?.result != null) {
      flash('Hãy bấm Xóa hoặc Bỏ qua kết quả trước khi quay tiếp');
      return;
    }
    const items = parseItems(wheelText);
    if (items.length === 0) {
      flash('Hãy nhập nội dung cho vòng quay');
      return;
    }
    const res = await fetch('/api/wheel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'spin', items }),
    });
    const data = await res.json();
    if (res.ok) applyWheel(data);
    else flash(data.message || data.error || 'Không quay được');
  }

  async function handleDismissResult(remove) {
    const res = await fetch('/api/wheel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dismiss', remove }),
    });
    const data = await res.json();
    if (res.ok) {
      applyWheel(data);
      if (remove) setWheelText((data.items || []).join('\n'));
    } else {
      flash(data.message || data.error || 'Thao tác thất bại');
    }
  }

  async function handleSetWheelMode(mode) {
    setWheel((w) => (w ? { ...w, mode } : w));
    const res = await fetch('/api/wheel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set_mode', mode }),
    });
    if (res.ok) applyWheel(await res.json());
    else flash('Không đổi được chế độ hiển thị');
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
    applyAssignments(data.assignments);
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
      applyAssignments(data.assignments);
      setPopupPerson(null);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Đang tải...</div>;
  }

  const wheelItems = parseItems(wheelText);
  const wheelLocked = wheel?.result != null;
  const wheelMode = wheel?.mode || 'seats';

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-8 space-y-10">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-gray-800">Xếp chỗ ngồi bốc thăm</h1>
        <a
          href="/"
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
            <label className="block font-medium mb-1">Sơ đồ vị trí chỗ ngồi (.xlsx / .csv)</label>
            <p className="text-xs text-gray-500 mb-2">
              File Excel có các ô đã đánh số sẵn theo đúng vị trí không gian của chỗ ngồi.
            </p>
            <input ref={seatFileRef} type="file" accept=".xlsx,.csv" onChange={handleSeatFile} />
            {stagedSeats && (
              <p className="text-xs text-green-700 mt-1">Đã đọc {stagedSeats.length} chỗ (chưa lưu)</p>
            )}
            {!stagedSeats && savedSeats.length > 0 && (
              <p className="text-xs text-gray-500 mt-1">Hiện có {savedSeats.length} chỗ đã lưu</p>
            )}
            <div className="mt-3">
              <button
                type="button"
                onClick={handleSaveSeats}
                disabled={!stagedSeats}
                className="px-3 py-1.5 text-sm rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Lưu
              </button>
            </div>
          </div>

          <div className="bg-white border rounded p-4">
            <label className="block font-medium mb-1">Thứ tự bốc (.xlsx / .csv)</label>
            <p className="text-xs text-gray-500 mb-2">
              Mỗi hàng gồm 2 cột: số thứ tự bốc và tên.
            </p>
            <input ref={orderFileRef} type="file" accept=".xlsx,.csv" onChange={handleOrderFile} />
            {stagedDrawOrder && (
              <p className="text-xs text-green-700 mt-1">Đã đọc {stagedDrawOrder.length} người (chưa lưu)</p>
            )}
            {!stagedDrawOrder && savedDrawOrder.length > 0 && (
              <p className="text-xs text-gray-500 mt-1">Hiện có {savedDrawOrder.length} người đã lưu</p>
            )}
            <div className="mt-3">
              <button
                type="button"
                onClick={handleSaveOrder}
                disabled={!stagedDrawOrder}
                className="px-3 py-1.5 text-sm rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Lưu
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white border rounded p-4 max-w-xl">
          <label className="block font-medium mb-1">Hoán đổi số ghế</label>
          <p className="text-xs text-gray-500 mb-2">
            Nhập số của 2 ô trên sơ đồ để đổi số cho nhau.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              value={swapA}
              onChange={(e) => setSwapA(e.target.value)}
              placeholder="Ô số"
              className="w-24 border rounded px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            <span className="text-gray-500">⇄</span>
            <input
              type="number"
              value={swapB}
              onChange={(e) => setSwapB(e.target.value)}
              placeholder="Ô số"
              className="w-24 border rounded px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            <button
              type="button"
              onClick={handleSwapSeats}
              className="px-3 py-1.5 text-sm rounded bg-blue-600 text-white hover:bg-blue-700"
            >
              Hoán đổi
            </button>
            <button
              type="button"
              onClick={handleShuffleSeats}
              className="px-3 py-1.5 text-sm rounded border border-purple-400 text-purple-700 hover:bg-purple-50"
            >
              🔀 Xáo trộn số ghế
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleReset}
            className="px-4 py-2 rounded border border-red-400 text-red-600 hover:bg-red-50"
          >
            Reset
          </button>
          <button
            onClick={handleCheckReady}
            className="px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700"
          >
            Kiểm tra điều kiện bắt đầu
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
          <button
            type="button"
            onClick={handleToggleTurnBoxes}
            className="px-3 py-1.5 text-sm rounded border border-blue-400 text-blue-700 hover:bg-blue-50"
          >
            {showTurnBoxes ? 'Ẩn' : 'Hiện'} lượt bốc hiện tại / tiếp theo (trang xem)
          </button>
          <button
            type="button"
            onClick={handleToggleExpand}
            className="px-3 py-1.5 text-sm rounded border border-blue-400 text-blue-700 hover:bg-blue-50"
          >
            {expandSeats ? 'Tắt' : 'Bật'} hiệu ứng lan ô khi xếp chỗ
          </button>
        </div>
        <div
          className={`grid gap-4 items-start transition-all ${
            queueCollapsed ? 'md:grid-cols-[1fr_auto]' : 'md:grid-cols-[1fr_340px]'
          }`}
        >
          <SeatGrid
            seats={savedSeats}
            assignments={assignments}
            highlightSeats={highlightSeats}
            expandEnabled={expandSeats}
          />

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
        <h2 className="text-lg font-semibold text-gray-700">Mục 3: Vòng quay</h2>
        <div className="flex flex-wrap gap-6 items-start">
          <div className="shrink-0" style={{ width: 'min(100%, 340px)' }}>
            <Wheel
              items={wheelItems}
              spin={wheel}
              serverOffset={wheelOffset}
              result={wheel?.result ?? null}
              centerLabel={wheelLocked ? '…' : 'QUAY'}
              onCenterClick={handleSpin}
              onRevealChange={setWheelRevealed}
            />
            <p className="text-xs text-gray-500 text-center mt-1">Bấm vào giữa vòng quay để quay</p>

            {wheelRevealed && wheelLocked && (
              <div className="mt-3 border rounded bg-white p-3 text-center space-y-2">
                <p className="text-sm text-gray-500">Kết quả</p>
                <p className="text-3xl font-bold text-blue-700 break-words">{wheel.result}</p>
                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    onClick={() => handleDismissResult(true)}
                    className="px-4 py-1.5 rounded bg-red-600 text-white hover:bg-red-700"
                  >
                    Xóa
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDismissResult(false)}
                    className="px-4 py-1.5 rounded border text-gray-700 hover:bg-gray-100"
                  >
                    Bỏ qua
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-wrap gap-4 items-start" style={{ minWidth: 260 }}>
            <div className="flex-1" style={{ minWidth: 220 }}>
              <label className="block font-medium mb-1">Nội dung vòng quay</label>
              <textarea
                value={wheelText}
                onChange={(e) => setWheelText(e.target.value)}
                disabled={wheelLocked}
                rows={9}
                placeholder={'Mỗi dòng (hoặc cách nhau dấu phẩy) là một ô, ví dụ:\n1\n2\n3'}
                className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-100"
              />
              <p className="text-xs text-gray-500 mt-1">
                {wheelItems.length} ô
                {wheelLocked ? ' · đang khóa cho đến khi bấm Xóa/Bỏ qua' : ''}
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                <button
                  type="button"
                  onClick={handleAddUnseatedPeople}
                  disabled={wheelLocked}
                  className="px-3 py-1.5 text-sm rounded border border-green-500 text-green-700 hover:bg-green-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  + Thêm người chưa có chỗ
                </button>
                <button
                  type="button"
                  onClick={handleAddEmptySeats}
                  disabled={wheelLocked}
                  className="px-3 py-1.5 text-sm rounded border border-green-500 text-green-700 hover:bg-green-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  + Thêm số ghế còn trống
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Màn hình xem hiển thị</p>
              {[
                ['wheel', 'Chỉ hiện vòng quay'],
                ['seats', 'Chỉ hiện chỗ ngồi'],
                ['both', 'Hiện cả 2'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleSetWheelMode(value)}
                  className={`px-3 py-1.5 text-sm rounded border ${
                    wheelMode === value
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-blue-400 text-blue-700 hover:bg-blue-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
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
