/* ===== XSS SANITIZATION ===== */
function sanitizeStr(s) {
    if (typeof s !== 'string') return '';
    return s
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/javascript\s*:/gi, '')
        .replace(/on\w+\s*=/gi, '')
        .replace(/<[^>]+>/g, '')
        .substring(0, 6000);
}

/**
 * HTML-encodes a string for safe injection into HTML attributes or text nodes.
 * Use this whenever a user-supplied value is interpolated into innerHTML
 * (especially inside attribute values like value="...").
 * sanitizeStr() strips scripts from imported data; escHtml() makes rendered
 * strings safe for attribute context at display time — they serve different purposes.
 */
function escHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function sanitizeImport(d) {
    if (!d || typeof d !== 'object') return null;
    const clean = {};
    clean.name = sanitizeStr(d.name || '');
    clean.notes = sanitizeStr(d.notes || '');
    clean.mode = 'std';
    clean.forceEnable = !!d.forceEnable;
    clean.hardercore = !!d.hardercore;
    clean.origin = ['CW', 'MW'].includes(d.origin) ? d.origin : 'CW';
    clean.special = {};
    sKeys.forEach(k => {
        const v = parseInt(d.special?.[k]);
        clean.special[k] = (!isNaN(v) && v >= 1 && v <= 10) ? v : 5;
    });
    ['tags', 'quests', 'colls', 'uniWpns', 'uniArmor'].forEach(key => {
        clean[key] = Array.isArray(d[key]) ? d[key].map(v => !!v) : [];
    });
    clean.traits = Array.isArray(d.traits) ? d.traits.map(v => sanitizeStr(v || '')).slice(0, 20) : [];
    clean.implantsTaken = (d.implantsTaken && typeof d.implantsTaken === 'object') ? Object.fromEntries(Object.entries(d.implantsTaken).filter(([k,v]) => {
        if (typeof k !== 'string') return false;
        if (v === true || v === false) return true;
        if (typeof v === 'number' && Number.isFinite(v) && v >= 1) return true;
        return false;
    }).map(([k,v]) => [k, (v === false ? false : (v === true ? true : Math.max(1, Math.min(50, Math.floor(v)))))])) : {};
    clean.rewardPerksList = Array.isArray(d.rewardPerksList) ? d.rewardPerksList.slice(0,100).map(rp => ({ name: sanitizeStr(rp.name||''), notes: sanitizeStr(rp.notes||'') })) : [];
    clean.internalizedTraitsList = Array.isArray(d.internalizedTraitsList) ? d.internalizedTraitsList.slice(0,50).map(it => ({ name: sanitizeStr(it.name||''), notes: sanitizeStr(it.notes||''), level: Math.max(5, Math.min(50, Math.floor(Number(it.level) || 5))) })) : [];
    clean.gearEffectsList = Array.isArray(d.gearEffectsList) ? d.gearEffectsList.slice(0, 200).map(ge =>
        (ge && typeof ge === 'object')
            ? { name: sanitizeStr(ge.name || ''), effect: sanitizeStr(ge.effect || ''), notes: sanitizeStr(ge.notes || ''), toggled: ge.toggled !== false }
            : { name: '', effect: '', notes: '', toggled: true }
    ).filter(ge => ge.name && ge.effect) : [];
    clean.perks = Array.isArray(d.perks) ? d.perks.map(arr =>
        Array.isArray(arr) ? arr.map(v => sanitizeStr(v || '')) : ['', '']
    ) : [];
    clean.extraPerks = Array.isArray(d.extraPerks) ? d.extraPerks.map(arr =>
        Array.isArray(arr) ? arr.map(v => sanitizeStr(v || '')) : ['', '']
    ).slice(0, 50) : [];
    clean.weapons = Array.isArray(d.weapons) ? d.weapons.map(arr =>
        Array.isArray(arr) ? arr.map(v => sanitizeStr(v || '')) : ['', '', '']
    ).slice(0, 20) : [];
    clean.armor = Array.isArray(d.armor) ? d.armor.map(arr => {
        const slot = ['LIGHT', 'MEDIUM', 'HEAVY', 'POWER ARMOR'].includes(arr?.[2]) ? arr[2] : 'LIGHT';
        return [
            sanitizeStr(arr?.[0] || ''), // name
            sanitizeStr(arr?.[1] || ''), // notes
            slot,                        // armor type
            sanitizeStr(arr?.[3] || ''), // DR / extra field
            sanitizeStr(arr?.[4] || ''), // tag notes
            sanitizeStr(arr?.[5] || ''), // 6th field
        ];
    }).slice(0, 20) : [];
    if (d.regionalStorage && typeof d.regionalStorage === 'object') {
        clean.regionalStorage = {
            'CW': {
                quests: Array.isArray(d.regionalStorage['CW']?.quests) ? d.regionalStorage['CW'].quests.map(v => !!v) : [],
                colls: Array.isArray(d.regionalStorage['CW']?.colls) ? d.regionalStorage['CW'].colls.map(v => !!v) : []
            },
            'MW': {
                quests: Array.isArray(d.regionalStorage['MW']?.quests) ? d.regionalStorage['MW'].quests.map(v => !!v) : [],
                colls: Array.isArray(d.regionalStorage['MW']?.colls) ? d.regionalStorage['MW'].colls.map(v => !!v) : []
            }
        };
    } else {
        clean.regionalStorage = { 'CW': { quests: [], colls: [] }, 'MW': { quests: [], colls: [] } };
    }
    // Skill points and character level
    clean.skillPoints = {};
    skills.forEach(s => {
        const v = parseInt(d.skillPoints?.[s]);
        clean.skillPoints[s] = (!isNaN(v) && v >= 0 && v <= 100) ? v : 0;
    });
    clean.skillBooksFound = {};
    if (d.skillBooksFound?.CW && typeof d.skillBooksFound.CW === 'object') {
        // New per-origin format (arrays of indices or legacy flat counts)
        clean.skillBooksFound.CW = {};
        clean.skillBooksFound.MW = {};
        skills.forEach(s => {
            const cw = d.skillBooksFound.CW[s];
            const mw = d.skillBooksFound.MW[s];
            if (Array.isArray(cw)) {
                clean.skillBooksFound.CW[s] = cw.filter(i => typeof i === 'number' && i >= 0);
            } else if (typeof cw === 'number' && cw >= 0) {
                clean.skillBooksFound.CW[s] = cw;
            } else {
                clean.skillBooksFound.CW[s] = 0;
            }
            if (Array.isArray(mw)) {
                clean.skillBooksFound.MW[s] = mw.filter(i => typeof i === 'number' && i >= 0);
            } else if (typeof mw === 'number' && mw >= 0) {
                clean.skillBooksFound.MW[s] = mw;
            } else {
                clean.skillBooksFound.MW[s] = 0;
            }
        });
    } else {
        // Old flat format — preserve for hydrate to migrate
        skills.forEach(s => {
            const v = parseInt(d.skillBooksFound?.[s]);
            clean.skillBooksFound[s] = (!isNaN(v) && v >= 0) ? v : 0;
        });
    }
    clean.charLevel = (typeof d.charLevel === 'number' && d.charLevel >= 1 && d.charLevel <= 60) ? Math.floor(d.charLevel) : 1;
    clean.skillHistory = Array.isArray(d.skillHistory) ? d.skillHistory.slice(0, 50).map(e => ({
        level: typeof e.level === 'number' ? e.level : 1,
        allocation: (e.allocation && typeof e.allocation === 'object') ? Object.fromEntries(skills.map(s => [s, typeof e.allocation[s] === 'number' ? e.allocation[s] : 0])) : {},
        gains: (e.gains && typeof e.gains === 'object') ? Object.fromEntries(skills.map(s => [s, typeof e.gains[s] === 'number' ? e.gains[s] : 0])) : {},
        tagged: Array.isArray(e.tagged) ? e.tagged.filter(s => skills.includes(s)) : [],
        pointsTotal: typeof e.pointsTotal === 'number' ? e.pointsTotal : 0
    })) : [];
    clean.perkWishlist = Array.isArray(d.perkWishlist) ? d.perkWishlist.map(name => sanitizeStr(name || '')).filter(Boolean) : [];
    clean.currentBuildName = sanitizeStr(d.currentBuildName || 'Current Build');
    clean.buildKarma = ['very-good','good','neutral','evil','very-evil'].includes(d.buildKarma) ? d.buildKarma : 'neutral';
    clean.conditionalToggles = (d.conditionalToggles && typeof d.conditionalToggles === 'object')
        ? Object.fromEntries(Object.entries(d.conditionalToggles).filter(([k,v]) => typeof k === 'string' && typeof v === 'boolean' && !isKarmaDrivenConditional(k)))
        : {};
    clean.humbledLevel = (typeof d.humbledLevel === 'number' && d.humbledLevel >= 0) ? Math.floor(d.humbledLevel) : 0;
    clean.humbledReductions = (d.humbledReductions && typeof d.humbledReductions === 'object')
        ? Object.fromEntries(Object.entries(d.humbledReductions).filter(([k,v]) => sKeys.includes(k) && typeof v === 'number'))
        : {};
    clean.hasBeenHumbled = !!d.hasBeenHumbled;
    clean.fourthTagSkill = (typeof d.fourthTagSkill === 'string' && skills.includes(d.fourthTagSkill)) ? d.fourthTagSkill : null;
    clean.startingTraits = Array.isArray(d.startingTraits)
        ? d.startingTraits.slice(0, 10).map(t => ({ name: sanitizeStr(t && t.name ? t.name : '') })).filter(t => t.name)
        : [];
    if (clean.hardercore) {
        const kept = [];
        let nonWw = 0;
        for (const t of clean.startingTraits) {
            const isWW = (t.name || '').trim().toLowerCase() === 'wild wasteland';
            if (!isWW) {
                if (nonWw >= 5) continue;
                nonWw++;
            }
            kept.push(t);
        }
        clean.startingTraits = kept;
    }
    clean.levelUpBonuses = Array.isArray(d.levelUpBonuses)
        ? d.levelUpBonuses.filter(v => ['hp','ap','cw'].includes(v))
        : [];
    clean.companions = Array.isArray(d.companions)
        ? d.companions.slice(0, 18).map(c => ({
            name: sanitizeStr(c && typeof c === 'object' ? c.name : ''),
            butchBonus: (c && (c.butchBonus === 'improved' || c.butchBonus === 'worsened')) ? c.butchBonus : null
        })).filter(c => COMPANIONS_DATA.some(x => x.name === c.name))
        : [];
    return clean;
}

/* ===== TAB CONTROLLER ===== */
const MORE_TABS = ['coll', 'uni', 'books', 'skilllog'];
let _activeTab = null;

