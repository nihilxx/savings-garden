/* ============================================================
 * handdrawn.js — hand-drawn style generative SVG engine
 * Part of handdrawing-skill. Offline, zero dependencies.
 * Usage:
 *   1. Load <script src="handdrawn.js">
 *   2. Get an SVG string via HanddrawnSVG.svg('check'), or auto-fill
 *      <div data-doodle="check"></div> via HanddrawnSVG.hydrate()
 *   3. Enable hover boil (line-wobble) with HanddrawnSVG.enableBoil()
 * ============================================================ */
/* ================= Geometry & randomness ================= */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const V=(x,y)=>({x,y});
function pts_line(x1,y1,x2,y2,n=10){const p=[];for(let i=0;i<=n;i++){const t=i/n;p.push({x:x1+(x2-x1)*t,y:y1+(y2-y1)*t})}return p}
function pts_arc(cx,cy,r,a0,a1,n=28){const p=[];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;p.push({x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)})}return p}
function pts_qbez(p0,pc,p1,n=18){const p=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t;p.push({x:u*u*p0.x+2*u*t*pc.x+t*t*p1.x,y:u*u*p0.y+2*u*t*pc.y+t*t*p1.y})}return p}
function pts_cbez(p0,p1,p2,p3,n=22){const p=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t;p.push({x:u*u*u*p0.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*p3.x,y:u*u*u*p0.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*p3.y})}return p}
function pts_poly(pts){return pts.map(p=>V(p[0],p[1]))}
function pts_wave(x0,x1,y,amp,freq,n=44){const p=[];for(let i=0;i<=n;i++){const t=i/n;p.push({x:x0+(x1-x0)*t,y:y+amp*Math.sin(t*Math.PI*2*freq)})}return p}
function pts_rr(x,y,w,h,r,n=6){const pts=[];const corner=(cx,cy,a0,a1)=>{for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;pts.push({x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)})}};
  corner(x+w-r,y+r,-Math.PI/2,0);corner(x+w-r,y+h-r,0,Math.PI/2);corner(x+r,y+h-r,Math.PI/2,Math.PI);corner(x+r,y+r,Math.PI,Math.PI*1.5);return pts}
function pts_star(cx,cy,r1,r2,n=5,rot=-Math.PI/2){const p=[];for(let i=0;i<n*2;i++){const r=i%2?r2:r1;const a=rot+i*Math.PI/n;p.push({x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)})}return p}
function pts_heart(cx,cy,s,n=44){const p=[];for(let i=0;i<=n;i++){const t=i/n*Math.PI*2;const hx=16*Math.pow(Math.sin(t),3);const hy=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);p.push({x:cx+hx*s/17,y:cy-hy*s/17+4})}return p}
function pts_spiral(cx,cy,r0,r1,turns,n=64){const p=[];for(let i=0;i<=n;i++){const t=i/n*Math.PI*2*turns;const r=r0+(r1-r0)*(t/(Math.PI*2*turns));p.push({x:cx+r*Math.cos(t+0.7),y:cy+r*Math.sin(t+0.7)})}return p}
function pts_cloud(cx,cy,s,n=44){const p=[];for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;const bump=1+0.14*Math.sin(a*7+1.2)+0.09*Math.sin(a*3+0.5);p.push({x:cx+s*1.55*bump*Math.cos(a)*1.12,y:cy+s*bump*Math.sin(a)*0.78-(a>Math.PI&&a<Math.PI*2?4:0)})}return p}

