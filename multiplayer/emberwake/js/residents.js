import { boxes, label } from './figure-parts.js';

const H = window.EWHomestead;
const cream = 0xffefc9, gold = 0xffbf48, ink = 0x342537, leather = 0x754635;
const colors = {
  builder: [0xd56a36, 0xb36e4d, gold],
  gardener: [0x549657, 0x8b4e35, 0xf3c571],
  prospector: [0x673785, 0xa8583d, 0xf4a744],
  gatherer: [0x258883, 0xf3b68e, 0x9b3e36],
  fisher: [0x3772ae, 0xcb835b, 0x22405e],
  cook: [0x973847, 0xf6b589, cream],
  shipwright: [0x714999, 0x945339, 0x38485c],
  weighmaster: [0x205672, 0xc98462, cream]
};

function model(role) {
  const [coat, skin, hat] = colors[role];
  const parts = [
    [coat, 0, .91, 0, .57, .8, .39], [leather, 0, .65, 0, .6, .12, .42],
    [gold, 0, .65, .22, .13, .09, .04], [cream, 0, 1.29, 0, .58, .12, .43],
    [skin, 0, 1.54, 0, .46, .43, .42], [ink, 0, 1.58, -.19, .51, .41, .11],
    [hat, 0, 1.82, 0, .54, .2, .5]
  ];
  for (const side of [-1, 1]) {
    parts.push([ink, .13 * side, .34, 0, .22, .48, .28],
      [leather, .13 * side, .12, .05, .24, .24, .38],
      [coat, .36 * side, 1.05, 0, .18, .42, .3],
      [skin, .35 * side, .84, .19, .2, .19, .23],
      [ink, .11 * side, 1.55, .22, .05, .07, .03],
      [ink, .23 * side, 1.64, -.02, .05, .22, .35]);
  }
  if (role === 'gardener') {
    parts.push([hat, 0, 1.74, 0, .88, .08, .76], [coat, 0, 1.81, 0, .56, .08, .52],
      [0xb35a40, 0, .87, .34, .4, .28, .26], [0x69c75f, 0, 1.08, .34, .12, .22, .12],
      [gold, 0, 1.21, .35, .22, .16, .16]);
  } else if (role === 'cook') {
    parts.push([cream, 0, 1.91, 0, .7, .17, .61], [cream, 0, .88, .23, .42, .68, .04],
      [leather, 0, .86, .35, .61, .06, .3], [gold, 0, .96, .35, .48, .17, .26]);
  } else if (role === 'fisher' || role === 'weighmaster') {
    parts.push([ink, 0, 1.74, .09, .6, .09, .53], [gold, 0, 1.8, .26, .1, .11, .03],
      [cream, 0, 1.04, .21, .3, .1, .03]);
    if (role === 'fisher') parts.push([0x6dcbd4, .03, .87, .34, .47, .23, .15],
      [0x3c93b5, -.25, .87, .34, .15, .3, .13], [ink, .18, .9, .43, .05, .05, .03]);
    else parts.push([gold, 0, .89, .34, .73, .14, .11],
      ...[-3, -2, -1, 0, 1, 2, 3].map(i => [ink, i * .1, .93, .4, .02, .06, .02]));
  } else if (role === 'prospector') {
    parts.push([hat, 0, 1.78, .04, .67, .13, .64], [gold, 0, 1.88, 0, .47, .12, .47],
      [ink, 0, 1.82, .35, .23, .22, .11], [0x72ffce, 0, 1.82, .42, .17, .16, .05],
      [leather, .32, .96, .33, .08, .84, .08], [gold, .32, 1.36, .33, .51, .11, .11],
      [0x72ffce, -.22, .92, .36, .22, .31, .22]);
  } else if (role === 'gatherer') {
    parts.push([hat, 0, 1.74, 0, .61, .11, .56], [cream, 0, 1.95, 0, .16, .1, .16],
      [leather, 0, .89, .34, .7, .22, .22], [leather, 0, 1.08, .34, .63, .16, .16],
      [gold, -.13, .98, .34, .05, .39, .24], [gold, .13, .98, .34, .05, .39, .24]);
  } else {
    parts.push([hat, 0, 1.74, .04, .64, .09, .61], [leather, .34, 1.07, .34, .09, .64, .09],
      [role === 'builder' ? 0x8696a3 : leather, .32, 1.38, .34, .33, .18, .2],
      [role === 'builder' ? 0x7ac8e9 : cream, -.24, .94, .35, .31, .39, .06]);
  }
  const mesh = boxes(parts);
  mesh.add(label(H.residents[role]?.name || H.weighmaster));
  return mesh;
}

export class Residents {
  constructor(scene) {
    this.scene = scene;
    this.people = new Map();
  }
  update(people, p, storm) {
    for (const [key, mesh] of this.people) {
      if (!people.some(person => person.number + ':' + person.role === key)) this.remove(key, mesh);
    }
    for (const { number, role, x, y, z } of people) {
      const key = number + ':' + role;
      let mesh = this.people.get(key);
      if (!mesh) {
        mesh = model(role);
        this.people.set(key, mesh);
        this.scene.add(mesh);
      }
      const distance = Math.hypot(p.x - x - .5, p.z - z - .5, p.y - y);
      mesh.visible = !storm && distance > .55;
      const tag = mesh.children[0];
      tag.visible = distance >= 2.8 && distance < 14;
      tag.position.y = 2.3;
      const width = Math.min(2.3, distance * .32);
      tag.scale.set(width, width * .19, 1);
      mesh.position.set(x + .5, y, z + .5);
      mesh.rotation.y = Math.atan2(p.x - x - .5, p.z - z - .5);
    }
  }
  remove(key, mesh) {
    this.scene.remove(mesh);
    const tag = mesh.children[0];
    tag.material.map.dispose();
    tag.material.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
    this.people.delete(key);
  }
  dispose() {
    for (const [key, mesh] of this.people) this.remove(key, mesh);
  }
}
