import {render,screen,cleanup} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
vi.mock('@tanstack/react-router',()=>({Link:({children,params,search}:{children:React.ReactNode;params:{slug:string};search:{lesson:string}})=><a href={`/learn/${params.slug}?lesson=${search.lesson}`}>{children}</a>}));
import {CompletionProgress,ContinueLearningCard} from './LearningProgress';
afterEach(cleanup);
it('visual completion is bounded and reflects the percentage',()=>{render(<CompletionProgress percent={50}/>);expect(screen.getByRole('progressbar')).toHaveAttribute('value','50');expect(screen.getByRole('progressbar')).toHaveAttribute('max','100');});
it('continue link carries exact course and lesson, not a generic resume route',()=>{render(<ContinueLearningCard selection={{course:{id:'c',slug:'coding',title:'Coding'},lesson:{id:'lesson',module_id:'m',position:0,status:'published',video_status:'ready',title:'Intro'},position:42,updated:1,done:1,total:2,percent:50}}/>);expect(screen.getByRole('link')).toHaveAttribute('href','/learn/coding?lesson=lesson');});