/* ================= Doodle metadata ================= */
const DOODLES = [
/* ===== Annotation marks ===== */
{id:'arrow-r',cat:'mark',n:'Curved Arrow',e:'Curved Arrow →',use:'Hand-drawn cue for <b>flow, direction, next steps</b> — the classic "this way!" mark.'},
{id:'arrow-bent',cat:'mark',n:'Bent Arrow',e:'Bent Arrow ↩',use:'<b>Back, redo, or redirect</b> — softer than a straight arrow.'},
{id:'arrow-dbl',cat:'mark',n:'Double Arrow',e:'Double Arrow ⇄',use:'Shows <b>mutual exchange, comparison, swapping</b> — scenario A⇄B.'},
{id:'uline-wave',cat:'mark',n:'Wavy Underline',e:'Wavy Underline',use:'<b>Emphasis underline for headings</b> — more hand-drawn feel than a straight line.'},
{id:'uline-dbl',cat:'mark',n:'Double Underline',e:'Double Underline',use:'<b>Double emphasis for key points</b> — more formal than the wavy one.'},
{id:'circle-loop',cat:'mark',n:'Circle Mark',e:'Circle Mark ○',use:'<b>Attention / look-here loop</b> — the classic circle around text or figures.'},
{id:'box-loop',cat:'mark',n:'Box Mark',e:'Box Mark ▭',use:'<b>Encloses ranges or blocks</b> — for rectangular targets.'},
{id:'check',cat:'mark',n:'Check',e:'Check ✓',use:'Hand-drawn check for <b>done / OK / selected</b>.'},
{id:'cross',cat:'mark',n:'Cross',e:'Cross ✗',use:'Hand-drawn cross for <b>negation, errors, exclusion</b>.'},
{id:'star',cat:'mark',n:'Star',e:'Star ★',use:'Hand-drawn star for <b>favorites, importance, new items</b>.'},
{id:'highlight',cat:'mark',n:'Highlight Bar',e:'Highlight Bar',use:'<b>Marker-pen emphasis band</b> — lay it under text.'},
{id:'sticky',cat:'mark',n:'Sticky Note',e:'Sticky Note',use:'<b>Memo / side-note paste-on</b> — for small annotations.'},
{id:'double-circle',cat:'mark',n:'Double Circle',e:'Double Circle ◎',use:'<b>Critical / must-see emphasis</b> — a staple of Japanese-style documents.'},
{id:'divider',cat:'mark',n:'Wavy Divider',e:'Wavy Divider',use:'<b>Section break / decorative rule</b> — between slides or sections.'},
{id:'elbow',cat:'mark',n:'Elbow Arrow',e:'Elbow Arrow ⤷',use:'<b>References within diagrams, pointing to other blocks</b> — more diagram-like than curved arrows.'},
{id:'arrow-straight',cat:'mark',n:'Straight Arrow',e:'Arrow →',use:'<b>Direct flow, transitions, ordering</b> — harder and more diagrammatic than the curved arrow.'},
{id:'checkbox',cat:'mark',n:'Checkbox',e:'Checkbox ☑',use:'<b>Choices, task lists, ON/OFF marks</b> — a UI-like symbol.'},
{id:'strike',cat:'mark',n:'Strikethrough',e:'Strikethrough',use:'Diagonal line marking <b>deletion, correction, rejected ideas</b> — overlay on text.'},
{id:'dots',cat:'mark',n:'Ellipsis',e:'Ellipsis …',use:'Dots for <b>omission, continuation, hesitation</b> — an unfinished feel.'},
{id:'arrow-up',cat:'mark',n:'Up Arrow',e:'Arrow ↑',use:'<b>Rising, growth, upward direction</b> — chart climbs or rank-ups.'},
{id:'uline-straight',cat:'mark',n:'Straight Underline',e:'Straight Underline',use:'<b>Tidy emphasis underline</b> — more formal hand-writing than the wavy one.'},
/* ===== Illustrations & doodles ===== */
{id:'bubble',cat:'illust',n:'Speech Bubble',e:'Speech Bubble',use:'Bubble for <b>speech, comments, annotations</b>.'},
{id:'thought',cat:'illust',n:'Thought Bubble',e:'Thought Bubble',use:'Cloudy bubble for <b>inner thoughts, questions, ideas</b>.'},
{id:'ribbon',cat:'illust',n:'Ribbon',e:'Ribbon',use:'Band for <b>awards, headings, special callouts</b>.'},
{id:'lightning',cat:'illust',n:'Lightning',e:'Lightning',use:'Symbol of <b>urgency, warning, energy</b>.'},
{id:'spiral',cat:'illust',n:'Spiral',e:'Spiral',use:'Expresses <b>thinking, spinning, dizziness</b>.'},
{id:'cloud',cat:'illust',n:'Cloud',e:'Cloud',use:'Cloud for <b>sky, fluffiness, vagueness</b>.'},
{id:'sun',cat:'illust',n:'Sun',e:'Sun',use:'Sun for <b>brightness, goodness, summer</b>.'},
{id:'flower',cat:'illust',n:'Flower',e:'Flower',use:'For <b>growth, celebration, softness</b>.'},
{id:'heart',cat:'illust',n:'Heart',e:'Heart',use:'For <b>love, favorites, gratitude</b>.'},
{id:'sparkle',cat:'illust',n:'Sparkle',e:'Sparkle ✦',use:'For <b>glitter, newness, magical emphasis</b>.'},
{id:'cursor',cat:'illust',n:'Cursor Arrow',e:'Cursor Arrow',use:'Hand-drawn cursor for <b>click here / press this</b>.'},
{id:'moon',cat:'illust',n:'Crescent Moon',e:'Moon',use:'Crescent for <b>night, quiet, dreaminess</b>.'},
{id:'lightbulb',cat:'illust',n:'Lightbulb',e:'Lightbulb',use:'The classic symbol for <b>ideas, insights, solutions</b>.'},
{id:'coffee',cat:'illust',n:'Coffee Cup',e:'Coffee Cup',use:'For a <b>break, relaxation, casual meeting</b> mood.'},
{id:'pencil',cat:'illust',n:'Pencil',e:'Pencil',use:'Tool for <b>writing, editing, noting</b> — a work-in-progress nuance.'},
{id:'megaphone',cat:'illust',n:'Megaphone',e:'Megaphone',use:'Hand-drawn megaphone for <b>announcements, spreading the word</b>.'},
{id:'cool-s',cat:'illust',n:'Cool S',e:'Cool S',use:'The legendary school-notebook <b>mystery S</b> — universal childlore graffiti.'},
{id:'wave',cat:'illust',n:'Surf Wave',e:'Surf Wave',use:'Curling surf wave — the <b>king of notebook doodles</b>.'},
{id:'cube3d',cat:'illust',n:'3D Cube',e:'3D Cube',use:'Overlapping-squares cube — <b>the most universal margin doodle</b>.'},
{id:'smiley',cat:'illust',n:'Smiley',e:'Smiley Face',use:'The classic smiley — <b>good vibes</b> and positive tone.'},
{id:'pentagram',cat:'illust',n:'One-stroke Star',e:'Pentagram Star',use:'The one-stroke star every kid draws — <b>crossing lines left in</b>.'},
{id:'vitruvian',cat:'illust',n:'Vitruvian Figure',e:'Vitruvian Figure',use:'Man inscribed in circle and square — <b>the icon of Leonardo\'s notebooks</b>.'},
{id:'aerial-screw',cat:'illust',n:'Aerial Screw',e:'Aerial Screw',use:'Ancestor of the helicopter — <b>invention sketch from Manuscript B</b>.'},
{id:'icosahedron',cat:'illust',n:'Hanging Icosahedron',e:'Hanging Icosahedron',use:'Skeletal solid on a thread — <b>plate from the Divine Proportion</b>.'},
{id:'lune-rosette',cat:'illust',n:'Lune Rosette',e:'Lune Rosette',use:'Crescents blooming from circle and square — <b>the circle-squaring game</b>.'},
{id:'manicule',cat:'illust',n:'Manicule',e:'Manicule',use:'Five centuries in manuscript margins — <b>the oldest annotation mark</b>.'},
{id:'asterism',cat:'illust',n:'Asterism',e:'Asterism',use:'Three asterisks in a triangle — <b>medieval nota-bene mark</b>.'},
{id:'dagger',cat:'illust',n:'Double Dagger',e:'Dagger',use:'Second in the footnote order — <b>the siglum after the asterisk</b>.'},
{id:'bird-perched',cat:'illust',n:'Perched Bird',e:'Perched Bird',use:'Bird resting on a branch — <b>solid drawing + appeal</b>.'},
{id:'bird-hop',cat:'illust',n:'Hopping Bird',e:'Hopping Bird',use:'Crouched launch pose — <b>anticipation + squash</b>.'},
{id:'bird-flap',cat:'illust',n:'Flying Bird',e:'Flying Bird',use:'Wings raised mid-flight — <b>arcs + stretch + exaggeration</b>.'},
{id:'bird-sing',cat:'illust',n:'Singing Bird',e:'Singing Bird',use:'Singing with notes — <b>exaggeration + secondary action</b>.'},
{id:'anchor-dolphin',cat:'mark',n:'Anchor & Dolphin',e:'Anchor & Dolphin',use:'Aldus Manutius printer\'s device — <b>festina lente</b>.'},
{id:'hedera',cat:'mark',n:'Hedera',e:'Hedera',use:'Roman ivy-leaf punctuation ❦ — <b>the oldest ornamented break</b>.'},
{id:'pilcrow',cat:'mark',n:'Pilcrow',e:'Pilcrow',use:'Paragraph mark ¶ — <b>heir of the capitulum</b>.'},
{id:'fleuron',cat:'mark',n:'Fleuron',e:'Fleuron',use:'Vine ornament of letterpress — <b>a breath in the text</b>.'},
{id:'cal-page',cat:'illust',n:'Calendar page',e:'Calendar page',use:'Ring-bound monthly calendar — <b>hand-circled date</b>.'},
{id:'cal-date-circle',cat:'mark',n:'Circled date',e:'Circled date',use:'Date in a hand-drawn double loop — <b>for deadlines & anniversaries</b>.'},
{id:'cal-countdown',cat:'illust',n:'Countdown',e:'Countdown',use:'Crossed-off days to the circled target — <b>days remaining, visualized</b>.'},
{id:'cal-span',cat:'mark',n:'Period arrow',e:'Period arrow',use:'Arrow spanning across day boxes — <b>annotating a period</b>.'},
{id:'umbrella',cat:'illust',n:'Umbrella',e:'Umbrella',use:'Expresses <b>protection, insurance, coverage</b> — for risk-mitigation diagrams.'},
/* ===== Text lettering ===== */
{id:'t-whatif',cat:'text',n:'"What if?" lettering',e:'"What if?"',text:{t:'What if?',x:100,y:62,size:36,rot:-3},use:'Hand-lettered English usable as-is for <b>what-if analysis titles and questions</b>.'},
{id:'t-note',cat:'text',n:'"Note" + arrow',e:'"Note" + arrow',text:{t:'Note',x:62,y:56,size:32,rot:-4},use:'<b>Introduces an annotation</b> — write "Note" and point at the target.'},
{id:'t-memo',cat:'text',n:'"Memo" boxed',e:'"Memo" boxed',text:{t:'Memo',x:100,y:64,size:34,rot:2},use:'Heading for <b>memos and note areas</b> — boxed in a hand-drawn frame.'},
{id:'t-idea',cat:'text',n:'"Idea!" + star',e:'"Idea!" + star',text:{t:'Idea!',x:100,y:62,size:34,rot:-2},use:'Emphasizes <b>ideas and flashes of insight</b> — with a star.'},
{id:'t-ok',cat:'text',n:'"OK!" + check',e:'"OK!" + check',text:{t:'OK!',x:100,y:60,size:38,rot:2},use:'Hand-written OK for <b>approval, completion, all-good</b>.'},
{id:'t-memo-jp',cat:'text',n:'"メモ" Japanese lettering',e:'メモ',text:{t:'メモ',x:100,y:64,size:38,rot:-2},use:'Hand-drawn style Japanese heading ("memo") — with sticky note and underline.'},
{id:'t-idea-jp',cat:'text',n:'"アイデア" Japanese lettering',e:'アイデア',text:{t:'アイデア',x:100,y:64,size:32,rot:2},use:'Japanese "idea" heading — with star and arrow.'},
{id:'t-chui',cat:'text',n:'"注意" Japanese lettering',e:'注意',text:{t:'注意',x:100,y:64,size:36,rot:-2},use:'Japanese warning label ("caution") — with triangle and exclamation mark.'},
{id:'t-nani',cat:'text',n:'"何?" Japanese lettering',e:'何?',text:{t:'何?',x:100,y:64,size:38,rot:3},use:'Japanese question phrase ("what?") — inside a speech bubble.'},
{id:'t-exclaim',cat:'text',n:'"!" exclamation',e:'!',text:{t:'!',x:100,y:68,size:58,rot:-3},use:'Hand-drawn exclamation for <b>attention, emphasis, realization</b>.'},
{id:'t-thanks',cat:'text',n:'"ありがとう" Japanese lettering',e:'ありがとう',text:{t:'ありがとう',x:100,y:62,size:28,rot:-2},use:'Japanese thank-you lettering — with a heart.'},
{id:'t-sugoi',cat:'text',n:'"すごい!" Japanese lettering',e:'すごい!',text:{t:'すごい!',x:100,y:62,size:32,rot:2},use:'Japanese praise / amazement ("amazing!") — with a star.'},
{id:'t-naruhodo',cat:'text',n:'"なるほど" Japanese lettering',e:'なるほど',text:{t:'なるほど',x:100,y:62,size:30,rot:-2},use:'Japanese "I see / indeed" — for insight memos.'},
{id:'t-hai',cat:'text',n:'"はい" Japanese lettering',e:'はい',text:{t:'はい',x:100,y:62,size:40,rot:-3},use:'Japanese "yes" affirmation — with a check.'}
];

