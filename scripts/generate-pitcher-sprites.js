const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const sharp = require('sharp');

const imageDir = path.resolve(__dirname, '..', 'images');
const tileWidth = 576;
const tileHeight = 440;
const sheetWidth = tileWidth * 4;
const sheetHeight = tileHeight * 2;

// Coordinates mark the visible cap, brim, hair and profile in the original
// frames. Preserve the source alpha and keep the original pen line in shadow.
const frames = [
  { file: 'rear-right-ready', cap: [[45,0],[136,0],[139,42],[103,68],[54,66],[43,50]], brim: [[114,23],[140,20],[140,41],[108,57]], hair: [[45,53],[66,60],[107,46],[119,56],[107,66],[101,85],[68,91],[51,81]], jaw: [[101,53],[119,52],[117,73],[106,79],[100,70]], skinBottom: 187 },
  { file: 'upfield-throw', cap: [[18,30],[78,31],[91,51],[93,78],[76,105],[29,104],[17,86]], hair: [[18,77],[31,101],[62,103],[86,82],[89,101],[79,117],[46,125],[21,114],[12,99]], skinBottom: 206 },
  { file: 'follow-through', cap: [[12,0],[82,1],[89,19],[86,55],[68,64],[23,57],[12,49]], hair: [[14,39],[30,60],[62,61],[84,42],[94,59],[89,77],[49,82],[17,75],[9,62]], skinBottom: 229 },
  { file: 'recovery', cap: [[64,0],[154,1],[155,45],[122,65],[68,68],[60,45]], brim: [[135,23],[157,22],[152,43],[131,48]], hair: [[54,45],[74,59],[120,47],[140,48],[126,65],[115,87],[76,90],[58,72]], jaw: [[119,55],[137,52],[137,73],[122,84],[117,74]], skinBottom: 211 },
  { file: 'step-left', cap: [[60,1],[159,1],[161,45],[129,68],[71,67],[56,49]], brim: [[135,19],[162,18],[160,42],[132,48]], hair: [[53,51],[76,61],[114,54],[136,45],[136,62],[123,74],[117,89],[81,94],[61,81]], jaw: [[121,53],[142,51],[142,73],[127,85],[118,76]], skinBottom: 202 },
  { file: 'step-right', cap: [[68,1],[167,0],[171,45],[137,72],[77,71],[62,49]], brim: [[142,20],[172,19],[168,44],[139,51]], hair: [[63,53],[81,64],[124,57],[145,49],[145,66],[133,75],[129,94],[88,98],[68,87]], jaw: [[129,54],[150,51],[151,75],[135,89],[125,81]], skinBottom: 207 },
  { file: 'buckling', cap: [[116,0],[192,0],[196,35],[184,68],[117,56],[103,42]], brim: [[168,42],[181,43],[199,57],[199,74],[177,72],[160,61]], hair: [[95,29],[115,48],[152,56],[174,55],[174,72],[158,77],[127,76],[105,68],[92,55]], jaw: [[149,59],[180,65],[173,79],[156,84],[148,74]], skinBottom: 275 },
  { file: 'kneel', cap: [[220,1],[289,1],[311,20],[314,96],[297,104],[276,70],[218,50]], brim: [[274,60],[305,81],[312,102],[303,110],[284,95],[268,76]], hair: [[187,29],[218,38],[245,53],[272,61],[294,81],[290,93],[275,84],[258,72],[217,70],[196,65],[186,51]], skinBottom: 294 },
];

const colors = {
  2: { cap: [159,53,36], jersey: [216,155,53], socks: [60,54,50], trim: [151,51,37], capTrim: [224,144,85], hair: [105,62,40], skin: [.89,.79,.67] },
  3: { cap: [91,104,62], jersey: [214,187,139], socks: [84,97,54], trim: [77,85,51], sockTrim: [225,199,154], capTrim: [177,153,102], hair: [185,180,161], beard: [190,181,157], skin: [1,1,1] },
  4: { cap: [115,46,57], jersey: [88,121,154], socks: [71,105,144], trim: [222,209,183], capTrim: [182,117,97], hair: [47,39,35], skin: [1,.98,.98] },
  5: { cap: [205,148,43], jersey: [34,89,95], socks: [32,89,94], trim: [220,158,37], capTrim: [238,169,50], hair: [45,31,28], beard: [62,41,35], skin: [.78,.66,.53] },
  6: { cap: [124,49,57], jersey: [139,55,60], socks: [119,43,49], trim: [227,203,164], capTrim: [188,109,90], hair: [210,159,63], skin: [1,1,.97] },
  7: { cap: [211,195,156], brim: [46,65,98], jersey: [130,47,52], socks: [123,45,51], trim: [225,203,165], capTrim: [223,203,168], hair: [142,70,37], skin: [1,.98,.95] },
  8: { cap: [40,90,88], jersey: [43,98,76], socks: [43,97,76], trim: [172,130,54], capTrim: [130,107,72], hair: [76,47,35], skin: [.94,.85,.75] },
};

function ramp(value, min, max) {
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

function insidePolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[j];
    if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) {
      inside = !inside;
    }
  }
  return inside;
}

