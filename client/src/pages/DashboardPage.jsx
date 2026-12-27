import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FixtureDetailView } from '../components/FixtureDetailView.jsx';
import { FixturesSection } from '../components/FixturesSection.jsx';
import { Layout } from '../components/Layout.jsx';
import { BROADCAST_EASE } from '../components/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [selectedFixtureId, setSelectedFixtureId] = useState(null);
  const lastLocationKeyRef = useRef(location.key);

  // Clicking "Dashboard" in the sidebar while viewing an inline match returns to the listing
  useEffect(() => {
    if (location.key !== lastLocationKeyRef.current) {
      lastLocationKeyRef.current = location.key;
      setSelectedFixtureId(null);
    }
  }, [location.key]);

  const handleSelectFixture = (fixture) => {
    if (!fixture?.id) return;
    setSelectedFixtureId(fixture.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToMatches = () => {
    setSelectedFixtureId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#FFA586] uppercase">
              Fan Dashboard
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome back, {user?.name || 'Fan'}
            </h1>
          </div>
        </div>

        {selectedFixtureId ? (
          <motion.div
            key={`detail-${selectedFixtureId}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: BROADCAST_EASE }}
          >
            <FixtureDetailView
              fixtureId={selectedFixtureId}
              onBack={handleBackToMatches}
              backLabel="Back to Matches"
              showDemoLink={false}
            />
          </motion.div>
        ) : (
          <motion.div
            key="fixtures-list"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: BROADCAST_EASE }}
          >
            <FixturesSection onSelectFixture={handleSelectFixture} />
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
