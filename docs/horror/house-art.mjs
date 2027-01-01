import fs from 'node:fs';
export default async function ({ page, shot, run, out }) {
  await page.setViewportSize({ width: 618, height: 824 });
  await page.addStyleTag({ content: '#hud,#titlecard,.screen,#test,#cue{display:none!important}' });
  await run(() => {
    g.settings.quality = 2;
    g.settings.vhs = 0.42;
    n.applySettings();
    n.startGame(5, 1996);
    tick(30);
    g.fx.fade = 1;
    g.fx.glitch = 0;
    g.fx.show();
  });
  for (const [i, [x, y, z, f, u, v]] of [
    [9.13, 1.21, 40.92, 58, 17, 37.55],
    [11.24, 1.39, 40.33, 42, 17.7, 37.55],
    [9.62, 1.32, 40.77, 48, 17.69, 37.72],
    [11.9, 1.47, 40.54, 32, 17.7, 37.92],
  ].entries()) {
    await run(
      ([x, y, z, f, u, v]) => {
        g.camera.position.set(x, y, z);
        g.camera.lookAt(u, 1.49, v);
        g.camera.fov = f;
        g.camera.updateProjectionMatrix();
        p.hand.visible = false;
        g.fx.fade = 1;
        g.fx.show();
        n.render();
      },
      [x, y, z, f, u, v],
    );
    await shot('jacket' + i);
  }
  if (process.env.COVER === '1') fs.copyFileSync(out + '/jacket1.jpg', 'assets/tape-5.jpg');
}