function regionMask(x, y, polygon) {
  if (!polygon) return 0;
  let samples = 0;
  for (const offsetY of [-.65, .65]) {
    for (const offsetX of [-.65, .65]) {
      if (insidePolygon(x + offsetX, y + offsetY, polygon)) samples++;
    }
  }
  return samples / 4;
}

function grade(source, target, brightness, reference, weight) {
  const shade = Math.pow(brightness / reference, .98);
  return source.map((channel, i) => Math.round(channel * (1 - weight) +
    Math.min(255, target[i] * shade) * weight));
}

function spriteMasks(data, width, height, frame) {
  const masks = [];
  const bluePixels = new Float32Array(width * height);
  for (let i = 0; i < bluePixels.length; i++) {
    const [r, g, b, alpha] = data.subarray(i * 4, i * 4 + 4);
    if (alpha > 0) bluePixels[i] = ramp(b - r, 5, 27) * ramp(b - g, 8, 22);
  }
  // The yellow stripes meet blue cloth. Require that neighbor so gold
  // highlights on the glove, skin, and cream trousers keep their color.
  function nextToBlue(x, y) {
    for (let dy = -8; dy <= 8; dy += 4) {
      for (let dx = -8; dx <= 8; dx += 4) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height && bluePixels[ny * width + nx] > .65) return true;
      }
    }
    return false;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      if (!data[offset + 3]) continue;
      const [r, g, b] = data.subarray(offset, offset + 3);
      const value = Math.max(r, g, b);
      const cap = regionMask(x, y, frame.cap);
      const brim = regionMask(x, y, frame.brim);
      const blue = bluePixels[y * width + x];
      const gold = ramp(r - b, 57, 100) * ramp(g - b, 42, 66) *
        ramp(r - g, 77, 55) * ramp(value, 123, 176);
      const trim = gold > 0 && nextToBlue(x, y) ? gold : 0;
      const hair = regionMask(x, y, frame.hair) * (1 - Math.max(blue, trim)) * ramp(value, 22, 54);
      const skin = y < frame.skinBottom
        ? ramp(r, 167, 222) * ramp(r - b, 58, 95) * ramp(r - g, 36, 58) *
          ramp(g - b, 19, 44) * (1 - trim)
        : 0;
      const jaw = regionMask(x, y, frame.jaw) * ramp(r - b, 18, 54) * ramp(value, 40, 95);
      masks.push({ offset, value, cap, brim, blue, trim, hair, skin, jaw, belowWaist: y > height * .53 });
    }
  }
  return masks;
}

function renderSprite(source, palette) {
  const { data, masks } = source;
  const result = Buffer.from(data);
  for (const { offset, value, cap, brim, blue, trim, hair, skin, jaw, belowWaist } of masks) {
    let pixel = [...data.subarray(offset, offset + 3)];
    if (blue > 0) {
      const uniform = belowWaist ? palette.socks : palette.jersey;
      pixel = grade(pixel, uniform, value, 102, blue * (1 - cap));
      pixel = grade(pixel, palette.cap, value, 104, blue * cap);
      if (palette.brim) pixel = grade(pixel, palette.brim, value, 100, blue * brim);
    }
    if (trim > 0) {
      const band = belowWaist ? palette.sockTrim || palette.trim : palette.trim;
      pixel = grade(pixel, band, value, 230, trim * (1 - cap));
      pixel = grade(pixel, palette.capTrim, value, 230, trim * cap);
    }
    if (hair > 0) pixel = grade(pixel, palette.hair, value, 86, hair);
    if (skin > 0) pixel = pixel.map((channel, i) => Math.round(channel * (1 - skin * (1 - palette.skin[i]))));
    if (palette.beard && jaw > 0) pixel = grade(pixel, palette.beard, value, 187, jaw * .74);
    result.set(pixel, offset);
  }
  return result;
}

async function main() {
  const originals = await Promise.all(frames.map(async frame => {
    const { data, info: { width, height } } = await sharp(path.join(imageDir, `showa-pitcher-${frame.file}.webp`))
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (width > tileWidth || height > tileHeight) throw new Error(`Sprite exceeds its atlas cell: ${frame.file}`);
    return { data, width, height, masks: spriteMasks(data, width, height, frame) };
  }));
  // Recolors are pose guides. The shipped athletes have individually drawn bodies.
  const destination = path.join(os.tmpdir(), 'infinite-pitcher-pose-guides');
  await fs.mkdir(destination, { recursive: true });
  for (const [id, palette] of Object.entries(colors)) {
    const atlas = Buffer.alloc(sheetWidth * sheetHeight * 4);
    for (const [index, original] of originals.entries()) {
      const sprite = renderSprite(original, palette);
      const stride = original.width * 4;
      const left = (index % 4) * tileWidth + Math.round((tileWidth - original.width) / 2);
      const top = Math.floor(index / 4) * tileHeight;
      for (let y = 0; y < original.height; y++) {
        sprite.copy(atlas, ((top + y) * sheetWidth + left) * 4, y * stride, (y + 1) * stride);
      }
    }
    await sharp(atlas, { raw: { width: sheetWidth, height: sheetHeight, channels: 4 } })
      .webp({ lossless: true, effort: 6 }).toFile(path.join(destination, `${id}.webp`));
  }
  console.log(destination);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