/* Stroke definitions assigned per id */
const S = {};
S['arrow-r'] = (()=>{
  const ax=Math.atan2(60-90,138-92);
  const barb=(sgn)=>({pts:pts_line(138,60,138+Math.cos(ax+Math.PI+sgn*0.62)*27,60+Math.sin(ax+Math.PI+sgn*0.62)*27,7)});
  return [{pts:pts_qbez(V(32,84),V(92,90),V(138,60))},barb(1),barb(-1)];
})();
S['arrow-bent'] = (()=>{
  const ax=Math.atan2(40-38,96-58);
  const barb=(sgn)=>({pts:pts_line(96,40,96+Math.cos(ax+Math.PI+sgn*0.62)*24,40+Math.sin(ax+Math.PI+sgn*0.62)*24,7)});
  return [{pts:[...pts_line(36,96,36,58,8).slice(0,-1),...pts_qbez(V(36,58),V(58,38),V(96,40),16)]},barb(1),barb(-1)];
})();
S['arrow-dbl'] = [
  {pts:pts_qbez(V(30,42),V(100,36),V(170,42))},
  {pts:pts_line(170,42,148,33)},{pts:pts_line(170,42,150,51)},
  {pts:pts_qbez(V(170,78),V(100,84),V(30,78))},
  {pts:pts_line(30,78,52,69)},{pts:pts_line(30,78,50,87)}
];
S['uline-wave'] = [{pts:pts_wave(28,172,96,7,2.5)}];
S['uline-dbl'] = [{pts:pts_wave(28,172,90,6,2.2)},{pts:pts_wave(28,172,104,6,2.2)}];
S['circle-loop'] = [{pts:pts_arc(100,62,42,-0.7,4.6,30),closed:true}];
S['box-loop'] = [{pts:[
  ...pts_line(32,36,168,39,12).slice(0,-1),
  ...pts_line(168,39,166,84,10).slice(0,-1),
  ...pts_line(166,84,34,81,12).slice(0,-1),
  ...pts_line(34,81,32,36,10)
],closed:true}];
S['check'] = [{pts:[...pts_line(34,66,72,96,12).slice(0,-1),...pts_line(72,96,166,30,20)],raw:true}];
S['cross'] = [{pts:pts_line(42,42,158,82)},{pts:pts_line(158,42,42,82)}];
S['star'] = [{pts:pts_star(100,62,40,17,5),closed:true,raw:true,fill:'rgba(240,190,70,0.30)'}];
S['highlight'] = [{pts:pts_rr(42,44,116,36,8),closed:true,w:2.6,rot:-2.5,fill:'rgba(245,190,60,0.38)'}];
S['double-circle'] = [
  {pts:pts_arc(100,62,40,-0.7,4.6,30),closed:true},
  {pts:pts_arc(100,62,32,-0.7,4.6,30),closed:true}
];
S['divider'] = [
  {pts:pts_wave(30,170,60,9,3,50)},
  {pts:pts_line(30,60,20,50)},{pts:pts_line(170,60,180,50)}
];
S['elbow'] = [
  {pts:[...pts_line(36,48,104,48,12).slice(0,-1),...pts_line(104,48,104,92,12)]},
  {pts:pts_line(104,92,90,84)},{pts:pts_line(104,92,118,84)}
];
S['arrow-straight'] = [
  {pts:pts_line(34,62,162,62,16)},
  {pts:pts_line(162,62,138,50,8)},{pts:pts_line(162,62,138,74,8)}
];
S['checkbox'] = [
  {pts:pts_rr(56,44,54,54,9,6),closed:true},
  {pts:[...pts_line(68,72,80,86,8).slice(0,-1),...pts_line(80,86,100,60,12)],raw:true}
];
S['sticky'] = [
  {pts:[
    ...pts_line(58,42,58,98,10).slice(0,-1),
    ...pts_line(58,98,142,98,12).slice(0,-1),
    ...pts_line(142,98,142,42,10).slice(0,-1),
    ...pts_line(142,42,58,42,12)
  ],closed:true},
  {pts:pts_line(142,42,124,42)},{pts:pts_line(124,42,142,60)},
  {pts:pts_wave(74,126,74,4,2.5,30)}
];
S['bubble'] = [
  {pts:(()=>{const b=pts_rr(52,36,96,54,14,8);
    return [...b.slice(0,18),
      ...pts_line(134,90,102,90,5).slice(1),
      ...pts_line(102,90,80,114,9).slice(1),
      ...pts_line(80,114,72,90,8).slice(1),
      ...pts_line(72,90,66,90,4).slice(1),
      ...b.slice(18)]})(),closed:true,raw:true}
];
S['thought'] = [
  {pts:pts_cloud(104,58,30),closed:true},
  {pts:pts_arc(66,92,7,0,Math.PI*2,12),closed:true},
  {pts:pts_arc(50,104,4.5,0,Math.PI*2,10),closed:true}
];
S['ribbon'] = [
  {pts:pts_poly([[34,56],[166,56],[166,80],[100,102],[34,80]]),closed:true,raw:true},
  {pts:pts_line(34,80,100,102)},{pts:pts_line(166,80,100,102)}
];
S['lightning'] = [{pts:pts_poly([[106,24],[72,66],[94,66],[82,98],[122,54],[98,54]]),closed:true,raw:true,fill:'rgba(240,170,60,0.26)'}];
S['spiral'] = [{pts:pts_spiral(100,62,5,42,2.3)}];
S['cloud'] = [{pts:pts_cloud(100,64,32),closed:true}];
S['sun'] = [
  {pts:pts_arc(100,62,30,-0.6,5.8,24)},
  ...[0,1,2,3,4,5,6,7].map(i=>{const a=i*Math.PI/4;return{pts:pts_line(100+Math.cos(a)*40,62+Math.sin(a)*40,100+Math.cos(a)*52,62+Math.sin(a)*52,6)}})
];
S['flower'] = [
  ...[0,1,2,3,4].map(i=>{const a=i*Math.PI*2/5-Math.PI/2;return{pts:pts_arc(100+Math.cos(a)*20,62+Math.sin(a)*20,13,a+0.6,a+Math.PI*2+0.6,16),closed:true}}),
  {pts:pts_arc(100,62,9,0,Math.PI*2,16),closed:true}
];
S['heart'] = [{pts:pts_heart(100,64,30),closed:true,fill:'rgba(214,96,110,0.26)'}];
S['sparkle'] = [{pts:pts_poly([[100,30],[124,66],[158,84],[124,102],[100,118],[76,102],[42,84],[76,66]]),closed:true,raw:true,fill:'rgba(240,200,90,0.24)'}];
S['cursor'] = [{pts:pts_poly([[58,28],[58,92],[76,74],[90,102],[102,96],[88,70],[112,70]]),closed:true,raw:true}];
S['moon'] = [
  {pts:pts_arc(102,60,38,0.7,5.6,30)},
  {pts:pts_arc(116,60,30,5.4,1.1,26)}
];
/* Text decorations */
S['t-whatif'] = [{pts:pts_wave(48,152,86,6,2.4,36)}];
S['t-note'] = [
  {pts:pts_qbez(V(120,96),V(96,78),V(78,62))},
  {pts:pts_line(78,62,96,56)},{pts:pts_line(78,62,84,80)}
];
S['t-memo'] = [{pts:pts_rr(46,36,108,56,10,8),closed:true}];
S['t-idea'] = [
  {pts:pts_star(156,34,14,6,5),closed:true},
  {pts:pts_wave(52,148,88,5,2.4,34)}
];
S['t-ok'] = [{pts:[...pts_line(44,74,72,96,10).slice(0,-1),...pts_line(72,96,154,54,18)],raw:true}];
S['t-memo-jp'] = [
  {pts:pts_rr(58,40,84,44,6,6),closed:true},
  {pts:pts_wave(56,144,94,5,2.4,32)}
];
S['t-idea-jp'] = [
  {pts:pts_star(158,36,13,5.5,5),closed:true},
  {pts:pts_qbez(V(150,92),V(120,84),V(96,72))},
  {pts:pts_line(96,72,84,68)},{pts:pts_line(96,72,92,84)}
];
S['t-chui'] = [
  {pts:pts_poly([[100,32],[142,96],[58,96]]),closed:true,raw:true},
  {pts:pts_line(100,56,100,76)},{pts:pts_arc(100,84,3,0,Math.PI*2,8),closed:true}
];
S['t-nani'] = [
  {pts:pts_rr(46,36,108,56,16,8),closed:true},
  {pts:pts_line(140,92,128,106)},{pts:pts_line(140,92,152,102)}
];
S['strike'] = [{pts:pts_line(34,70,166,52,22)}];
S['dots'] = [0,1,2].map(i=>({pts:pts_arc(70+i*30,62,4,0,Math.PI*2,8),closed:true,fill:'currentColor'}));
S['arrow-up'] = [{pts:pts_line(100,96,100,32,10)},{pts:pts_line(100,32,80,52,5)},{pts:pts_line(100,32,120,52,5)}];
S['uline-straight'] = [{pts:pts_line(28,96,172,96,20)}];
S['lightbulb'] = [
  {pts:pts_arc(100,54,26,0,Math.PI*2,30),closed:true,fill:'rgba(245,200,70,0.28)'},
  {pts:pts_line(86,76,86,84,4)},
  {pts:pts_line(114,76,114,84,4)},
  {pts:pts_rr(84,84,32,13,3,4),closed:true},
  {pts:pts_line(92,102,108,102,4)},
  ...[-2.6,-2.1,-1.57,-1.05,-0.5].map(a=>({pts:pts_line(100+Math.cos(a)*34,54+Math.sin(a)*34,100+Math.cos(a)*42,54+Math.sin(a)*42,5)}))
];
S['coffee'] = [
  {pts:pts_rr(64,56,60,44,6,6),closed:true},
  {pts:pts_arc(128,78,13,-1.1,1.1,12)},
  {pts:pts_qbez(V(84,44),V(90,34),V(84,26),12)},
  {pts:pts_qbez(V(104,44),V(98,34),V(106,26),12)},
  {pts:pts_line(56,108,140,108,12)}
];
S['pencil'] = [
  {pts:pts_poly([[56,108],[112,52],[124,64],[68,120]]),closed:true,raw:true,fill:'rgba(240,200,90,0.18)'},
  {pts:pts_poly([[56,108],[46,126],[68,120]]),closed:true,raw:true,fill:'rgba(51,41,29,0.25)'},
  {pts:pts_poly([[112,52],[118,44],[130,56],[124,64]]),closed:true,raw:true},
  {pts:pts_line(116,48,126,60,4)}
];
S['megaphone'] = [
  {pts:pts_poly([[58,72],[100,50],[100,98],[58,80]]),closed:true,raw:true,fill:'rgba(200,80,70,0.16)'},
  {pts:pts_line(100,50,100,98,10)},
  {pts:pts_poly([[70,86],[84,92],[84,106],[70,100]]),closed:true,raw:true},
  {pts:pts_arc(114,72,12,-0.7,0.7,10)},
  {pts:pts_arc(116,72,20,-0.6,0.6,12)}
];
S['umbrella'] = [
  {pts:pts_arc(100,88,46,Math.PI,Math.PI*2,26)},
  {pts:pts_wave(54,146,88,5,3,26)},
  {pts:pts_line(100,88,100,110,6)},
  {pts:pts_arc(104,110,8,-0.1,Math.PI,10)}
];
S['t-thanks'] = [{pts:pts_wave(46,154,88,5,2.4,32)},{pts:pts_heart(170,26,8,12),closed:true}];
S['t-sugoi'] = [{pts:pts_wave(46,154,88,5,2.4,32)},{pts:pts_star(170,26,10,4,5)}];
S['t-naruhodo'] = [{pts:pts_wave(46,154,88,5,2.4,32)},{pts:pts_arc(170,26,9,0,Math.PI*2,12),closed:true}];
S['t-hai'] = [{pts:pts_wave(46,154,92,5,2.2,32)},{pts:pts_line(150,30,158,38,4)},{pts:pts_line(158,38,176,18,6)}];
S['t-exclaim'] = [{pts:pts_wave(58,140,98,5,2.2,30)}];
S['cool-s'] = [
  ...[[82,33,82,51],[100,33,100,51],[118,33,118,51],[82,69,82,87],[100,69,100,87],[118,69,118,87],[82,51,100,69],[100,51,118,69],[82,69,91,60],[118,51,109,60]].map(([a,b,c,d])=>({pts:pts_line(a,b,c,d,6),raw:true})),
  {pts:[...pts_line(82,33,100,15,5).slice(0,-1),...pts_line(100,15,118,33,5)],raw:true},
  {pts:[...pts_line(82,87,100,105,5).slice(0,-1),...pts_line(100,105,118,87,5)],raw:true}
];
S['cube3d'] = [
  {pts:[...pts_line(66,42,110,42,8).slice(0,-1),...pts_line(110,42,110,86,8).slice(0,-1),...pts_line(110,86,66,86,8).slice(0,-1),...pts_line(66,86,66,42,8)],closed:true,raw:true},
  {pts:pts_line(66,42,86,22,5),raw:true},
  {pts:pts_line(110,42,130,22,5),raw:true},
  {pts:pts_line(110,86,130,66,5),raw:true},
  {pts:pts_line(86,22,130,22,8),raw:true},
  {pts:pts_line(130,22,130,66,8),raw:true}
];
S['smiley'] = [
  {pts:pts_arc(100,60,40,0,Math.PI*2,44),closed:true},
  {pts:pts_arc(86,50,4.5,0,Math.PI*2,12),closed:true,fill:'rgba(30,28,24,0.85)'},
  {pts:pts_arc(114,50,4.5,0,Math.PI*2,12),closed:true,fill:'rgba(30,28,24,0.85)'},
  {pts:pts_arc(100,58,24,Math.PI*0.22,Math.PI*0.78,18)}
];
S['pentagram'] = [(()=>{const V5=[];for(let k=0;k<5;k++){const a=-Math.PI/2+k*Math.PI*2/5;V5.push([100+40*Math.cos(a),60+40*Math.sin(a)])}const order=[4,1,3,0,2];let pts=[];for(let i=1;i<order.length;i++){const a=V5[order[i-1]],b=V5[order[i]];pts.push(...pts_line(a[0],a[1],b[0],b[1],9).slice(0,-1))}pts.push({x:V5[order[4]][0],y:V5[order[4]][1]},{x:V5[order[0]][0],y:V5[order[0]][1]});return {pts,raw:true}})()];
// === da Vinci notebook series ===
S['vitruvian'] = [(()=>{
  const out=[];
  // square side 80, corners (60,16)-(140,96)
  out.push({pts:pts_poly([[60,16],[140,16],[140,96],[60,96],[60,16]]),raw:true});
  // circle center (100,49.6) r 48.5
  out.push({pts:pts_arc(100,49.6,48.5,0,Math.PI*2,60)});
  // head
  out.push({pts:pts_arc(100,22,5.5,0,Math.PI*2,14)});
  // torso neck->groin
  out.push({pts:pts_line(100,27.5,100,56,8)});
  // square-pose horizontal arms through shoulders
  out.push({pts:pts_line(60,30,140,30,16)});
  // circle-pose diagonal arms to circle at crown height
  out.push({pts:pts_line(100,32,65,16,10)});
  out.push({pts:pts_line(100,32,135,16,10)});
  // legs together to baseline
  out.push({pts:pts_line(100,56,100,96,10)});
  // spread legs onto circle
  out.push({pts:pts_line(100,56,76,92,10)});
  out.push({pts:pts_line(100,56,124,92,10)});
  return out;
})()].flat();

