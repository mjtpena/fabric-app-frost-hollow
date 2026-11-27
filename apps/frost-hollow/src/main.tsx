import { mountApp } from '@x10/shared/runtime';
import { BookOpen, CloudMoon, Fan, History, Info, MountainSnow, Thermometer } from 'lucide-react';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, React.ReactNode> = {
  '/': <MountainSnow className="h-4 w-4" />,
  '/shed': <Thermometer className="h-4 w-4" />,
  '/diary': <BookOpen className="h-4 w-4" />,
  '/watch': <CloudMoon className="h-4 w-4" />,
  '/switch': <Fan className="h-4 w-4" />,
  '/log': <History className="h-4 w-4" />,
  '/about': <Info className="h-4 w-4" />,
};

const nav = config.nav.map((item) => ({ ...item, icon: icons[item.to] }));

mountApp({ ...config, nav }, <App />);
