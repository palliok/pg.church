import { Routes, Route } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import Home from './pages/Home.jsx';
import Schedule from './pages/Schedule.jsx';
import EventDetail from './pages/EventDetail.jsx';
import SermonDetail from './pages/SermonDetail.jsx';
import Songs from './pages/Songs.jsx';
import SongDetail from './pages/SongDetail.jsx';
import Media from './pages/Media.jsx';
import Announcements from './pages/Announcements.jsx';
import About from './pages/About.jsx';
import Beliefs from './pages/Beliefs.jsx';
import History from './pages/History.jsx';
import Donate from './pages/Donate.jsx';
import Story from './pages/Story.jsx';
import Contacts from './pages/Contacts.jsx';
import Roadmap from './pages/Roadmap.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/story/:slug" element={<Story />} />
      {/* Контакты одной ссылкой для профилей в соцсетях — без шапки и таб-бара сайта. */}
      <Route path="/contacts" element={<Contacts />} />
      <Route element={<AppLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/schedule/:id" element={<EventDetail />} />
        <Route path="/schedule/:id/sermon" element={<SermonDetail />} />
        <Route path="/songs" element={<Songs />} />
        <Route path="/songs/:id" element={<SongDetail />} />
        <Route path="/media" element={<Media />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/about" element={<About />} />
        <Route path="/about/history" element={<History />} />
        <Route path="/about/beliefs" element={<Beliefs />} />
        <Route path="/donate" element={<Donate />} />
        {/* План развития сайта для команд церкви: в меню его нет, открывается по ссылке. */}
        <Route path="/roadmap" element={<Roadmap />} />
      </Route>
    </Routes>
  );
}