S['aerial-screw'] = [(()=>{
  const out=[];
  const Rr=52,pitch=26,e=14,y0=14;
  const rim=t=>{return {x:100+Rr*Math.cos(t),y:y0+(pitch/(Math.PI*2))*t+e*Math.sin(t)}};
  const hub=t=>{return {x:100+8*Math.cos(t),y:y0+(pitch/(Math.PI*2))*t+e*Math.sin(t)*0.35+4}};
  // outer rim helix 1.5 turns
  const pts=[];for(let i=0;i<=64;i++){pts.push(rim(i/64*Math.PI*3))}
  out.push({pts});
  // inner hub helix
  const hp=[];for(let i=0;i<=64;i++){hp.push(hub(i/64*Math.PI*3))}
  out.push({pts:hp});
  // radial reeds at even intervals
  for(let k=0;k<9;k++){const t=k/9*Math.PI*3;const a=hub(t),b=rim(t);out.push({pts:pts_line(a.x,a.y,b.x,b.y,3),o:0.75})}
  // mast
  out.push({pts:pts_line(97.5,30,97.5,100,10)});
  out.push({pts:pts_line(102.5,30,102.5,100,10)});
  // round plate mid-mast
  out.push({pts:pts_arc(100,62,3.5,0,Math.PI*2,10)});
  // braces plate->platform rim
  for(const dx of [-26,-10,10,26]){out.push({pts:pts_line(100,64,100+dx,97,5),o:0.85})}
  // platform ellipse
  const ep=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI*2;ep.push({x:100+34*Math.cos(a),y:100+8*Math.sin(a)})}
  out.push({pts:ep});
  return out;
})()].flat();

