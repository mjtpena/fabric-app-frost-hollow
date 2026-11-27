import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { BudDiaryPage } from './pages/BudDiaryPage';
import { FanSwitchPage } from './pages/FanSwitchPage';
import { FrostLogPage } from './pages/FrostLogPage';
import { HomePage } from './pages/HomePage';
import { NightWatchPage } from './pages/NightWatchPage';
import { ThermometerShedPage } from './pages/ThermometerShedPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/shed" element={<ThermometerShedPage />} />
      <Route path="/diary" element={<BudDiaryPage />} />
      <Route path="/watch" element={<NightWatchPage />} />
      <Route path="/switch" element={<FanSwitchPage />} />
      <Route path="/log" element={<FrostLogPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