function showTab(t) {
    const tabEl = document.getElementById('tab-' + t);
    if (!tabEl) return;
    const isFirstShow = _activeTab === null;
    _activeTab = t;
    document.querySelectorAll('.tab-content').forEach(c => c.style.display='none');
    document.querySelectorAll('.tab-nav button').forEach(b => b.classList.remove('active'));
    tabEl.style.display='block';
    const tabBtn = document.getElementById('tab-btn-' + t);
    if (tabBtn) tabBtn.classList.add('active');
    // Close mobile MORE sheet if a tab was chosen from it
    const moreSheet = document.getElementById('mobile-more-sheet');
    if (moreSheet) moreSheet.style.display = 'none';
    // Sync mobile bottom nav
    document.querySelectorAll('.mobile-nav-btn').forEach(b => {
        b.classList.toggle('mobile-nav-active', b.dataset.tab === t);
    });
    // Tabs without a bottom-nav button are represented by the MORE button
    if (MORE_TABS.includes(t)) {
        const moreBtn = document.getElementById('mobile-more-btn');
        if (moreBtn) moreBtn.classList.add('mobile-nav-active');
    }
    
    // Defer heavy renders to next frame for smooth tab switching
    if (t === 'perks') {
        requestAnimationFrame(() => renderAllPerks());
    } else if (t === 'skilllog') {
        requestAnimationFrame(() => renderSkillLog());
    } else if (t === 'prog') {
        requestAnimationFrame(() => renderImplants());
    } else if (t === 'books') {
        requestAnimationFrame(() => renderBooksTab());
    } else if (t === 'uni') {
        requestAnimationFrame(() => applyUniquesVisibility());
    }

    // On mobile the whole page scrolls: the header, identity/S.P.E.C.I.A.L.
    // panel and the active tab are stacked vertically. Bring the tab area into
    // view whenever a tab is chosen (including re-tapping the active tab to
    // return to its top) so the user is never left midway down a previous tab.
    // Skip the initial boot call so the page opens at the top as before.
    if (!isFirstShow && window.matchMedia('(max-width: 1024px)').matches) {
        const mainPanel = document.querySelector('.main-panel');
        if (mainPanel) {
            const top = Math.max(0, mainPanel.getBoundingClientRect().top + window.scrollY - 8);
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
        }
    }
    
    nsAudio.click();
}

/* ═══════════════════════════════════════════════════════════════════════
   UNIVERSAL SEARCH — one bar for perks, traits, items, tabs, tools, themes
   ═══════════════════════════════════════════════════════════════════════ */
const OMNI_TABS = [
    ['ov', '🧑 OVERVIEW — LIVE SHEET'], ['prog', '🧬 TRAITS & IMPLANTS'],
    ['perks', '⭐ ALL PERKS'], ['gear', '⚔️ LOADOUT'],
    ['quests', '📜 QUESTS'], ['coll', '💎 COLLECTIBLES'],
    ['uni', '🏆 UNIQUES'], ['books', '📚 BOOKS'], ['skilllog', '📊 SKILL LOG']
];
const OMNI_TOOLS = [
    ['📋 SHARE SHEET', 'share'], ['⚖ COMPARE BUILDS', 'compare'],
    ['💾 BUILD MANAGER', 'builds'], ['★ WISHLIST', 'wishlist'],
    ['👥 COMPANIONS', 'companions'], ['🎨 HUD THEME', 'theme-panel'],
    ['🧬 SPECIAL POP-OUT', 'special'], ['📓 NOTES POP-OUT', 'notes'],
    ['? KEYBOARD / HARDERCORE RULES', 'rules']
];
const OMNI_THEMES = ['cw', 'mw', 'bos', 'dos', 'enclave', 'house', 'legion', 'lookout',
    'ncr', 'nukacola', 'owb', 'pitt', 'shi', 'sierramadre', 'tlane', 'vault21', 'vaulttec', 'zeta'];

function showEntryInfoDialog(title, text) {
    if (!text) return;
    showAlertDialog({ title, message: '<div style="white-space:pre-wrap; line-height:1.6;">' + escHtml(text) + '</div>' });
}
function bookInfoText(name) {
    const books = (typeof SKILL_BOOKS_CW !== 'undefined' ? SKILL_BOOKS_CW : [])
        .concat(typeof SKILL_BOOKS_MW !== 'undefined' ? SKILL_BOOKS_MW : []);
    const n = String(name || '').toLowerCase();
    const title = books.find(b => (b.name || '').toLowerCase() === n);
    if (title) {
        return `${title.name} — ${title.skill}\nLOCATIONS (${title.copies.length}):\n` +
            title.copies.map((c, i) => `${i + 1}. ${c.location} — ${c.detail || ''}`).join('\n');
    }
    for (const b of books) {
        const c = (b.copies || []).find(x => (x.location || '').toLowerCase().includes(n));
        if (c) return `${b.name} — ${b.skill}\nLOCATION: ${c.location}\n${c.detail || ''}`;
    }
    return '';
}
function bobbleheadInfoText(key) {
    if (typeof BOBBLEHEADS_DATA === 'undefined') return '';
    const n = String(key || '').toLowerCase();
    const out = [];
    Object.entries(BOBBLEHEADS_DATA).forEach(([cat, list]) => {
        if (!Array.isArray(list)) return;
        list.forEach(b => {
            const name = b.name || b.skill || '';
            if (name.toLowerCase().includes(n) || (b.loc || '').toLowerCase().includes(n)) {
                out.push(`${cat.toUpperCase()} BOBBLEHEAD: ${name}\nLOCATION: ${b.loc || 'UNKNOWN'}`);
            }
        });
    });
    return out.join('\n\n');
}

const OMNI_ACTIONS = {
    screen: (id) => showTab(id),
    theme: (id) => setCustomTheme(id, true),
    archetype: (id) => applyArchetypeTheme(id),
    perk: (name) => {
        showTab('perks');
        const sb = document.getElementById('perk-search-bar');
        if (sb) { sb.value = name; searchPerks(); }
        ovPerkClick(encodeURIComponent(name));
    },
    trait: (name) => ovPerkClick(encodeURIComponent(name)),
    inttrait: (name) => ovPerkClick(encodeURIComponent(name)),
    reward: (name) => ovPerkClick(encodeURIComponent(name)),
    implant: (name) => {
        openImplantModal();
        const s = document.getElementById('implant-modal-search');
        if (s) { s.value = name; renderImplantModalGrid(name); }
    },
    companion: (name) => openCompanionZoom(name),
    book: (name) => {
        showTab('books');
        showEntryInfoDialog('📚 ' + name, bookInfoText(name));
    },
    bobblehead: (name) => {
        showTab('books');
        showEntryInfoDialog('🗿 ' + name, bobbleheadInfoText(name));
    },
    tool: (key) => {
        const map = {
            share: () => openShareSheet(), compare: () => openCompareModal(),
            builds: () => openBuildManager(), wishlist: () => openWishlist(),
            companions: () => openCompanionModal(), 'theme-panel': () => toggleThemePanel(),
            special: () => toggleCharPanel(true), notes: () => toggleNotesLog(true),
            rules: () => openHardercoreRulesModal()
        };
        if (map[key]) map[key]();
    }
};

function omniItems(query) {
    const q = (query || '').trim().toLowerCase();
    const items = [];
    const push = (label, hint, action, payload, value) => {
        if (!q || label.toLowerCase().includes(q) || String(value || '').toLowerCase().includes(q))
            items.push({ label, hint, action, payload, value: value || payload || label });
    };
    if (q.startsWith('theme ')) {
        const want = q.slice(6).trim();
        OMNI_THEMES.filter(t => t.includes(want)).forEach(t =>
            items.push({ label: `🎨 HUD THEME: ${t.toUpperCase()}`, hint: 'THEME',
                action: 'theme', payload: t, value: `theme ${t}` }));
        return items;
    }
    OMNI_TABS.forEach(([t, label]) => push(label, 'SCREEN', 'screen', t));
    OMNI_TOOLS.forEach(([label, key]) => push(label, 'TOOL', 'tool', key));
    if (!q) return items.slice(0, 14);
    PERKS_DATA.forEach(p => push('⭐ ' + p.name, 'PERK', 'perk', p.name));
    TRAITS_DATA.forEach(t => push('🧬 ' + t.name, 'TRAIT', 'trait', t.name));
    INTERNALIZED_TRAITS_DATA.forEach(t => { if (t.name) push('◈ ' + t.name, 'INT. TRAIT', 'inttrait', t.name); });
    REWARD_PERKS_DATA.forEach(p => { if (p.name) push('★ ' + p.name, 'REWARD', 'reward', p.name); });
    IMPLANTS_DATA.forEach(i => { if (i.name) push('💉 ' + i.name, 'IMPLANT', 'implant', i.name); });
    COMPANIONS_DATA.forEach(c => { if (c.name) push('👥 ' + c.name, 'COMPANION', 'companion', c.name); });
    const books = (typeof SKILL_BOOKS_CW !== 'undefined' ? SKILL_BOOKS_CW : [])
        .concat(typeof SKILL_BOOKS_MW !== 'undefined' ? SKILL_BOOKS_MW : []);
    books.forEach(b => {
        if (b.name) push('📚 ' + b.name, 'BOOK', 'book', b.name,
            b.name + ' ' + (b.copies || []).map(c => c.location).join(' '));
    });
    if (typeof BOBBLEHEADS_DATA !== 'undefined') {
        Object.values(BOBBLEHEADS_DATA).forEach(list => {
            if (!Array.isArray(list)) return;
            list.forEach(b => {
                const name = b.name || b.skill || '';
                if (name) push('🗿 ' + name + (b.loc ? ' — ' + b.loc : ''), 'BOBBLEHEAD', 'bobblehead', name, name + ' ' + (b.loc || ''));
            });
        });
    }
    ARCHETYPES_DATA.forEach(a => { if (a.name) push('◈ ' + a.name, 'ARCHETYPE', 'archetype', a.id, a.name); });
    OMNI_THEMES.forEach(t => push('🎨 HUD THEME: ' + t.toUpperCase(), 'THEME', 'theme', t));
    return items;
}

let _omniHits = [];

