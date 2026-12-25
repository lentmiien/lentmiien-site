// Keep the opening thresholds stable when a later region raises the cap.
// Beyond level seven, each step costs six more even solo fights than the last.
function thresholds(cap) {
  const opening = [0, 240, 640, 1300, 2400, 3700, 5300];
  const levels = opening.slice(0, cap);
  while (levels.length < cap) {
    const lastStep = levels.at(-1) - levels.at(-2);
    levels.push(levels.at(-1) + lastStep + 600);
  }
  return levels;
}

module.exports = { thresholds };
