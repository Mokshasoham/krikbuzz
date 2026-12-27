import { useParams } from 'react-router-dom';
import { FixtureDetailView } from '../components/FixtureDetailView.jsx';
import { Layout } from '../components/Layout.jsx';

export default function FixtureDetailPage() {
  const { id } = useParams();

  return (
    <Layout>
      <FixtureDetailView fixtureId={id} backLabel="Back to Matches" />
    </Layout>
  );
}