function openOmniSearch(prefill) {
    hidePredict();
    const m = document.getElementById('omni-search-modal');
    if (!m) return;
    m.style.display = 'flex';
    const inp = document.getElementById('omni-input');
    inp.value = prefill == null ? (document.getElementById('omni-search')?.value || '') : prefill;
    renderOmniResults();
    setTimeout(() => { inp.focus(); inp.select(); }, 0);
}
function closeOmniSearch() {
    const m = document.getElementById('omni-search-modal');
    if (m) m.style.display = 'none';
}
function renderOmniResults() {
    const box = document.getElementById('omni-results');
    if (!box) return;
    const q = document.getElementById('omni-input').value || '';
    _omniHits = omniItems(q).slice(0, 30);
    box.innerHTML = _omniHits.length
        ? _omniHits.map((x, i) =>
            `<button type="button" class="omni-item${i === 0 ? ' active' : ''}" data-idx="${i}">` +
            `<span>${escHtml(x.label)}</span><span class="omni-hint">${escHtml(x.hint)}</span></button>`).join('')
        : '<div class="omni-empty">NO MATCH FOUND</div>';
}
function moveOmniSelection(delta) {
    const items = Array.from(document.querySelectorAll('#omni-results .omni-item'));
    if (!items.length) return;
    const cur = items.findIndex(x => x.classList.contains('active'));
    items.forEach(x => x.classList.remove('active'));
    const next = items[(cur + delta + items.length) % items.length];
    next.classList.add('active');
    next.scrollIntoView({ block: 'nearest' });
}
function runOmniIndex(i) {
    const hit = _omniHits[i];
    if (!hit) return;
    closeOmniSearch();
    if (OMNI_ACTIONS[hit.action]) OMNI_ACTIONS[hit.action](hit.payload);
}
function runOmniCommand() {
    const sel = document.querySelector('#omni-results .omni-item.active') || document.querySelector('#omni-results .omni-item');
    if (sel) runOmniIndex(Number(sel.dataset.idx));
}
function runOmniLive() {
    const inp = document.getElementById('omni-search');
    if (!inp) return;
    if (_predictInput === inp && _predictHits.length) { commitPredict(_predictIdx); return; }
    const q = inp.value.trim();
    if (!q) { openOmniSearch(); return; }
    openOmniSearch(q);
}

/* Clicking a result opens its info or runs its action */
document.getElementById('omni-results')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.omni-item');
    if (btn) runOmniIndex(Number(btn.dataset.idx));
});
document.getElementById('omni-input')?.addEventListener('input', renderOmniResults);

/* `/` opens universal search; arrows + Enter navigate and run */
document.addEventListener('keydown', (e) => {
    const omni = document.getElementById('omni-search-modal');
    if (omni && omni.style.display === 'flex') {
        if (e.key === 'Escape') { e.preventDefault(); closeOmniSearch(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); moveOmniSelection(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); moveOmniSelection(-1); }
        else if (e.key === 'Enter' && e.target.id === 'omni-input') { e.preventDefault(); runOmniCommand(); }
        return;
    }
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
    if (typing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (document.querySelector('.confirm-dialog-overlay')) return;
    const hc = document.getElementById('vault-lockdown-overlay');
    if (hc && hc.style.display !== 'none') return;
    if (hasAnyModalOpen?.() || document.body.classList.contains('char-panel-open') || document.body.classList.contains('notes-drawer-open')) return;
    if (e.key === '/') { e.preventDefault(); openOmniSearch(); }
});

/* ═══════════════════════════════════════════════════════════════════════
   PREDICTIVE TEXT — live suggestions for every search bar in the planner
   ═══════════════════════════════════════════════════════════════════════ */
const _plain = s => String(s || '').replace(/<[^>]*>/g, '').trim();
const PREDICT_SOURCES = {
    'perk-search-bar': () => PERKS_DATA.map(x => ({ label: x.name, hint: 'PERK', action: 'perk', payload: x.name })),
    'my-traits-search': () => [
        ...TRAITS_DATA.map(x => ({ label: x.name, hint: 'TRAIT' })),
        ...INTERNALIZED_TRAITS_DATA.filter(x => x.name).map(x => ({ label: x.name, hint: 'INT. TRAIT' })),
        ...REWARD_PERKS_DATA.filter(x => x.name).map(x => ({ label: x.name, hint: 'REWARD' }))
    ],
    'trait-modal-search': () => TRAITS_DATA.map(x => ({ label: x.name, hint: 'TRAIT' })),
    'reward-perk-search': () => REWARD_PERKS_DATA.filter(x => x.name).map(x => ({ label: x.name, hint: 'REWARD' })),
    'internalized-search': () => INTERNALIZED_TRAITS_DATA.filter(x => x.name).map(x => ({ label: x.name, hint: 'INT. TRAIT' })),
    'implant-modal-search': () => IMPLANTS_DATA.filter(x => x.name).map(x => ({ label: x.name, hint: 'IMPLANT' })),
    'perk-picker-search': () => PERKS_DATA.map(x => ({ label: x.name, hint: 'PERK' })),
    'companion-search': () => COMPANIONS_DATA.filter(x => x.name).map(x => ({ label: x.name, hint: 'COMPANION', action: 'companion', payload: x.name })),
    'quest-search-bar': () => Object.values((typeof questsData !== 'undefined' && questsData[origin]) || {}).flat().map(x => ({ label: x, hint: 'QUEST' })),
    'uni-search-bar': () => Object.values(typeof uniqueWeaponData !== 'undefined' ? uniqueWeaponData : {}).flat().map(x => ({ label: _plain(x), hint: 'UNIQUE' })),
    'uni-armor-search-bar': () => Object.values(typeof uniqueArmorData !== 'undefined' ? uniqueArmorData : {}).flat().map(x => ({ label: _plain(x), hint: 'ARMOR' }))
};

let _predictMenu = null, _predictInput = null, _predictHits = [], _predictIdx = 0, _predictSkip = false;

function getPredictMenu() {
    if (_predictMenu && document.body.contains(_predictMenu)) return _predictMenu;
    const m = document.createElement('div');
    m.id = 'predict-menu';
    m.className = 'predict-menu';
    m.setAttribute('role', 'listbox');
    document.body.appendChild(m);
    m.addEventListener('mousedown', e => e.preventDefault());
    m.addEventListener('click', e => {
        const b = e.target.closest('.predict-item');
        if (b) commitPredict(Number(b.dataset.idx));
    });
    _predictMenu = m;
    return m;
}
function hidePredict() {
    if (_predictMenu) _predictMenu.style.display = 'none';
    _predictInput = null;
    _predictHits = [];
}
function showPredict(input) {
    const q = (input.value || '').trim().toLowerCase();
    if (!q) { hidePredict(); return; }
    let hits;
    if (input.id === 'omni-search') {
        hits = omniItems(q).slice(0, 8);
    } else {
        const src = PREDICT_SOURCES[input.id];
        if (!src) { hidePredict(); return; }
        try {
            hits = src().filter(x => String(x.label || '').toLowerCase().includes(q)).slice(0, 8);
        } catch (e) { hits = []; }
    }
    if (!hits.length) { hidePredict(); return; }
    _predictInput = input;
    _predictHits = hits;
    _predictIdx = 0;
    const menu = getPredictMenu();
    menu.innerHTML = hits.map((x, i) =>
        `<button type="button" class="predict-item${i === 0 ? ' active' : ''}" data-idx="${i}">` +
        `<span>${escHtml(x.label)}</span><span class="predict-hint">${escHtml(x.hint || '')}</span></button>`).join('');
    const r = input.getBoundingClientRect();
    menu.style.display = 'block';
    menu.style.width = Math.max(220, Math.min(Math.round(r.width), 460)) + 'px';
    menu.style.left = Math.max(4, Math.min(Math.round(r.left), window.innerWidth - menu.offsetWidth - 4)) + 'px';
    const below = r.bottom + window.scrollY + 4;
    const above = r.top + window.scrollY - Math.min(260, menu.offsetHeight) - 4;
    const openDown = below + Math.min(260, menu.offsetHeight) <= window.scrollY + window.innerHeight;
    menu.style.top = (openDown || above <= window.scrollY ? below : above) + 'px';
}
function movePredict(delta) {
    if (!_predictHits.length || !_predictMenu || _predictMenu.style.display !== 'block') return;
    _predictIdx = (_predictIdx + delta + _predictHits.length) % _predictHits.length;
    const items = Array.from(_predictMenu.querySelectorAll('.predict-item'));
    items.forEach((x, i) => x.classList.toggle('active', i === _predictIdx));
    items[_predictIdx]?.scrollIntoView({ block: 'nearest' });
}
function commitPredict(i) {
    const hit = _predictHits[i], input = _predictInput;
    if (!hit || !input) return;
    hidePredict();
    if (input.id === 'omni-search') {
        input.value = '';
        if (OMNI_ACTIONS[hit.action]) OMNI_ACTIONS[hit.action](hit.payload);
        return;
    }
    input.value = hit.value || hit.label;
    _predictSkip = true;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    _predictSkip = false;
    input.focus();
    if (hit.action && OMNI_ACTIONS[hit.action]) OMNI_ACTIONS[hit.action](hit.payload);
}

document.addEventListener('input', (e) => {
    const t = e.target;
    if (_predictSkip) return;
    if (t && t.tagName === 'INPUT' && (t.id === 'omni-search' || PREDICT_SOURCES[t.id])) showPredict(t);
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { hidePredict(); return; }
    const t = e.target;
    if (!t || t.tagName !== 'INPUT') return;
    if (t.id === 'omni-input') return;
    if (t.id !== 'omni-search' && !PREDICT_SOURCES[t.id]) return;
    if (_predictInput !== t || !_predictMenu || _predictMenu.style.display !== 'block') return;
    if (e.key === 'ArrowDown') { e.preventDefault(); movePredict(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); movePredict(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); commitPredict(_predictIdx); }
});
document.addEventListener('mousedown', (e) => {
    if (_predictMenu && _predictMenu.style.display === 'block' &&
        !e.target.closest('#predict-menu') && e.target !== _predictInput) hidePredict();
});
window.addEventListener('scroll', () => {
    if (_predictMenu && _predictMenu.style.display === 'block') hidePredict();
}, true);

/* Mobile MORE sheet — exposes tabs that don't fit in the bottom nav */
function toggleMobileMore() {
    const sheet = document.getElementById('mobile-more-sheet');
    if (!sheet) return;
    sheet.style.display = sheet.style.display === 'none' ? 'flex' : 'none';
}

/* Build Summary Drawer (Tablet/Laptop) */
function toggleBuildSummaryDrawer() {
    const drawer = document.getElementById('build-summary-drawer');
    if (!drawer) return;
    const isOpen = drawer.classList.toggle('drawer-open');
    const btn = document.getElementById('drawer-toggle-btn');
    if (btn) btn.textContent = isOpen ? '◀ HIDE SUMMARY' : '▶ BUILD SUMMARY';
    if (isOpen) updateBuildSummaryDrawer();
}

function updateBuildSummaryDrawer() {
    const el = document.getElementById('drawer-summary-content');
    if (!el) return;
    // Show key stats in the drawer
    const specHtml = sKeys.map(k => `<div class="drawer-stat"><span class="drawer-stat-key">${k}</span><span class="drawer-stat-val">${modifiedSpecial(k)}</span></div>`).join('');
    const traitNames = startingTraits.map(t=>t.name).join(', ') || '—';
    const tagSkills = Array.from(getTaggedSkills()).join(', ') || '—';
    el.innerHTML = `
        <div class="drawer-section-label">S.P.E.C.I.A.L.</div>
        <div class="drawer-spec-grid">${specHtml}</div>
        <div class="drawer-section-label">TAGS</div>
        <div class="drawer-value">${tagSkills}</div>
        <div class="drawer-section-label">TRAITS</div>
        <div class="drawer-value">${traitNames}</div>
        <div class="drawer-section-label">LEVEL</div>
        <div class="drawer-value">${charLevel}</div>
    `;
}

function toggleSkillBook(skill, index) {
    const arr = skillBooksFound[origin][skill];
    if (!arr) return;
    const pos = arr.indexOf(index);
    if (pos >= 0) {
        arr.splice(pos, 1);
    } else {
        arr.push(index);
    }
    renderBooksTab();
    updateAll();
    triggerAutosave();
}

const BOOK_EMOJIS = {
    BARTER: '💰', 'BIG GUNS': '💥', 'ENERGY WEAPONS': '⚡',
    EXPLOSIVES: '💣', GUNS: '🔫', LOCKPICK: '🔓',
    MEDICINE: '💊', 'MELEE WEAPONS': '⚔️', REPAIR: '🔧',
    SCIENCE: '🔬', SNEAK: '🥷', SPEECH: '💬',
    SURVIVAL: '🏕️', UNARMED: '👊'
};

function renderBooksTab() {
    const el = document.getElementById('tab-books');
    if (!el) return;
    const books = getSkillBooksForOrigin();
    const ideologue = hasIdeologue();
    const ptsEach = ideologue ? 3 : 2;
    const totalFound = skills.reduce((acc, s) => acc + (skillBooksFound[origin]?.[s]?.length || 0), 0);
    const totalMax = books.reduce((acc, b) => acc + b.count, 0);
    if (!books.length) {
        el.innerHTML = `<div class="books-empty">No skill book data available for this wasteland yet.</div>`;
        return;
    }
    // Preserve collapse state before re-render
    const collapseState = {};
    books.forEach(b => {
        const safe = b.skill.replace(/[\s&]+/g, '-').toLowerCase();
        const grid = document.querySelector(`.grid-tidy[data-category="book-${safe}"]`);
        if (grid) collapseState[safe] = grid.style.display === 'none';
    });
    el.innerHTML = `
    <div class="books-header">
        <div class="books-title">📚 SKILL BOOKS — ${origin === 'CW' ? 'CAPITAL WASTELAND' : 'MOJAVE WASTELAND'}</div>
        <div class="books-sub">EACH BOOK FOUND GRANTS <b>+2 PTS</b> TO ITS SKILL &nbsp;|&nbsp; <b>+3 PTS</b> WITH THE <b>IDEOLOGUE</b> TRAIT${ideologue ? ' <span class="books-ideologue-active">✦ IDEOLOGUE ACTIVE — +3 PER BOOK</span>' : ''}</div>
        <div class="books-count">${totalFound} / ${totalMax} BOOKS FOUND</div>
        <button class="uni-toggle-all-btn" onclick="toggleAllInContainer('books-checklist',this)">▼ COLLAPSE ALL</button>
    </div>
    <div class="books-checklist" id="books-checklist">
    ${books.map(b => {
        const arr = skillBooksFound[origin]?.[b.skill] || [];
        const safe = b.skill.replace(/[\s&]+/g, '-').toLowerCase();
        const total = b.copies.length;
        const foundCount = arr.length;
        return `<div class="book-section">
            <div class="header-row" id="h-book-${safe}" onclick="toggleCollapse('book-${safe}')">
                <h2>${BOOK_EMOJIS[b.skill] || '📖'} ${b.name} <span class="book-section-skill-inline">— ${b.skill}</span></h2>
                <span class="cat-pct" id="pct-book-${safe}">${foundCount} / ${total}</span>
            </div>
            <div class="grid-tidy" data-category="book-${safe}">
            ${b.copies.map((c, i) => {
                const found = arr.includes(i);
                return `<div class="book-copy-item ${found ? 'book-copy-found' : ''}" onclick="toggleSkillBook('${b.skill}',${i})">
                    <span class="tag-marker">${found ? '[X]' : '[ ]'}</span>
                    <span class="book-copy-location">${c.location}</span>
                    <span class="book-copy-detail">${c.detail}</span>
                </div>`;
            }).join('')}
            </div>
        </div>`;
    }).join('')}
    </div>`;
    // Restore collapse state
    Object.keys(collapseState).forEach(safe => {
        if (!collapseState[safe]) return;
        const grid = document.querySelector(`.grid-tidy[data-category="book-${safe}"]`);
        if (grid) grid.style.display = 'none';
    });
    // Update completion state for each book section
    books.forEach(b => {
        calcCatBook(b.skill);
    });
}


/* ===== MODE & ORIGIN TOGGLES ===== */
function setMode(m, skipSave=false) {
    const prevPerks = Array.from(document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)')).map(r => [
        r.querySelector('.prog-name-input')?.value || '',
        r.querySelector('.prog-notes-input')?.value || ''
    ]);
    mode = m;
    const addBtn = document.querySelector('.cs-start-trait-btn');
    if (addBtn) addBtn.style.opacity = '';
    renderStartingTraitsList();
    renderProgression();
    if (!skipSave && prevPerks.some(p => p[0])) {
        const newRows = document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)');
        prevPerks.forEach((v, i) => {
            if (newRows[i] && v[0]) {
                tryHydratePerkRow(newRows[i], v[0]);
                const ni = newRows[i].querySelector('.prog-notes-input'); if(ni) ni.value = v[1] || '';
            }
        });
    }
    updateAll();
    if(!skipSave) triggerAutosave();
}

