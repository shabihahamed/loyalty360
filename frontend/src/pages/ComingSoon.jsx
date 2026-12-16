import { PageHeader, Card, Empty } from '../components/ui.jsx';

// Placeholder for pages that arrive in the next step
export default function ComingSoon({ title }) {
  return (
    <>
      <PageHeader title={title} />
      <Card><Empty>This page is built in the next step.</Empty></Card>
    </>
  );
}