S['icosahedron'] = [(()=>{
  const out=[];
  // thread + loop
  out.push({pts:pts_line(100,2,100,14,4),o:0.7});
  out.push({pts:pts_arc(100,16,3.2,0,Math.PI*2,10),o:0.8});
  const U=[],L=[];
  for(let k=0;k<5;k++){
    const aU=(90+72*k)*Math.PI/180;
    U.push({x:100+37.5*Math.cos(aU),y:43+11*Math.sin(aU)});
    const aL=(90+36+72*k)*Math.PI/180;
    L.push({x:100+37.5*Math.cos(aL),y:81+11*Math.sin(aL)});
  }
  const T={x:100,y:20},B={x:100,y:104};
  const seg=(a,b,o)=>out.push({pts:pts_line(a.x,a.y,b.x,b.y,2),o:o||1});
  for(let k=0;k<5;k++){
    seg(T,U[k]);                       // top spokes
    seg(U[k],U[(k+1)%5],0.9);          // upper pentagon
    seg(U[k],L[k]);seg(U[k],L[(k+1)%5]);// zigzag band (j connects up j, j+1)
    seg(L[k],L[(k+1)%5],0.9);          // lower pentagon
    seg(L[k],B);                       // bottom spokes
  }
  return out;
})()].flat();

S['lune-rosette'] = [(()=>{
  const out=[];
  const cx=100,cy=58,R=34,s=24; // s = R*cos45
  // big circle
  out.push({pts:pts_arc(cx,cy,R,0,Math.PI*2,56)});
  // inscribed square
  out.push({pts:pts_poly([[cx-s,cy-s],[cx+s,cy-s],[cx+s,cy+s],[cx-s,cy+s],[cx-s,cy-s]]),raw:true});
  // 4 outward semicircles (diameter = side 48)
  out.push({pts:pts_arc(cx,cy-s,s,Math.PI,Math.PI*2,22)});      // top: bulge up
  out.push({pts:pts_arc(cx+s,cy,s,Math.PI*1.5,Math.PI*2.5,22)}); // right: bulge right
  out.push({pts:pts_arc(cx,cy+s,s,0,Math.PI,22)});              // bottom: bulge down
  out.push({pts:pts_arc(cx-s,cy,s,Math.PI*0.5,Math.PI*1.5,22)});// left: bulge left
  // hatch in top lune (\ direction upper-left->lower-right)
  for(const ox of [-10,-2,6]){out.push({pts:pts_line(cx+ox-3,cy-s-8,cx+ox+3,cy-s-2,2),o:0.6})}
  return out;
})()].flat();

// === academic marginalia series ===
S['manicule'] = [(()=>{
  const out=[];
  // cuff
  out.push({pts:pts_rr(50,40,28,46,6),closed:true});
  // single continuous outer contour: thumb -> index -> tip -> fist bottom -> back
  const thumb=pts_qbez({x:79,y:52},{x:91,y:28},{x:105,y:43},12);
  const toIdx=pts_line(105,43,118,45,3);
  const itop=pts_line(118,45,148,41,9);
  const tip=pts_arc(155,48,7.4,-Math.PI*0.6,Math.PI*0.6,9);
  const ibot=pts_line(155,55,130,62,8).reverse();
  // swing down and around the fist mass
  const side=pts_qbez({x:130,y:62},{x:142,y:72},{x:136,y:82},7);
  const bottom=pts_qbez({x:136,y:82},{x:110,y:93},{x:82,y:84},12);
  const contour=[...thumb,...toIdx.slice(1),...itop.slice(1),...tip.slice(1),...ibot.slice(1),...side.slice(1),...bottom.slice(1)];
  out.push({pts:contour});
  // knuckle hint arcs inside fist (curled fingers)
  out.push({pts:pts_arc(100,72,6,Math.PI*1.15,Math.PI*1.85,7),o:0.75});
  out.push({pts:pts_arc(114,74,6,Math.PI*1.15,Math.PI*1.85,7),o:0.75});
  out.push({pts:pts_arc(127,73,6,Math.PI*1.15,Math.PI*1.85,7),o:0.75});
  // cuff creases
  out.push({pts:pts_line(56,47,56,79,4),o:0.6});
  out.push({pts:pts_line(71,47,71,79,4),o:0.6});
  // fingernail
  out.push({pts:pts_arc(153,48,3.6,-Math.PI*0.55,Math.PI*0.55,6),o:0.8});
  return out;
})()].flat();

S['asterism'] = [(()=>{
  const out=[];
  const ast=(cx,cy,r)=>{for(let k=0;k<3;k++){const a=k*Math.PI/3-Math.PI/2;out.push({pts:pts_line(cx+r*Math.cos(a),cy+r*Math.sin(a),cx-r*Math.cos(a),cy-r*Math.sin(a),4)})}};
  ast(100,32,9);ast(80,76,9);ast(120,76,9);
  return out;
})()].flat();

S['dagger'] = [(()=>{
  const out=[];
  out.push({pts:pts_line(100,18,100,98,14)});
  out.push({pts:pts_line(76,40,124,40,8)});
  out.push({pts:pts_line(76,66,124,66,8)});
  return out;
})()].flat();
S['wave'] = [
  {pts:[
    ...pts_cbez(V(26,96),V(44,34),V(86,12),V(128,26),26),
    ...pts_cbez(V(128,26),V(158,36),V(150,68),V(118,60),18).slice(1)
  ]},
  {pts:pts_spiral(122,48,2,9,1.5,20)},
  {pts:pts_wave(28,172,98,2.5,1.4,40)},
  {pts:pts_arc(140,42,5,-0.6,2.2,8)},
  {pts:pts_arc(149,55,3.5,-0.9,1.9,7)}
];
// === bird series — disney 12 principles applied to static poses ===
// shared parts as functions
function birdEye(x,y){return {pts:pts_arc(x,y,1.8,0,Math.PI*2,8),fill:'currentColor'}}
function birdLegs(x,y,gap){return [{pts:pts_line(x-gap,y,x-gap,y+13,4)},{pts:pts_line(x+gap,y,x+gap,y+13,4)}]}

S['bird-perched'] = [(()=>{
  const out=[];
  // body: tilted ellipse-ish blob (solid drawing)
  const body=[];for(let i=0;i<=36;i++){const a=i/36*Math.PI*2;body.push({x:90+24*Math.cos(a),y:58+19*Math.sin(a)+3*Math.cos(a)})}
  out.push({pts:body,closed:true});
  // head
  out.push({pts:pts_arc(114,36,12,0,Math.PI*2,18)});
  // beak: small triangle right
  out.push({pts:pts_line(125,34,136,38,4)});
  out.push({pts:pts_line(125,41,136,38,4)});
  out.push(birdEye(117,33));
  // wing: inner curve
  out.push({pts:pts_qbez({x:82,y:52},{x:94,y:62},{x:86,y:74},10)});
  // tail: fan lines down-left
  out.push({pts:pts_line(68,62,48,76,5)});
  out.push({pts:pts_line(69,67,52,82,5)});
  // branch with slight wave
  out.push({pts:pts_wave(36,164,94,1.6,1.5,30)});
  out.push(...birdLegs(90,77,7));
  return out;
})()].flat();

S['bird-hop'] = [(()=>{
  const out=[];
  // ANTICIPATION+SQUASH: compressed wide body crouched before launch
  const body=[];for(let i=0;i<=36;i++){const a=i/36*Math.PI*2;body.push({x:88+29*Math.cos(a),y:64+13*Math.sin(a)+2*Math.cos(a)})}
  out.push({pts:body,closed:true});
  // head lowered forward
  out.push({pts:pts_arc(116,48,11,0,Math.PI*2,18)});
  out.push({pts:pts_line(126,46,137,50,4)});
  out.push({pts:pts_line(126,53,137,50,4)});
  out.push(birdEye(119,45));
  // wing tucked
  out.push({pts:pts_qbez({x:80,y:60},{x:92,y:66},{x:84,y:75},8)});
  // tail raised (counterbalance)
  out.push({pts:pts_line(62,58,44,46,5)});
  out.push({pts:pts_line(64,63,48,52,5)});
  // legs bent, pushing off
  out.push({pts:pts_qbez({x:84,y:75},{x:82,y:84},{x:85,y:93},6)});
  out.push({pts:pts_qbez({x:94,y:75},{x:92,y:84},{x:95,y:93},6)});
  // branch
  out.push({pts:pts_wave(36,164,96,1.6,1.5,30)});
  // motion arcs up-right (arc principle)
  out.push({pts:pts_arc(132,30,10,-2.2,-0.6,6),o:0.55});
  out.push({pts:pts_arc(146,38,10,-2.2,-0.6,6),o:0.55});
  return out;
})()].flat();

