/* The map is static between commands. Redraw on input, asset load or resize. */
window.addEventListener('load', function () {
  const canvas = document.getElementById('map');
  const wrap = document.getElementById('mapwrap');
  const render = window.Civ.render;
  render.init(canvas);
  window.Civ.ui.initEvents();

  function resizeCanvas() {
    const width = wrap.clientWidth, height = wrap.clientHeight;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (render.width === width && render.height === height && render.ratio === ratio) return;
    // Keep the same world point centered through rotation and browser chrome changes.
    render.cam.x += ((render.width || width) - width) / 2;
    render.cam.y += ((render.height || height) - height) / 2;
    Object.assign(render, { width, height, ratio });
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    render.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    render.draw();
  }

  resizeCanvas();
  new ResizeObserver(resizeCanvas).observe(wrap);
  window.Civ.ui.showNewGame();
});
