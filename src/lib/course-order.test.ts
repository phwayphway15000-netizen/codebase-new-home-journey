import {expect,it} from 'vitest';
import {stableCourseOrder} from './course-order';
it('keeps imported tied-date rows stable after a save/refetch returns physical rows reversed',()=>{
 const strategy={id:'11d019f1-cca8-49c2-97d1-baac20efd108',created_at:'2026-11-13T04:19:13.581318Z'};
 const creation={id:'b2a907b0-353a-445e-b172-253a3dba04b4',created_at:strategy.created_at};
 const coding={id:'7830d122-3788-4497-b86a-cc5e3f32aca3',created_at:'2026-11-13T23:13:11Z'};
 expect(stableCourseOrder([creation,strategy,coding]).map(c=>c.id)).toEqual([strategy.id,creation.id,coding.id]);
});