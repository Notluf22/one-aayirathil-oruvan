import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

// each screen is its own download: a contestant phone loads only the play page, not the admin tools
const HomePage = lazy(() => import('./pages/HomePage'));
const DisplayPage = lazy(() => import('./pages/DisplayPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const HostPage = lazy(() => import('./pages/HostPage'));
const PlayPage = lazy(() => import('./pages/PlayPage'));
const CuesPage = lazy(() => import('./pages/CuesPage'));
const WallPage = lazy(() => import('./pages/WallPage'));

export default function App() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-ink-900" />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/display" element={<DisplayPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/host" element={<HostPage />} />
        <Route path="/play" element={<PlayPage />} />
        <Route path="/cues" element={<CuesPage />} />
        <Route path="/wall" element={<WallPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </Suspense>
  );
}