function setOrigin(o, skipSave=false) {
    if (!skipSave) clearArchetypeTheme();
    if (!skipSave) {
        regionalStorage[origin].quests = Array.from(document.querySelectorAll('#quest-list-container input')).map(i => i.checked);
        regionalStorage[origin].colls = Array.from(document.querySelectorAll('#coll-list input')).map(i => i.checked);
    }
    origin = o;
    document.body.className = (o === 'MW') ? 'theme-mw' : 'theme-cw';
    if (!skipSave) {
        if (o === 'MW') nsAudio.mojaveJingle();
        else            nsAudio.cwMotif();
    }
    updateTransitBtn();
    if (_activeCustomTheme) document.body.classList.add('theme-' + _activeCustomTheme);
    if (_activeArchetypeTheme) document.body.classList.add('theme-arch-' + _activeArchetypeTheme);
    syncHardercoreLockdownClass();
    document.getElementById('btn-cw').classList.toggle('active', o==='CW');
    document.getElementById('btn-mw').classList.toggle('active', o==='MW');
    renderQuests();
    renderCollectibles();
    renderBooksTab();
    const qC = document.querySelectorAll('#quest-list-container input');
    regionalStorage[origin].quests.forEach((c, i) => { if(qC[i]) { qC[i].checked = c; updateUniqueMarker(qC[i]); } });
    const cC = document.querySelectorAll('#coll-list input');
    regionalStorage[origin].colls.forEach((c, i) => { if(cC[i]) { cC[i].checked = c; updateUniqueMarker(cC[i]); } });
    document.querySelectorAll('.header-row').forEach(h => {
        const id = h.id.replace('h-', '');
        calcCat(id);
    });
    updateAll();
    if(!skipSave) triggerAutosave();
}

/* ===== COLLAPSE LOGIC ===== */
function toggleCollapse(id) {
    const grid = document.querySelector(`.grid-tidy[data-category="${id}"]`);
    if (!grid) return;
    const showDisplay = id.startsWith('book-') ? 'flex' : 'grid';
    grid.style.display = (grid.style.display === 'none') ? showDisplay : 'none';
}

function toggleAllInContainer(cId,btn){
    const gs=document.querySelectorAll('#'+cId+' .grid-tidy');
    if(!gs.length)return;
    const vis=Array.from(gs).some(g=>g.style.display!=='none');
    gs.forEach(g=>{
        const showDisplay = g.dataset.category?.startsWith('book-') ? 'flex' : 'grid';
        g.style.display=vis?'none':showDisplay;
    });
    if(btn)btn.textContent=vis?'▶ EXPAND ALL':'▼ COLLAPSE ALL';
}

/* ===== SEARCH LOGIC ===== */
function searchItems(inputId, containerId) {
    const query = document.getElementById(inputId).value.toUpperCase();
    const items = document.querySelectorAll(`#${containerId} .grid-item`);
    items.forEach(item => {
        item.style.display = item.innerText.toUpperCase().includes(query) ? 'flex' : 'none';
    });
    document.querySelectorAll(`#${containerId} .grid-tidy`).forEach(grid => {
        const visibleCount = Array.from(grid.querySelectorAll('.grid-item')).filter(i => i.style.display !== 'none').length;
        const categoryId = grid.getAttribute('data-category');
        const header = document.getElementById(`h-${categoryId}`);
        if (query !== "" && visibleCount > 0) { grid.style.display = 'grid'; header.style.display = 'flex'; }
        else if (query !== "" && visibleCount === 0) { grid.style.display = 'none'; header.style.display = 'none'; }
        else { header.style.display = 'flex'; }
    });
}

function searchQuests() { searchItems('quest-search-bar', 'quest-list-container'); }

/* --- UNIQUES FILTER --- */
let uniFilter = 'ALL';

function setUniquesFilter(tag) {
    uniFilter = tag;
    document.querySelectorAll('#uni-filter-bar .uni-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tag === tag);
    });
    applyUniquesVisibility();
}

function applyUniquesVisibility() {
    const wpnQuery = (document.getElementById('uni-search-bar').value || '').toUpperCase();
    const armQuery = (document.getElementById('uni-armor-search-bar').value || '').toUpperCase();
    const containers = ['unique-weapon-checklist', 'unique-armor-checklist'];
    containers.forEach(containerId => {
        const items = document.querySelectorAll(`#${containerId} .grid-item`);
        const isArmor = containerId === 'unique-armor-checklist';
        const query = isArmor ? armQuery : wpnQuery;
        items.forEach(item => {
            const text = item.innerText.toUpperCase();
            const hasTag = uniFilter === 'ALL' || text.includes(`[${uniFilter}]`);
            const matchesSearch = !query || text.includes(query);
            item.style.display = (hasTag && matchesSearch) ? 'flex' : 'none';
        });
        const activeFilter = uniFilter !== 'ALL';
        document.querySelectorAll(`#${containerId} .grid-tidy`).forEach(grid => {
            const visibleCount = Array.from(grid.querySelectorAll('.grid-item')).filter(i => i.style.display !== 'none').length;
            const categoryId = grid.getAttribute('data-category');
            const header = document.getElementById(`h-${categoryId}`);
            if (!activeFilter && query === '') {
                // No filter or search active - let collapse/expand state manage grids
                header.style.display = 'flex';
                return;
            }
            if (visibleCount > 0) { grid.style.display = 'grid'; header.style.display = 'flex'; }
            else { grid.style.display = 'none'; header.style.display = 'none'; }
        });
    });
}

function searchUniques() { applyUniquesVisibility(); }

/* ===== ALL PERKS TAB: SORT & RENDER ===== */
function getPerkLevel(perk) {
    const m = perk.req.match(/Level\s+(\d+)/i);
    return m ? parseInt(m[1]) : 0;
}

