import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { PageShell } from '@/components/academy/PageShell';
import { CourseCatalogSection } from '@/components/home/CourseCatalogSection';
import { CourseSearchAndFiltersSection } from '@/components/home/CourseSearchAndFiltersSection';
import { pageHead } from '@/lib/metadata';
import { prefetchAcademy } from '@/lib/public-academy-query';
import { CourseCardsLoading, ProgressivePublicData, PublicPagePending } from '@/components/academy/PublicLoading';
export const Route=createFileRoute('/courses')({loader:({context})=>{prefetchAcademy(context.queryClient);},pendingComponent:PublicPagePending,pendingMs:0,head:()=>pageHead('All courses','Browse practical recorded AI marketing and content courses.'),component:CoursesPage});
function CoursesPage(){const [query,setQuery]=useState('');const [filter,setFilter]=useState('All courses');return <PageShell><h1 className="text-3xl font-semibold">All courses</h1><div className="my-6"><CourseSearchAndFiltersSection query={query} onQueryChange={setQuery} selectedFilter={filter} onFilterChange={setFilter}/></div><ProgressivePublicData fallback={<CourseCardsLoading />}><CourseCatalogSection query={query} selectedFilter={filter} onReset={()=>{setQuery('');setFilter('All courses');}}/></ProgressivePublicData></PageShell>;}