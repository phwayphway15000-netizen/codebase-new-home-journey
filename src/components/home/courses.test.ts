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
  it('uses only the flag in existing order without changing the catalog', () => {
    const available = [{id:'draft',is_featured:false},{id:'a',is_featured:true},{id:'b',is_featured:true},{id:'c',is_featured:false}];
    expect(featuredCourses(available).map(c => c.id)).toEqual(['a','b']);
    expect(available).toHaveLength(4);
  });
  it('has no maximum featured count', () => {
    expect(featuredCourses([{id:'a',is_featured:true},{id:'b',is_featured:true},{id:'c',is_featured:true}]).map(c => c.id)).toEqual(['a','b','c']);
  });
  it('never fills an empty or unpublished catalog with invented courses', () => {
    expect(featuredCourses([])).toEqual([]);
    expect(featuredCourses([{is_featured:false}])).toEqual([]);
  });
  it('starts with Strategy and Creation selected, Coding not selected',()=>{
    expect(featuredCourses([{title:'AI Marketing Strategy',is_featured:true},{title:'AI Content Creation',is_featured:true},{title:'AI Coding',is_featured:false}]).map(c=>c.title)).toEqual(['AI Marketing Strategy','AI Content Creation']);
  });
});
