import { CatmullRomCurve3, Vector3 } from '../vendor/three.module.min.js';

// Sky Harbor coordinates, in metres with north along -Z. The first straight
// gives new pilots a few seconds to get comfortable before the first bend.
const routes = {
  cove: [
    [0, 55, 270], [0, 52, 150], [-45, 44, 60], [-207, 36, -24],
    [-255, 48, -140], [-154, 83, -244], [5, 93, -213], [167, 72, -260],
    [270, 49, -160], [242, 34, -4], [156, 39, 94], [197, 63, 261],
    [140, 75, 361], [36, 66, 358],
  ],
  candy: [
    [0, 55, 270], [0, 46, 165], [136, 67, 71], [228, 82, -4],
    [211, 73, -166], [82, 49, -241], [-13, 35, -158], [-124, 48, -237],
    [-260, 84, -142], [-217, 90, 14], [-110, 60, 85], [-180, 42, 218],
    [-163, 51, 333], [-52, 69, 355],
  ],
  frost: [
    [0, 55, 270], [0, 63, 157], [-138, 88, 106], [-250, 76, 0],
    [-211, 49, -126], [-61, 35, -85], [20, 55, -186], [136, 89, -254],
    [267, 67, -152], [172, 39, 4], [241, 42, 142], [202, 80, 268],
    [127, 88, 365], [33, 72, 358],
  ],
};

export function createCourse(stage) {
  const points = routes[stage].map(p => new Vector3(...p));
  const path = new CatmullRomCurve3(points, true);
  path.arcLengthDivisions = 1200;
  const length = path.getLength();
  const route = t => path.getPointAt(t - Math.floor(t));
  // Use a horizontal right vector, so climbing never tilts the horizon.
  function frame(distance) {
    const t = distance / length;
    const forward = route(t + 0.002).sub(route(t - 0.002)).normalize();
    const right = new Vector3(-forward.z, 0, forward.x).normalize();
    const center = route(t);
    return { forward, right, center };
  }
  return { route, length, frame };
}
