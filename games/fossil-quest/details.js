// Centers and forgiving elliptical hit areas as percentages of each full painting.
const details = {
  herrerasaurus: [['the teeth', 84, 23], ['the hand claws', 67, 41, 10], ['the fallen log', 53, 79, 21, 11]],
  eoraptor: [['the dragonfly', 79, 11], ['the eye', 60, 27], ['the tail tip', 5, 20]],
  plateosaurus: [['the leafy meal', 16, 16], ['the hands', 24, 36, 7, 17], ['the setting sun', 72, 26]],
  coelophysis: [['the open jaws', 88, 26], ['the raised foot', 62, 65], ['the splash', 32, 75, 13]],
  riojasaurus: [['the long neck', 79, 22, 9, 17], ['the front feet', 60, 84], ['the sun', 92, 35]],
  massospondylus: [['the eggs', 78, 79], ['the head', 74, 7], ['the purple flowers', 9, 89]],
  heterodontosaurus: [['the little tusk', 70, 28], ['the lifted foot', 51, 70], ['the waterfall', 79, 55]],
  scelidosaurus: [['the back armor', 43, 35, 19], ['the low head', 15, 54], ['the spiral shell', 83, 85]],
  dilophosaurus: [['the crests', 73, 9], ['the teeth', 76, 25], ['the tail tip', 5, 43]],
  cryolophosaurus: [['the red crest', 68, 10], ['the hands', 56, 62], ['the foot on the rock', 32, 87]],
  cetiosaurus: [['the leafy snack', 13, 13], ['the splashing foot', 37, 76], ['the tail tip', 94, 44]],
  megalosaurus: [['the footprints', 22, 71, 7, 16], ['the hand claws', 59, 52], ['the teeth', 80, 19]],
  shunosaurus: [['the tail club', 96, 51], ['the eye', 11, 26], ['the waterfall', 85, 76]],
  huayangosaurus: [['the shoulder spike', 59, 41, 9], ['the head', 84, 23], ['the waterfall', 83, 71]],
  monolophosaurus: [['the long crest', 87, 11, 9], ['the claws on the hands', 66, 51], ['the water', 85, 80, 9]],
  diplodocus: [['the small head', 7, 49], ['the curled tail tip', 96, 42], ['the snowy peak', 74, 8, 12]],
  stegosaurus: [['the tail spikes', 12, 19, 9], ['the tall plates', 49, 18, 20], ['the drinking mouth', 84, 72]],
  allosaurus: [['the little horns', 87, 9], ['the hand claws', 68, 53], ['the red plants', 4, 67]],
  brachiosaurus: [['the high head', 69, 11], ['the front feet', 56, 88], ['the tall tree on the left', 6, 39, 6, 32]],
  archaeopteryx: [['the tiny teeth', 35, 17], ['the raised wing', 60, 18, 12, 15], ['the tail tip', 93, 78]],

  utahraptor: [['the curved toe claw on the rock', 36, 77], ['the open mouth', 83, 14], ['the tail feathers', 18, 33, 14]],
  iguanodon: [['the lifted thumb spike', 82, 52], ['the leafy bite', 85, 16], ['the tail tip', 5, 34]],
  baryonyx: [['the fish', 84, 36, 10], ['the big hand claw', 42, 64], ['the eye', 68, 14]],
  microraptor: [['the tail fan', 11, 43, 10], ['the head', 74, 26], ['a feathered leg', 46, 66, 14, 14]],
  psittacosaurus: [['the curved beak', 72, 23], ['the tail bristles', 21, 34, 12], ['the waterfall', 84, 42]],
  deinonychus: [['the raised toe claw', 63, 47], ['the open mouth', 73, 19], ['the yellow flowers', 7, 87]],
  acrocanthosaurus: [['the high back', 55, 13, 14], ['the teeth', 90, 26], ['the white flowers', 7, 82]],
  argentinosaurus: [['the tiny head', 85, 8], ['the long neck', 68, 26, 12, 16], ['the river', 83, 89, 13]],
  giganotosaurus: [['the huge jaws', 79, 20, 10], ['the tail tip', 4, 39], ['the foot at the front', 55, 77]],
  spinosaurus: [['the sail', 40, 16, 15], ['the snout in the water', 81, 55], ['the white flower', 11, 59]],

  velociraptor: [['the tail feathers', 19, 24, 15], ['the curved toe claw', 64, 74], ['the teeth', 82, 33]],
  protoceratops: [['the frill', 48, 19, 10, 17], ['the beak', 67, 39], ['the sun', 87, 27]],
  oviraptor: [['the eggs', 58, 81, 11], ['the beak', 62, 19], ['the tail feathers', 14, 31, 12]],
  therizinosaurus: [['the very long claws', 58, 53, 9, 14], ['the raised head', 59, 9], ['the purple flowers', 8, 87]],
  tarbosaurus: [['the moon', 92, 13], ['the small arms', 56, 47], ['the teeth', 76, 24]],
  ankylosaurus: [['the tail club', 18, 74, 11, 16], ['the armored back', 48, 25, 18], ['the eye', 75, 43]],
  pachycephalosaurus: [['the round dome', 78, 11], ['the small hands', 64, 58], ['the waterfall', 82, 72]],
  edmontosaurus: [['the duck bill', 85, 21], ['the tail tip', 6, 43], ['the purple flowers', 13, 81, 11]],
  triceratops: [['the nose horn', 74, 35], ['the orange edged frill', 51, 27, 11, 18], ['the white flower', 87, 77]],
  tyrannosaurus: [['the short arms', 54, 41], ['the big teeth', 70, 15], ['the setting sun', 79, 48]]
};

function searchPrompt(id) {
  const [a, b, c] = details[id];
  return 'Tap three details in the picture. Find ' + a[0] + ', ' + b[0] + ', and ' + c[0] + '.';
}

if (typeof module !== 'undefined') module.exports = { details, searchPrompt };
