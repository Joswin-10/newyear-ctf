import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { SnowBackdrop } from './components/layout/SnowBackdrop';
import { HubProvider } from './context/HubContext';
import { AdminPage } from './pages/AdminPage';
import { DashboardPage } from './pages/DashboardPage';
import { HintsPage } from './pages/HintsPage';
import { LandingPage } from './pages/LandingPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LoginPage } from './pages/LoginPage';
import { MapPage } from './pages/MapPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TrackDetailPage } from './pages/TrackDetailPage';
import { VaultPage } from './pages/VaultPage';

const ToyListPage = lazy(() => import('./games/elf-workshop/ToyListPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <ErrorBoundary>
      <HubProvider>
        <BrowserRouter>
          <ScrollToTop />
          <div className="velvet-sky relative flex min-h-screen flex-col">
            <SnowBackdrop />
            <Navbar />
            <main className="relative z-10 flex-1">
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/map" element={<MapPage />} />
                <Route path="/tracks/:slug" element={<TrackDetailPage />} />
                <Route path="/tracks/:slug/:stageId" element={<TrackDetailPage />} />
                <Route path="/toy-list" element={<Suspense fallback={null}><ToyListPage /></Suspense>} />
                <Route path="/tracks/elf-workshop/toy-list" element={<Suspense fallback={null}><ToyListPage /></Suspense>} />
                <Route path="/hints" element={<HintsPage />} />
                <Route path="/leaderboard" element={<LeaderboardPage />} />
                <Route path="/vault" element={<VaultPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </HubProvider>
    </ErrorBoundary>
  );
}