S['bird-flap'] = [(()=>{
  const out=[];
  // STRETCH: elongated body in flight, wings up on arcs
  const body=[];for(let i=0;i<=36;i++){const a=i/36*Math.PI*2;body.push({x:96+26*Math.cos(a),y:66+14*Math.sin(a)-4*Math.cos(a)})}
  out.push({pts:body,closed:true});
  // head forward
  out.push({pts:pts_arc(122,52,11,0,Math.PI*2,18)});
  out.push({pts:pts_line(132,50,143,54,4)});
  out.push({pts:pts_line(132,57,143,54,4)});
  out.push(birdEye(125,49));
  // broad raised wing: bowed leading edge, wide chord tapering to tip (solid drawing)
  const w1=pts_qbez({x:94,y:56},{x:80,y:2},{x:48,y:8},12);
  const w2=pts_qbez({x:48,y:8},{x:66,y:30},{x:90,y:50},10);
  out.push({pts:[...w1,...w2.slice(1)]});
  // separated primary flicks at wingtip (follow-through lag)
  out.push({pts:pts_qbez({x:50,y:10},{x:42,y:4},{x:34,y:7},5)});
  out.push({pts:pts_qbez({x:55,y:16},{x:47,y:12},{x:40,y:17},5),o:0.85});
  // far wing smaller behind (overlapping action)
  out.push({pts:pts_qbez({x:98,y:54},{x:106,y:30},{x:124,y:26},10),o:0.6});
  // tail spread
  out.push({pts:pts_line(70,70,48,78,5)});
  out.push({pts:pts_line(71,75,52,86,5)});
  out.push({pts:pts_line(72,66,46,68,5),o:0.8});
  // legs tucked
  out.push({pts:pts_line(92,79,98,86,3),o:0.8});
  return out;
})()].flat();

S['bird-sing'] = [(()=>{
  const out=[];
  // EXAGGERATION: head thrown back, beak wide open; SECONDARY: notes
  const body=[];for(let i=0;i<=36;i++){const a=i/36*Math.PI*2;body.push({x:88+23*Math.cos(a),y:60+18*Math.sin(a)+3*Math.cos(a)})}
  out.push({pts:body,closed:true});
  // head tilted up
  out.push({pts:pts_arc(108,38,12,0,Math.PI*2,18)});
  // beak WIDE open upward
  out.push({pts:pts_line(116,30,130,20,4)});
  out.push({pts:pts_line(118,38,132,32,4)});
  out.push(birdEye(110,34));
  // wing
  out.push({pts:pts_qbez({x:80,y:54},{x:92,y:62},{x:84,y:74},10)});
  // tail
  out.push({pts:pts_line(66,64,46,78,5)});
  out.push({pts:pts_line(67,69,50,84,5)});
  // branch
  out.push({pts:pts_wave(36,164,96,1.6,1.5,30)});
  out.push(...birdLegs(88,78,7));
  // musical notes (secondary action): two simple quavers
  const note=(x,y)=>{out.push({pts:pts_arc(x,y,3.4,0,Math.PI*2,8)});out.push({pts:pts_line(x+3.2,y,x+3.2,y-12,3)});out.push({pts:pts_qbez({x:x+3.2,y:y-12},{x:x+9,y:y-10},{x:x+9,y:y-5},4)})};
  note(142,30);note(158,44);
  return out;
})()].flat();
// === aldine / incunabula series ===
// anchor-dolphin: Aldus Manutius device (festina lente)
S['anchor-dolphin']=[(()=>{
  const out=[];
  // anchor: ring, shank, stock, arms with flukes
  out.push({pts:pts_arc(100,26,6,0,Math.PI*2,12)});
  out.push({pts:pts_line(100,32,100,78,10)});
  out.push({pts:pts_line(84,40,116,40,6)});
  // arms curving up at ends
  out.push({pts:pts_qbez({x:100,y:78},{x:84,y:76},{x:74,y:58},10)});
  out.push({pts:pts_qbez({x:100,y:78},{x:116,y:76},{x:126,y:58},10)});
  // flukes (arrow tips)
  out.push({pts:pts_line(74,58,68,60,3)},{pts:pts_line(74,58,76,64,3)});
  out.push({pts:pts_line(126,58,132,60,3)},{pts:pts_line(126,58,124,64,3)});
  // dolphin spiraling around shank: sinuous body
  out.push({pts:pts_qbez({x:78,y:24},{x:96,y:14},{x:112,y:22},8)});
  out.push({pts:pts_qbez({x:112,y:22},{x:122,y:30},{x:112,y:38},7)});
  out.push({pts:pts_qbez({x:112,y:38},{x:100,y:46},{x:108,y:56},7)});
  out.push({pts:pts_qbez({x:108,y:56},{x:114,y:66},{x:104,y:72},6)});
  out.push({pts:pts_arc(80,27,1.4,0,Math.PI*2,6),fill:'currentColor'});
  // dolphin tail flick
  out.push({pts:pts_qbez({x:78,y:24},{x:70,y:28},{x:70,y:36},5),o:.85});
  return out;
})()].flat();
// hedera: ivy leaf, classical punctuation
S['hedera']=[(()=>{
  const out=[];
  // ivy leaf: heart-ish with pointed tip, stem curving left-down
  out.push({pts:pts_qbez({x:76,y:78},{x:88,y:66},{x:96,y:52},8)});
  const leaf=[...pts_qbez({x:96,y:52},{x:88,y:34},{x:106,y:26},8),...pts_qbez({x:106,y:26},{x:126,y:30},{x:122,y:46},8).slice(1),...pts_qbez({x:122,y:46},{x:118,y:58},{x:96,y:52},7).slice(1)];
  out.push({pts:leaf});
  // center vein
  out.push({pts:pts_qbez({x:98,y:50},{x:106,y:40},{x:112,y:32},5),o:.8});
  return out;
})()].flat();
// pilcrow: paragraph mark with double spine
S['pilcrow']=[(()=>{
  const out=[];
  out.push({pts:pts_line(92,20,92,88,12)});
  out.push({pts:pts_line(106,20,106,88,12)});
  // reversed-P bowl on the double spine
  out.push({pts:pts_qbez({x:92,y:20},{x:118,y:13},{x:127,y:27},9)});
  out.push({pts:pts_qbez({x:127,y:27},{x:132,y:46},{x:106,y:52},9)});
  return out;
})()].flat();
// fleuron: vine sprig ornament
S['fleuron']=[(()=>{
  const out=[];
  // curving stem
  out.push({pts:pts_qbez({x:56,y:66},{x:100,y:52},{x:146,y:64},16)});
  // alternating leaf pairs along stem
  const leaf=(x,y,a)=>{const c=Math.cos(a),sn=Math.sin(a);
    out.push({pts:pts_qbez({x,y},{x:x+10*c-4*sn,y:y+10*sn+4*c},{x:x+16*c,y:y+16*sn},5)});
    out.push({pts:pts_qbez({x,y},{x:x+8*c+4*sn,y:y+8*sn-4*c},{x:x+16*c,y:y+16*sn},5),o:.9})};
  leaf(76,62,-1.9);leaf(100,57,1.4);leaf(124,59,-1.9);
  // terminal curl
  out.push({pts:pts_qbez({x:146,y:64},{x:156,y:66},{x:158,y:58},5)});
  return out;
})()].flat();
// === calendar series ===
// hand ellipse helper
function pts_ell(cx,cy,rx,ry,rot,a0,a1,n){
  const p=[];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;
    const x=rx*Math.cos(a),y=ry*Math.sin(a);
    p.push({x:cx+x*Math.cos(rot)-y*Math.sin(rot),y:cy+x*Math.sin(rot)+y*Math.cos(rot)})}
  return p}
