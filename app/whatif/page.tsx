import { notFound } from 'next/navigation';
import { previewEnabled } from '@/lib/whatif/config';
import { previewTopics } from '@/lib/whatif/preview';
import Preview from './preview';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'WHAT IF | GoBela', robots: { index: false, follow: false } };

export default function Page() {
  if (!previewEnabled()) notFound();
  return <Preview topics={previewTopics} />;
}
