import { describe, expect, it } from "vitest";
import { featuredCourses, filterCourses } from "./courses";

describe("course filters", () => {
  it("shows both launch courses by default", () => {
    expect(filterCourses("", "All courses").map((c) => c.title)).toEqual(["AI Marketing Strategy", "AI Content Creation"]);
  });
  it("filters by category", () => {
    expect(filterCourses("", "AI Content").map((c) => c.title)).toEqual(["AI Content Creation"]);
  });
  it("searches topics", () => {
    expect(filterCourses("audience", "All courses").map((c) => c.title)).toEqual(["AI Marketing Strategy"]);
  });
});

describe('featured live courses', () => {
  it('limits published courses to two in existing order without changing the catalog', () => {
    const available = [{id:'draft',status:'draft'},{id:'a',status:'published'},{id:'b',status:'published'},{id:'c',status:'published'}];
    expect(featuredCourses(available).map(c => c.id)).toEqual(['a','b']);
    expect(available).toHaveLength(4);
  });
  it('shows one when only one published course is available', () => {
    expect(featuredCourses([{id:'a',status:'published'},{id:'draft',status:'draft'}]).map(c => c.id)).toEqual(['a']);
  });
  it('never fills an empty or unpublished catalog with invented courses', () => {
    expect(featuredCourses([])).toEqual([]);
    expect(featuredCourses([{status:'draft'}])).toEqual([]);
  });
});
