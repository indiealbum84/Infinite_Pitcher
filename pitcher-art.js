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
    'guide-ready': 'showa-pitcher-ready.webp',
    'guide-throw': 'showa-pitcher-upfield-throw.webp',
    solo: 'showa-comic-results/determined-ink-bubble.webp',
    record: 'showa-comic-results/celebrate-ink-bubble.webp',
    world8: 'showa-battle-result-panel.webp',
    'friend-result': 'showa-friend-result-panel.webp?v=lobby-characters',
    'friend-cover': 'showa-friend-cover.webp',
    fireball: 'showa-cutin-fireball.webp',
    mirrorball: 'showa-cutin-mirrorball.webp',
    stripeball: 'showa-cutin-stripeball.webp',
    flashball: 'showa-cutin-flashball.webp'
};

function pitcherArtVersion(id) {
    return ['2', '4', '8'].includes(id) ? 'athlete-builds-4' : 'athlete-builds';
}

function getPitcherArtUrl(id, key) {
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
