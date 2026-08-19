import { useEffect, useRef, useState } from 'react';
import SeatGrid from '../components/SeatGrid';

const POLL_INTERVAL_MS = 1500;
const HIGHLIGHT_DURATION_MS = 3000;

export default function DisplayPage() {
  const [seats, setSeats] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [queue, setQueue] = useState([]);
  const [highlightSeats, setHighlightSeats] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [musicState, setMusicState] = useState({ url: '', is_playing: false, replay_token: 0 });
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  const prevAssignmentsRef = useRef({});
  const timeoutsRef = useRef({});
  const audioRef = useRef(null);
  const lastUrlRef = useRef('');
  const lastReplayTokenRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function fetchOnce() {
      try {
        const [cfg, state, music] = await Promise.all([
          fetch('/api/config').then((r) => r.json()),
          fetch('/api/state').then((r) => r.json()),
          fetch('/api/music').then((r) => r.json()),
        ]);
        if (cancelled) return;

        setSeats(cfg.seats || []);
        setMusicState(music);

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

  // Điều khiển audio thật dựa trên trạng thái đồng bộ từ server
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !musicState.url) return;

    // Bài nhạc thay đổi -> nạp lại nguồn
    if (musicState.url !== lastUrlRef.current) {
      lastUrlRef.current = musicState.url;
      audio.src = musicState.url;
      audio.load();
    }

    // Replay được bấm -> tua về đầu
    if (musicState.replay_token !== lastReplayTokenRef.current) {
      lastReplayTokenRef.current = musicState.replay_token;
      audio.currentTime = 0;
    }

    if (!audioUnlocked) return;

    if (musicState.is_playing) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [musicState, audioUnlocked]);

  function handleUnlockAudio() {
    const audio = audioRef.current;
    setAudioUnlocked(true);
    if (!audio) return;
    if (musicState.is_playing) {
      audio.play().catch(() => {});
    } else {
      // "Mở khóa" quyền phát nhạc bằng một cử chỉ của người dùng
      audio
        .play()
        .then(() => audio.pause())
        .catch(() => {});
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Đang tải...</div>;
  }

  const pendingList = queue.filter((p) => p.status === 'pending');
  const currentTurn = pendingList[0] || null;
  const nextTurn = pendingList[1] || null;

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-8">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-800">Sơ đồ chỗ ngồi</h1>
        {musicState.url && !audioUnlocked && (
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="text-sm px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700"
          >
            🔊 Bật âm thanh
          </button>
        )}
      </div>

      <audio ref={audioRef} />

      <SeatGrid seats={seats} assignments={assignments} highlightSeats={highlightSeats} />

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
    </div>
  );
}
