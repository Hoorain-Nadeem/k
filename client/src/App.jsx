import { useState, useCallback } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Splash from './components/Splash';
import { Protected, AppShell } from './components/Shells';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Assets from './pages/Assets';
import AssetDetail from './pages/AssetDetail';
import Labels from './pages/Labels';
import Issues from './pages/Issues';
import IssueDetail from './pages/IssueDetail';
import PublicAsset from './pages/PublicAsset';
import ReportIssue from './pages/ReportIssue';
import TrackIssue from './pages/TrackIssue';
import NotFound from './pages/NotFound';

const Page = ({ children }) => (
  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28 }}>
    {children}
  </motion.div>
);
const inApp = (el) => <Protected><AppShell><Page>{el}</Page></AppShell></Protected>;

export default function App() {
  // Splash state lives in memory only, so it plays on every browser refresh.
  const [splash, setSplash] = useState(true);
  const done = useCallback(() => setSplash(false), []);
  const location = useLocation();
  const key = location.pathname.startsWith('/app') ? 'app' : location.pathname;

  return (
    <>
      <AnimatePresence>{splash && <Splash key="splash" onDone={done} />}</AnimatePresence>
      <AnimatePresence mode="wait">
        <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <Routes location={location}>
            <Route path="/" element={<Landing ready={!splash} />} />
            <Route path="/login" element={<Auth initial="login" />} />
            <Route path="/signup" element={<Auth initial="signup" />} />
            <Route path="/app" element={inApp(<Dashboard />)} />
            <Route path="/app/assets" element={inApp(<Assets />)} />
            <Route path="/app/assets/:id" element={inApp(<AssetDetail />)} />
            <Route path="/app/issues" element={inApp(<Issues />)} />
            <Route path="/app/issues/:id" element={inApp(<IssueDetail />)} />
            <Route path="/app/labels" element={<Protected><Labels /></Protected>} />
            <Route path="/a/:publicId" element={<PublicAsset />} />
            <Route path="/a/:publicId/report" element={<ReportIssue />} />
            <Route path="/track" element={<TrackIssue />} />
            <Route path="/track/:number" element={<TrackIssue />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