// cal-page: wall calendar with rings, grid, circled date
S['cal-page']=(()=>{
  const out=[];
  out.push({pts:pts_rr(56,26,88,78,3)});
  // spiral rings above top edge
  for(const rx of [76,100,124]){
    out.push({pts:pts_arc(rx,25.5,4.2,0,Math.PI*2,14)});
  }
  // header divider + month squiggle
  out.push({pts:pts_line(56,46,144,46,10)});
  out.push({pts:pts_wave(64,94,37,2.2,1.5,18),o:.8});
  // grid: verticals + horizontals
  out.push({pts:pts_line(78,46,78,104,6),o:.55});
  out.push({pts:pts_line(100,46,100,104,6),o:.55});
  out.push({pts:pts_line(122,46,122,104,6),o:.55});
  out.push({pts:pts_line(56,65,144,65,8),o:.55});
  out.push({pts:pts_line(56,84,144,84,8),o:.55});
  // tiny event squiggles in two cells
  out.push({pts:pts_line(62,73,72,73,3),o:.7});
  out.push({pts:pts_line(128,93,138,93,3),o:.7});
  out.push({pts:pts_line(83,54,93,54,3),o:.7});
  // circled date: col3 row2 center (111,74)
  out.push({pts:pts_ell(111,74.5,12.5,9,-0.09,0,Math.PI*2,34)});
  return out;
})();
// cal-date-circle: closeup hand-circled "15"
S['cal-date-circle']=(()=>{
  const out=[];
  // digit 1
  out.push({pts:pts_line(84,55,88,51,3)});
  out.push({pts:pts_line(88,51,88,77,8)});
  out.push({pts:pts_line(83,77,94,77,4),o:.9});
  // digit 5
  out.push({pts:pts_line(113,51,99,51,5)});
  out.push({pts:pts_line(99,51,99,60,4)});
  out.push({pts:pts_qbez({x:99,y:60},{x:115,y:61},{x:114, y:71},10)});
  out.push({pts:pts_qbez({x:114,y:71},{x:113,y:80},{x:100,y:78},10)});
  // double hand loop
  out.push({pts:pts_ell(99,64,37,25,-0.07,-0.4,Math.PI*2-0.3,44)});
  out.push({pts:pts_ell(101,65,35,23.5,0.05,Math.PI*0.7,Math.PI*2.6,30),o:.55});
  return out;
})();
// cal-countdown: crossed days ending in circled target
S['cal-countdown']=(()=>{
  const out=[];
  const xs=[40,64,88,112,136];
  for(let i=0;i<5;i++){
    out.push({pts:pts_rr(xs[i],46,20,20,2),o:.85});
  }
  // X crosses on first four
  for(let i=0;i<4;i++){
    const x=xs[i];
    out.push({pts:pts_line(x+3,49,x+17,63,6)});
    out.push({pts:pts_line(x+17,49,x+3,63,6)});
  }
  // circle on last box
  out.push({pts:pts_ell(146,56,14.5,12.5,-0.06,0,Math.PI*2,32)});
  // tiny star burst above target
  out.push({pts:pts_star(146,30,7,3,5),o:.9});
  // ground scribble baseline
  out.push({pts:pts_wave(36,164,76,1.6,3,30),o:.5});
  return out;
})();
// cal-span: period arrow across days
S['cal-span']=(()=>{
  const out=[];
  // gently sagging arrow line
  out.push({pts:pts_qbez({x:40,y:48},{x:100,y:56},{x:158,y:47},26)});
  // end arrowhead
  out.push({pts:pts_line(158,47,148,43,4)});
  out.push({pts:pts_line(158,47,149,53,4)});
  // start dot (open circle)
  out.push({pts:pts_arc(40,48,3.5,0,Math.PI*2,10)});
  // end ticks dropping to day row
  out.push({pts:pts_line(40,52,40,76,5),o:.8});
  out.push({pts:pts_line(158,51,158,76,5),o:.8});
  // day boxes in a neat row, aligned under span
  const bx=[46,70,94,118,142];
  for(const x of bx){
    out.push({pts:pts_rr(x,76,17,15,2),o:.65});
  }
  // tiny squiggle inside one middle box
  out.push({pts:pts_line(97,84,108,84,3),o:.6});
  return out;
})();
DOODLES.forEach((d,i)=>{d.strokes=S[d.id]||[];d.seed=1000+i*37});

/* ================= Renderer ================= */
const FONT = "'Hiragino Maru Gothic ProN','Hiragino Maru Gothic','Hiragino Sans','Yu Gothic',sans-serif";
const OPTS = {rough:1.5, width:3.4, color:'auto', double:false, warp:7.5, pressure:100, anim:true};
const PALETTE = [
  {k:'auto',label:'Auto (follows theme)',v:'currentColor'},
  {k:'ink',label:'Black',v:'#3a3630'},
  {k:'blue',label:'Blue',v:'#2f5fb3'},
  {k:'red',label:'Red',v:'#c0392b'},
  {k:'green',label:'Green',v:'#1e7a4f'},
  {k:'purple',label:'Purple',v:'#7b4bb0'},
  {k:'orange',label:'Orange',v:'#d97b29'}
];

function jitterPts(pts,j,rng){return pts.map(p=>({x:p.x+(rng()*2-1)*j,y:p.y+(rng()*2-1)*j}))}
function smoothD(pts){
  if(pts.length<3) return 'M'+pts.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' L');
  let d=`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for(let i=1;i<pts.length-1;i++){
    const mx=(pts[i].x+pts[i+1].x)/2,my=(pts[i].y+pts[i+1].y)/2;
    d+=` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const l=pts[pts.length-1];d+=` L ${l.x.toFixed(1)} ${l.y.toFixed(1)}`;return d;
}
function denseRawPts(pts,sub){
  const out=[];
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1];
    for(let k=0;k<sub;k++){const t=k/sub;out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})}
  }
  out.push(pts[pts.length-1]);
  return out;
}
function rawD(pts){
  if(pts.length<2) return 'M'+pts.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' L');
  return 'M'+pts.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' L');
}
/* Sample a dense polyline along the smoothed curve (same geometry as smoothD) */
function smoothPts(pts, per=5){
  if(pts.length<3) return pts.slice();
  const out=[pts[0]];
  const quad=(p0,c,p1)=>{for(let i=1;i<=per;i++){const t=i/per,u=1-t;out.push({x:u*u*p0.x+2*u*t*c.x+t*t*p1.x,y:u*u*p0.y+2*u*t*c.y+t*t*p1.y})}};
  let cur=pts[0];
  for(let i=1;i<pts.length-1;i++){
    const mid={x:(pts[i].x+pts[i+1].x)/2,y:(pts[i].y+pts[i+1].y)/2};
    quad(cur,pts[i],mid);cur=mid;
  }
  const last=pts[pts.length-1];
  for(let i=1;i<=per;i++){const t=i/per;out.push({x:cur.x+(last.x-cur.x)*t,y:cur.y+(last.y-cur.y)*t})}
  return out;
}
function pathLen(pts){let L=0;for(let i=1;i<pts.length;i++)L+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);return L}
/* Pressure taper: dense polyline -> variable-width ribbon fill polygon; thin at both ends, thick mid-stroke */
function ribbonD(pts, wBase, taper, rng, phase){
  const n=pts.length; if(n<2)return'';
  const cum=[0];
  for(let i=1;i<n;i++)cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y));
  const total=cum[n-1]||1, L=[],R=[];
  for(let i=0;i<n;i++){
    const t=cum[i]/total;
    const prof=(1-taper)+taper*Math.pow(Math.sin(Math.PI*t),0.75);
    /* Pressure wobble along the length — as if pen pressure varies mid-stroke */
    const wob=1+0.16*Math.sin(t*Math.PI*2.5+phase);
    const w=wBase*prof*wob*(0.82+rng()*0.36);
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];
    let tx=b.x-a.x,ty=b.y-a.y;const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;
    const nx=-ty,ny=tx,hw=w/2;
    L.push({x:pts[i].x+nx*hw,y:pts[i].y+ny*hw});
    R.push({x:pts[i].x-nx*hw,y:pts[i].y-ny*hw});
  }
  let d=`M ${L[0].x.toFixed(1)} ${L[0].y.toFixed(1)}`;
  for(let i=1;i<n;i++)d+=` L ${L[i].x.toFixed(1)} ${L[i].y.toFixed(1)}`;
  for(let i=n-1;i>=0;i--)d+=` L ${R[i].x.toFixed(1)} ${R[i].y.toFixed(1)}`;
  return d+' Z';
}
/* Hand-written text: tiny per-character rotation + positional offset */
function jitterText(t, seed){
  const rng=mulberry32((seed^0x9e3779b9)>>>0);
  return [...t.t].map(ch=>{
    const rot=(rng()*2-1)*3.6,dx=(rng()*2-1)*2.4,dy=(rng()*2-1)*2.6,fwt=rng()<0.28?600:700;
    return `<tspan transform="rotate(${rot.toFixed(1)})" dx="${dx.toFixed(1)}" dy="${dy.toFixed(1)}" font-weight="${fwt}">${ch}</tspan>`;
  }).join('');
}
function colorVal(){const p=PALETTE.find(p=>p.k===OPTS.color);return p?p.v:'currentColor'}
/* Boost translucent-fill visibility on dark themes (amplify rgba alpha) */
function isDarkTheme(){
  if(typeof document==='undefined')return false;
  const t=document.documentElement.dataset.theme;
  if(t==='dark')return true; if(t==='light')return false;
  return typeof matchMedia!=='undefined'&&matchMedia('(prefers-color-scheme: dark)').matches;
}
function fillFor(c){
  if(!isDarkTheme())return c;
  const m=c.match(/^rgba?\(([^)]+)\)$/);if(!m)return c;
  const p=m[1].split(',').map(s=>parseFloat(s));
  const a=p.length>3?p[3]:1;
  return `rgba(${p[0]},${p[1]},${p[2]},${Math.min(0.55,a*1.6).toFixed(2)})`;
}

