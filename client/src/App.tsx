import { Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';
import DisplayPage from './pages/DisplayPage';
import AdminPage from './pages/AdminPage';
import HostPage from './pages/HostPage';
import PlayPage from './pages/PlayPage';
import CuesPage from './pages/CuesPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/display" element={<DisplayPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/host" element={<HostPage />} />
      <Route path="/play" element={<PlayPage />} />
      <Route path="/cues" element={<CuesPage />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  );
}
