import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, copyFileSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const cwd = mkdtempSync(join(tmpdir(), 'foldot-host-'));
try {
  const tar = execFileSync('npm', ['pack', './dist', '--silent', '--pack-destination', cwd], {
    encoding: 'utf8',
  }).trim();
  const run = (program, ...args) => execFileSync(program, args, { cwd, stdio: 'inherit' });
  const deps = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies;
  if (process.env.REACT_MAJOR === '18')
    Object.assign(deps, {
      react: '18.3.1',
      'react-dom': '18.3.1',
      '@types/react': '18.3.28',
      '@types/react-dom': '18.3.7',
    });
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  run(
    'npm',
    'install',
    '--ignore-scripts',
    '--no-fund',
    '--no-audit',
    ...['react', 'react-dom', '@types/react', '@types/react-dom'].map((name) => name + '@' + deps[name]),
    join(cwd, tar),
  );
  const playerEntry = join(cwd, 'player.css');
  writeFileSync(playerEntry, "@import '@foldot/react/player.css';");
  run(resolve('node_modules/.bin/esbuild'), 'player.css', '--bundle', '--outfile=playback.css');
  const playback = readFileSync(join(cwd, 'playback.css'), 'utf8');
  assert.match(playback, /\.pr-screen-finder/);
  assert.match(playback, /\.pr-diamond-body/);
  assert.doesNotMatch(playback, /\.pr-frame-step|\.pr-quick-choices|\.pr-inspector/);
  copyFileSync('examples/extension.tsx', join(cwd, 'extension.tsx'));
  const prototype = execFileSync(process.execPath, ['examples/print-shop.mjs'], { encoding: 'utf8' });
  const pulp = execFileSync(process.execPath, ['examples/pulp.mjs'], { encoding: 'utf8' });
  const sideA = execFileSync(process.execPath, ['examples/side-a.mjs'], { encoding: 'utf8' });
  const snippets = [...readFileSync('README.md', 'utf8').matchAll(/~~~tsx\n([\s\S]*?)~~~(?!tsx)/g)].map(
    (match, index) => {
      const file = 'guide' + index + '.tsx';
      writeFileSync(join(cwd, file), match[1]);
      return file;
    },
  );
  assert.ok(snippets.length >= 3);

  writeFileSync(
    join(cwd, 'main.tsx'),
    `
  import {createRoot} from 'react-dom/client'
  import {useRef,useState} from 'react'
  import type {EditorHandle} from '@foldot/react'
  import App from './extension'
  import {reviewPrototype,reviewQuickLinks,reviewTextReplacements,type TextOccurrence,reviewScreenStyles,type ScreenStyleChange,appearanceOverrides,editScreenAppearance,type AppearanceField,prototypeFromNotes,similarAttributes,similarLayers,type SimilarAttribute,type SimilarScope,planLayoutGrids,measureLayoutGrid,type LayoutGrid,editGuides,type RulerGuide,type GuideEdit,incomingConnectorStyle,type FlowLineStyle,planBulkCreate,type BulkCreateOptions,planLayerNames,type LayerNameOptions,measureMatchSize,planMatchSize,type MatchSizeOptions,resizeOrigins,type ResizeOrigin,planAlignment,type AlignmentReference,planFramedStep,type FramedStepOptions,type StepOrder,reviewFrameMove,type FramePlacement,measureSelectionPosition,planSelectionMove,type SelectionMoveOptions,planConnectorLabels,type ConnectorLabelOptions,connectShapes,planCopies,type RepeatOptions,planFlowChoices,planSequence,gridOrder,linearOrder,planFlowLayout,connectedSelection,planConnectorFlow,connectorFlowCandidates,connectorStepCandidates,nearestWirePoint,diagramPaths,importSVG,prototypeUpdates,type PrototypeUpdate,prototypeStarts,planFlowPrototype,shapeLabelLayout,changeShapes,planConnectorStep,planStepRemoval,type StepRemoval,planStepMove,type StepMove,type RoutePointMode,type RoutePointReview,stepDestinations,type StepDestination,stepConnections,type StepConnection,FoldotTheme,Foldot,Board,shape,wire,connectorStyle,styleConnectors,defineWidget,Player,projectScene,useBoardSelector,selectionColors,recolorSelection} from '@foldot/react'
  const center = {x: 25, y: 25}
  const rect = '<rect width="50" height="50" fill="#007668"/>'
  for (const ns of ['', ' xmlns="http://www.w3.org/2000/svg"']) {
    const items = importSVG('<svg'+ns+'>'+rect+'</svg>', center)
    if(items.length!==1 || items[0].kind!=='rect' || items[0].fill!=='#007668')throw Error('SVG geometry changed')
  }
  const prefixed = '<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:rect width="50" height="50"/></s:svg>'
  if(importSVG(prefixed,center).length!==1)throw Error('Prefixed SVG geometry changed')
  for(const xml of [
    '<svg>'+'<g>'.repeat(32)+rect+'</g>'.repeat(32)+'</svg>',
    '<svg xmlns="urn:other">'+rect+'</svg>',
    '<svg>'+rect+'<g xmlns="urn:other">'+rect+'</g></svg>',
    '<svg>'+rect+'<g></svg>',
    '<!DOCTYPE svg><svg>'+rect+'</svg>',
    '<svg>'+rect+'<foreignObject/></svg>',
  ]){
    let rejected = false
    try { importSVG(xml,center) } catch { rejected = true }
    if (!rejected) throw Error('Expected unsupported XML to be rejected')
  }
  const colors = new Board({version:1,title:'Palette',shapes:[
    shape('rect',0,0,{id:'a',fill:'#aaccee'}),
    shape('rect',200,0,{id:'b',fill:'#ab1234'})
  ]})
  const selected=['a','b']
  if(selectionColors(colors.get(),selected).colors.length!==2)throw Error('Missing palette')
  if(recolorSelection(colors,selected,{'#aaccee':'#ab1234'}).length!==1)throw Error('Missing color operation')
  if(selectionColors(colors.get(),selected).colors.length!==1)throw Error('Incorrect palette')
  colors.undo()
  if(selectionColors(colors.get(),selected).colors.length!==2)throw Error('Missing undo')
  colors.destroy()
  const example=defineWidget<{count:number}>({
    id:'metric',label:'Metric',
    parse(value){
      if(!value||typeof value!=='object'||!('count' in value)||typeof value.count!=='number')throw Error('Invalid metric')
      return {count:value.count}
    },
    initial:()=>({count:1}),fallback:()=>'Metric',
    render:({value})=><strong>{value.count}</strong>,
    inspector:({value})=><output>{value.count}</output>
  })
  const host = new Board()
  const title = shape('text',0,0,{text:'Hello'})
  host.edit([title])
  let renders=0
  function Counter(){
    const words=useBoardSelector(host,d=>d.shapes.map(s=>s.text),(a,b)=>a.join('|')===b.join('|'))
    return <section><output aria-label="Headings">{++renders} {words.join(' ')}</output>
      <button onClick={()=>{host.update(title.id,{x:42});document.body.dataset.moved='yes'}}>Move</button>
      <button onClick={()=>host.update(title.id,{text:'Edited'})}>Rename</button></section>
  }
  const routeBoard = new Board()
  const startStep = shape('rect',0,0,{text:'Start'})
  const endStep = shape('ellipse',320,0,{text:'Review'})
  routeBoard.edit([startStep,endStep])
  const routeReview = reviewQuickLinks(routeBoard,endStep.id)
  const line:FlowLineStyle={stroke:'#007668',weight:3.25,startTip:'circle',endTip:'arrow'}
  const backLink = routeReview.plan(startStep.id,{...line,label:'Retry',fromPort:{u:0.75,v:1},toPort:'bottom',routing:'elbow',dash:'long-dash'})
  if(!backLink.ok || routeReview.targets.length !== 1 || !backLink.apply(({routing,dash,fromPort})=>typeof fromPort==='object'&&fromPort.u===0.75&&routing==='elbow'&&dash==='long-dash'?undefined:'Wrong path or pattern').ok || routeBoard.query({kind:'wire'}).length!==1) throw Error('Quick link failed')
  if(routeBoard.query({kind:'wire'})[0].toPort!=='bottom' || routeBoard.query({kind:'wire'})[0].routing!=='elbow') throw Error('Missing end side or routing')
  const savedLine=incomingConnectorStyle(routeBoard.query(),startStep.id)
  if(savedLine?.stroke!==line.stroke||savedLine?.weight!==line.weight||savedLine?.startTip!==line.startTip||savedLine?.endTip!==line.endTip)throw Error('Quick link style did not round trip')
  routeBoard.undo()
  if(routeBoard.query().length!==2) throw Error('Unexpected card after undo')
  routeBoard.destroy()
  const copyBoard = new Board()
  const repeated = shape('text',0,0,{text:'A proof, another proof'})
  copyBoard.edit([repeated])
  const checkText = reviewTextReplacements(copyBoard,'proof',{wholeWord:true,ids:[repeated.id]})
  const second:TextOccurrence = checkText.page(1,1)[0]
  if(checkText.count!==2||checkText.apply('sample',[second.id])!==1||copyBoard.query()[0].text!=='A proof, another sample')throw Error('Occurrence replacement failed')
  copyBoard.undo()
  if(copyBoard.query()[0].text!==repeated.text)throw Error('Replacement undo failed')
  copyBoard.destroy()
  const stops=['a','b','c'].map((id,i)=>shape('rect',i*360,0,{id}))
  const criteria:SimilarAttribute[]=similarAttributes(stops[0])
  const scope:SimilarScope='siblings'
  if(similarLayers(stops,'b',criteria,scope).join()!=='a,b,c')throw Error('Missing similar layers')
  const sourceFrame=shape('frame',1250,0,{width:360,height:480})
  const headline=shape('text',24,80,{parent:sourceFrame.id,size:32})
  const button=shape('button',24,390,{parent:sourceFrame.id,width:312,height:48})
  const demoNotes=[shape('note',0,0,{text:'Start'}),shape('note',260,0,{text:'Finish'})]
  const sample=new Board({version:1,title:'Demo',shapes:[...demoNotes,sourceFrame,headline,button]})
  sample.edit(prototypeFromNotes(demoNotes,sample.get().shapes,{frame:sourceFrame.id,title:headline.id,action:button.id,linked:true}))
  const localTitle=()=>sample.get().shapes.find(s=>s.instanceOf===headline.id)!
  sample.update(localTitle().id,{size:24,opacity:0.7})
  const fields:AppearanceField[]=appearanceOverrides(localTitle())
  if(!fields.includes('size'))throw Error('Missing style override')
  editScreenAppearance(sample,localTitle().parent!,'reset',{layer:localTitle().id,field:'size'})
  if(localTitle().size!==32||localTitle().opacity!==0.7)throw Error('Selective reset changed other fields')
  const review=reviewScreenStyles(sample,sourceFrame.id)
  const localOpacity:ScreenStyleChange=review.changes.find(c=>c.field==='opacity')!
  if(!localOpacity||review.preview(localOpacity.screen,[localOpacity.id]).after.find(s=>s.id===localOpacity.layer)?.opacity!==undefined)throw Error('Wrong style preview')
  if(review.apply([localOpacity.id])!==1||localTitle().opacity!==undefined)throw Error('Batch reset failed')
  sample.undo()
  if(localTitle().opacity!==0.7)throw Error('Missing batch undo')
  sample.destroy()
  const tracks=new Board({version:1,title:'Links',shapes:[...stops,
    {...wire(stops[0],stops[1]),id:'west',z:1,stroke:'#ee1166'},
    {...wire(stops[1],stops[2]),id:'east',z:2,stroke:'#117733'}]})
  const list=new Board({version:1,title:'Chain',shapes:stops})
  const emptyBatch=new Board({version:1,title:'Shipping',shapes:[]})
  const bulkOptions:BulkCreateOptions={layout:'split-join',decision:true,labelBranches:true}
  const bulkPlan=planBulkCreate(emptyBatch,['Pickup method?','Pickup | Store','Delivery | Address','Confirm'].join('\\n'),bulkOptions)
  if(!bulkPlan.ok||bulkPlan.wires.length!==4||!bulkPlan.previewSVG().includes('Store'))throw Error('No bulk decision preview')
  const batch=bulkPlan.apply()
  if(!batch.ok||batch.ids.length!==4||planFlowPrototype(emptyBatch,batch.ids[0]).sources.length!==4)throw Error('No linked bulk flow')
  const inherited:FlowLineStyle | undefined=incomingConnectorStyle(emptyBatch.query(),batch.ids[3])
  if(inherited?.endTip!=='open')throw Error('Missing common arrow tip')
  const addition:BulkCreateOptions={...inherited,fromId:batch.ids[3],direction:'down',kind:'rect',weight:3,dash:'dash-dot',endTip:'arrow'}
  const more=planBulkCreate(emptyBatch,'Pack\\nSend',addition)
  if(!more.ok||more.source?.id!==batch.ids[3]||more.wires.length!==2||more.wires.some(w=>w.dash!=='dash-dot'||w.weight!==3||w.endTip!=='arrow')||!more.apply().ok)throw Error('Cannot extend the flow')
  if(planFlowPrototype(emptyBatch,batch.ids[0]).sources.length!==6)throw Error('Unreachable extra steps')
  emptyBatch.undo()
  if(emptyBatch.query().length!==8)throw Error('Extension undo changed the source')
  emptyBatch.undo()
  if(emptyBatch.query().length)throw Error('Bulk undo left steps')
  const margin:GuideEdit={type:'add',axis:'x',position:42.5}
  const marks=editGuides(emptyBatch,'first',margin)
  if(!marks.ok)throw Error(marks.reason)
  const guide:RulerGuide=marks.added[0]
  if(guide.position!==42.5||emptyBatch.get().pages?.[0].guides?.[0].id!==guide.id)throw Error('Missing guide')
  emptyBatch.undo()
  if(emptyBatch.get().pages?.[0].guides?.length)throw Error('Guide undo failed')
  const sampleGrid:LayoutGrid={kind:'columns',alignment:'stretch',margin:24,gutter:16,count:4}
  const poster=shape('frame',0,0,{id:'print-grid',width:624,height:448})
  emptyBatch.edit([poster])
  const gridPlan=planLayoutGrids(emptyBatch,[poster.id],[sampleGrid])
  const measured=measureLayoutGrid(poster,sampleGrid)
  if(!gridPlan.ok||!gridPlan.apply().ok||measured.kind==='square'||measured.size!==132)throw Error('Layout grid not applied')
  emptyBatch.undo()
  if(emptyBatch.query()[0].layoutGrids)throw Error('Incomplete grid undo')
  emptyBatch.destroy()
  const naming: LayerNameOptions={pattern:'Step {nn}',order:'rows'}
  const batchNames=planLayerNames(list,['a','b','c'],naming)
  if(!batchNames.ok||batchNames.rows[1].after!=='Step 02'||!batchNames.apply().ok||list.query().find(s=>s.id==='b')?.name!=='Step 02')throw Error('Missing layer names')
  list.undo()
  const decision=connectShapes(list,'a','b',{label:'  In stock ',rule:({label})=>label==='In stock'?undefined:'Missing caption'})
  if(!decision.ok||decision.edge.text!=='In stock')throw Error('Quick label')
  list.undo()
  const sizes:MatchSizeOptions={axis:'width',reference:{width:188},keepGaps:true}
  const uniform=planMatchSize(list,['a','b','c'],sizes)
  if(!uniform.ok||!uniform.previewSVG().includes('<svg')||!uniform.apply().ok||list.query().some(s=>s.width!==188))throw Error('Match size missing')
  const measuredSizes=measureMatchSize(list,['a','b','c'])
  if(!measuredSizes.ok||measuredSizes.count!==3||measuredSizes.width!==188)throw Error('Selection size missing')
  list.undo()
  const resizeOptions:MatchSizeOptions={axis:'width',reference:{delta:24}}
  const grow=planMatchSize(list,['a','b','c'],resizeOptions)
  if(!grow.ok||!grow.apply().ok||list.query().some(s=>s.width!==stops[0].width+24))throw Error('Relative width missing')
  list.undo()
  const halve=planMatchSize(list,['a','b','c'],{reference:{scale:0.5}})
  if(!halve.ok||!halve.apply().ok||list.query().some(s=>s.height!==stops[0].height/2))throw Error('Scale each missing')
  list.undo()
  const oneSize=measureMatchSize(list,['b'])
  const itemSize=planMatchSize(list,['b'],{axis:'width',reference:{scale:1.5},proportional:true})
  if(!oneSize.ok||oneSize.width!==stops[1].width||!itemSize.ok||!itemSize.apply().ok)throw Error('Single layer sizing failed')
  const editedLayer=list.query().find(s=>s.id==='b')!
  if(editedLayer.x!==360||editedLayer.height!==stops[1].height*1.5)throw Error('Single layer sizing moved the anchor or lost the ratio')
  list.undo()
  const fixed:ResizeOrigin=resizeOrigins[5]
  const anchored=planMatchSize(list,['b'],{axis:'width',reference:{delta:40},origin:fixed})
  if(fixed!=='right'||!anchored.ok||!anchored.apply().ok||list.query().find(s=>s.id==='b')?.x!==320)throw Error('Right edge moved')
  list.undo()
  const posterSet=new Board()
  const coverFrame=shape('frame',0,0,{text:'Cover'})
  const secondFrame=shape('frame',450,0,{text:'Back'})
  const front=shape('text',36,32,{parent:coverFrame.id})
  const back=shape('text',24,32,{parent:secondFrame.id})
  posterSet.edit([coverFrame,secondFrame,front,back])
  const headerIds=[front.id,back.id]
  const headers=measureSelectionPosition(posterSet,headerIds)
  if(!headers.ok||headers.frames.length!==2)throw Error('Frame references missing')
  const matchTitles=planSelectionMove(posterSet,headerIds,{mode:'each-frame',x:24})
  if(!matchTitles.ok||matchTitles.moves.length!==2||matchTitles.changed.length!==1||!matchTitles.apply().ok||posterSet.query({parent:coverFrame.id})[0].x!==24)throw Error('Did not match title positions')
  posterSet.undo()
  if(posterSet.query({parent:coverFrame.id})[0].x!==36)throw Error('Frame position undo failed')
  const frameReview=reviewFrameMove(posterSet,[front.id])
  const framePlacement:FramePlacement='local'
  if(!frameReview.ok||!frameReview.destinationSVG(secondFrame.id)?.includes('<svg'))throw Error('No frame destination')
  const transferPlan=frameReview.plan(secondFrame.id,framePlacement)
  if(!transferPlan.ok||transferPlan.position.x!==36||!transferPlan.previewSVG().includes('<svg')||!transferPlan.apply().ok)throw Error('Move to frame failed')
  if(posterSet.query({parent:secondFrame.id}).length!==2||frameReview.current())throw Error('Wrong frame after transfer')
  posterSet.undo()
  if(posterSet.query({parent:coverFrame.id})[0]?.id!==front.id)throw Error('Frame transfer undo failed')
  const frameDecision=shape('diamond',12,24,{parent:coverFrame.id,text:'Check'})
  posterSet.edit([frameDecision])
  const release=shape('rect',coverFrame.width+40,24,{text:'Release'})
  const continuation:FramedStepOptions={fromPort:'right',routing:'elbow',label:'Approved'}
  const growPlan=planFramedStep(posterSet,frameDecision.id,release,continuation)
  if(!growPlan.ok||!growPlan.canGrow||!growPlan.previewSVG()?.includes('Approved'))throw Error('Frame preview missing')
  if(!growPlan.apply('frame',({target})=>target.parent===coverFrame.id?undefined:'Outside',true).ok)throw Error('Frame continuation failed')
  if(posterSet.query({parent:coverFrame.id}).length!==3)throw Error('Missing new step')
  posterSet.undo()
  if(posterSet.query().some(s=>s.id===release.id||s.kind==='wire'))throw Error('Incomplete step undo')
  posterSet.destroy()
  const orderedFrame=shape('frame',10,50,{layout:'horizontal',padding:16,gap:25,width:257,height:160})
  const orderedStart=shape('rect',16,16,{width:100,height:80,z:1,parent:orderedFrame.id})
  const orderedEnd=shape('rect',141,16,{width:100,height:80,z:2,parent:orderedFrame.id})
  const orderedBoard=new Board({version:1,title:'Orders',shapes:[orderedFrame,orderedStart,orderedEnd]})
  const orderChoice:StepOrder='after'
  const insertOrder=planFramedStep(orderedBoard,orderedStart.id,shape('ellipse',450,0,{width:100,height:80}),{order:orderChoice,label:'Ask'})
  if(!insertOrder.ok||!insertOrder.canGrow||insertOrder.placed?.x!==151||insertOrder.layout?.slot!==2||insertOrder.frames[0].after.width!==382||!insertOrder.previewSVG()?.includes('Ask'))throw Error('Auto layout proposal')
  const draft=insertOrder.previewScene()
  const moved=draft?.find(item=>item.id===orderedEnd.id)
  if(!moved||moved.x!==276||draft?.filter(item=>item.kind==='wire').length!==1)throw Error('Preview layout')
  moved.x=0
  if(insertOrder.previewScene()?.find(item=>item.id===orderedEnd.id)?.x!==276)throw Error('Preview leaked')
  if(!insertOrder.apply('frame',({target})=>target.parent===orderedFrame.id?undefined:'Wrong frame').ok)throw Error('Auto layout commit')
  orderedBoard.undo()
  if(orderedBoard.query().length!==3)throw Error('Auto layout undo')
  orderedBoard.update(orderedFrame.id,{sizingX:'hug'})
  const append=planFramedStep(orderedBoard,orderedEnd.id,shape('rect',450,0,{width:100,height:80}),{order:'after'})
  if(!append.ok||!append.canAppend||append.apply('frame',()=> 'Review required').ok||orderedBoard.query().length!==3)throw Error('Append rule')
  if(!append.apply('frame').ok||orderedBoard.query().length!==5)throw Error('Append to Hug frame')
  orderedBoard.undo()
  if(orderedBoard.query().length!==3)throw Error('Append undo')
  orderedBoard.destroy()
  const moveIds=['a','b','c']
  const originalCenter=measureSelectionPosition(list,moveIds,'center')
  const moveOptions:SelectionMoveOptions={mode:'offset',x:-24,y:36,origin:'center'}
  const movePlan=planSelectionMove(list,moveIds,moveOptions)
  if(!originalCenter.ok||!movePlan.ok||movePlan.changed.length!==3||!movePlan.apply().ok)throw Error('Selection move failed')
  const movedCenter=measureSelectionPosition(list,moveIds,'center')
  if(!movedCenter.ok||movedCenter.x!==originalCenter.x-24||movedCenter.y!==originalCenter.y+36)throw Error('Wrong selection center')
  list.undo()
  const reference: AlignmentReference={keyId:'b'}
  const alignment=planAlignment(list,['a','b','c'],{reference,horizontal:'center'})
  if(!alignment.ok||alignment.moves.length!==2||!alignment.apply().ok||list.query().some(s=>s.x!==360))throw Error('Alignment to key object')
  list.undo()
  const labels=connectShapes(list,'a','c',{label:'Go'})
  if(!labels.ok)throw Error(labels.reason)
  const placement:ConnectorLabelOptions={position:'end',ids:[labels.edge.id]}
  const placed=planConnectorLabels(list,placement)
  if(!placed.ok||!placed.moves.length||!placed.previewSVG({zoom:true}).includes('Go')||!placed.apply().ok)throw Error('Missing label plan')
  list.undo()
  list.undo()
  const copyGrid: RepeatOptions={mode:'grid',count:3,columns:2,columnGap:16,rowGap:12}
  const sheet=planCopies(list,["a"],copyGrid)
  if(!sheet.ok||sheet.sets.length!==3||!sheet.previewSVG().includes('<svg')||!sheet.apply().ok||list.query().length!==6)throw Error('Repeat copies')
  list.undo()
  const chainPlan=planSequence(list,['c','a','b'],{order:'selection',routing:'elbow',rule:({wires})=>wires.length!==1?'Missing peer':undefined})
  if(!chainPlan.ok||chainPlan.ids.join(',')!=='c,a,b'||chainPlan.added.length!==2||!chainPlan.previewSVG().includes('<svg')||!chainPlan.apply().ok)throw Error('Missing sequence')
  const entry=prototypeStarts(list.get().shapes,'b')
  if(entry.suggested!=='c'||!entry.starts.includes('a'))throw Error('Missing upstream start')
  if(planFlowPrototype(list,entry.suggested).sources.join(',')!=='c,a,b')throw Error('Wrong sequence for prototype')
  list.undo()
  if(list.query().some(s=>s.kind==='wire'))throw Error('Incomplete sequence undo')
  const choices=planSequence(list,['a','b','c'],{pattern:'branch',labels:new Map([['b','This week'],['c','Today']])})
  if(!choices.ok||choices.added.length!==2||!choices.apply().ok)throw Error('Missing branch')
  const choiceButtons=planFlowPrototype(list,'a').preview.filter(s=>s.kind==='button'&&s.text!=='Restart')
  if(choiceButtons.map(x=>x.text).join(',')!=='This week,Today')throw Error('Branch order')
  if(choiceButtons.some(s=>!s.sourceWire||!list.query().some(w=>w.id===s.sourceWire&&w.kind==='wire')))throw Error('Missing source link')
  const savedChoices=planFlowChoices(list,'a')
  if(!savedChoices.ok)throw Error('Missing choices')
  const changedChoices=planFlowChoices(list,'a',{choices:[...savedChoices.choices].reverse()})
  if(!changedChoices.ok||!changedChoices.previewSVG().includes('Today')||!changedChoices.apply().ok)throw Error('Cannot revise choices')
  const revisedChoices=planFlowPrototype(list,'a').preview.filter(s=>s.kind==='button'&&s.text!=='Restart')
  if(revisedChoices.map(x=>x.text).join(',')!=='Today,This week')throw Error('Revised order')
  const [switchRoot]=planFlowPrototype(list,'a').apply()
  const firstAction=list.query({parent:switchRoot}).find(s=>s.sourceWire)!
  const targets=list.query({kind:'wire'})
  list.update(firstAction.sourceWire!,{to:targets.find(w=>w.id!==firstAction.sourceWire)!.to})
  const redirects=reviewPrototype(list,switchRoot)
  const redirect=redirects.changes.find(c=>c.destination)?.destination
  if(!redirect||redirect.buttonId!==firstAction.id||redirect.wireId!==firstAction.sourceWire)throw Error('Missing navigation preview')
  const selectedGroup=redirects.groups.find(g=>g.indices.some(i=>redirects.changes[i].destination))
  if(!selectedGroup)throw Error('Missing selectable group')
  redirects.apply({groups:[]})
  if(list.query({parent:switchRoot}).find(s=>s.id===firstAction.id)?.to===redirect.to)throw Error('Unchecked changes applied')
  const filtered=redirects.findChanges({frameId:switchRoot,field:'Navigation'})
  if(!filtered.groups.includes(selectedGroup.id)||!redirects.screens.some(s=>s.id===switchRoot))throw Error('Missing matching redirect')
  redirects.apply({groups:filtered.groups})
  if(list.query({parent:switchRoot}).find(s=>s.id===firstAction.id)?.to!==redirect.to)throw Error('Destination changed identity')
  list.destroy()
  // The first row grows from 116 to 192. Keep the 84-unit gap below it.
  const grid=gridOrder([...stops,shape('note',0,200,{id:'last'})])
  if(!grid||grid.neighbor(0,'bottom')!==3||grid.destination(85,250)!==3||
     !grid.move('last',0).some(s=>s.id==='a'&&s.y===276))throw Error('Missing grid swap')
  if(grid.vertical.gap!==84||grid.vertical.edits(0)[0]?.y!==116||
     !grid.horizontal.edits(16).every(s=>s.y===0))throw Error('Missing grid spacing')
  const run=linearOrder([shape('rect',50,40,{id:'proof',width:80}),shape('note',170,50,{id:'print',width:70})])
  if(!run||run.direction!=='horizontal'||run.destination('proof',110)!==1||run.move('proof',1).find(card=>card.id==='proof')?.x!==160) throw Error('Order SDK')
  const layout=planFlowLayout(tracks,['a','b','c'],{direction:'down',gap:72})
  if(!layout.ok||layout.levels!==3||layout.nodes[0].y>=layout.nodes[2].y||!layout.previewSVG().includes('<svg'))throw Error('Missing layout preview')
  if(!layout.apply().ok)throw Error('Failed to apply layout')
  tracks.undo()
  if(tracks.query().find(s=>s.id==='c')!.x!==720)throw Error('Failed to undo layout')
  const path=connectedSelection(tracks.query(),['a','c'],'between')
  if(path.distance!==2||path.wires.join(',')!=='west,east')throw Error('Missing selected path')
  const west=tracks.query({kind:'wire'}).find(s=>s.id==='west')!
  const route=diagramPaths([west],new Map(tracks.query().map(s=>[s.id,s]))).get(west.id)!
  const mark=nearestWirePoint(west,route,{x:route.x+0.65*(route.tx-route.x),y:route.y})
  if(!mark||Math.abs(mark.percent-65)>0.01)throw Error('Missing wire position')
  const reuse=new Board({version:1,title:'Reuse',shapes:[...stops,west]})
  if(connectorStepCandidates(reuse.query(),west).map(s=>s.id).join(',')!=='c')throw Error('Missing standalone card')
  const existing=planConnectorStep(reuse,'west',{existingId:'c',percent:mark.percent})
  if(!existing.ok||existing.card.id!=='c'||!existing.apply().ok||reuse.query().length!==5)throw Error('Could not reuse a step')
  reuse.undo()
  if(reuse.query().length!==4||reuse.query({kind:'wire'}).length!==1)throw Error('Could not undo reuse')
  reuse.destroy()
  const sideA=shape('note',0,400,{id:'proof-a',text:'Proof'})
  const sideB=shape('ellipse',440,400,{id:'proof-b',text:'Approve'})
  const joinBoard=new Board({version:1,title:'Join',shapes:[...stops,west,sideA,sideB,wire(sideA,sideB)]})
  const flows=connectorFlowCandidates(joinBoard.query(),west)
  if(flows.length!==1||flows[0].entries[0]!=='proof-a')throw Error('Missing flow')
  const join=planConnectorFlow(joinBoard,west.id,{entryId:sideA.id,keepPosition:true})
  if(!join.ok||join.outgoing[0].from!==sideB.id||!join.apply().ok)throw Error('Could not insert a flow')
  joinBoard.undo()
  if(joinBoard.query({kind:'wire'}).length!==2)throw Error('Join history')
  joinBoard.destroy()
  const removal: StepRemoval = planStepRemoval(tracks, 'b')
  if (!removal.ok || removal.edge.id!=='west' || !removal.previewSVG().includes('<svg') || !removal.apply().ok ||
      tracks.query({kind:'wire'}).length!==1 || tracks.query({kind:'wire'})[0].to!=='c') throw Error('Cannot remove step')
  tracks.undo()
  const moveEnd=shape('rect',1080,0,{id:'finish',text:'Deliver'})
  const ordering=new Board({version:1,title:'Reorder',shapes:[...tracks.query(),moveEnd,{...wire(stops[2],moveEnd),id:'third'}]})
  const moveDestinations:StepDestination[]=stepDestinations(ordering.query(),'b')
  if(moveDestinations.length!==1 || moveDestinations[0].edgeId!=='third')throw Error('Missing destination')
  const movedStep:StepMove=planStepMove(ordering,'b',moveDestinations[0].edgeId)
  if(!movedStep.ok||!movedStep.previewSVG().includes('Deliver')||!movedStep.apply().ok||
     ordering.query().find(s=>s.id==='east')?.to!=='finish')throw Error('Move step')
  ordering.undo()
  if(ordering.query().find(s=>s.id==='east')?.to!=='c')throw Error('Move history')
  const keepManual:RoutePointMode='keep'
  ordering.edit([{...ordering.query().find(s=>s.id==='west')!,bend:48}])
  const reviewed=planStepMove(ordering,'b','third',{routePoints:keepManual})
  const routeSummary:RoutePointReview|undefined=reviewed.points
  if(!reviewed.ok || routeSummary?.total!==1 || reviewed.edges[0].waypoints?.length!==1 || !reviewed.apply().ok)
    throw Error('Manual route point did not survive')
  ordering.undo()
  const resetManual=planStepRemoval(ordering,'b',{routePoints:'reset'})
  if(!resetManual.ok || resetManual.points?.mode!=='reset'||resetManual.edge.bend!==undefined)throw Error('Reset preview')
  ordering.destroy()
  const branches:StepConnection[]=stepConnections(tracks.query(),'b')
  if(branches.length!==2||branches[0].edgeId!=='east'||branches[0].direction!=='after'||branches[1].edgeId!=='west'||branches[1].direction!=='before')throw Error('Missing connected steps')
  const pending=planConnectorStep(tracks,branches[1].edgeId,{kind:'diamond',text:'Check',percent:mark.percent})
  if(!pending.ok||pending.incoming.id!=='west'||pending.outgoing.from!==pending.card.id||tracks.get().shapes.length!==5)
    throw Error('Invalid step plan')
  const lane=shape('frame',0,0,{id:'lane',layout:'horizontal',width:460,height:180,gap:42,padding:12})
  const sequence=new Board({version:1,title:'Layout',shapes:[
    lane,...stops.slice(0,2).map((s,z)=>({...s,z,parent:lane.id})),
    {...wire(stops[0],stops[1]),id:'lane-link'}
  ]})
  const missingSpace=planConnectorStep(sequence,'lane-link')
  if(missingSpace.ok||!missingSpace.layout?.requiresExpansion)throw Error('Missing frame resize request')
  const insert=planConnectorStep(sequence,'lane-link',{slot:1,expandFrame:true,kind:'diamond'})
  if(!insert.ok||insert.layout?.mode!=='horizontal'||!insert.apply('Decision').ok)throw Error('Insert failed')
  if(sequence.get().shapes.length!==6)throw Error('Incomplete step')
  sequence.undo()
  if(sequence.get().shapes.length!==4)throw Error('Incomplete step undo')
  sequence.destroy()
  const wrapper=shape('frame',0,0,{id:'wrapper',width:460,height:230,text:'Outer'})
  const nested=new Board({version:1,title:'Root',shapes:[
    wrapper,{...lane,parent:wrapper.id},...stops.slice(0,2).map((s,z)=>({...s,z,parent:lane.id})),
    {...wire(stops[0],stops[1]),id:'nested-link'}
  ]})
  const safe=planConnectorStep(nested,'nested-link',{expandFrame:true})
  if(safe.ok||safe.layout?.frameChanges?.filter(c=>c.resize).length!==2)throw Error('Missing ancestor consent')
  const both=planConnectorStep(nested,'nested-link',{expandFrame:true,expandAncestors:true})
  if(!both.ok||!both.apply('Review').ok)throw Error('Missing nested step')
  nested.undo()
  if(nested.get().shapes.length!==5)throw Error('Incomplete nested frame undo')
  nested.edit([shape('rect',470,0,{id:'aside',text:'Calendar',width:180,height:96})])
  const clear=planConnectorStep(nested,'nested-link',{expandFrame:true,expandAncestors:true,avoidOverlap:true})
  if(!clear.ok||!clear.layout?.clearance?.moved||clear.layout.clearance.overlaps[0]?.id!=='aside'||!clear.apply('Review').ok)throw Error('Missing frame clearance')
  if(nested.get().shapes.find(s=>s.id==='aside')?.x!==470)throw Error('Neighbor moved')
  nested.destroy()
  const changed=changeShapes(tracks,['b'],'diamond',({target})=>target.id==='b'&&target.kind==='diamond'?'Keep this step':undefined)
  if(changed.ok||changed.reason!=='Keep this step')throw Error('Missing host shape constraint')
  const converted=changeShapes(tracks,['a','b'],'polygon')
  if(!converted.ok||converted.changed.length!==2||tracks.query({kind:'wire'}).length!==2)throw Error('Incomplete replacement')
  tracks.undo()
  if(tracks.query({kind:'rect'}).length!==3)throw Error('Partial replacement undo')
  const asNotes=changeShapes(tracks,['a','b'],'note')
  if(!asNotes.ok||tracks.query({kind:'note'}).length!==2)throw Error('Missing sticky notes')
  if(!changeShapes(tracks,['b'],'diamond').ok||tracks.query({kind:'wire'}).length!==2)throw Error('Missing sticky conversion')
  tracks.undo()
  tracks.undo()
  const flow=planFlowPrototype(tracks,'a')
  if(flow.sources.join(',')!=='a,b,c'||flow.excluded!==0)throw Error('Missing directed flow')
  const ids=flow.apply()
  if(ids.length!==3||tracks.query({kind:'frame'}).length!==3)throw Error('Missing generated screens')
  if(prototypeUpdates(tracks,ids).length)throw Error('New prototype should match its sources')
  tracks.update('a',{text:'Revised source'})
  const pendingUpdates:PrototypeUpdate[]=prototypeUpdates(tracks,ids)
  if(pendingUpdates.length!==1||!pendingUpdates[0].changes)throw Error('Missing prototype update')
  tracks.undo()
  tracks.undo()
  if(tracks.query({kind:'frame'}).length)throw Error('Incomplete flow undo')
  const workshop=shape('frame',250,350,{id:'workshop',width:680,height:214,layout:'horizontal',padding:20})
  const start=shape('note',0,0,{id:'first-note',parent:workshop.id,z:2})
  const end=shape('rect',0,0,{id:'next-step',parent:workshop.id,z:3})
  const embedded=new Board({version:1,title:'Studio',shapes:[workshop,start,end,wire(start,end)]})
  const handoff=planFlowPrototype(embedded,start.id)
  if(handoff.containers.join(',')!=='workshop'||handoff.preview[0].x!==270||handoff.apply().length!==2)throw Error('Missing nested source preview')
  embedded.undo()
  if(embedded.query({kind:'frame'}).length!==1)throw Error('Incomplete nested source undo')
  embedded.destroy()
  const chain=Array.from({length:105},(_,i)=>shape('rect',120*i,0,{id:'book-'+i,text:'Part '+i,z:i}))
  const longBoard=new Board({version:1,title:'Book',shapes:[...chain,...chain.slice(1).map((next,i)=>wire(chain[i],next))]})
  const longPlan=planFlowPrototype(longBoard,chain[0].id)
  const longIds=longPlan.apply()
  if(longIds.length!==105||longBoard.query({parent:longIds[99]}).find(s=>s.storySlot?.role==='index')?.text!=='100')throw Error('Missing three-digit step')
  longBoard.undo()
  if(longBoard.query({kind:'frame'}).length)throw Error('Partial long flow undo')
  longBoard.destroy()
  const fitted=shapeLabelLayout(shape('diamond',0,0,{fitText:true,width:224,height:128,text:'Release approved?',size:42}))
  if(!fitted||fitted.truncated||fitted.size>=42||!fitted.lines.length)throw Error('Missing shape label layout')
  function Tracks(){
    const api=useRef<EditorHandle|null>(null)
    const [links,set]=useState<string[]>([])
    return <>
      <div style={{width:830,height:530}}><Foldot board={tracks} editorRef={api} onWireSelectionChange={set}
          connectionRule={({source,target})=>source.text==='Stop here'?'Connection needs approval':
            source.text==='Denied' && target.id==='b'?'Policy requires review':undefined}/></div>
      <output aria-label="Selected wires">{links.join(',')}</output>
      <button onClick={()=>api.current!.selectWires(['west'])}>Choose west</button>
      <button onClick={()=>api.current!.selectWires(['west','missing','east','a','east'])}>Select links</button>
      <button onClick={()=>{
        const editor=api.current!
        const current=editor.wireSelection
        if(current.length!==2||editor.selection.length||!editor.focusSelection())throw Error('Incorrect wire selection')
        if(connectorStyle(current).stroke!==undefined)throw Error('Expected mixed strokes')
        const changed=styleConnectors(editor.board,links,{stroke:'#226688',weight:4})
        if(changed.length!==2)throw Error('Incomplete wire edit')
      }}>Match links</button>
      <button onClick={()=>{api.current!.select(['a'])}}>Pick a card</button>
    </>
  }
  const stacked=new Board({version:1,title:'Stack',shapes:[
    shape('rect',100,100,{id:'low',z:1,text:'Low'}),
    shape('rect',100,100,{id:'high',z:2,text:'High'}),
    shape('rect',100,100,{id:'hidden',z:3,hidden:true})
  ]})
  function Tools(){
    const api=useRef<EditorHandle|null>(null)
    return <><div style={{width:760,height:490,margin:60}}><Foldot board={stacked} editorRef={api}/></div>
    <button onClick={()=>{
      const editor=api.current!
      const point=editor.boardToClient({x:170,y:160})
      const selected=editor.layerIdsAtPoint(point)
      if(editor.layerIdsAtPoint({x:-1,y:0}).length!==0)throw Error('Outside the editor')
      editor.select(selected.slice(-1))
      editor.setInterfaceVisible(!editor.interfaceVisible)
      document.body.dataset.order=selected.join(',')
    }}>Pick behind</button></>
  }
  const juice=new Board(JSON.parse(${JSON.stringify(pulp)})).get()
  function Order(){
    const [values,set]=useState<ReadonlyMap<string,number|boolean|string>>(new Map())
    return <div style={{position:'relative',height:'100dvh'}}><Player scene={projectScene(juice.shapes)} variables={juice.variables!.map(v=>({...v}))}
      onValuesChange={next=>{set(next);document.body.dataset.quantity=String(next.get('quantity'))}}
      onClose={()=>{}}/></div>
  }
  const records = new Board(JSON.parse(${JSON.stringify(sideA)})).get()
  function Store(){
    return <main style={{position:'relative',height:'100dvh'}}>
      <Player scene={projectScene(records.shapes)} variables={records.variables} inspectVariables
         onValuesChange={values=>{
          const count=values.get('records'),total=values.get('subtotal')
          if(Number(count)*24!==Number(total))throw Error('Partial write')
          document.body.dataset.bag=String(count)+'/'+String(total)
         }} onClose={()=>{}}/>
    </main>
  }
  const broken=location.hash==='#invalid'
  const app=location.hash==='#workspace-color'?<FoldotTheme.Provider value="dark">
    <div style={{height:400}}><Foldot workspaceColor="light" onWorkspaceColorChange={v=>document.body.dataset.choice=v}/></div>
    <div style={{height:400}}><Foldot workspaceColor="dark" /></div>
  </FoldotTheme.Provider>:location.hash==='#themes'?<FoldotTheme.Provider value="dark">
    <div style={{height:400}}><Foldot initial={{version:1,title:'Day',paper:'#ffffff',shapes:[shape('frame',0,0,{text:'Paper'})]}}/></div>
    <div style={{height:400}}><Foldot theme="light" initial={{version:1,title:'Night',paper:'#102339',shapes:[shape('frame',0,0,{text:'Paper'})]}}/></div>
  </FoldotTheme.Provider>:location.hash==='#tracks'?<Tracks/>:location.hash==='#store'?<Store/>:location.hash==='#order'?<Order/>:location.hash==='#tools'?<Tools/>:location.hash==='#selector'?<Counter/>:location.hash==='#play'?<Player
    scene={projectScene(new Board(JSON.parse(${JSON.stringify(prototype)})).get().shapes)}
    onNavigate={frame=>document.body.dataset.frame=frame.id}
    onOverlayChange={stack=>document.body.dataset.overlays=stack.map(s=>s.id).join('/')}
    onClose={()=>{}} />:broken?<div style={{height:'100dvh'}}><Foldot
    density="compact" components={example.components} extensions={example.extensions} maxImportSnapshotBytes={1}
    initial={{version:1,title:'Invalid widget',shapes:[
      shape('embed',0,0,{component:'metric',props:{count:'null'}}),
      shape('note',300,0,{text:'Working note'})
    ]}}
  /></div>:<App/>
  createRoot(document.querySelector('main')!).render(app)
  `,
  );
  run(
    resolve('node_modules/.bin/tsc'),
    '--strict',
    '--skipLibCheck',
    '--target',
    'es2023',
    '--module',
    'esnext',
    '--moduleResolution',
    'bundler',
    '--jsx',
    'react-jsx',
    '--noEmit',
    'main.tsx',
    ...snippets,
  );
  run(resolve('node_modules/.bin/esbuild'), 'main.tsx', '--bundle', '--jsx=automatic', '--outfile=app.js');
  writeFileSync(
    join(cwd, 'index.html'),
    '<!doctype html><link rel="stylesheet" href="app.css"><main></main><script src="app.js"></script>',
  );
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ offline: true });
    p.setDefaultTimeout(3500);
    await p.goto(pathToFileURL(join(cwd, 'index.html')).href);
    const click = (name) => p.getByRole('button', { name, exact: true }).click();
    await click('More tools');
    await click('Insert metric');
    await p.getByText('Orders · 42').waitFor();
    await click('Properties');
    await click('Increment');
    await p.getByText('Orders · 43').waitFor();
    await click('More tools');
    await click('Highlight selection');
    assert.equal(
      await p.locator('.pr-embed').evaluate((el) => el.style.backgroundColor),
      'rgb(172, 243, 220)',
    );
    await click('Undo');
    assert.notEqual(
      await p.locator('.pr-embed').evaluate((el) => el.style.backgroundColor),
      'rgb(172, 243, 220)',
    );
    // Drawing tool smoke check
    await p.keyboard.press('Control+k');
    const input = p.getByLabel('Find tools and actions');
    await input.fill('draw metric');
    await input.press('Enter');
    await p.mouse.move(120, 150);
    await p.mouse.down();
    await p.mouse.move(390, 280, { steps: 6 });
    assert.equal(await p.locator('.pr-embed').count(), 2);
    await p.keyboard.press('Escape');
    await p.mouse.up();
    assert.equal(await p.locator('.pr-embed').count(), 1);
    await click('More tools');
    await click('Draw metric');
    await p.mouse.move(390, 280);
    await p.mouse.down();
    await p.mouse.move(120, 150, { steps: 6 });
    await p.mouse.up();
    assert.equal(await p.locator('.pr-embed').count(), 2);
    assert.equal(await p.locator('.pr-embed.pr-picked').evaluate((el) => el.style.width), '270px');
    await click('Undo');
    assert.equal(await p.locator('.pr-embed').count(), 1);
    await click('Redo');
    assert.equal(await p.locator('.pr-embed').count(), 2);
    await click('Inspect at 200%');
    const zoomed = async (value) => p.getByLabel('Host zoom').filter({ hasText: value }).waitFor();
    await zoomed('200%');
    await click('Insert at point');
    const note = p.locator('.pr-note');
    assert.deepEqual(await note.evaluate((el) => [el.style.left, el.style.top]), ['30px', '40px']);
    await click('Highlight');
    assert.equal(await note.evaluate((el) => el.style.backgroundColor), 'rgb(172, 243, 220)');
    await click('Fit selected');
    await zoomed('125%');
    await click('Place metric');
    await p.mouse.click(450, 300);
    assert.equal(await p.locator('.pr-embed').count(), 3);
    const drop = async (page, file, text) =>
      page.locator('.pr-stage').evaluate(
        (el, [name, input]) => {
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(new File([input], name));
          el.dispatchEvent(
            new DragEvent('drop', {
              bubbles: true,
              cancelable: true,
              dataTransfer,
              clientX: 560,
              clientY: 360,
            }),
          );
        },
        [file, text],
      );
    await drop(p, 'report.METRIC', JSON.stringify({ count: 18, label: 'Backlog' }));
    await p.getByText('Backlog · 18').waitFor();
    await click('Undo');
    await p.getByText('Backlog · 18').waitFor({ state: 'detached' });
    await click('Redo');
    await p.getByText('Backlog · 18').waitFor();
    await drop(p, 'bad.metric', 'invalid input');
    await p.getByText('Could not import this file. Check its format and size.').waitFor();
    assert.equal(await p.getByText('Backlog · 18').count(), 1);
    const invalid = await b.newPage({ offline: true });
    invalid.setDefaultTimeout(5000);
    await invalid.goto(pathToFileURL(join(cwd, 'index.html')).href + '#invalid');
    await invalid.getByText('Widget unavailable', { exact: true }).waitFor();
    await invalid.locator('.pr-embed').click();
    await invalid.getByRole('button', { name: 'Properties' }).click();
    await invalid.locator('.pr-inspector').getByText('Widget unavailable', { exact: true }).waitFor();
    await invalid.getByRole('button', { name: 'Close properties' }).click();
    await invalid.locator('.pr-note').dblclick();
    await invalid.getByLabel('Edit content').fill('Still working');
    await invalid.keyboard.press('Enter');
    await invalid.getByText('Still working').waitFor();
    await invalid.locator('input[accept^="image/"]').setInputFiles({
      name: 'small.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg><circle cx="20" cy="20" r="15"/></svg>'),
    });
    await invalid.getByText(/exceeds the shared board limit/).waitFor();
    assert.equal(await invalid.locator('.pr-ellipse').count(), 0);
    const rail = invalid.locator('.pr-tools button');
    const sizes = await rail.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
    assert.deepEqual(sizes, Array(13).fill(32));
    const nav = await invalid
      .locator('.pr-zoom button,.pr-zoom .pr-color')
      .evaluateAll((nodes) => nodes.map((n) => [n.offsetWidth, n.offsetHeight]));
    assert.equal(nav.length, 9);
    assert.ok(nav.every(([w, h], i) => h === 32 && (i === 5 ? w >= 40 : w === 32)));
    await invalid.setViewportSize({ width: 375, height: 760 });
    await invalid.waitForFunction(
      () => document.querySelector('.pr-tools button')?.getBoundingClientRect().height === 44,
    );
    const embeds = await b.newPage({ offline: true, colorScheme: 'light' });
    embeds.setDefaultTimeout(5000);
    await embeds.goto(pathToFileURL(join(cwd, 'index.html')).href + '#themes');
    const editors = embeds.locator('.pr-root');
    await editors.nth(1).waitFor();
    for (const colorScheme of ['light', 'dark']) {
      await embeds.emulateMedia({ colorScheme });
      assert.deepEqual(
        await editors.evaluateAll((nodes) =>
          nodes.map((el) => [
            el.dataset.foldotTheme,
            getComputedStyle(el.querySelector('.pr-tools')).backgroundColor,
          ]),
        ),
        [
          ['dark', 'rgb(23, 43, 64)'],
          ['light', 'rgb(255, 255, 255)'],
        ],
      );
    }
    const names = embeds.locator('.pr-frame > span');
    await names.nth(1).waitFor();
    assert.deepEqual(await names.evaluateAll((labels) => labels.map((el) => getComputedStyle(el).color)), [
      'rgb(16, 35, 57)',
      'rgb(255, 255, 255)',
    ]);
    await embeds.goto(pathToFileURL(join(cwd, 'index.html')).href + '#workspace-color');
    await embeds.reload();
    await editors.nth(1).waitFor();
    assert.deepEqual(
      await editors.evaluateAll((nodes) => nodes.map((n) => [n.dataset.foldotTheme, n.dataset.underlay])),
      [
        ['dark', 'light'],
        ['dark', 'dark'],
      ],
    );
    await editors.nth(0).getByRole('button', { name: 'Zoom and navigation' }).click();
    await editors.nth(0).getByLabel('Workspace color').selectOption('theme');
    assert.equal(await embeds.locator('body').getAttribute('data-choice'), 'theme');
    assert.equal(await editors.nth(0).getAttribute('data-underlay'), 'light');
    await editors.nth(1).getByRole('button', { name: 'Zoom and navigation' }).click();
    assert.ok(await editors.nth(1).getByLabel('Workspace color').isDisabled());
    await embeds.close();
    const tools = await b.newPage({ offline: true });
    tools.setDefaultTimeout(5000);
    await tools.goto(pathToFileURL(join(cwd, 'index.html')).href + '#tools');
    await tools.locator('[data-shape=high]').waitFor();
    await tools.getByText('Pick behind').click();
    assert.equal(await tools.locator('body').getAttribute('data-order'), 'high,low');
    await tools.locator('.pr-picked[data-shape=low]').waitFor();
    await tools.getByRole('button', { name: 'Show interface' }).click();
    await tools.getByRole('button', { name: 'Properties' }).waitFor();
    const tracks = await b.newPage({ offline: true });
    tracks.setDefaultTimeout(5000);
    await tracks.goto(pathToFileURL(join(cwd, 'index.html')).href + '#tracks');
    await tracks.getByText('Select links').click();
    await tracks.getByText('west,east', { exact: true }).waitFor();
    assert.equal(await tracks.locator('[data-wire-selected]').count(), 2);
    await tracks.getByText('Match links').click();
    await tracks.locator('path[stroke="#226688"][marker-end]').nth(1).waitFor({ state: 'attached' });
    await tracks.getByRole('button', { name: 'Undo', exact: true }).click();
    assert.equal(await tracks.locator('path[stroke="#226688"][marker-end]').count(), 0);
    await tracks.getByText('Pick a card').click();
    await tracks.locator('.pr-picked[data-shape=a]').waitFor();
    await tracks.locator('[data-wire-selected]').first().waitFor({ state: 'detached' });
    // The host updates its own output after the editor's selection effect.
    await tracks.getByLabel('Selected wires').filter({ hasText: /^$/ }).waitFor({ state: 'attached' });
    assert.equal(await tracks.getByLabel('Selected wires').innerText(), '');
    await tracks.getByText('Choose west').click();
    await tracks.getByRole('button', { name: 'Insert step', exact: true }).click();
    const modal = tracks.getByRole('dialog', { name: 'Insert step' });
    const name = modal.getByLabel('Step name');
    await name.fill('Denied');
    await name.press('Enter');
    await modal.getByText('Policy requires review').waitFor();
    assert.equal(await tracks.locator('[data-wire]').count(), 2);
    await name.fill('Approved');
    await name.press('Enter');
    await tracks.locator('.pr-stage').getByText('Approved').waitFor();
    assert.equal(await tracks.locator('[data-wire]').count(), 3);
    await tracks.getByRole('button', { name: 'Undo', exact: true }).click();
    assert.equal(await tracks.locator('[data-wire]').count(), 2);
    await tracks.locator('.pr-root').focus();
    await tracks.keyboard.press('v');
    await tracks.keyboard.press('Shift+1');
    await tracks.locator('[data-shape=a]').dblclick();
    const draft = tracks.getByLabel('Edit content', { exact: true });
    await draft.fill('Stop here');
    await tracks.getByRole('button', { name: 'Add next connected shape' }).click();
    await tracks.getByText('Connection needs approval').waitFor();
    await tracks.locator('[data-shape=a]').getByText('Stop here').waitFor();
    assert.equal(await tracks.locator('[data-wire]').count(), 2);
    assert.equal(await tracks.locator('[data-shape]').count(), 3);
    await tracks.close();
    const counter = await b.newPage({ offline: true });
    counter.setDefaultTimeout(5000);
    await counter.goto(pathToFileURL(join(cwd, 'index.html')).href + '#selector');
    const label = counter.getByLabel('Headings');
    await label.waitFor();
    const initial = await label.innerText();
    await counter.getByRole('button', { name: 'Move' }).click();
    await counter.locator('body[data-moved]').waitFor();
    assert.equal(await label.innerText(), initial);
    await counter.getByRole('button', { name: 'Rename' }).click();
    await counter.getByText(/Edited/).waitFor();
    assert.match(await label.innerText(), /Edited/);
    const player = await b.newPage({ offline: true });
    player.setDefaultTimeout(4500);
    await player.goto(pathToFileURL(join(cwd, 'index.html')).href + '#play');
    const clickAction = (name) => player.getByRole('button', { name }).click();
    const stack = () => player.locator('body').getAttribute('data-overlays');
    await clickAction(/Choose a size/);
    await clickAction('About the paper');
    assert.equal(await stack(), 'sizes/paper');
    await player.keyboard.press('Escape');
    assert.equal(await stack(), 'sizes');
    await clickAction(/A3/);
    assert.equal(await stack(), 'review-A3');
    await clickAction('Preview confirmation');
    assert.equal(await stack(), '');
    assert.equal(await player.locator('body').getAttribute('data-frame'), 'complete');
    const order = await b.newPage({ offline: true });
    order.setDefaultTimeout(4500);
    const errors = [];
    order.on('pageerror', (e) => errors.push(e.message));
    await order.goto(pathToFileURL(join(cwd, 'index.html')).href + '#order');
    await order.locator('body[data-quantity="1"]').waitFor({ state: 'attached' });
    await order.getByRole('button', { name: 'Berry' }).click();
    await order.getByRole('button', { name: '+ 1' }).click();
    await order.locator('body[data-quantity="2"]').waitFor({ state: 'attached' });
    await order.getByRole('button', { name: 'Find my counter' }).click();
    await order.getByText('Counter B').waitFor();
    await order.getByRole('button', { name: 'Restart prototype' }).click();
    await order.locator('body[data-quantity="1"]').waitFor({ state: 'attached' });
    assert.deepEqual(errors, []);
    const store = await b.newPage({ offline: true });
    store.setDefaultTimeout(5800);
    store.on('pageerror', (e) => errors.push(e.message));
    await store.goto(pathToFileURL(join(cwd, 'index.html')).href + '#store');
    await store.locator('body[data-bag="1/24"]').waitFor({ state: 'attached' });
    await store.getByRole('button', { name: 'Shop as member' }).click();
    await store.getByRole('button', { name: 'Add a record' }).click();
    await store.locator('body[data-bag="2/48"]').waitFor({ state: 'attached' });
    await store.getByRole('button', { name: 'Check shipping' }).click();
    await store.getByText('Free shipping', { exact: true }).waitFor();
    await store.getByRole('button', { name: 'Test variables' }).click();
    assert.equal(await store.getByLabel('Membership', { exact: true }).inputValue(), 'true');
    assert.deepEqual(errors, []);
    console.log('independent SDK extension and prototype passed');
  } finally {
    await b.close();
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