function getPerkSPECIAL(perk) {
    const order = ['STR','PER','END','CHA','INT','AGI','LCK'];
    const m = perk.req.match(/\b(STR|PER|END|CHR|INT|AGL|LCK)\b/);
    if (!m) return 99;
    const key = REQ_STAT_MAP[m[1].toUpperCase()];
    return key ? order.indexOf(key) : 99;
}

function setSort(s) {
    currentSort = s;
    document.querySelectorAll('.sort-btn').forEach(b => {
        if (b.id === 'force-main-perks') return;
        b.classList.remove('active');
    });
    document.getElementById('sort-'+s).classList.add('active');
    renderAllPerks();
}

function toggleEligibleFilter() {
    showEligibleOnly = !showEligibleOnly;
    document.getElementById('toggle-eligible').classList.toggle('active', showEligibleOnly);
    renderAllPerks();
}

let _perkSearchTimer = null;
function searchPerks() {
    clearTimeout(_perkSearchTimer);
    _perkSearchTimer = setTimeout(renderAllPerks, 150);
}

/* Debounced search wrappers for the modal pickers — grid rebuilds and eligibility
 * recomputation only run after typing settles (mirrors searchPerks' 150ms pattern). */
function debounceSearch(fn, ms) {
    let t = null;
    return function (...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), ms || 150);
    };
}
const searchTraits       = debounceSearch((v) => renderTraitGrid(v));
const searchPerkPicker   = debounceSearch(() => renderPerkPickerGrid());
const searchRewardPerks  = debounceSearch((v) => renderRewardPerkGrid(v));
const searchInternalized = debounceSearch((v) => renderInternalizedGrid(v));
const searchImplants     = debounceSearch((v) => renderImplantModalGrid(v));
const searchCompanions   = debounceSearch(() => renderCompanionModal());

function clearSearch(inputId, fn) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.value = '';
    if (typeof fn === 'function') fn('');
    el.focus();
}

function filterChosenTraits() {
    const q = (document.getElementById('my-traits-search')?.value || '').toUpperCase().trim();
    ['starting-traits-list', 'level-up-traits-list', 'reward-perks-list', 'internalized-traits-list'].forEach(id => {
        const box = document.getElementById(id);
        if (!box) return;
        Array.from(box.children).forEach(el => {
            el.style.display = (!q || (el.textContent || '').toUpperCase().includes(q)) ? '' : 'none';
        });
    });
}

function renderAllPerks() {
    beginBonusCache();
    try {
        const query = (document.getElementById('perk-search-bar')?.value || '').toUpperCase().trim();
        let perks = PERKS_DATA.filter(p =>
            !query || p.name.toUpperCase().includes(query) || p.req.toUpperCase().includes(query) || p.desc.toUpperCase().includes(query)
        );

        if (showEligibleOnly && !_forceEnable) perks = perks.filter(p => meetsRequirements(p));

        if (currentSort === 'az') {
            perks = [...perks].sort((a, b) => a.name.localeCompare(b.name));
        } else if (currentSort === 'lvl') {
            perks = [...perks].sort((a, b) => getPerkLevel(a) - getPerkLevel(b) || a.name.localeCompare(b.name));
        } else if (currentSort === 'spec') {
            perks = [...perks].sort((a, b) => getPerkSPECIAL(a) - getPerkSPECIAL(b) || a.name.localeCompare(b.name));
        }

        const container = document.getElementById('all-perks-list');
        container.innerHTML = '';
        if (perks.length === 0) {
            container.innerHTML = '<div style="opacity:0.5; padding:20px; text-align:center;">NO PERKS MATCH QUERY</div>';
            return;
        }

        if (currentSort === 'spec') {
            const groups = {};
            const specNames = ['STR — STRENGTH','PER — PERCEPTION','END — ENDURANCE','CHA — CHARISMA','INT — INTELLIGENCE','AGI — AGILITY','LCK — LUCK','NO SPECIAL REQ.'];
            perks.forEach(p => {
                const idx = getPerkSPECIAL(p);
                const key = idx >= 7 ? 7 : idx;
                if (!groups[key]) groups[key] = [];
                groups[key].push(p);
            });
            Object.keys(groups).sort((a,b)=>a-b).forEach(k => {
                const label = specNames[parseInt(k)] || 'OTHER';
                container.insertAdjacentHTML('beforeend', `<div style="background:var(--pip-color);color:black;font-weight:bold;padding:4px 8px;font-size:0.75rem;margin-bottom:5px;margin-top:10px;">${label}</div>`);
                groups[k].forEach(p => container.insertAdjacentHTML('beforeend', buildPerkCard(p)));
            });
        } else {
            perks.forEach(p => container.insertAdjacentHTML('beforeend', buildPerkCard(p)));
        }
    } finally { endBonusCache(); }
}

function buildPerkCard(p) {
    const eligible = _forceEnable || meetsRequirements(p);
    const forced = _forceEnable && !meetsRequirements(p);
    const isIT = p.name.trim().toUpperCase() === 'INTENSE TRAINING';
    const multiRank = p.ranks > 1;
    const rankBadgeClass = multiRank ? 'perk-rank-badge multi' : 'perk-rank-badge';
    const rankLabel = multiRank ? `★ ${p.ranks} RANKS` : `1 RANK`;
    const addBtnLabel = isIT ? '+ ADD TO BUILD (PICK SPECIAL)' : '+ ADD TO BUILD';
    const escapedName = p.name.replace(/'/g, "\\'");
    const escapedReq = p.req.replace(/'/g, "\\'");
    const cardClass = eligible ? 'perk-card' : 'perk-card perk-ineligible';

    // Show what's missing
    const missingLines = [];
    if (!eligible) {
        const lvlM = p.req.match(/Level\s+(\d+)/i);
        if (lvlM && charLevel < parseInt(lvlM[1])) missingLines.push(`LVL ${lvlM[1]} REQUIRED (HAVE ${charLevel})`);
        for (const chunk of p.req.split(',').map(s=>s.trim())) {
            if (/^Level\s/i.test(chunk)) continue;
            const anyMet = chunk.split(/\s+or\s+/i).some(part => parsePartMet(part));
            if (!anyMet) missingLines.push(chunk);
        }
    }

    const isWishlisted = isPerkWishlisted(p.name);
    const wishlistClass = isWishlisted ? 'wishlisted' : '';
    const wishlistTitle = isWishlisted ? 'Remove from wishlist' : 'Add to wishlist';
    const wishlistLabel = isWishlisted ? '★ WISHLISTED' : '★ WISHLIST';

    return `<div class="${cardClass}">
        <div class="perk-card-header">
            <h3>${p.name}</h3>
            <span class="${rankBadgeClass}">${rankLabel}</span>
            ${forced ? '<span class="perk-eligible-badge pperk-forced-tag">⚡ FORCED</span>' : (eligible ? '<span class="perk-eligible-badge">✓ ELIGIBLE</span>' : '')}
        </div>
        <div class="perk-req">REQ: ${p.req}</div>
        ${!forced && !eligible && missingLines.length ? `<div class="perk-missing">${missingLines.map(l=>`<span>${l}</span>`).join('')}</div>` : ''}
        <div class="perk-desc">${p.desc}</div>
        <div class="perk-card-actions">
            <button class="action-btn" onclick="addPerkToBuild('${escapedName}','${escapedReq}',${isIT})">${addBtnLabel}</button>
            <button class="action-btn perk-zoom-action" title="EXPAND DESCRIPTION" onclick="openPerkZoom('${escapedName}','${p.req.replace(/'/g,"\\'")}','${p.desc.replace(/'/g,"\\'")}')">⊕ ZOOM</button>
            <button class="action-btn perk-wishlist-action ${wishlistClass}" onclick="togglePerkWishlist('${escapedName}')" title="${wishlistTitle}">${wishlistLabel}</button>
        </div>
    </div>`;
}

function addPerkToBuild(name, req, isIT) {
    if (isIT) { openITModal(name, req); return; }
    const _pd = PERKS_DATA.find(p=>p.name.toUpperCase()===name.toUpperCase());
    if (_pd && !_forceEnable && !meetsRequirements(_pd)) { showPerkBlockedToast(name, 'REQUIREMENTS NOT MET'); return; }
    const _mr = _pd ? _pd.ranks : 1;
    const _tk = Array.from(document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row), #extra-perk-list .prog-row'))
        .filter(r=>{const v=(r.querySelector('.prog-name-input')?.value||'').trim().toUpperCase();return v===name.toUpperCase()||v.startsWith(name.toUpperCase());}).length;
    if (_tk>=_mr){showPerkBlockedToast(name,'MAX RANKS ('+_mr+'/'+_mr+')');return;}
    // Skip trait-slot-rows - only use real perk rows
    const rows = document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)');
    for (const row of rows) {
        const nameInput = row.querySelector('.prog-name-input');
        if (nameInput && !nameInput.value.trim()) {
            selectPerkInRow(row, name);
            showPerkToast(name);
            return;
        }
    }
    addExtraPerk();
    const extras = document.querySelectorAll('#extra-perk-list .prog-row');
    const last = extras[extras.length - 1];
    if (last) selectPerkInRow(last, name);
    showPerkToast(name);
}

function _getPerkToast() {
    let toast = document.getElementById('perk-added-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'perk-added-toast';
        toast.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;background:var(--pip-bg-2);border:1px solid var(--pip-color);color:var(--pip-color);padding:10px 18px;font-size:0.7rem;font-family:var(--font-main);letter-spacing:1px;box-shadow:0 0 20px rgba(var(--pip-rgb),0.2);transition:opacity 0.4s;opacity:0;pointer-events:none;text-transform:uppercase;';
        document.body.appendChild(toast);
    }
    return toast;
}

function showPerkToastMsg(message) {
    const toast = _getPerkToast();
    toast.style.color = '';
    toast.style.borderColor = '';
    toast.textContent = '✓ ' + message;
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, 2200);
}

function showPerkToast(name) {
    showPerkToastMsg('PERK ADDED: ' + name);
}

function showPerkBlockedToast(name, reason) {
    const toast = _getPerkToast();
    toast.style.color = '#ff6060';
    toast.style.borderColor = 'rgba(255,80,60,0.7)';
    toast.textContent = '✕ ' + reason + ': ' + name;
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => { toast.style.color = ''; toast.style.borderColor = ''; }, 450);
    }, 2800);
}

