// Keyboard + mouse input. Arrows/WASD drive, Space is the handbrake, P
// pauses, M mutes, Enter/Space starts. Holding the mouse steers toward the
// cursor; clicks hit the on-screen buttons.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  const pressed = new Set();

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  const down = (...codes) => codes.some((c) => keys.has(c));

  return {
    /** Drive input for the player car: throttle -1..1, steer -1..1, handbrake. */
    drive() {
      const throttle = down('ArrowUp', 'KeyW') ? 1 : down('ArrowDown', 'KeyS') ? -1 : 0;
      const steer = down('ArrowLeft', 'KeyA') ? -1 : down('ArrowRight', 'KeyD') ? 1 : 0;
      return { throttle, steer, handbrake: down('Space') };
    },
    mouse,
    /** True once for a key pressed since the last call (edge-triggered). */
    wasPressed(...codes) {
      for (const code of codes) {
        if (pressed.has(code)) {
          pressed.delete(code);
          return true;
        }
      }
      return false;
    },
    /** True once for a click since the last call; gives screen coords. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    clearPressed() {
      pressed.clear();
    },
  };
}
