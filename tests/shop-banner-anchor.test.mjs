import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

test('native banner alignment recovers half-card offsets without using a desktop capture',{skip:process.platform!=='win32'},()=>{
  const output=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File','scripts/verify-shop-banner-anchor.ps1'],{encoding:'utf8',windowsHide:true,timeout:45000});
  const cases=JSON.parse(output.replace(/^\uFEFF/,''));
  assert.equal(cases.length,12);
  for(const scenario of cases){
    assert.ok(Math.abs(scenario.left-209*scenario.scale)<=8*scenario.scale);
    assert.equal(scenario.cards.length,5);
  }
});

test('verified shop offset moves automatic HUD crops and preserves manual level calibration',
  {skip:process.platform!=='win32'},()=>{
    const directory=mkdtempSync(path.join(tmpdir(),'zyon-shop-hud-'));
    const image=path.join(directory,'shop.png');
    const configPath=path.join(directory,'reader.json');
    const args=['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass'];
    const options={encoding:'utf8',windowsHide:true,timeout:30000};
    try {
      execFileSync('powershell.exe',[...args,'-Command',String.raw`
        $ErrorActionPreference='Stop'
        Add-Type -AssemblyName System.Drawing
        $image=New-Object System.Drawing.Bitmap(1920,1080)
        $graphics=[System.Drawing.Graphics]::FromImage($image)
        $pen=New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(130,145,150),2)
        try {
          for($slot=0;$slot -lt 3;$slot++){$graphics.DrawRectangle($pen,(549+$slot*203),929,190,145)}
          $graphics.DrawRectangle($pen,346,929,190,64)
          $graphics.DrawRectangle($pen,346,1006,190,68)
          $image.Save($env:ZYON_HUD_TEST_IMAGE)
        }finally{$pen.Dispose();$graphics.Dispose();$image.Dispose()}
      `],{...options,env:{...process.env,ZYON_HUD_TEST_IMAGE:image}});
      const config={
        rect:{x:.2295,y:.858,width:.53,height:.139},
        automaticRect:true,
        display:{x:0,y:0,width:1920,height:1080},
        scale:1,
      };
      function readHud(settings) {
        writeFileSync(configPath,JSON.stringify(settings));
        const output=execFileSync('powershell.exe',[
          ...args,'-File','electron/shop-reader.ps1','-Fast','-ImagePath',image,
          '-ShopFixture','-Once','-ConfigPath',configPath,
        ],options);
        const frames=output.trim().split(/\r?\n/).map(JSON.parse);
        assert.ok(!frames.some(frame=>frame.error),JSON.stringify(frames.find(frame=>frame.error)));
        return frames.find(frame=>frame.kind==='hud').geometry;
      }
      const automatic=readHud(config);
      assert.ok(Math.abs(automatic.left-542)<=8,JSON.stringify(automatic));
      assert.equal(automatic.levelLeft,automatic.left-204);
      assert.equal(automatic.goldLeft,automatic.left+463);
      const manual=readHud({...config,customLevelRect:true,levelRect:{x:.19,y:.82,width:.05,height:.02}});
      assert.equal(manual.left,automatic.left);
      assert.equal(manual.goldLeft,automatic.goldLeft);
      assert.equal(manual.levelLeft,365);
    } finally {
      rmSync(directory,{recursive:true,force:true});
    }
  });
