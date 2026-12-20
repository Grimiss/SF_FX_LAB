const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let createCanvas,RealImage;try{({createCanvas,Image:RealImage}=require('@napi-rs/canvas'));}catch{RealImage=function(){};}
const root=path.join(__dirname,'../..'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
// Minimal DOM fixture for running the actual faceplate script and controller
// adapter in Node; validates binding/runtime, not real browser CSS geometry.
class El{
 constructor(tag,doc){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.attrs={};this.txt='';this.parentElement=null;this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v,removeProperty:k=>delete this.style[k]};this.offsetWidth=400;this.offsetHeight=600;this.clientWidth=380;this.clientHeight=180;this.classList={contains:k=>this.className.split(/\s+/).includes(k),toggle:(k,on)=>{let a=this.className.split(/\s+/).filter(Boolean);if(on===undefined)on=!a.includes(k);this.className=on?[...new Set([...a,k])].join(' '):a.filter(x=>x!==k).join(' ');return on},add:k=>this.classList.toggle(k,true),remove:k=>this.classList.toggle(k,false)};}
 get id(){return this.attrs.id||''}set id(x){this.attrs.id=x}
 get className(){return this.attrs.class||''}set className(x){this.attrs.class=x}
 get textContent(){return this.txt+this.children.map(c=>c.textContent).join('')}set textContent(v){this.txt=String(v);this.children=[]}
 setAttribute(k,v){this.attrs[k]=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5)]=String(v)}
 getAttribute(k){return this.attrs[k]??null} removeAttribute(k){delete this.attrs[k]}
 append(...nodes){for(const n of nodes){if(typeof n==='string'){this.txt+=n;continue}if(n.parentElement){const i=n.parentElement.children.indexOf(n);if(i>=0)n.parentElement.children.splice(i,1)}n.parentElement=this;this.children.push(n)}}
 after(n){if(this.parentElement){n.parentElement=this.parentElement;this.parentElement.children.splice(this.parentElement.children.indexOf(this)+1,0,n)}}
 replaceChildren(...n){for(const c of this.children)c.parentElement=null;this.children=[];this.txt='';this.append(...n)}
 get childElementCount(){return this.children.length}
 cloneNode(){const n=new El(this.tagName,this.ownerDocument);n.attrs={...this.attrs};return n}
 set innerHTML(v){this.children=[];this.txt='';parse(v,this,this.ownerDocument)}get innerHTML(){return ''}
 matches(s){s=s.trim();if(s.startsWith('#'))return this.id===s.slice(1);if(s.startsWith('.'))return this.classList.contains(s.slice(1));let m=s.match(/^\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]$/);if(m)return this.attrs[m[1]]!==undefined&&(m[2]===undefined||this.attrs[m[1]]===m[2]);return this.tagName.toLowerCase()===s.toLowerCase()}
 querySelectorAll(s){let out=[];for(const part of s.split(',')){let sel=part.trim().split(/\s+/);let search=node=>{let a=[];for(const c of node.children){if(c.matches(sel[0]))a.push(c);a.push(...search(c))}return a};let hits=search(this);for(const rest of sel.slice(1))hits=hits.flatMap(n=>n.querySelectorAll(rest));out.push(...hits)}return [...new Set(out)]}
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 closest(s){for(let e=this;e;e=e.parentElement)if(e.matches(s))return e;return null;}
 getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight,left:0,top:0}}
 getContext(){if(!createCanvas){const grad={addColorStop(){}};let base={canvas:this,createRadialGradient:()=>grad,createLinearGradient:()=>grad,getTransform:()=>({a:1})};return new Proxy(base,{get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>(t[k]=v,true)})}if(!this.realCanvas)this.realCanvas=createCanvas(this.clientWidth,this.clientHeight);return this.realCanvas.getContext('2d')}
 remove(){const a=this.parentElement?.children,i=a?.indexOf(this);if(i>=0)a.splice(i,1);this.parentElement=null} add(n){this.append(n)} setPointerCapture(){} focus(){} addEventListener(){} get isConnected(){return !!this.parentElement}
}
function parse(html,parent,doc){const stack=[parent],voids=new Set(['input','meta','link','br','hr','img','path','stop']);for(const m of html.matchAll(/<!--[^]*?-->|<\/?[\w][^>]*>|[^<]+/g)){const x=m[0];if(x.startsWith('<!--'))continue;if(x.startsWith('</')){const tag=x.slice(2,-1).trim().toUpperCase();let i=stack.findLastIndex(n=>n.tagName===tag);if(i>0)stack.length=i;continue}if(x.startsWith('<')){const match=x.match(/^<([\w-]+)([^>]*)>/);if(!match)continue;const n=new El(match[1],doc);for(const a of match[2].matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))n.setAttribute(a[1],a[2]??a[3]??a[4]??'');stack.at(-1).append(n);if(!voids.has(match[1])&&!x.endsWith('/>'))stack.push(n);}else stack.at(-1).txt+=x;}
}
function setup(algorithm,docIdx,variant){
 let document={createElement(tag){return new El(tag,this)},fonts:{ready:{then(){}}}};
 const body=document.body=new El('body',document);document.documentElement={clientWidth:400,clientHeight:650};document.getElementById=k=>body.querySelector('#'+k);document.querySelector=s=>body.querySelector(s);
 const source=read('fx-v14-face-'+docIdx+'-'+variant+'.html'),markup=source.split('<body>')[1].split('<style>')[0];
 parse(markup,body,document);
 // Full real state normalisation & change path (DSP graph not allocated).
 const window={DroneFXLabPhase1:require('../../fxlab-phase1.js')};let timer=()=>{},now=1000;
 const sandbox={window,console,Date:class extends Date{static now(){return now}},setInterval:f=>(timer=f,1),clearInterval(){}};vm.createContext(sandbox);for(const n of ['fx-arch02-library.js','fx-inserts-stage1.js'])vm.runInContext(read(n),sandbox);
 const S=window.SFInsertStage1,L=window.SFFXLibrary,st=S.normalize(null,9),ctl=S.create({},()=>st,()=>{});ctl.change(0,0,{algorithm});
 const slot=()=>st.tracks[0].slots[0];const bridge={read:slot,get bank(){return slot().gestureSequence},defaults:()=>L.C[algorithm].parameters,change:p=>ctl.change(0,0,p),soften:()=>S.softenValue(0,st.tracks[0],slot()),setSoften:v=>ctl.setSoften(0,v,0),velocity:(p,inf)=>S.throwVelocity(p,inf),command:(a,v)=>ctl.sequenceCommand(0,0,a,v),status:()=>ctl.sequenceStatus(0,0),dspStatus:()=>'',engineStatus:()=>({engine:'DREAM DATTORRO'}),meter:()=>({vu:-4,reduction:-2})};
 let raf;const ctx={document,frameElement:{dataset:{variant:"999"},_sfBridge:bridge},performance:{now:()=>1000},requestAnimationFrame:f=>raf=f,devicePixelRatio:1,console,Option:function(t,v){const n=new El('option',document);n.textContent=t;n.value=v;return n},setTimeout,Image:RealImage,addEventListener(){},grimissMotion:{point:()=>[.4,.6]},grimissReelPoint:(w,h,x,y)=>[w*x,h*y],grimissTrailNeedsPaint:()=>false,drawGrimissGestureReel(){},clearGrimissTrail(){},mountFxGesture:(_key,_args)=>({refresh(){}})};
 ctx.getComputedStyle=()=>({getPropertyValue:()=>''});ctx.window=ctx;document.defaultView=ctx;vm.createContext(ctx);
 const scripts=[...source.matchAll(/<script src="([^"?]+)\?fxp9=1"><\/script>/g)].map(m=>m[1]);
 assert.deepEqual(scripts,['fx-v14-error.js','fx-v14-common.js','fx-v14-host.js','fx-v14-face-'+docIdx+'-'+variant+'.js']);
 assert.equal((source.match(/<script\b/g)||[]).length,4);
 for(const script of scripts)vm.runInContext(read(script),ctx,{filename:script});
 // Render one real visual update through canvas stub to detect runtime errors.
 raf?.(1033);assert.equal(ctx.frameElement._sfReady,algorithm);if(docIdx>=6){const expected={'DREAM DATTORRO':'Dream Verb',CHORUS:'Chorus',PHASER:'Phaser',FLANGER:'FLANGER',TREMOLO:'Tremolo',FILTOSCILL:'Oscillifilter','TAPE SYNTH SIMULATION':'Tape Sim',COMPRESSOR:'Compressor',MORPHOSCOPE:'Morphoscope','LO-FI':'Lo-Fi'};assert.equal(document.getElementById('name').textContent,expected[algorithm]);if(docIdx===6)assert.equal(document.getElementById('sfnew').style['--glow'],{CHORUS:'#4ef5cc',PHASER:'#ffb43c',FLANGER:'#a1ff39'}[algorithm]);}return {document,root:body.querySelector('#'+['','del4','mk4','mh','spring1','globe1','sfnew','sfv2','sf5'][docIdx]),slot,ctl,L,raf:()=>raf?.(1066),advance:ms=>{now+=ms;timer();}};
}
const map=[['DELOMETER',1,0],['MIKROSEQ DELAY',2,0],['MODULATED HALL',3,0],['SPRING REVERB',4,0],['GLOBAL HALL IR',5,0],['DREAM DATTORRO',7,1],['CHORUS',6,1],['PHASER',6,2],['FLANGER',6,3],['TREMOLO',7,0],['FILTOSCILL',8,0],['TAPE SYNTH SIMULATION',8,1],['COMPRESSOR',8,2],['MORPHOSCOPE',8,3],['LO-FI',8,4]];
for(const [algorithm,doc,variant] of map)test('V14 host face '+algorithm,()=>{
 const {root,slot,ctl,L,raf,advance}=setup(algorithm,doc,variant);
 try {
 const knobs=root.querySelectorAll('#knobs [role="slider"]');assert.ok(knobs.length>=2);assert.ok(root.classList.contains('v14-standard'));assert.equal(root.querySelector('.v14-common-shell').children.length,5);assert.ok(root.querySelector('.v14-common-gesture').querySelector('.ga-step-grid'));assert.ok(root.querySelector('.v14-common-face').querySelector('#knobs'));assert.equal(root.querySelectorAll('.v14-knob-value').length,knobs.length);
 const covered=new Set();
 for(const n of knobs){const k=n.getAttribute('aria-label'),v=slot().parameters[k];assert.equal(typeof v,'number');assert.equal(+n.getAttribute('aria-valuenow'),v);n.onkeydown({key:v===0?'ArrowUp':'ArrowDown',preventDefault(){}});assert.notEqual(slot().parameters[k],v);covered.add(k);}
 for(const n of root.querySelectorAll('.v14-extras label')){const k=n.textContent.trim();let c=n.children[0];if(c.tagName==='SELECT'){c.value='OLD';c.onchange();assert.equal(slot().parameters.CONDITION,'OLD');covered.add('CONDITION')}else if(c.tagName==='BUTTON'){c.onclick();assert.equal(slot().parameters.FREEZE,100);covered.add('FREEZE')}else{const name=c.getAttribute('aria-label');c.value=31;c.oninput();assert.equal(slot().parameters[name],31);covered.add(name)}}
 if(algorithm==='FILTOSCILL'){const b=root.querySelector('#models').querySelectorAll('button')[0];b.onclick();assert.equal(slot().parameters.MODEL,'SCAN');covered.add('MODEL')}
 assert.deepEqual([...covered].sort(),Object.keys(L.C[algorithm].parameters).sort());
 const power=root.querySelector('#power');power.onclick();assert.equal(slot().enabled,false);power.onclick();assert.equal(slot().enabled,true);
 const axis=root.querySelector('#ax').querySelectorAll('button').find(b=>b.textContent.trim()==='NONE');axis.onclick();assert.ok(!slot().gesture.active[0].some(Boolean));
 const rec=root.querySelector('[data-transport=record]');assert.ok(rec);
 const steps=root.querySelector('.ga-step-grid').querySelectorAll('button');assert.equal(steps.length,16);
 steps[1].onclick();assert.equal(slot().gestureSequence.steps[1],false);
 root.querySelector('[data-transport=smooth]').onclick();assert.equal(slot().gestureSequence.smooth,true);
 rec.onclick();ctl.change(0,0,{pilotGesture:true,evolution:{x:.22,y:.21},transient:true});advance(250);ctl.change(0,0,{pilotGesture:true,evolution:{x:.72,y:.63}});advance(200);rec.onclick();assert.ok(slot().gestureSequence.clip);
 root.querySelector('[data-transport=play]').onclick();assert.equal(ctl.sequenceStatus(0,0).mode,'playing');root.querySelector('[data-transport=pause]').onclick();assert.equal(ctl.sequenceStatus(0,0).mode,'paused');
 const speed=root.querySelector('#speed');speed.value=0;speed.oninput();assert.equal(slot().evolution.speed,0);
 const soften=root.querySelector('#soften');soften.value=34;soften.oninput();assert.equal(slot().gestureSequence.soften,34);
 raf();
 }finally{ctl.dispose()}
});
