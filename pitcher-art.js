const TITLE_PITCHER_KEY = 'infinite_pitcher_title_pitcher';
const TITLE_PITCHER_IDS = ['1', '2', '3', '4', '5', '6', '7', '8'];

function getSavedPitcher() {
    try {
        const id = localStorage.getItem(TITLE_PITCHER_KEY);
        if (TITLE_PITCHER_IDS.includes(id)) return id;
    } catch {}
    return '1';
}

const defaultPitcherArt = {
    'guide-ready': 'showa-pitcher-ready-hires.webp',
    'guide-throw': 'showa-pitcher-upfield-throw.webp',
    solo: 'showa-comic-results/determined-ink-bubble.webp',
    record: 'showa-comic-results/celebrate-ink-bubble.webp',
    world8: 'showa-battle-result-panel.webp',
    'friend-result': 'showa-friend-result-panel.webp?v=lobby-characters',
    'friend-cover': 'showa-friend-cover-showa.webp',
    fireball: 'showa-cutin-fireball.webp',
    mirrorball: 'showa-cutin-mirrorball.webp',
    stripeball: 'showa-cutin-stripeball.webp',
    flashball: 'showa-cutin-flashball.webp'
};

function pitcherArtVersion(id) {
    return ['2', '4', '8'].includes(id) ? 'athlete-builds-4' : 'athlete-builds';
}

// Torso, hip, and optional waist width changes relative to the original motion sheet.
const pitcherMotionBuilds = {
    '4': [-.24, -.37, -.13]
};

// Centers of the torso and pelvis, in pixels from each tile's top-left.
const pitcherMotionCenters = [
    [[292, 130], [297, 225]], // Ready
    [[288, 151], [309, 240]], // Release
    [[260, 108], [300, 195]], // Follow-through
    [[266, 131], [279, 224]], // Recovery
    [[298, 130], [299, 225]], // Step left
    [[284, 129], [295, 224]], // Step right
    [[248, 109], [210, 202]], // Buckling
    [[294, 136], [285, 236]]  // Kneeling
];

function shapePitcherMotionAtlas(image, id, columns, tileWidth, tileHeight) {
    const build = pitcherMotionBuilds[id];
    if (!build || image.naturalWidth !== columns * tileWidth ||
        image.naturalHeight !== Math.ceil(pitcherMotionCenters.length / columns) * tileHeight) return image;

    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return image;
    context.drawImage(image, 0, 0);

    pitcherMotionCenters.forEach((centers, index) => {
        const tileX = index % columns * tileWidth;
        const tileY = Math.floor(index / columns) * tileHeight;
        const tile = context.getImageData(tileX, tileY, tileWidth, tileHeight);
        const [torso, hips] = centers;
        const waist = [Math.round((torso[0] + hips[0]) / 2), Math.round((torso[1] + hips[1]) / 2)];
        const shapingRegions = build.length === 3 ? [...centers, waist] : centers;
        shapingRegions.forEach(([centerX, poseCenterY], region) => {
            const original = tile.data.slice();
            const extendRinThighs = id === '4' && region === 1 && index < 6;
            const centerY = poseCenterY + (extendRinThighs ? 12 : 0);
            const radiusX = region === 2 ? 105 : 148;
            const radiusY = extendRinThighs ? Math.min(86, 308 - centerY) : [58, 64, 43][region];
            const widthDelta = build[region];
            for (let y = centerY - radiusY + 1; y < centerY + radiusY; y++) {
                const verticalWeight = (1 - ((y - centerY) / radiusY) ** 2) ** 2;
                for (let x = centerX - radiusX + 1; x < centerX + radiusX; x++) {
                    const offsetX = x - centerX;
                    const horizontalWeight = (1 - (offsetX / radiusX) ** 2) ** 2;
                    const sourceX = centerX + offsetX / (1 + widthDelta * verticalWeight * horizontalWeight);
                    const left = 4 * (y * tileWidth + Math.floor(sourceX));
                    const right = left + 4;
                    const fraction = sourceX - Math.floor(sourceX);
                    const dest = 4 * (y * tileWidth + x);
                    const leftAlpha = (1 - fraction) * original[left + 3];
                    const rightAlpha = fraction * original[right + 3];
                    const alpha = leftAlpha + rightAlpha;
                    if (alpha > 0) {
                        for (let channel = 0; channel < 3; channel++) {
                            tile.data[dest + channel] = (original[left + channel] * leftAlpha +
                                original[right + channel] * rightAlpha) / alpha;
                        }
                    }
                    tile.data[dest + 3] = alpha;
                }
            }
        });
        context.putImageData(tile, tileX, tileY);
    });
    return canvas;
}

function getPitcherArtUrl(id, key) {
    if (key === 'friend-cover' || key === 'friend-result') {
        const pitcherId = TITLE_PITCHER_IDS.includes(id) ? id : '1';
        const variant = key === 'friend-result' ? 'centered' : 'fixed';
        return `./images/pitcher-illustrations/${pitcherId}-${key}-${variant}.webp`;
    }
    if (key === 'portrait') {
        const portraitId = TITLE_PITCHER_IDS.includes(id) ? id : '1';
        return `./images/pitcher-portraits/${portraitId}.webp?v=dedicated-v1`;
    }
    if (key === 'cover') {
        const coverVersions = { '2': 'camila-athletic-v2', '4': 'rin-soft-silhouette-v2' };
        const version = coverVersions[id] || 'seedream-gloves';
        return id === '1' ? './images/title-pitch-follow-through-v6.webp'
            : `./images/title-pitchers/${id}-overlay.webp?v=${version}`;
    }
    return id === '1' ? `./images/${defaultPitcherArt[key]}`
        : `./images/pitcher-illustrations/${id}/${key}.webp?v=${pitcherArtVersion(id)}`;
}

function updatePitcherImages(id) {
    for (const image of document.querySelectorAll('[data-pitcher-art]')) {
        const src = getPitcherArtUrl(id, image.dataset.pitcherArt);
        if (image.getAttribute('src') !== src) image.src = src;
    }
}
