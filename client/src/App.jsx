import { MotionConfig } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PageTransition } from './components/MotionPrimitives.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AskMatchPage from './pages/AskMatchPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import FixtureDetailPage from './pages/FixtureDetailPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import LiveMatchPage from './pages/LiveMatchPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import PredictionsPage from './pages/PredictionsPage.jsx';
import SignupPage from './pages/SignupPage.jsx';

function AnimatedRoutes() {
  const location = useLocation();
  // Animate smoothly on entrance without mode="wait" unmounting <Routes> to blank
  const routeKey = location.pathname.startsWith('/match/') ? '/live' : location.pathname;

  return (
    <PageTransition key={routeKey}>
      <Routes location={location}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/live" element={<LiveMatchPage />} />
        <Route path="/match/:id" element={<LiveMatchPage />} />
        <Route path="/fixture/:id" element={<FixtureDetailPage />} />
        <Route path="/predictions" element={<PredictionsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/ask" element={<AskMatchPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PageTransition>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AnimatedRoutes />
    </MotionConfig>
  );
}
