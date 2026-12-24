import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import SeatGrid from '../components/SeatGrid';
import Wheel from '../components/Wheel';

const POLL_INTERVAL_MS = 1500;
const WHEEL_POLL_MS = 800;
const HIGHLIGHT_DURATION_MS = 3000;

export default function DisplayPage() {
  const [seats, setSeats] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [queue, setQueue] = useState([]);
  const [highlightSeats, setHighlightSeats] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [showTurnBoxes, setShowTurnBoxes] = useState(true);
  const [expandSeats, setExpandSeats] = useState(true);
  const [wheel, setWheel] = useState(null);
  const [wheelOffset, setWheelOffset] = useState(0);

  const prevAssignmentsRef = useRef({});
  const timeoutsRef = useRef({});

  useEffect(() => {
    let cancelled = false;

    async function fetchOnce() {
      try {
        const [cfg, state, settings] = await Promise.all([
          fetch('/api/config').then((r) => r.json()),
          fetch('/api/state').then((r) => r.json()),
          fetch('/api/settings').then((r) => r.json()),
        ]);
        if (cancelled) return;

        setSeats(cfg.seats || []);
        setShowTurnBoxes(settings.show_turn_boxes);
        setExpandSeats(settings.expand_seats !== false);

        const newAssignments = state.assignments || {};
        const prevAssignments = prevAssignmentsRef.current;

        // Tìm những ghế vừa mới được điền tên (trước đó chưa có, giờ đã có)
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
            if (timeoutsRef.current[numKey]) {
              clearTimeout(timeoutsRef.current[numKey]);
            }
            timeoutsRef.current[numKey] = setTimeout(() => {
              setHighlightSeats((prev) => {
                const next = new Set(prev);
                next.delete(numKey);
                return next;
              });
              delete timeoutsRef.current[numKey];
            }, HIGHLIGHT_DURATION_MS);
          });
        }

        prevAssignmentsRef.current = newAssignments;
        setAssignments(newAssignments);
        setQueue(state.queue || []);
        setLoading(false);
      } catch (err) {
        // bỏ qua lỗi mạng tạm thời, thử lại ở lần poll kế tiếp
      }
    }

    fetchOnce();
    const timer = setInterval(fetchOnce, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
      Object.values(timeoutsRef.current).forEach(clearTimeout);
    };
  }, []);

  // Vòng quay: poll nhanh hơn để mọi trang bắt đầu quay gần như cùng lúc
  useEffect(() => {
    let cancelled = false;
    async function fetchWheel() {
      try {
        const data = await fetch('/api/wheel').then((r) => r.json());
        if (cancelled || !data || data.error) return;
        setWheel(data);
        setWheelOffset(data.server_now - Date.now());
      } catch (err) {
        // bỏ qua lỗi mạng tạm thời
      }
    }
    fetchWheel();
    const timer = setInterval(fetchWheel, WHEEL_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Nền trong suốt để chiếu qua OBS (Browser Source), chỉ trang xem dùng
  const transparentBg = (
    <Head>
      <style>{'html, body { background: transparent !important; }'}</style>
    </Head>
  );

  const mode = wheel?.mode || 'seats';
  const showSeats = mode !== 'wheel';
  const showWheel = mode !== 'seats';

  if (loading && mode !== 'wheel') {
    return (
      <>
        {transparentBg}
        <div className="p-8 text-center text-gray-500">Đang tải...</div>
      </>
    );
  }

  const pendingList = queue.filter((p) => p.status === 'pending');
  const currentTurn = pendingList[0] || null;
  const nextTurn = pendingList[1] || null;

  const wheelEl = wheel ? (
    <Wheel
      items={wheel.items}
      spin={wheel}
      serverOffset={wheelOffset}
      result={wheel.result}
    />
  ) : null;

  return (
    <>
      {transparentBg}

      {showSeats && (
        <div
          className={mode === 'both' ? 'p-4 sm:p-8' : 'max-w-6xl mx-auto p-4 sm:p-8'}
          // Chế độ "cả 2": chừa cột bên phải cho vòng quay, bảng tự co lại
          style={mode === 'both' ? { paddingRight: 'calc(min(28vw, 340px) + 48px)' } : undefined}
        >
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Sơ đồ chỗ ngồi</h1>
          <SeatGrid
            seats={seats}
            assignments={assignments}
            highlightSeats={highlightSeats}
            expandEnabled={expandSeats}
            transparent
          />

          {showTurnBoxes && (
            <div className="grid sm:grid-cols-2 gap-4 mt-4">
              <div className="border rounded bg-white p-4 text-center">
                <p className="text-sm text-gray-500 mb-1">Lượt bốc hiện tại</p>
                <p className="text-2xl font-bold text-blue-700 truncate">
                  {currentTurn ? currentTurn.name : '—'}
                </p>
              </div>
              <div className="border rounded bg-white p-4 text-center">
                <p className="text-sm text-gray-500 mb-1">Lượt bốc tiếp theo</p>
                <p className="text-2xl font-bold text-gray-700 truncate">
                  {nextTurn ? nextTurn.name : '—'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {showWheel && wheelEl && mode === 'wheel' && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div style={{ width: 'min(88vh, 88vw)' }}>{wheelEl}</div>
        </div>
      )}

      {showWheel && wheelEl && mode === 'both' && (
        <div className="fixed right-4 bottom-4" style={{ width: 'min(28vw, 340px)' }}>
          {wheelEl}
        </div>
      )}
    </>
  );
}