function renderInner(d, seed){
  const rng = mulberry32(seed);
  const j = OPTS.rough*0.6;
  const col = colorVal();
  let inner='', defs='';
  if(d.text){
    const t=d.text;
    const warpScale=(OPTS.warp*1.4).toFixed(1);
    defs+=`<filter id="warp-${d.id}" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" seed="${(seed%97)+3}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${warpScale}"/></filter>`;
    inner+=`<text x="${t.x}" y="${t.y}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${t.size}" fill="${col==='currentColor'?'currentColor':col}" filter="url(#warp-${d.id})" transform="rotate(${t.rot||0} ${t.x} ${t.y})">${jitterText(t,seed)}</text>`;
  }
  for(const s of d.strokes){
    let base = typeof s.pts==='function'?s.pts():s.pts;
    if(s.rot){
      const rad=s.rot*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad);
      base=base.map(p=>{const dx=p.x-100,dy=p.y-60;return{x:100+dx*co-dy*si,y:60+dx*si+dy*co}});
    }
    if(s.closed) base = s.raw ? base.concat([base[0]]) : base.concat(base.slice(0,3));
    const passes = OPTS.double?2:1;
    const op = (OPTS.double?0.55:0.95)*(s.o||1)*(0.84+rng()*0.16);
    for(let k=0;k<passes;k++){
      let jp = jitterPts(base,j,rng);
      /* Pen flick: extend open-stroke ends along the tangent direction */
      if(!s.closed && !s.raw && jp.length>2){
        const ext=1.5+rng()*3.5;
        const dir=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return{x:dx/l*ext,y:dy/l*ext}};
        const f=dir(jp[0],jp[1]),l=dir(jp[jp.length-1],jp[jp.length-2]);
        jp=[{x:jp[0].x-f.x,y:jp[0].y-f.y},...jp,{x:jp[jp.length-1].x+l.x,y:jp[jp.length-1].y+l.y}];
      }
      const wNum = OPTS.width*(s.w||1);
      if(s.raw || s.closed){
        /* Fill is drawn with separate jitter — its edge offsets slightly from the stroke for a hand-painted feel */
        if(s.fill){
          const fj=jitterPts(base,j*0.5,rng);
          inner+=`<path d="${s.raw?rawD(fj):smoothD(fj)}" fill="${fillFor(s.fill)}" opacity="${(op*0.9).toFixed(2)}"/>`;
        }
        let dd=null;
        if(!s.closed){
          const dense=denseRawPts(jp,4);
          const taper=OPTS.pressure/100*0.9*Math.min(1,pathLen(dense)/70);
          if(taper>0.02&&pathLen(dense)>28){
            inner+=`<path d="${ribbonD(dense,wNum,taper,rng,rng()*6.28)}" fill="${col}" opacity="${op.toFixed(2)}"/>`;
          } else dd=s.raw?rawD(jp):smoothD(jp);
        } else dd=s.raw?rawD(jp):smoothD(jp);
        if(dd)inner+=`<path d="${dd}" fill="none" stroke="${col}" stroke-width="${wNum.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="${op.toFixed(2)}"/>`;
      } else {
        const dense = smoothPts(jp,5);
        const taper = OPTS.pressure/100*0.9*Math.min(1,pathLen(dense)/70);
        if(taper>0.02 && pathLen(dense)>28){
          inner+=`<path d="${ribbonD(dense,wNum,taper,rng,rng()*6.28)}" fill="${col}" opacity="${op.toFixed(2)}"/>`;
        } else {
          inner+=`<path d="${smoothD(jp)}" fill="none" stroke="${col}" stroke-width="${wNum.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="${op.toFixed(2)}"/>`;
        }
      }
    }
  }
  return defs+inner;
}
function renderSVG(d, seed){
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" fill="none"><title>${d.n} — hand-drawn SVG doodle</title>${renderInner(d,seed)}</svg>`;
}

/* ================= Card rendering ================= */

/* ================= Public API ================= */
function soloSVG(id, uid, vb, par){
  const d=(typeof DMAP!=='undefined'?DMAP[id]:null)||DOODLES.find(x=>x.id===id);
  if(!d)return '';
  if(!d.strokes)d.strokes=S[id]||[];
  if(d.seed===undefined)d.seed=1000+DOODLES.indexOf(d)*37;
  const seed=d.seed+(uid?uid.length*37+911:0);
  const pr=par?` preserveAspectRatio="${par}"`:'';
  return `<svg class="da" data-d="${id}" data-seed="${seed}" data-uid="${uid||''}" viewBox="${vb||'0 0 200 120'}"${pr} overflow="visible" xmlns="http://www.w3.org/2000/svg"><title>${d.n} — hand-drawn SVG doodle</title>${renderInner(d,seed,uid||'hd')}</svg>`;
}
const boilTimers2=new WeakMap();
const RM=(typeof matchMedia!=='undefined')?matchMedia('(prefers-reduced-motion: reduce)').matches:false;
function rerender(svg,seed){
  const d=DOODLES.find(x=>x.id===svg.dataset.d);if(!d)return;
  if(!d.strokes)d.strokes=S[d.id]||[];
  if(d.seed===undefined)d.seed=1000+DOODLES.indexOf(d)*37;
  svg.innerHTML=`<title>${d.n} — hand-drawn SVG doodle</title>`+renderInner(d,seed,svg.dataset.uid||'hd');
}
const HanddrawnSVG={
  svg:(id,opts)=>{const o=opts||{};return soloSVG(id,o.uid,o.vb,o.par)},
  list:()=>DOODLES.map(d=>({id:d.id,name:d.n,cat:d.cat||''})),
  opts:(o)=>{Object.assign(OPTS,o);return OPTS},
  hydrate:(root)=>{(root||document).querySelectorAll('[data-doodle]').forEach(el=>{if(!el.querySelector('svg'))el.innerHTML=soloSVG(el.dataset.doodle,'hd-'+el.dataset.doodle,el.dataset.vb,el.dataset.par)})},
  enableBoil:(root)=>{
    const doc=(root&&root.ownerDocument)||(typeof document!=='undefined'?document:null);
    if(!doc||doc.__hdBoilOn)return; if(doc)doc.__hdBoilOn=true;
    function start(host){
      if(RM||OPTS.anim===false||boilTimers2.has(host))return;
      const svg=host.querySelector('svg[data-d]');if(!svg)return;
      let seed=(Math.random()*99999)|0;
      boilTimers2.set(host,setInterval(()=>{rerender(svg,seed=(seed+137)%100000)},140));
    }
    function stop(host){
      const t=boilTimers2.get(host);if(t===undefined)return;
      setTimeout(()=>{
        if(!host.matches(':hover')&&!host.matches(':active')){clearInterval(t);boilTimers2.delete(host);
          const svg=host.querySelector('svg[data-d]');if(svg){const d=DOODLES.find(x=>x.id===svg.dataset.d);rerender(svg,d?d.seed:0)}}
      },60);
    }
    doc.addEventListener('mouseover',e=>{const h=e.target.closest('[data-doodle]');if(h)start(h)});
    doc.addEventListener('mouseout',e=>{const h=e.target.closest('[data-doodle]');if(h)stop(h)});
    doc.addEventListener('touchstart',e=>{const h=e.target.closest('[data-doodle]');if(!h)return;start(h);
      setTimeout(()=>{if(boilTimers2.has(h)){clearInterval(boilTimers2.get(h));boilTimers2.delete(h);
        const svg=h.querySelector('svg[data-d]');if(svg){const d=DOODLES.find(x=>x.id===svg.dataset.d);rerender(svg,d?d.seed:0)}}},1300)},{passive:true});
  },
  OPTS, PALETTE, DOODLES
};
if(typeof module!=='undefined'&&module.exports)module.exports=HanddrawnSVG;