/* ===== LEVEL UP MODAL ===== */
function openLevelUpModal() {
    const tagged = getTaggedSkills();
    if (tagged.size < 3) {
        // Flash the tag section to guide user
        const tagArea = document.getElementById('tag-area');
        tagArea.style.outline = '2px solid var(--danger-red)';
        setTimeout(() => tagArea.style.outline = '', 1500);
        document.getElementById('lvlup-not-ready').style.display = 'block';
        return;
    }
    if (getSpecialRemaining() > 0) {
        // Flash the SPECIAL section to guide user
        const spArea = document.getElementById('collapsible-special');
        if (spArea) {
            spArea.style.outline = '2px solid var(--danger-red)';
            setTimeout(() => spArea.style.outline = '', 1500);
        }
        const nb = document.getElementById('lvlup-not-ready');
        if (nb) nb.textContent = '⚠ ALLOCATE ALL S.P.E.C.I.A.L. POINTS BEFORE LEVELING UP';
        nb.style.display = 'block';
        return;
    }
    document.getElementById('lvlup-not-ready').style.display = 'none';
    document.getElementById('lvlup-not-ready').textContent = '⚠ SELECT 3 TAGS TO UNLOCK';
    _lvlupSession = {};
    _lvlupAttributeChoice = null; // Reset attribute choice
    skills.forEach(s => { _lvlupSession[s] = 0; });
    _lvlupPointsLeft = pointsPerLevel(charLevel + 1);
    renderLevelUpGrid();
    // Reset attribute button selection
    document.querySelectorAll('.lvlup-attr-btn').forEach(btn => btn.classList.remove('selected'));
    document.getElementById('lvlup-modal').classList.add('active');
}

function closeLevelUpModal() {
    document.getElementById('lvlup-modal').classList.remove('active');
}

function selectLevelUpAttribute(attr) {
    _lvlupAttributeChoice = attr;
    // Update button selection visuals
    document.querySelectorAll('.lvlup-attr-btn').forEach(btn => {
        btn.classList.toggle('selected', btn.dataset.attr === attr);
    });
}

/* ===== LEVEL ROLLBACK MODAL ===== */
function openLevelRollbackModal() {
    if (charLevel <= 1) return; // Can't rollback from level 1
    const modal = document.getElementById('rollback-modal');
    const currentLevelEl = document.getElementById('rollback-current-level');
    const inputEl = document.getElementById('rollback-level-input');
    if (currentLevelEl) currentLevelEl.textContent = charLevel;
    if (inputEl) {
        inputEl.max = charLevel - 1;
        inputEl.value = Math.max(1, charLevel - 1);
    }
    if (modal) modal.style.display = 'flex';
}

function closeLevelRollbackModal() {
    const modal = document.getElementById('rollback-modal');
    if (modal) modal.style.display = 'none';
}

function confirmLevelRollback() {
    const inputEl = document.getElementById('rollback-level-input');
    const targetLevel = parseInt(inputEl.value);
    
    if (isNaN(targetLevel) || targetLevel < 1 || targetLevel >= charLevel) {
        showAlertDialog({ title: 'INVALID LEVEL', message: 'Invalid level selected. Choose a level below your current level to roll back to.' });
        return;
    }
    
    // Remove perks gained after target level
    const allProgRows = document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)');
    allProgRows.forEach(row => {
        const lvlTag = row.querySelector('.lvl-tag');
        if (lvlTag) {
            const rowLevel = parseInt(lvlTag.textContent.match(/\d+/)?.[0] || '0');
            if (rowLevel > targetLevel) {
                // Clear the row — clearProgRow reverts any Intense Training SPECIAL gains
                clearProgRow(row.querySelector('.prog-clear-btn'));
            }
        }
    });
    
    // Remove skill points gained after target level
    const levelsToRemove = charLevel - targetLevel;
    for (let i = 0; i < levelsToRemove; i++) {
        if (skillHistory.length > 0) {
            const lastEntry = skillHistory[skillHistory.length - 1];
            // Subtract the gains from that level
            skills.forEach(s => {
                const gain = lastEntry.gains[s] || 0;
                skillPoints[s] = Math.max(0, (skillPoints[s] || 0) - gain);
            });
            skillHistory.pop();
        }
        // Also remove the level-up bonus choice
        if (levelUpBonuses.length > 0) {
            levelUpBonuses.pop();
        }
    }
    
    // Update character level
    charLevel = targetLevel;
    
    // Close modal and update
    closeLevelRollbackModal();
    updateAll();
    reCheckAllPerkRows();
    triggerAutosave();
    pushUndoState();
    
    // Show confirmation toast
    showPerkToastMsg(`ROLLED BACK TO LEVEL ${targetLevel}`);
}

function renderLevelUpGrid() {
    const tagged = getLevelUpTaggedSkills();
    const spent = Object.values(_lvlupSession).reduce((a,b)=>a+b,0);
    _lvlupPointsLeft = pointsPerLevel(charLevel + 1) - spent;

    document.getElementById('lvlup-level-from').textContent = charLevel;
    document.getElementById('lvlup-level-to').textContent = charLevel + 1;
    document.getElementById('lvlup-pts-left').textContent = _lvlupPointsLeft;
    document.getElementById('lvlup-pts-total').textContent = pointsPerLevel(charLevel + 1);

    const grid = document.getElementById('lvlup-skill-grid');
    grid.innerHTML = skills.map(s => {
        const isTagged = tagged.has(s);
        const cur = skillTotal(s);
        const pts = _lvlupSession[s] || 0;
        const gain = isTagged ? pts * 2 : pts; // tagged: x2 skill gain per point spent
        const nxt = Math.min(100, cur + gain);
        const canAdd = _lvlupPointsLeft > 0 && nxt < 100;
        const canSub = pts > 0;
        return `<div class="lvlup-row${isTagged ? ' lvlup-tagged' : ''}">
            <span class="lvlup-tag-star">${isTagged ? '★' : ' '}</span>
            <span class="lvlup-skill-name">${s}</span>
            <span class="lvlup-cur">${cur}</span>
            <div class="lvlup-ctrl">
                <button class="lvlup-adj" onclick="lvlupAdjust('${s}',-1)" ${canSub?'':'disabled'}>−</button>
                <span class="lvlup-delta${gain>0?' lvlup-active':''}">${gain>0?'+'+gain+(isTagged?'(×2)':''):'—'}</span>
                <button class="lvlup-adj" onclick="lvlupAdjust('${s}',1)" ${canAdd?'':'disabled'}>+</button>
            </div>
            <span class="lvlup-new${nxt!==cur?' lvlup-changed':''}">${nxt}</span>

        </div>`;
    }).join('');
}

function lvlupAdjust(skill, delta) {
    const isTagged = getLevelUpTaggedSkills().has(skill);
    const pts = _lvlupSession[skill] || 0; // points SPENT (not gained)
    if (delta > 0) {
        if (_lvlupPointsLeft <= 0) return;
        // Tagged: 1 pt spent = 2 gained; untagged: 1 pt = 1 gained
        const gainSoFar = isTagged ? pts * 2 : pts;
        const curTotal = skillTotal(skill) + gainSoFar;
        if (curTotal >= 100) return;
        _lvlupSession[skill] = pts + 1;
    } else {
        if (pts <= 0) return;
        _lvlupSession[skill] = pts - 1;
    }
    const spent = Object.values(_lvlupSession).reduce((a,b)=>a+b,0);
    _lvlupPointsLeft = pointsPerLevel(charLevel + 1) - spent;
    renderLevelUpGrid();
}

function confirmLevelUp() {
    // Validate attribute choice
    if (!_lvlupAttributeChoice) {
        showAlertDialog({ title: 'ATTR BOOST REQUIRED', message: 'Please select an attribute boost (Health, Action Points, or Carry Weight) before confirming this level up.' });
        return;
    }
    
    const tagged = getLevelUpTaggedSkills();
    const gains = {};
    const _bonusForLevelUp = getCachedBonuses();
    const traitBonuses = _bonusForLevelUp.trait ? _bonusForLevelUp.trait.skillDelta : {};
    const perkBonuses = _bonusForLevelUp.perk ? _bonusForLevelUp.perk.perkSkillDelta : {};
    const condBonuses = _bonusForLevelUp.cond ? _bonusForLevelUp.cond.skillDelta : {};
    const condParityBonus = _bonusForLevelUp.cond ? _bonusForLevelUp.cond.paritySkillDelta : {};
    const gearBonuses = getGearEffectsDelta().skillDelta;
    skills.forEach(s => {
        const pts = _lvlupSession[s] || 0;
        const gain = tagged.has(s) ? pts * 2 : pts; // tagged: 1 spent = 2 gained
        // Hard cap: total skill must never exceed 100.
        // Account for ALL external modifiers (trait/perk/conditional/gear/book) so
        // spent points are never silently discarded and rollback stays accurate.
        // Level-parity swings (Polar Personality) are display-only and are kept OUT
        // of the cap so the ledger is identical on both sides of the split.
        const condNet = (condBonuses[s] || 0) - (condParityBonus[s] || 0);
        const totalDelta = (traitBonuses[s] || 0) + (perkBonuses[s] || 0) + condNet + (gearBonuses[s] || 0) + bookBonus(s);
        const maxPts = 100 - skillBase(s) - totalDelta;
        const prev = skillPoints[s] || 0;
        const allowed = Math.max(0, maxPts);
        skillPoints[s] = Math.min(prev + gain, allowed);
        // Record the ACTUAL gain applied (post-cap) for the Skill Log / rollback
        gains[s] = Math.max(0, skillPoints[s] - prev);
    });
    // Record this level's allocation for the Skill Log
    skillHistory.push({
        level: charLevel + 1,
        allocation: Object.assign({}, _lvlupSession),
        gains: gains,
        tagged: Array.from(tagged),
        pointsTotal: pointsPerLevel(charLevel + 1)
    });
    
    // Store the attribute choice for this level
    levelUpBonuses[charLevel - 1] = _lvlupAttributeChoice; // charLevel is still at current level (will increment next)
    
    charLevel++;
    closeLevelUpModal();
    updateAll();
    reCheckAllPerkRows();
    triggerAutosave();
    // Check if new level grants a perk and prompt
    const newLvl = charLevel;
    const isPerkLevel = isPerkLevelForCharLevel(newLvl);
    if (isPerkLevel) {
        showPerkLevelUpPrompt(newLvl);
    }
    // Check if new level grants a trait slot (every 4 levels from 5: 5, 9, 13, 17...)
    const isTraitLevel = newLvl >= 5 && (newLvl - 1) % 4 === 0;
    if (isTraitLevel) {
        // Offset slightly so it fires after the perk prompt if same level
        setTimeout(() => showTraitLevelUpPrompt(newLvl), isPerkLevel ? 500 : 80);
    }
}

function showPerkLevelUpPrompt(lvl) {
    // Open the full perk picker modal
    setTimeout(() => openPerkPickerModal(lvl), 80);
}

/* ===== INTENSE TRAINING MODAL ===== */
function openITModal(name, req, sourceRow) {
    _itTargetRow = sourceRow || null;
    _itCancelled = true; // Assume cancelled until a stat is selected
    const grid = document.getElementById('it-picker-grid');
    grid.innerHTML = '';
    sKeys.forEach(k => {
        const val = special[k];
        const isMaxed = val >= 10;
        const cls = isMaxed ? 'special-pick-btn maxed' : 'special-pick-btn';
        const title = isMaxed ? `${k} IS ALREADY AT MAX (10)` : `ADD +1 TO ${k}`;
        grid.insertAdjacentHTML('beforeend',
            `<button class="${cls}" title="${title}" onclick="confirmIT('${name}','${req}','${k}')">
                <span>${k}</span>
                <span class="spk-val">${val}</span>
                <span style="font-size:0.6rem;">${isMaxed ? 'MAX' : '+1'}</span>
            </button>`
        );
    });
    document.getElementById('it-modal').classList.add('active');
}

