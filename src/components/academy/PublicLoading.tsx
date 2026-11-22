import { Component, Suspense, type ReactNode } from 'react';
import { ClientOnly, Link, isNotFound } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import logo from '@/assets/academy-logo.svg.asset.json';

export function CourseCardsLoading() {
  return <div role="status" aria-label="Loading courses" className="grid grid-cols-1 gap-[18px] md:grid-cols-2">
    {[0, 1].map(i => <div key={i} aria-hidden="true" className="space-y-4 rounded-lg border p-4">
      <div className="aspect-[623/222] w-full rounded-lg bg-surface motion-safe:animate-pulse" />
      <div className="h-7 w-3/4 bg-surface" /><div className="h-4 w-full bg-surface" /><div className="h-4 w-2/3 bg-surface" /><div className="h-11 w-40 rounded-md bg-surface" />
    </div>)}
  </div>;
}

export function CourseDetailLoading() {
  return <div role="status" aria-label="Loading course" className="mt-7 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
    <section aria-hidden="true" className="space-y-5"><div className="h-4 w-24 bg-surface" /><div className="h-12 w-3/4 bg-surface" /><div className="h-5 w-full bg-surface" /><div className="h-5 w-2/3 bg-surface" /><div className="aspect-[2.5/1] w-full rounded-lg bg-surface motion-safe:animate-pulse" /><h2 className="pt-4 text-xl font-semibold">Course curriculum</h2><div className="h-6 w-1/2 bg-surface" /></section>
    <aside className="space-y-5 border-t py-6 lg:border-l lg:border-t-0 lg:pl-8"><p className="text-sm text-muted-foreground">Course access</p><div aria-hidden="true" className="h-8 w-2/3 bg-surface" /><div aria-hidden="true" className="h-11 w-full bg-surface" /></aside>
  </div>;
}

class PublicDataError extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(error: unknown) { if (isNotFound(error)) throw error; return { failed: true }; }
  override render() {
    if (this.state.failed) return <div role="alert" className="border-y py-8"><p className="text-sm text-muted-foreground">Course information could not be loaded.</p><Button className="mt-4" variant="outline" onClick={() => window.location.reload()}>Try again</Button></div>;
    return this.props.children;
  }
}

export function ProgressivePublicData({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  return <PublicDataError><ClientOnly fallback={fallback}><Suspense fallback={fallback}>{children}</Suspense></ClientOnly></PublicDataError>;
}

export function PublicPagePending() {
  return <main className="min-h-screen bg-background px-6 py-6 md:px-11 md:py-11"><div className="mx-auto max-w-[1352px]">
    <div className="flex flex-wrap items-center justify-between gap-4"><Link to="/" className="flex items-center gap-2 font-medium"><img src={logo.url} width={32} height={32} alt="" />COLLIN AI MARKETING ACADEMY</Link><Button asChild><Link to="/auth">Sign in</Link></Button></div>
    <div className="mt-10" role="status" aria-label="Loading page"><div aria-hidden="true" className="mb-8 h-10 w-2/3 bg-surface" /><CourseCardsLoading /></div>
  </div></main>;
}