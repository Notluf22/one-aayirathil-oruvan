import { useEffect, useState } from 'react';

/**
 * LED wall mode: the stage display is laid out at a fixed 16:9 canvas (1920×1080 by default)
 * and scaled to fit any wall resolution or shape, with black bars instead of stretched or cut-off text.
 * /wall            → 1920×1080 canvas
 * /wall?w=1920&h=640 → custom canvas (e.g. a 3:1 wall)
 */
export default function WallPage() {
  const q = new URLSearchParams(location.search);
  const W = Math.max(320, Number(q.get('w')) || 1920);
  const H = Math.max(240, Number(q.get('h')) || 1080);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [W, H]);
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black" onDoubleClick={() => document.documentElement.requestFullscreen?.()}>
      <iframe
        title="Stage display"
        src="/display"
        allow="autoplay; fullscreen"
        style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'center center', border: 0, flex: 'none' }}
      />
    </div>
  );
}