function closeITModal() {
    document.getElementById('it-modal').classList.remove('active');
    // If cancelled (no stat selected), clear the row
    if (_itTargetRow && _itCancelled) {
        clearProgRow(_itTargetRow.querySelector('.prog-clear-btn'));
        _itTargetRow = null;
    }
    _itCancelled = false;
}

function confirmIT(name, req, statKey) {
    if (special[statKey] < 10) special[statKey] += 1;
    _itCancelled = false; // Clear cancellation flag - user made a selection
    closeITModal();
    const label = `${name} (+1 ${statKey})`;

    // If we know which row triggered IT, just update its label in-place — no new row
    if (_itTargetRow) {
        const ni = _itTargetRow.querySelector('.prog-name-input');
        if (ni) ni.value = label;
        const notes = _itTargetRow.querySelector('.prog-notes-input');
        if (notes && !notes.value) notes.value = req;
        _itTargetRow = null;
        updateAll();
        reCheckAllPerkRows();
        triggerAutosave();
        showPerkToast(label);
        return;
    }

    // Fallback: find first empty prog row
    const rows = document.querySelectorAll('#prog-list .prog-row');
    for (const row of rows) {
        const nameInput = row.querySelector('.prog-name-input');
        if (!nameInput.value.trim()) {
            selectPerkInRow(row, name);
            nameInput.value = label;
            const ni = row.querySelector('.prog-notes-input'); if(ni) ni.value = req;
            triggerAutosave();
            showPerkToast(label);
            return;
        }
    }
    addExtraPerk();
    const extras = document.querySelectorAll('#extra-perk-list .prog-row');
    const last = extras[extras.length - 1];
    if (last) {
        selectPerkInRow(last, name);
        last.querySelector('.prog-name-input').value = label;
        const ni = last.querySelector('.prog-notes-input'); if(ni) ni.value = req;
    }
    triggerAutosave();
    showPerkToast(label);
}

/* Close modal on overlay click */
document.addEventListener('click', function(e) {
    if (e.target === document.getElementById('it-modal')) closeITModal();
    if (e.target === document.getElementById('lvlup-modal')) closeLevelUpModal();
    if (e.target === document.getElementById('gear-effect-modal')) closeGearEffectModal();
});

/* ===== RENDER: QUESTS ===== */
function renderQuests() {
    const div = document.getElementById('quest-list-container'); div.innerHTML = '';
    for (const cat in questsData[origin]) {
        const safe = cat.replace(/[&\s]+/g, '-').toLowerCase().replace(/:/g, '');
        let h = `<div class="header-row" id="h-${safe}" onclick="toggleCollapse('${safe}')"><h2>${cat}</h2><span class="cat-pct" id="pct-${safe}">0%</span></div><div class="grid-tidy" data-category="${safe}">`;
        questsData[origin][cat].forEach(q => {
            h += `<div class="grid-item" onclick="this.querySelector('input').click()"><input type="checkbox" style="display:none;" onchange="calcCat('${safe}'); updateUniqueMarker(this); triggerAutosave();"><span class="tag-marker">[ ]</span><span>${q}</span></div>`;
        });
        div.insertAdjacentHTML('beforeend', h + `</div>`);
    }
}

/* ===== RENDER: UNIQUES ===== */
/* [uniqueArmorData — moved to data.js] */

