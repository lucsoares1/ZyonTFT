import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOverlayLayout, overlayAction, launcherBounds } from '../electron/overlay-modules.cjs';
import { OverlayGate } from '../electron/overlay-visibility.cjs';

test('old detached layouts migrate to one integrated panel without mutating saved preferences', () => {
  const old = {
    activePanel:'duo', pinnedPanel:'comp', summaryCollapsed:true, launcherPosition:{x:700,y:60},
    panels:{duo:{x:80,y:120},comp:{x:580,y:140}},
  };
  const before = structuredClone(old);
  assert.deepEqual(normalizeOverlayLayout(old), {
    version:1, presentation:'integrated', activePanel:'duo', summaryCollapsed:false,
    launcherPosition:{x:700,y:60},
  });
  assert.equal(normalizeOverlayLayout({...old,activePanel:null}).activePanel,'comp');
  assert.deepEqual(old,before);
  const integrated = normalizeOverlayLayout({presentation:'integrated',detachedLayout:old,summaryCollapsed:true});
  assert.equal(integrated.activePanel,null);
  assert.equal(integrated.summaryCollapsed,true);
  assert.ok(!Object.hasOwn(integrated,'detachedLayout'));
});

test('opening a tool expands the overlay and minimizing closes the tool', () => {
  const display = {x:0,y:0,width:1920,height:1080};
  const compact = overlayAction({}, {type:'summaryToggle'});
  assert.equal(compact.summaryCollapsed,true);
  assert.equal(launcherBounds(display,compact,.82,9).height,42);
  assert.equal(launcherBounds(display,compact,.82,9).width,244);
  const open = overlayAction(compact,{type:'open',panel:'champions'});
  assert.equal(open.summaryCollapsed,false);
  assert.equal(open.activePanel,'champions');
  const minimized = overlayAction(open,{type:'summaryToggle'});
  assert.equal(minimized.activePanel,null);
  assert.equal(minimized.summaryCollapsed,true);
});

test('integrated window grows without moving its toolbar or changing roster width', () => {
  for(const display of [{x:-1920,y:0,width:1920,height:1080},{x:0,y:0,width:1280,height:720}]){
    const resting=normalizeOverlayLayout({launcherPosition:{x:900,y:68}});
    const compact=launcherBounds(display,resting,.82,12);
    for(const panel of ['comp','champions','duo','status']){
      const opened=launcherBounds(display,overlayAction(resting,{type:'open',panel}),.82,12);
      assert.equal(opened.x,compact.x);assert.equal(opened.y,compact.y);assert.equal(opened.width,compact.width);
      assert.ok(opened.height>compact.height);
      assert.ok(opened.y+opened.height<=display.y+display.height*.82);
      assert.ok(opened.y+opened.height>=display.y+display.height*.82-13);
    }
    assert.equal(launcherBounds(display,resting,.82,0).height,42);
  }
});

test('one tool at a time remains open in the integrated overlay', () => {
  let layout=overlayAction(null,{type:'open',panel:'comp'});
  layout=overlayAction(layout,{type:'open',panel:'champions'});
  assert.equal(layout.activePanel,'champions');
  assert.equal(overlayAction(layout,{type:'close',panel:'comp'}).activePanel,'champions');
  assert.equal(overlayAction(layout,{type:'toggle',panel:'champions'}).activePanel,null);
  assert.equal(overlayAction(layout,{type:'hidePanels'}).activePanel,null);
  for (const type of ['details','library'])
    assert.equal(overlayAction(layout,{type}).activePanel,'comp');
});

test('legacy experimental actions cannot restore the detached presentation', () => {
  const integrated=normalizeOverlayLayout({activePanel:'comp'});
  for (const action of [{type:'setPresentation',value:'floating'}, {type:'pin',panel:'comp'}, {type:'unpin'}])
    assert.deepEqual(overlayAction(integrated,action),integrated);
});

test('the launcher HWND retains only an already confirmed match',()=>{
  const gate=new OverlayGate(),handles=['10'];
  gate.presence({foreground:true,processName:'League of Legends',matchId:'one'},handles);
  assert.equal(gate.isGuideWindow({foregroundWindow:'10',matchId:'one'},handles),false);
  gate.confirmGold('one',{status:'confirmed',gold:8});
  gate.presence({foreground:false,foregroundWindow:'10',matchId:'one'},handles);
  assert.equal(gate.canShow(true,true),true);
  assert.equal(gate.isGuideWindow({foregroundWindow:'99',matchId:'one'},handles),false);
  assert.equal(gate.isGuideWindow({foregroundWindow:'10',matchId:'two'},handles),false);
  gate.endGame('one');
  assert.equal(gate.isGuideWindow({foregroundWindow:'10',matchId:'one'},handles),false);
});
