'use client';
import {useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {z} from 'zod';
import {ArrowLeft,ArrowRight,Bookmark,Check,MessageCircle,Mic,Pause,Play,Send,Volume2,VolumeX} from 'lucide-react';
import {Button} from '@studymate/ui/button';
import {readEvents} from '@studymate/ai/stream';
import {stepSchema,outlineSchema,progressSchema,answerSchema,approaches,type TeachingStep,type SourceChunk,type Outline,type Progress} from '@studymate/core/lesson';
import {demoSteps,demoChunk,demoVisuals} from '@studymate/core/demo-lesson';
import {StartLesson} from './start-lesson';
import {VisualRenderer} from './visual-renderer';
import {PreferenceSync} from './profile-settings';
import {SettingsPanel} from './settings-panel';
import {useComfort} from './providers';
import {Link} from '@/i18n/navigation';
import {languageNames} from '@/i18n/routing';
import {StudyTools} from './study-tools';

type StepData={step:TeachingStep;sources:SourceChunk[]};
const chunksSchema=z.array(z.object({id:z.string().uuid(),text:z.string().max(8000),page_start:z.number().int(),page_end:z.number().int()}));
const phases=['hook','explain','visual','example','check'] as const;
const initialProgress:Progress={currentStep:0,phase:0,completedSteps:[],understanding:{},bookmarks:[],notes:[],attempts:{},language:'en',speed:1,voiceName:'',voiceEnabled:false};
function ReadingFragment({text}:{text:string}){
  const {preferences}=useComfort();
  if(!preferences.bionic||!('Segmenter' in Intl))return <>{text}</>;
  const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  return <>{text.split(/(\s+)/).map((word,index)=>{if(!word.trim())return word;const characters=[...segmenter.segment(word)].map(item=>item.segment),cut=Math.ceil(characters.length/2);return <span key={index}><strong>{characters.slice(0,cut).join('')}</strong>{characters.slice(cut).join('')}</span>;})}</>;
}
function SourceExcerpt({text,quote,term,boundary}:{text:string;quote:string;term:string;boundary:number}){
  let start=text.indexOf(quote),length=quote.length;
  if(boundary>=0&&start>=0){start+=boundary;length=text.slice(start).match(/^\S+/)?.[0].length||1;}
  else if(term){const index=text.toLocaleLowerCase().indexOf(term.toLocaleLowerCase());if(index>=0){start=index;length=term.length;}}
  return <p className="reading teacher-source-text">{start<0?<ReadingFragment text={text}/>:<><ReadingFragment text={text.slice(0,start)}/><mark><ReadingFragment text={text.slice(start,start+length)}/></mark><ReadingFragment text={text.slice(start+length)}/></>}</p>;
}
function SpokenText({text,index}:{text:string;index:number}){
  if(index<0)return <ReadingFragment text={text}/>;
  const end=index+(text.slice(index).match(/^\S+/)?.[0].length||1);
  return <><ReadingFragment text={text.slice(0,index)}/><mark><ReadingFragment text={text.slice(index,end)}/></mark><ReadingFragment text={text.slice(end)}/></>;
}

export function TeacherSession({lessonId,demo=false}:{lessonId?:string;demo?:boolean}){
  const t=useTranslations(),locale=useLocale(),{preferences:comfort}=useComfort();const ruler=useRef<HTMLDivElement>(null);
  const [outline,setOutline]=useState<Outline|null>(demo?{title:'Photosynthesis',concepts:demoSteps.map((step,index)=>({id:`c${index+1}`,title:step.title,sourceQuote:step.citations[0].quote,chunkIds:[demoChunk.id],mode:step.mode}))}:null);
  const [continuation,setContinuation]=useState<{materialId:string;offset:number;providerName:string}|null>(null);
  const [progress,setProgress]=useState<Progress>(initialProgress),[loaded,setLoaded]=useState(demo),[current,setCurrent]=useState<StepData|null>(demo?{step:demoSteps[0],sources:[demoChunk]}:null),[busy,setBusy]=useState(!demo),[stage,setStage]=useState('preparingExplanation'),[error,setError]=useState(''),[saveState,setSaveState]=useState('');
  const [approach,setApproach]=useState<typeof approaches[number]>('standard'),[retry,setRetry]=useState(0),[playing,setPlaying]=useState(false),[voice,setVoice]=useState(false),[readingSource,setReadingSource]=useState(false),[readingWord,setReadingWord]=useState(false),[spokenIndex,setSpokenIndex]=useState(-1),[sourceIndex,setSourceIndex]=useState(-1),[boardStep,setBoardStep]=useState(0),[sourceNumber,setSourceNumber]=useState(0),[termNumber,setTermNumber]=useState(0),[voices,setVoices]=useState<SpeechSynthesisVoice[]>([]),[voiceName,setVoiceName]=useState(''),[prefetch,setPrefetch]=useState(false);
  const [listeningQuestion,setListeningQuestion]=useState(false),[questionVoiceAvailable,setQuestionVoiceAvailable]=useState(false);const questionVoice=useRef<InstanceType<NonNullable<Window['SpeechRecognition']>>|null>(null),stoppedMic=useRef(false);
  const [question,setQuestion]=useState(''),[answer,setAnswer]=useState<{answer:string;citations:Array<{chunkId:string;quote:string}>;grounding:string;sources?:SourceChunk[]}|null>(null),[asking,setAsking]=useState(false),[note,setNote]=useState(''),[feedback,setFeedback]=useState(''),[showAnswer,setShowAnswer]=useState(false),[gallery,setGallery]=useState(-1),[elapsed,setElapsed]=useState(0);
  const cache=useRef(new Map<string,StepData>()),pending=useRef(new Map<string,Promise<StepData>>()),backgroundControllers=useRef(new Set<AbortController>()),latestProgress=useRef<Progress|null>(null),questionController=useRef<AbortController|null>(null);
  const n=progress.currentStep,language=progress.language,step=current?.step,source=current?.sources[sourceNumber]||current?.sources[0],citation=step?.citations.find(ref=>ref.chunkId===source?.id),term=step?.words[termNumber];
  const narration=step?(progress.phase===0?step.hook:progress.phase===1?step.explanation:progress.phase===2?step.visual?.steps[boardStep]?.narration||step.explanation:progress.phase===3?step.example:step.check.question):'';
  const update=(patch:Partial<Progress>)=>setProgress(previous=>({...previous,...patch}));

  useEffect(()=>{if(demo||!lessonId)return;let active=true;void fetch(`/api/lessons/${lessonId}`,{cache:'no-store'}).then(async response=>{const result=await response.json();if(!response.ok)throw new Error(result.error?.code||'teacherUnavailable');if(!active)return;const plan=outlineSchema.parse(result.data.outline),saved=progressSchema.safeParse(result.data.progress);setOutline(plan);if(saved.success){setVoice(saved.data.voiceEnabled);setVoiceName(saved.data.voiceName);}if(result.data.nextOffset!==null&&Number.isInteger(result.data.nextOffset))setContinuation({materialId:result.data.materialId,offset:result.data.nextOffset,providerName:result.data.provider});setProgress(saved.success?{...saved.data,currentStep:Math.min(saved.data.currentStep,plan.concepts.length-1)}:{...initialProgress,language:result.data.language,speed:result.data.defaultSpeed||1});setLoaded(true);}).catch(reason=>{if(active){setError(reason instanceof TypeError?'networkError':reason.message);setBusy(false);}});return()=>{active=false;};},[demo,lessonId]);

  useEffect(()=>{
    if(!loaded||!outline)return;let active=true;const controller=new AbortController();setBusy(true);setError('');setCurrent(null);setStage('preparingExplanation');setPlaying(false);setReadingSource(false);setReadingWord(false);stoppedMic.current=true;questionVoice.current?.abort();setListeningQuestion(false);questionController.current?.abort();setAsking(false);setBoardStep(0);setSourceNumber(0);setTermNumber(0);setShowAnswer(false);setAnswer(null);setFeedback('');
    async function ensure(index:number,variant:typeof approaches[number],background=false):Promise<StepData>{
      if(demo)return {step:demoSteps[index],sources:[demoChunk]};
      const key=`${index}/${language}/${variant}`;if(cache.current.has(key))return cache.current.get(key)!;
      if(pending.current.has(key))return pending.current.get(key)!;
      const backgroundController=background?new AbortController():null;if(backgroundController)backgroundControllers.current.add(backgroundController);
      const signal=backgroundController?.signal||controller.signal;
      const task=(async()=>{
        const response=await fetch(`/api/lessons/${lessonId}/steps/${index}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language,approach:variant}),signal});
        if(!response.ok){const result=await response.json();throw new Error(result.error?.code||'teacherUnavailable');}if(!response.body)throw new Error('teacherUnavailable');
        for await(const event of readEvents(response.body,signal)){
          if(event.type==='stage'&&!background&&active&&typeof event.stage==='string')setStage(event.stage);
          if(event.type==='error')throw new Error(String(event.code||'teacherUnavailable'));
          if(event.type==='ready'){const result={step:stepSchema.parse(event.step),sources:chunksSchema.parse(event.sources)};cache.current.set(key,result);return result;}
        }
        throw new Error('teacherUnavailable');
      })();if(background)pending.current.set(key,task);try{return await task;}finally{if(background)pending.current.delete(key);if(backgroundController)backgroundControllers.current.delete(backgroundController);}
    }
    void ensure(n,approach).then(result=>{if(!active)return;setCurrent(result);setBusy(false);if(prefetch&&!demo&&n+1<outline.concepts.length)void ensure(n+1,'standard',true).catch(()=>{});}).catch(reason=>{if(active){setError(reason instanceof TypeError?'networkError':reason.name==='AbortError'?'teacherUnavailable':reason.message);setBusy(false);}});
    return()=>{active=false;controller.abort();};
  },[loaded,outline,n,language,approach,retry,prefetch,demo,lessonId]);

  useEffect(()=>{const controllers=backgroundControllers.current;return()=>{questionController.current?.abort();controllers.forEach(controller=>controller.abort());controllers.clear();};},[language,lessonId]);
  useEffect(()=>{
    if(!loaded||demo||!lessonId)return;latestProgress.current=progress;setSaveState('savingProgress');
    const timer=setTimeout(()=>{void fetch(`/api/lessons/${lessonId}/progress`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(progress),keepalive:true}).then(response=>setSaveState(response.ok?'progressSaved':'progressUnsaved')).catch(()=>setSaveState('progressUnsaved'));},700);
    return()=>clearTimeout(timer);
  },[progress,loaded,demo,lessonId]);
  useEffect(()=>{if(demo||!lessonId||!loaded)return;return()=>{if(latestProgress.current)void fetch(`/api/lessons/${lessonId}/progress`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(latestProgress.current),keepalive:true}).catch(()=>{});};},[demo,lessonId,loaded]);
  useEffect(()=>{setQuestionVoiceAvailable(Boolean(window.SpeechRecognition||window.webkitSpeechRecognition));return()=>{stoppedMic.current=true;questionVoice.current?.abort();};},[]);
  useEffect(()=>{const start=Date.now();const timer=setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),1000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{
    if(!('speechSynthesis' in window))return;const refresh=()=>setVoices(window.speechSynthesis.getVoices());refresh();window.speechSynthesis.addEventListener('voiceschanged',refresh);return()=>window.speechSynthesis.removeEventListener('voiceschanged',refresh);
  },[]);
  useEffect(()=>{
    if(!step||(!playing&&!readingSource&&!readingWord))return;
    const next=()=>{
      if(readingWord){setReadingWord(false);return;}
      if(readingSource){setReadingSource(false);return;}
      if(progress.phase===2&&step.visual&&boardStep+1<step.visual.steps.length)setBoardStep(boardStep+1);
      else if(progress.phase<4)setProgress(value=>({...value,phase:value.phase+1}));else setPlaying(false);
    };
    setSpokenIndex(-1);setSourceIndex(-1);
    if((voice||readingSource||readingWord)&&!('speechSynthesis' in window)){setPlaying(false);setReadingSource(false);setReadingWord(false);setError('voiceUnavailable');return;}
    if((voice||readingSource||readingWord)&&'speechSynthesis' in window){
      const text=readingWord?term?.word||'':readingSource?citation?.quote||source?.text||'':narration;
      const utterance=new SpeechSynthesisUtterance(text);const sourceLang=/[\u0900-\u097f]/.test(text)?'hi':/[\u0b80-\u0bff]/.test(text)?'ta':'en';utterance.lang=(readingSource||readingWord?sourceLang:language)+'-IN';utterance.rate=progress.speed;
      utterance.voice=voices.find(v=>v.name===voiceName&&v.lang.startsWith(readingSource||readingWord?sourceLang:language))||voices.find(v=>v.lang.startsWith(readingSource||readingWord?sourceLang:language))||null;
      let cancelled=false;utterance.onboundary=event=>{if(!cancelled&&event.name==='word'){if(readingSource)setSourceIndex(event.charIndex);else setSpokenIndex(event.charIndex);}};
      utterance.onend=()=>{if(!cancelled)next();};utterance.onerror=()=>{if(!cancelled){setPlaying(false);setReadingSource(false);setReadingWord(false);setError('voiceUnavailable');}};
      window.speechSynthesis.speak(utterance);return()=>{cancelled=true;window.speechSynthesis.cancel();};
    }
    const timer=setTimeout(next,Math.max(4000,narration.split(/\s+/).length/2/progress.speed*1000));return()=>clearTimeout(timer);
  },[playing,readingSource,readingWord,term,voice,voiceName,voices,step,progress.phase,progress.speed,boardStep,narration,language,citation,source]);

  function jump(index:number){setPlaying(false);setReadingWord(false);const attempts=progress.attempts[String(Math.max(0,index-1))]||0;setApproach(attempts>1?'simpler':attempts?'example':'standard');update({currentStep:index,phase:0});}
  function understood(value:'yes'|'slightly'|'no'){
    setPlaying(false);setReadingWord(false);setProgress(previous=>({...previous,understanding:{...previous.understanding,[n]:value},attempts:{...previous.attempts,[n]:Math.min(20,(previous.attempts[String(n)]||0)+(value==='yes'?0:1))},completedSteps:value==='yes'?[...new Set([...previous.completedSteps,n])]:previous.completedSteps,phase:value==='yes'?4:0}));
    if(value!=='yes'){if(demo)setFeedback(value==='no'?'demoAnalogy':'demoExtraExample');else setApproach(value==='no'?(approach==='analogy'?'simpler':'analogy'):'example');}
  }
  function speakQuestion(){
    if(listeningQuestion){stoppedMic.current=true;questionVoice.current?.abort();setListeningQuestion(false);return;}
    const Constructor=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Constructor)return;
    setPlaying(false);setReadingSource(false);setReadingWord(false);stoppedMic.current=false;
    const recognition=new Constructor();questionVoice.current=recognition;recognition.lang=language+'-IN';recognition.onresult=event=>setQuestion(Array.from(event.results).map(result=>result[0].transcript).join(' ').slice(0,1000));recognition.onend=()=>setListeningQuestion(false);recognition.onerror=()=>{setListeningQuestion(false);if(!stoppedMic.current)setError('speechUnavailable');};try{recognition.start();setListeningQuestion(true);}catch{setError('speechUnavailable');}
  }
  async function ask(event:React.FormEvent){
    event.preventDefault();setPlaying(false);setReadingSource(false);setReadingWord(false);questionController.current?.abort();const controller=new AbortController();questionController.current=controller;setAsking(true);setError('');
    try{
      if(demo){setAnswer({answer:t('demoDoubtAnswer'),citations:[{chunkId:demoChunk.id,quote:'Chlorophyll in green leaves captures light energy.'}],grounding:'source',sources:[demoChunk]});return;}
      const response=await fetch(`/api/lessons/${lessonId}/doubt`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ordinal:n,question,language}),signal:controller.signal}),result=await response.json();if(!response.ok)throw new Error(result.error?.code||'teacherUnavailable');if(!controller.signal.aborted)setAnswer({...answerSchema.parse(result.data.answer),sources:chunksSchema.parse(result.data.sources)});
    }catch(reason){if(!controller.signal.aborted)setError(reason instanceof TypeError?'networkError':reason instanceof Error?reason.message:'teacherUnavailable');}finally{if(questionController.current===controller)setAsking(false);}
  }
  async function report(rating:'helpful'|'unhelpful'|'mistake'){
    if(demo){setFeedback('demoFeedback');return;}
    try{const response=await fetch(`/api/lessons/${lessonId}/feedback`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ordinal:n,rating,comment:''})});setFeedback(response.ok?'feedbackSaved':'saveFailed');}catch{setFeedback('networkError');}
  }
  const complete=outline&&progress.completedSteps.length>=outline.concepts.length;
  return <main id="main" className="teacher-page page-width">
    <div className="teacher-page-header"><Link href={demo?'/':'/home'} className="back-link"><ArrowLeft size={16} aria-hidden="true"/>{t('backToDashboard')}</Link><span className="small-label">{demo?t('authoredTeacherDemo'):t(saveState||'progressSaved')}</span></div>
    {demo&&<p className="account-notice">{t('teacherDemoNotice')}</p>}
    <div className="teacher-title-row"><div><span className="eyebrow">{t('oneConcept')}</span><h1>{outline?.title||t('loadingLesson')}</h1></div><label className="field-label teacher-language">{t('teachingLanguage')}<select value={language} onChange={event=>{setVoiceName('');setApproach('standard');update({language:event.target.value as typeof language,phase:0});}} disabled={busy||demo}>{Object.entries(languageNames).map(([code,name])=><option key={code} value={code} lang={code}>{name}</option>)}</select></label></div>
    {error&&<div className="account-notice" role="alert">{t(t.has(error)?error:'teacherUnavailable')} <Button variant="secondary" onClick={()=>loaded?setRetry(retry+1):window.location.reload()}>{t('tryAgainButton')}</Button></div>}
    <div className="teacher-session-grid">
      <aside className="teacher-source-panel"><span className="eyebrow">{t('source')}</span><h2>{step?.title||t('loadingLesson')}</h2>
        {current?.sources.length?<><label className="field-label">{t('sourcePassage')}<select value={sourceNumber} onChange={event=>setSourceNumber(Number(event.target.value))}>{current.sources.map((chunk,index)=><option key={chunk.id} value={index}>{t('sourcePages',{start:chunk.page_start,end:chunk.page_end})}</option>)}</select></label><SourceExcerpt text={source?.text||''} quote={citation?.quote||''} term={term?.word||''} boundary={readingSource?sourceIndex:-1}/><Button variant="secondary" disabled={!source} onClick={()=>{setPlaying(false);setReadingWord(false);setReadingSource(!readingSource);}}><Volume2 size={16} aria-hidden="true"/>{t(readingSource?'stopSourceReading':'readSource')}</Button></>:<p className="account-notice">{t(step?'generalKnowledge':'loadingLesson')}</p>}
        {!!step?.words.length&&<section className="word-breakdown"><h3>{t('wordByWord')}</h3><div className="word-chips">{step.words.map((word,index)=><button key={index} onClick={()=>setTermNumber(index)} aria-pressed={termNumber===index}>{word.word}</button>)}</div>{term&&<><strong>{term.word} · {term.translation}</strong><p className="field-hint">{term.pronunciation}</p><Button variant="ghost" onClick={()=>{setPlaying(false);setReadingSource(false);setReadingWord(!readingWord);}}>{t(readingWord?'stopPronunciation':'pronounceWord')}</Button><dl>{[['wordMeaning',term.simpleMeaning],['wordContext',term.contextMeaning],['wordRoot',term.root],['wordExample',term.example],['wordMemory',term.mnemonic]].map(([label,value])=>value&&<div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl><p>{term.related.join(' · ')}</p><Button variant="ghost" onClick={()=>{setPlaying(false);setQuestion(t('askAboutWord',{word:term.word}));}}>{t('askAboutThisWord')}</Button></>}</section>}
        <details className="teacher-outline"><summary>{t('lessonOutline')}</summary><ol>{outline?.concepts.map((concept,index)=><li key={concept.id}><button onClick={()=>jump(index)} aria-current={n===index?'step':undefined}>{progress.completedSteps.includes(index)&&<Check size={14} aria-hidden="true"/>}{concept.title}</button></li>)}</ol></details>
      </aside>
      <section className="teacher-whiteboard" onPointerMove={event=>{if(ruler.current)ruler.current.style.top=`${event.clientY-event.currentTarget.getBoundingClientRect().top}px`;}}>{comfort.readingRuler&&<div ref={ruler} className="reading-ruler" aria-hidden="true"/>}<nav className="five-e-tabs" aria-label={t('teachingPhases')}>{phases.map((phase,index)=><button key={phase} aria-current={progress.phase===index?'step':undefined} disabled={busy} onClick={()=>{setPlaying(false);update({phase:index});}}>{t(`phase_${phase}`)}</button>)}</nav>
        {busy?<div className="material-skeleton" role="status"><p>{t(stage)}</p><div/><div/><div/></div>:step&&<>
          {progress.phase===2&&step.visual?<><VisualRenderer key={`${n}/${language}/${step.visual.type}`} visual={step.visual} step={boardStep}/><div className="visual-reveal-controls"><Button variant="secondary" disabled={boardStep===0} onClick={()=>{setPlaying(false);setBoardStep(boardStep-1);}}>{t('visualPrevious')}</Button><span>{boardStep+1}/{step.visual.steps.length}</span><Button variant="secondary" disabled={boardStep+1>=step.visual.steps.length} onClick={()=>{setPlaying(false);setBoardStep(boardStep+1);}}>{t('visualNext')}</Button></div></>:<div className="teacher-explanation"><span className="eyebrow">{t(`phase_${phases[progress.phase]}`)}{progress.phase===3&&step.exampleKind!=='source'&&<span> · {t(step.exampleKind==='analogy'?'analogyExample':'generalKnowledge')}</span>}</span><p className="reading" aria-live="polite" aria-atomic="true"><SpokenText text={narration} index={spokenIndex}/></p></div>}
          {progress.phase===2&&step.visual&&<p className="reading teacher-visual-narration" aria-live="polite"><SpokenText text={narration} index={spokenIndex}/></p>}
          <div className="grounding-label">{t(step.grounding==='source'?'sourceGrounded':'generalKnowledge')} · {t(`confidence_${step.confidence}`)}{step.calculation&&<span> · {t('arithmeticChecked')}</span>}</div>
          {progress.phase===4&&<div className="micro-check"><p>{t('checkQuestion')}</p><div className="flex flex-wrap gap-2 mt-3">{(['yes','slightly','no'] as const).map(value=><Button key={value} variant="secondary" onClick={()=>understood(value)}>{t(value)}</Button>)}</div><Button variant="ghost" onClick={()=>setShowAnswer(!showAnswer)}>{t(showAnswer?'hideCheckAnswer':'showCheckAnswer')}</Button>{showAnswer&&<p className="reading">{step.check.answer}</p>}</div>}
          {feedback&&<p role="status" className="teacher-feedback">{t(feedback)}</p>}
        </>}
      </section>
      <aside className="teacher-chat-panel"><h2><MessageCircle size={19} aria-hidden="true"/>{t('askADoubt')}</h2><p className="field-hint">{t('doubtContextHelp')}</p><form onSubmit={ask} className="account-form"><label className="field-label">{t('yourQuestion')}<textarea value={question} onChange={event=>setQuestion(event.target.value)} disabled={asking} maxLength={1000} rows={4} required/></label><Button type="submit" disabled={asking||busy||listeningQuestion||!question.trim()}><Send size={16} aria-hidden="true"/>{t(asking?'thinking':'askTeacher')}</Button><Button variant="secondary" disabled={!questionVoiceAvailable||asking} onClick={speakQuestion}><Mic size={17} aria-hidden="true"/>{t(listeningQuestion?'stopListening':'speakDoubt')}</Button><p className="field-hint">{t('voicePrivacy')}</p></form>
        {answer&&<section className="doubt-answer" aria-live="polite"><span className="small-label">{t(answer.grounding==='source'?'sourceGrounded':'generalKnowledge')}</span><p className="reading">{answer.answer}</p>{answer.citations.map((ref,index)=><blockquote key={index}>{ref.quote}{answer.sources?.filter(source=>source.id===ref.chunkId).map(source=><cite key={source.id}>{t('sourcePages',{start:source.page_start,end:source.page_end})}</cite>)}</blockquote>)}</section>}
        <label className="field-label mt-6">{t('explainDifferently')}<select value={approach} disabled={busy||demo} onChange={event=>{setPlaying(false);setApproach(event.target.value as typeof approach);update({phase:0});}}>{approaches.map(value=><option value={value} key={value}>{t(`approach_${value}`)}</option>)}</select></label>
        <section className="personal-notes"><h3>{t('myLessonNotes')}</h3><label className="field-label">{t('addPersonalNote')}<textarea value={note} onChange={event=>setNote(event.target.value)} rows={3} maxLength={1000}/></label><Button variant="secondary" disabled={!note.trim()||progress.notes.length>=20} onClick={()=>{update({notes:[...progress.notes,{step:n,text:note.trim()}]});setNote('');}}>{t('saveNote')}</Button>{progress.notes.filter(item=>item.step===n).map((item,index)=><p className="reading" key={index}>{item.text}</p>)}</section>
      </aside>
    </div>
    <div className="teacher-controls"><div className="flex flex-wrap gap-2 items-center"><Button className="icon-button" aria-label={t(playing?'pause':'play')} disabled={busy||!step} onClick={()=>{setReadingWord(false);setReadingSource(false);setPlaying(!playing);}}>{playing?<Pause size={18}/>:<Play size={18}/>}</Button><Button variant="secondary" className="icon-button" aria-label={t('previous')} disabled={busy||(n===0&&progress.phase===0)} onClick={()=>{setPlaying(false);if(progress.phase>0)update({phase:progress.phase-1});else jump(n-1);}}><ArrowLeft size={18}/></Button><Button variant="secondary" className="icon-button" aria-label={t('next')} disabled={busy||!outline||(n+1>=outline.concepts.length&&progress.phase===4)} onClick={()=>{setPlaying(false);if(progress.phase<4)update({phase:progress.phase+1});else jump(n+1);}}><ArrowRight size={18}/></Button><Button variant="secondary" className="icon-button" aria-label={t(voice?'voiceOff':'voiceOn')} aria-pressed={voice} onClick={()=>{setVoice(!voice);update({voiceEnabled:!voice});}}>{voice?<Volume2 size={18}/>:<VolumeX size={18}/>}</Button></div>
      <label className="field-label compact-field">{t('playbackSpeed')}<select value={progress.speed} onChange={event=>update({speed:Number(event.target.value)})}>{[.5,.75,1,1.25,1.5,2].map(speed=><option key={speed} value={speed}>{speed}×</option>)}</select></label>
      <label className="field-label compact-field">{t('browserVoice')}<select value={voiceName} onChange={event=>{setVoiceName(event.target.value);update({voiceName:event.target.value});}}><option value="">{t('automaticVoice')}</option>{voices.filter(item=>item.lang.startsWith(language)).map((item,index)=><option key={`${item.name}-${index}`} value={item.name}>{item.name}</option>)}</select></label>
      <Button variant="secondary" aria-pressed={progress.bookmarks.includes(n)} onClick={()=>update({bookmarks:progress.bookmarks.includes(n)?progress.bookmarks.filter(value=>value!==n):[...progress.bookmarks,n]})}><Bookmark size={17} aria-hidden="true"/>{t('bookmark')}</Button><SettingsPanel comfort/><Button variant="ghost" disabled={busy||!outline} onClick={()=>{understood('yes');if(outline&&n+1<outline.concepts.length)jump(n+1);}}>{t('knowThisConcept')}</Button>
      <div className="teacher-progress"><span>{t('conceptProgress',{current:n+1,total:outline?.concepts.length||0})}</span><progress value={progress.completedSteps.length} max={outline?.concepts.length||1} aria-label={t('lessonProgress')}/></div>
    </div>
    <div className="teacher-session-meta"><label className="checkbox-label"><input type="checkbox" checked={prefetch} onChange={event=>setPrefetch(event.target.checked)} disabled={demo}/>{t('prefetchNext')}</label><span>{t('sessionMinutes',{minutes:Math.floor(elapsed/60)})}</span><span>{t('ttsBoundaryNotice')}</span></div>
    {elapsed>=1200&&<p className="account-notice">{t('eyeCareBreak')}</p>}
    {!!progress.bookmarks.length&&<nav className="bookmark-list" aria-label={t('bookmarks')}>{progress.bookmarks.map(index=><button key={index} onClick={()=>jump(index)}>{t('conceptNumber',{number:index+1})}</button>)}</nav>}
    {complete&&<section className="lesson-complete"><span className="eyebrow">{t('lessonComplete')}</span><h2>{t('whatYouCovered')}</h2><ul>{outline?.concepts.map(concept=><li key={concept.id}>{concept.title}</li>)}</ul><p>{t('lessonEndBoundary')}</p>{continuation&&<StartLesson materialId={continuation.materialId} offset={continuation.offset} confirmed providerName={continuation.providerName}/>} {!demo&&lessonId&&<StudyTools lessonId={lessonId}/>}</section>}
    <div className="teacher-report"><span>{t('aiDisclosure')}</span><Button variant="ghost" disabled={!step} onClick={()=>void report('helpful')}>{t('helpful')}</Button><Button variant="ghost" disabled={!step} onClick={()=>void report('unhelpful')}>{t('notHelpful')}</Button><Button variant="ghost" disabled={!step} onClick={()=>void report('mistake')}>{t('reportMistake')}</Button></div>
    {demo&&<details className="visual-gallery"><summary>{t('visualGallery')}</summary><div className="word-chips">{demoVisuals.map((visual,index)=><button key={index} onClick={()=>setGallery(index)} aria-pressed={gallery===index}>{visual.type}</button>)}</div>{gallery>=0&&<VisualRenderer key={gallery} visual={demoVisuals[gallery]}/>}</details>}
    {!demo&&<PreferenceSync/>}<span className="sr-only">{locale}</span>
  </main>;
}
