import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/academy/PageShell';
import { pageHead } from '@/lib/metadata';
import { prefetchAcademy } from '@/lib/public-academy-query';
import { HowItWorksGuide } from '@/components/academy/HowItWorksGuide';

export const Route = createFileRoute('/how-it-works')({
  loader: ({ context }) => { prefetchAcademy(context.queryClient); },
  head: () => pageHead('How to enroll', 'Choose a course and pay through Messenger or Viber, send your email in the same chat, then sign in with that email and start in My courses.'),
  errorComponent: () => <p role="alert">Guides could not be loaded. Please try again.</p>,
  notFoundComponent: () => <p>Guide not found.</p>,
  component: () => <PageShell><HowItWorksGuide /></PageShell>,
});