function renderUniqueArmor() {
    const div = document.getElementById('unique-armor-checklist'); div.innerHTML = '';
    Object.keys(uniqueArmorData).forEach(cat => {
        const safe = "a-" + cat.replace(/[&\s\(\)]+/g, '-').toLowerCase().replace(/-+/g,'-').replace(/-$/,'');
        const isCommon = cat.startsWith('COMMON ');
        let h = `<div class="header-row" id="h-${safe}" onclick="toggleCollapse('${safe}')"><h2>${cat}</h2>${isCommon ? '<span class="cat-pct">REFERENCE</span>' : `<span class="cat-pct" id="pct-${safe}">0%</span>`}</div><div class="grid-tidy" data-category="${safe}">`;
        uniqueArmorData[cat].forEach(w => {
            const tmp = document.createElement('div'); tmp.innerHTML = w;
            const plainName = (tmp.querySelector('a') || tmp).textContent.trim();
            const safeN = plainName.replace(/'/g, "\\'");
            h += `<div class="grid-item" onclick="this.querySelector('input').click()">
                <input type="checkbox" class="u-armor-check" onchange="calcCat('${safe}'); updateUniqueMarker(this); triggerAutosave();" style="display:none;">
                <span class="tag-marker">[ ]</span>
                <span style="flex:1;">${w}</span>
                <button class="uni-add-btn" title="ADD TO LOADOUT" onclick="event.stopPropagation(); addUniqueArmorToLoadout('${safeN}')">+</button>
            </div>`;
        });
        div.insertAdjacentHTML('beforeend', h + `</div>`);
    });
}

function addUniqueArmorToLoadout(name) {
    addArmor();
    const cards = document.querySelectorAll('#armor-list .gear-card');
    const card = cards[cards.length - 1];
    if (card) {
        const ins = card.querySelectorAll('.gear-field-input');
        if(ins[0]) ins[0].value = name;
        const n = name.toUpperCase();
        const sel = card.querySelector('.gear-field-select');
        if (sel) {
            if (n.includes('POWER ARMOR') || n.includes('T-51') || n.includes('REMNANTS') || n.includes('TESLA ARMOR') || n.includes('ASHUR') || n.includes('PROTOTYPE MEDIC') || n.includes('LINDEN') || n.includes('SALT-UPON') || n.includes('TRIBAL POWER')) sel.value = 'POWER ARMOR';
            else if (n.includes('COMBAT') || n.includes('RANGER') || n.includes('RECON') || n.includes('LEATHER') || n.includes('METAL') || n.includes('ASSASSIN') || n.includes('STEALTH ARMOR') || n.includes('RIOT GEAR') || n.includes('SIERRA MADRE') || n.includes('GREAT KHAN')) sel.value = 'MEDIUM';
            else sel.value = 'LIGHT';
            updateArmorBadge(sel);
        }
        triggerAutosave();
    }
    _flashGearTabBtn();
}

function updateUniqueMarker(cb) {
    const marker = cb.parentElement.querySelector('.tag-marker');
    if (marker) marker.textContent = cb.checked ? '[X]' : '[ ]';
    renderBadges();
}

function searchUniqueArmor() { applyUniquesVisibility(); }

function renderUniques() {
    const div = document.getElementById('unique-weapon-checklist'); div.innerHTML = '';
    const categoryOrder = ["PISTOLS & REVOLVERS", "SMGS & RIFLES", "SHOTGUNS", "BIG GUNS", "ENERGY WEAPONS", "EXPLOSIVES", "MELEE WEAPONS", "UNARMED", "COMMON WEAPONS"];
    categoryOrder.forEach(cat => {
        if (uniqueWeaponData[cat]) {
            const safe = "u-" + cat.replace(/[&\s]+/g, '-').toLowerCase();
            const isCommon = cat.startsWith('COMMON ');
            let h = `<div class="header-row" id="h-${safe}" onclick="toggleCollapse('${safe}')"><h2>${cat}</h2>${isCommon ? '<span class="cat-pct">REFERENCE</span>' : `<span class="cat-pct" id="pct-${safe}">0%</span>`}</div><div class="grid-tidy" data-category="${safe}">`;
            uniqueWeaponData[cat].forEach(w => {
                // Extract plain text name from the anchor tag
                const tmp = document.createElement('div'); tmp.innerHTML = w;
                const plainName = (tmp.querySelector('a') || tmp).textContent.trim();
                const safeN = plainName.replace(/'/g, "\\'");
                h += `<div class="grid-item" onclick="this.querySelector('input').click()">
                    <input type="checkbox" class="u-wpn-check" onchange="calcCat('${safe}'); updateUniqueMarker(this); triggerAutosave();" style="display:none;">
                    <span class="tag-marker">[ ]</span>
                    <span style="flex:1;">${w}</span>
                    <button class="uni-add-btn" title="ADD TO LOADOUT" onclick="event.stopPropagation(); addUniqueToLoadout('${safeN}')">+</button>
                </div>`;
            });
            div.insertAdjacentHTML('beforeend', h + `</div>`);
        }
    });
}

function _flashGearTabBtn() {
    const btn = document.getElementById('tab-btn-gear');
    btn.style.boxShadow = '0 0 12px var(--pip-color)';
    btn.style.background = 'var(--pip-color)';
    btn.style.color = 'black';
    setTimeout(() => {
        if (!btn.classList.contains('active')) {
            btn.style.boxShadow = '';
            btn.style.background = '';
            btn.style.color = '';
        }
    }, 800);
}

function addUniqueToLoadout(name) {
    addWeapon();
    const cards = document.querySelectorAll('#weapon-list .gear-card');
    const card = cards[cards.length - 1];
    if (card) {
        const ins = card.querySelectorAll('.gear-field-input');
        if(ins[0]) ins[0].value = name;
        updateWeaponBadge(card);
        triggerAutosave();
    }
    // Flash the loadout tab button briefly to guide the user
    _flashGearTabBtn();
}

/* ===== RENDER: COLLECTIBLES ===== */
function renderCollectibles() {
    const div = document.getElementById('coll-list'); div.innerHTML = '';
    if(origin === 'CW') {
        const bd = BOBBLEHEADS_DATA;
        div.innerHTML = `
            <div class="header-row" id="h-special-bobble" onclick="toggleCollapse('special-bobble')"><h2>BOBBLEHEADS: S.P.E.C.I.A.L.</h2></div>
            <div class="grid-tidy" data-category="special-bobble">${bd.special.map(s=>`<div class="grid-item" onclick="this.querySelector('input').click()"><input type="checkbox" style="display:none;" onchange="updateUniqueMarker(this); triggerAutosave()"><span class="tag-marker">[ ]</span><span class="bobble-name">${s.name}</span><span class="bobble-loc"> — ${s.loc}</span></div>`).join('')}</div>
            <div class="header-row" id="h-skill-bobble" onclick="toggleCollapse('skill-bobble')"><h2>BOBBLEHEADS: SKILLS</h2></div>
            <div class="grid-tidy" data-category="skill-bobble">${bd.skills.map(s=>`<div class="grid-item" onclick="this.querySelector('input').click()"><input type="checkbox" style="display:none;" onchange="updateUniqueMarker(this); triggerAutosave()"><span class="tag-marker">[ ]</span><span class="bobble-name">${s.skill}</span><span class="bobble-loc"> — ${s.loc}</span></div>`).join('')}</div>`;
    } else {
        div.innerHTML = `
            <div class="header-row" id="h-snow-base" onclick="toggleCollapse('snow-base')"><h2>SNOWGLOBES: BASE GAME</h2></div>
            <div class="grid-tidy" data-category="snow-base">${["GOODSPRINGS","STRIP","HOOVER DAM","MT. CHARLESTON","NELLIS","MORMON FORT","TEST SITE"].map(s=>`<div class="grid-item" onclick="this.querySelector('input').click()"><input type="checkbox" style="display:none;" onchange="updateUniqueMarker(this); triggerAutosave()"><span class="tag-marker">[ ]</span><span>${s}</span></div>`).join('')}</div>
            <div class="header-row" id="h-snow-dlc" onclick="toggleCollapse('snow-dlc')"><h2>SNOWGLOBES: DLC</h2></div>
            <div class="grid-tidy" data-category="snow-dlc">${["SIERRA MADRE","ZION","BIG MT","THE DIVIDE"].map(s=>`<div class="grid-item" onclick="this.querySelector('input').click()"><input type="checkbox" style="display:none;" onchange="updateUniqueMarker(this); triggerAutosave()"><span class="tag-marker">[ ]</span><span>${s}</span></div>`).join('')}</div>`;
    }
}

/* ===== CATEGORY COMPLETION ===== */
function calcCat(id) {
    // Book sections use data-driven calcCatBook instead
    if (id.startsWith('book-')) return;
    // COMMON categories are reference lists, not collections: no completion percentage.
    if (id === 'u-common-weapons' || id === 'a-common-apparel') return;
    const g = document.querySelector(`.grid-tidy[data-category="${id}"]`);
    if(!g) return;
    const checks = Array.from(g.querySelectorAll('input[type="checkbox"]'));
    const pct = Math.round((checks.filter(c => c.checked).length / checks.length) * 100);
    const pctEl = document.getElementById(`pct-${id}`);
    if(pctEl) pctEl.innerText = pct === 100 ? "DONE" : pct + "%";
    document.getElementById(`h-${id}`).classList.toggle('completed', pct === 100);
    renderBadges();
}

/* === BOOK CATEGORY COMPLETION (data-driven, no DOM checkboxes) === */
function calcCatBook(skill) {
    const books = getSkillBooksForOrigin();
    const book = books.find(b => b.skill === skill);
    if (!book) return;
    const safe = skill.replace(/[\s&]+/g, '-').toLowerCase();
    const arr = skillBooksFound[origin]?.[skill] || [];
    const total = book.copies.length;
    const found = arr.length;
    const pct = total > 0 ? Math.round((found / total) * 100) : 0;
    const pctEl = document.getElementById('pct-book-' + safe);
    if (pctEl) pctEl.innerText = pct === 100 ? 'DONE' : found + ' / ' + total;
    const h = document.getElementById('h-book-' + safe);
    if (h) h.classList.toggle('completed', pct === 100);
    renderBadges();
}


/* === KARMA FACE === */
function updateKarmaFace(k){
    const el=document.getElementById('karma-face');if(!el)return;
    const F={'very-good':{top:'∘ ∘ ∘',g:'✦◠‿◠✦',s:'VERY GOOD',c:'#a0e8ff'},
             'good':{top:'',g:'◠‿◠',s:'GOOD',c:'#70d870'},
             'neutral':{top:'',g:'◉_◉',s:'NEUTRAL',c:'#c8c888'},
             'evil':{top:'',g:'◉益◉',s:'EVIL',c:'#ff8040'},
             'very-evil':{top:'',g:'☠‿☠',s:'VERY EVIL',c:'#ff3030'}};
    const f=F[k]||F['neutral'];
    el.innerHTML=(f.top?'<div class="kface-halo" style="color:'+f.c+'">'+f.top+'</div>':'')
        +'<div class="kface-glyph" style="color:'+f.c+';text-shadow:0 0 8px '+f.c+'88">'+f.g+'</div>'
        +'<div class="kface-sub" style="color:'+f.c+'">'+f.s+'</div>';
}

/* === TRANSIT BUTTON === */
function updateTransitBtn(){
    const b=document.getElementById('transit-btn');if(!b)return;
    b.innerHTML=origin==='CW'?'☢ VENTURE TO THE MOJAVE':'☢ RETURN TO THE CAPITAL';
    b.title=origin==='CW'?'WASTELAND TRANSIT — TO THE MOJAVE':'WASTELAND TRANSIT — TO THE CAPITAL';
}

/* === BADGE SYSTEM === */
function _catComplete(sel,safe){
    const g=document.querySelector(sel+' .grid-tidy[data-category="'+safe+'"]');
    if(!g)return false;
    const all=g.querySelectorAll('input[type="checkbox"]');
    return all.length>0&&Array.from(all).every(c=>c.checked);
}
function computeBadges(){
    const e=[];
    [{safe:'u-pistols-revolvers',l:'PISTOLS & REVOLVERS'},{safe:'u-smgs-rifles',l:'SMGS & RIFLES'},
     {safe:'u-shotguns',l:'SHOTGUNS'},{safe:'u-big-guns',l:'BIG GUNS'},{safe:'u-energy-weapons',l:'ENERGY WEAPONS'},
     {safe:'u-explosives',l:'EXPLOSIVES'},{safe:'u-melee-weapons',l:'MELEE WEAPONS'},{safe:'u-unarmed',l:'UNARMED'}]
    .forEach(w=>{if(_catComplete('#unique-weapon-checklist',w.safe))e.push({group:'ARSENAL',label:w.l,icon:'⚔'});});
    [{safe:'a-power-armor-fo3',l:'POWER ARMOR (FO3)'},{safe:'a-combat-armor-fo3',l:'COMBAT ARMOR (FO3)'},
     {safe:'a-outfits-clothing-fo3',l:'CLOTHING (FO3)'},{safe:'a-headgear-fo3',l:'HEADGEAR (FO3)'},
     {safe:'a-power-armor-fnv',l:'POWER ARMOR (FNV)'},{safe:'a-combat-armor-fnv',l:'COMBAT ARMOR (FNV)'},
     {safe:'a-outfits-clothing-fnv',l:'CLOTHING (FNV)'},{safe:'a-headgear-fnv',l:'HEADGEAR (FNV)'},
     {safe:'a-dlc-armor-fnv',l:'DLC ARMOR (FNV)'}]
    .forEach(a=>{if(_catComplete('#unique-armor-checklist',a.safe))e.push({group:'ARSENAL',label:a.l,icon:'⛑'});});
    if(origin==='CW'){
        if(_catComplete('#coll-list','special-bobble'))e.push({group:'COLLECTIBLES',label:'BOBBLEHEADS: S.P.E.C.I.A.L.',icon:'◆'});
        if(_catComplete('#coll-list','skill-bobble'))  e.push({group:'COLLECTIBLES',label:'BOBBLEHEADS: SKILLS',icon:'◆'});
    }else{
        if(_catComplete('#coll-list','snow-base'))e.push({group:'COLLECTIBLES',label:'SNOWGLOBES: BASE',icon:'❅'});
        if(_catComplete('#coll-list','snow-dlc')) e.push({group:'COLLECTIBLES',label:'SNOWGLOBES: DLC', icon:'❅'});
    }
    const _si=IMPLANTS_DATA.filter(i=>i.cat==='special');
    if(_si.length&&_si.every(i=>isImplantTaken(i.name)))e.push({group:'BODY MODS',label:'ALL SPECIAL IMPLANTS',icon:'⚕'});
    const _bi=IMPLANTS_DATA.filter(i=>i.cat==='body');
    if(_bi.length&&_bi.every(i=>isImplantTaken(i.name)))e.push({group:'BODY MODS',label:'ALL BODY IMPLANTS',icon:'⚕'});
    const _bmt=IMPLANTS_DATA.filter(i=>i.cat==='bigtmt');
    if(_bmt.length&&_bmt.every(i=>isImplantTaken(i.name)))e.push({group:'BODY MODS',label:'ALL BIG MT IMPLANTS',icon:'☆'});
    [{safe:'main-quest',l:'MAIN QUEST (FO3)'},{safe:'dlc-operation-anchorage',l:'OP. ANCHORAGE'},
     {safe:'dlc-the-pitt',l:'THE PITT'},{safe:'dlc-broken-steel',l:'BROKEN STEEL'},
     {safe:'dlc-point-lookout',l:'POINT LOOKOUT'},{safe:'dlc-mothership-zeta',l:'MOTHERSHIP ZETA'}]
    .forEach(b=>{if(_catComplete('#quest-list-container',b.safe))e.push({group:'CHRONICLE',label:b.l,icon:'☢'});});
    [{safe:'main-quest-(general)',l:"COURIER'S JOURNEY"},{safe:'main-quest-(ncr)',l:'FOR THE REPUBLIC'},
     {safe:'main-quest-(mr.-house)',l:"HOUSE'S GAMBIT"},{safe:'main-quest-(legion)',l:'AVE CAESAR'},
     {safe:'main-quest-(independent)',l:'NO GODS, NO MASTERS'},{safe:'dlc-dead-money',l:'DEAD MONEY'},
     {safe:'dlc-honest-hearts',l:'HONEST HEARTS'},{safe:'dlc-old-world-blues',l:'OLD WORLD BLUES'},
     {safe:'dlc-lonesome-road',l:'LONESOME ROAD'},{safe:'companion-quests',l:'ALL COMPANIONS'}]
    .forEach(b=>{if(_catComplete('#quest-list-container',b.safe))e.push({group:'CHRONICLE',label:b.l,icon:'◆'});});
    // ── LIBRARIAN: per-origin book collection completion ─────────────
    const allOrigins = ['CW', 'MW'];
    allOrigins.forEach(orig => {
        const books = orig === 'CW' ? (typeof SKILL_BOOKS_CW !== 'undefined' ? SKILL_BOOKS_CW : []) : (typeof SKILL_BOOKS_MW !== 'undefined' ? SKILL_BOOKS_MW : []);
        books.forEach(book => {
            if (book.count > 0) {
                const arr = skillBooksFound[orig]?.[book.skill] || [];
                if (arr.length >= book.count) {
                    e.push({ group: 'LIBRARIAN', label: `${book.name} (${orig})`, icon: '📚' });
                }
            }
        });
    });
    return e;
}
function renderBadges(){
    const el=document.getElementById('badge-panel');if(!el)return;
    const badges=computeBadges();
    if(!badges.length){el.innerHTML='<div class="badge-empty">— NO COMMENDATIONS YET —</div>';return;}
    const grps={};
    badges.forEach(b=>{if(!grps[b.group])grps[b.group]=[];grps[b.group].push(b);});
    let h='';
    for(const g in grps){
        h+=`<div class="badge-group-block" data-group="${g}">`;
        h+=`<div class="badge-group-label">${g}</div>`;
        grps[g].forEach(b=>{
            h+=`<div class="badge-card">`;
            h+=`<span class="badge-icon-wrap">${b.icon}</span>`;
            h+=`<span class="badge-label">${b.label}</span>`;
            h+=`<span class="badge-check">✓</span>`;
            h+=`</div>`;
        });
        h+='</div>';
    }
    el.innerHTML=h;
}

