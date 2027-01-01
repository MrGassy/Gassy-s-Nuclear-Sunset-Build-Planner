/* ===== TRAIT MODAL ===== */
function openTraitModal(slotId) {
    _traitSlotId = slotId;
    // If this isn't a level-up call, clear the level picker state
    if (slotId !== '__levelup__') {
        const lvlM = /^trait-slot-lvl-(\d+)$/.exec(slotId || '');
        _traitPickerLevel = lvlM ? parseInt(lvlM[1]) : null;
    }
    const titleEl = document.getElementById('trait-picker-title');
    if (titleEl) {
        if (_traitPickerLevel) {
            titleEl.textContent = `LEVEL ${_traitPickerLevel} — SELECT YOUR TRAIT`;
        } else if (slotId === '__starting__') {
            titleEl.textContent = 'ADD STARTING TRAIT';
        } else {
            titleEl.textContent = 'SELECT TRAIT';
        }
    }
    document.getElementById('trait-modal').style.display = 'flex';
    const srch = document.getElementById('trait-modal-search');
    if (srch) {
        srch.value = '';
        // Auto-focus for immediate typing
        setTimeout(() => srch.focus(), 50);
    }
    _traitPickerSort = 'az';
    const azBtn = document.getElementById('tpick-sort-az');
    const reqBtn = document.getElementById('tpick-sort-req');
    if (azBtn) { azBtn.classList.add('active'); }
    if (reqBtn) { reqBtn.classList.remove('active'); }
    syncForceButtons();
    renderTraitGrid('');
}

function closeTraitModal() {
    document.getElementById('trait-modal').style.display = 'none';
    const isLevelUp = !!_traitPickerLevel;
    if (isLevelUp) {
        // Show sticky banner reminder
        const banner = document.getElementById('trait-lvlup-banner');
        if (banner) {
            const lvl = _traitPickerLevel;
            banner.innerHTML = `<span style="font-size:0.75rem; letter-spacing:1px; color:#c8ffd4;">◈ LVL ${lvl}: TRAIT AVAILABLE!</span><button onclick="showTraitLevelUpPrompt(${lvl})" style="margin-left:12px; padding:3px 12px; font-size:0.65rem; background:#c8ffd4; color:black; border:none; cursor:pointer; letter-spacing:1px; font-weight:bold;">→ PICK TRAIT</button><button onclick="this.parentElement.style.display='none'" style="margin-left:6px; padding:3px 8px; font-size:0.65rem; background:none; border:1px solid #c8ffd4; color:#c8ffd4; cursor:pointer;">LATER</button>`;
            banner.style.display = 'flex';
        }
    }
    _traitSlotId = null;
    _traitPickerLevel = null;
}

function showTraitLevelUpPrompt(lvl) {
    _traitPickerLevel = lvl;
    // Find the correct slot id for this level
    const slotId = `trait-slot-lvl-${lvl}`;
    _traitSlotId = slotId;
    const titleEl = document.getElementById('trait-picker-title');
    if (titleEl) titleEl.textContent = `LEVEL ${lvl} — SELECT YOUR TRAIT`;
    const srch = document.getElementById('trait-modal-search');
    if (srch) srch.value = '';
    _traitPickerSort = 'az';
    const azBtn2 = document.getElementById('tpick-sort-az');
    const reqBtn2 = document.getElementById('tpick-sort-req');
    if (azBtn2) { azBtn2.classList.add('active'); }
    if (reqBtn2) { reqBtn2.classList.remove('active'); }
    syncForceButtons();
    renderTraitGrid('');
    document.getElementById('trait-modal').style.display = 'flex';
    // Hide the banner while modal is open
    const banner = document.getElementById('trait-lvlup-banner');
    if (banner) banner.style.display = 'none';
}

let _traitPickerLevel = null;
let _traitPickerList  = [];
let _traitPickerSort  = 'az';   // 'az' | 'req'

function renderTraitGrid(search) {
    beginBonusCache();
    try {
    const container = document.getElementById('trait-modal-grid');
    if (!container) return;
    const q = (search || '').toLowerCase();
    const chosen = getChosenTraitNames();
    const chosenUp = chosen.map(c => c.toUpperCase());

    // Exclude traits that are already taken — they can't be taken again
    let filtered = TRAITS_DATA.filter(t => {
        if (chosenUp.includes(t.name.toUpperCase())) return false;
        if (q) {
            // Use fuzzy search for better matching
            const nameMatch = fuzzyMatch(t.name, q);
            const descMatch = t.desc.toLowerCase().includes(q);
            if (!nameMatch && !descMatch) return false;
        }
        return true;
    });

    // Helper: count how many SPECIAL/skill tokens a trait req has (proxy for complexity)
    function reqWeight(t) {
        if (!t.req) return 0;
        const tokens = t.req.split(',').map(s => s.trim()).filter(Boolean);
        return tokens.length;
    }

    // Pre-compute eligibility once per trait — checkTraitEligible does DOM reads internally
    // (it calls getChosenTraitNames and effectiveSpecial), so caching avoids doing that
    // work O(n) times during sort, O(n) times for the count, and O(n) times for HTML build.
    const _traitReqLevel = (_traitPickerLevel || 1);
    const capMap = new Map(filtered.map(t => [t.name, hardercoreStartingTraitCapReason(t.name)]));
    const natMap = new Map(filtered.map(t => [t.name, checkTraitEligible(t, { chosen: chosenUp, level: _traitReqLevel })]));
    const eligMap = new Map(filtered.map(t => [t.name, !capMap.get(t.name) && (_forceEnable ? true : natMap.get(t.name))]));

    // Sort: eligible group first, then ineligible — within each group apply chosen sort
    filtered = filtered.slice().sort((a, b) => {
        const eligA = eligMap.get(a.name);
        const eligB = eligMap.get(b.name);
        // Tier ordering: eligible=0, ineligible=1
        const tierA = eligA ? 0 : 1;
        const tierB = eligB ? 0 : 1;
        if (tierA !== tierB) return tierA - tierB;
        // Within tier apply chosen sort
        if (_traitPickerSort === 'req') {
            const wa = reqWeight(a), wb = reqWeight(b);
            if (wa !== wb) return wa - wb;
        }
        return a.name.localeCompare(b.name);
    });

    _traitPickerList = filtered;

    // Update count — read from the cached map, no extra DOM work
    const eligible   = filtered.filter(t =>  eligMap.get(t.name));
    const ineligible = filtered.filter(t => !eligMap.get(t.name));
    const forced     = _forceEnable ? filtered.filter(t => !natMap.get(t.name)) : [];
    const countEl = document.getElementById('trait-picker-count');
    if (countEl) countEl.textContent = _forceEnable
        ? `${eligible.length} ELIGIBLE · ${forced.length} FORCED`
        : `${eligible.length} ELIGIBLE · ${ineligible.length} INELIGIBLE · ${chosen.length} TAKEN`;

    container.innerHTML = _traitPickerList.map((t, i) => {
        const isElig = eligMap.get(t.name);
        const capReason = capMap.get(t.name);
        const isForced = !capReason && _forceEnable && !natMap.get(t.name);
        const cardCls = isElig ? 'ptrait-card' : 'ptrait-card ptrait-ineligible';
        const badge = capReason
            ? `<span class="ptrait-badge ptrait-inelig-badge">${capReason}</span>`
            : isForced
                ? `<span class="ptrait-badge ptrait-forced-badge">⚡ FORCED</span>`
                : isElig
                    ? `<span class="ptrait-badge ptrait-elig-badge">✓ ELIGIBLE</span>`
                    : `<span class="ptrait-badge ptrait-inelig-badge">REQ NOT MET</span>`;
        const reqText = t.req ? `<div class="pperk-req">${t.req}</div>` : `<div class="pperk-req" style="opacity:0.3;">NO REQUIREMENTS</div>`;
        const btnLabel = capReason ? '⚠ TRAIT LIMIT' : isForced ? '⚡ FORCE TAKE' : isElig ? '◈ TAKE THIS TRAIT' : '⚠ REQ NOT MET';
        const cardTitle = capReason || (isForced ? 'FORCE TAKE (REQ BYPASSED)' : isElig ? 'TAKE TRAIT' : 'REQUIREMENTS NOT MET');
        return `<div class="${cardCls}" onclick="selectTraitByIndex(${i})" title="${cardTitle}">
            <div class="pperk-card-top">
                <span class="ptrait-name">${t.name}</span>
                ${badge}
            </div>
            ${reqText}
            <div class="pperk-desc">${t.desc}</div>
            <button class="ptrait-take-btn">${btnLabel}</button>
        </div>`;
    }).join('') || '<div style="grid-column:1/-1;text-align:center;opacity:0.4;padding:24px;">NO TRAITS FOUND</div>';
    } finally { endBonusCache(); }
}

function selectTraitByIndex(i) {
    const t = _traitPickerList[i];
    if (!t) return;
    const capReason = hardercoreStartingTraitCapReason(t.name);
    if (capReason) { showToast(capReason, 'warning'); return; }
    if (!_forceEnable && !checkTraitEligible(t, { level: (_traitPickerLevel || 1) })) return;
    selectTraitForSlot(t.name);
}

/* ===== LEVEL-UP TRAIT SLOT HELPERS =====
 * Level-up trait slots exist at LVL 5, 9, 13, ... 49 (12 possible levels) but only
 * a row is rendered once a trait has actually been taken at that level — the list
 * is never pre-populated with empty slots.
 */
const LEVEL_UP_TRAIT_LEVELS = Array.from({ length: 12 }, (_, i) => 5 + i * 4);

function nextOpenLevelUpSlot() {
    for (const lvl of LEVEL_UP_TRAIT_LEVELS) {
        const slotId = 'trait-slot-lvl-' + lvl;
        const row = document.getElementById(slotId);
        if (!row || !(row.getAttribute('data-chosen') || '').trim()) return slotId;
    }
    return null;
}

function ensureTraitSlotRow(slotId) {
    const list = document.getElementById('level-up-traits-list');
    if (!list || document.getElementById(slotId)) return;
    const lvlM = /^trait-slot-lvl-(\d+)$/.exec(slotId || '');
    if (!lvlM) return;
    const lvl = parseInt(lvlM[1]);
    const tmp = document.createElement('div');
    tmp.innerHTML = makeTraitRow(slotId, `LVL ${lvl} TRAIT`, '');
    const row = tmp.firstElementChild;
    // Insert in level order so the list stays chronological
    const existing = Array.from(list.querySelectorAll('.trait-slot-row'));
    let anchor = null;
    for (const r of existing) {
        const m = /^trait-slot-lvl-(\d+)$/.exec(r.id || '');
        if (m && parseInt(m[1]) > lvl) { anchor = r; break; }
    }
    if (anchor) list.insertBefore(row, anchor);
    else list.appendChild(row);
}

function selectTraitForSlot(traitName) {
    // Starting trait mode
    if (_traitSlotId === '__starting__') { addStartingTrait(traitName); return; }
    if (!_traitSlotId) {
        // Called from view-all mode — target the next un-taken level-up slot
        _traitSlotId = nextOpenLevelUpSlot();
        if (!_traitSlotId) { closeTraitModal(); return; }
    }
    ensureTraitSlotRow(_traitSlotId);
    const row = document.getElementById(_traitSlotId);
    if (!row) { closeTraitModal(); return; }
    row.setAttribute('data-chosen', traitName);
    // Rebuild the row in place so conditional traits get their ⚡ toggle rendered
    rerenderTraitSlot(_traitSlotId);
    closeTraitModal();
    updateAll();
    triggerAutosave();
    checkAndOfferTraitPerk(traitName);
}

function clearTraitSlot(slotId) {
    const row = document.getElementById(slotId);
    if (!row) return;
    pushUndoState();   // make clear undoable, consistent with selectTraitForSlot
    const name = (row.getAttribute('data-chosen') || '').trim();
    // Purge any conditional toggle state for the cleared trait
    if (name && conditionalToggles) delete conditionalToggles[name];
    // Rows are only shown for taken traits — clearing removes the row entirely
    row.remove();
    updateAll();       // re-render skills/SPECIAL so trait bonuses are immediately removed
    triggerAutosave();
}

/* ===== CONDITIONAL TOGGLE CONTEXT LABELS =====
 * Short label shown next to the toggle so the player knows what scenario is active.
 */
const COND_TOGGLE_LABELS = {
    "Claustrophobia":    "OUTDOORS",
    "Solar Powered":     "IN SUNLIGHT",
    "Early Bird":        "5AM–12PM",
    "Night Person":      "NIGHT",
    "War Child":         "IN COMBAT",
    "Hoarder":           "< 160 LBS",
    "Blind Luck":        "IN COMBAT",
    "Impartial Mediation": "NEUTRAL KARMA",
    "Confirmed Bachelor":  "TALKING TO MEN",
    "Lady Killer":       "TALKING TO WOMEN",
    "Graceful":          "SOBER",
    "Ideologue":         "GOOD KARMA",
    "Twisted":           "EVIL KARMA",
    "Breakin' A Sweat":  "MOVING",
    "Masochist":         "< 25% HP",
    "Desert Rose":       "> 50% HP",
    "Bankrupt":          "LOW CAPS",
    "Magnate":           "> 3000 CAPS",
    "Callous":           "ACTIVE",
    "Assassin's Step":   "SNEAKING",
    "Polar Personality": "EVEN LEVEL",
    "Four Eyes":         "WEARING GLASSES",
    "Architect":         "INDOORS",
    "Ascetic":           "IN COMBAT",
    "Vain":              "> 90% HP",
    "Patriot":           "INT ≤ 4",
    "Boiadero":          "HOLDING CIGS",
    "Clothes Make The Courier": "WEARING CLOTHES",
    "Headless Courier":    "NO HEADGEAR",
    "Gun Guru":          "AT RELOADING BENCH",
    "Hardy":             "HUNGRY",
    "Wolf In Sheep's Clothing": "DISGUISED",
    "Devil's Advocate":  "VERY EVIL",
    "Gallows Humor":     "POST-KILL 30S",
    "(Inexplicable) Feminist Agenda": "TALKING TO WOMEN",
    "Prohibition":       "UNDER ALCOHOL",
    "Atom Bomb Baby":    "ARMORED",
    "Non Ducor, Duco":   "GOOD KARMA",
    "Alertness":                   "CROUCHED & STILL",
    "Irradiated Beauty":           "≥250 RADS",
    "Thirsty":                     "DEHYDRATED",
    "Fight Hungry":                "STARVING",
    "Walker Instinct":             "OUTDOORS",
    "Wasteland Masquerade":        "DISGUISED",
    "My Own Master Now":           "FACTION HATED",
    "Collective Consciousness":    "FACTION LIKED",
    "Avant Apocalypse":            "RAIDER ARMOR",
};

/* ===== CONDITIONAL TOGGLE HTML HELPER =====
 * Generates the ⚡ toggle widget shared by makeTraitRow, renderStartingTraitsList,
 * and renderRewardPerksList. Centralising it means styling/accessibility changes
 * only need to happen in one place.
 *
 * @param {string}  name       - Trait/perk name; embedded in the onchange JS call
 * @param {string}  ctxLabel   - Short scenario label shown next to the toggle (e.g. "OUTDOORS")
 * @param {boolean} isActive   - Whether the toggle is currently checked
 * @param {string}  [extraClass] - Optional extra CSS class on the outer <span>
 *                                 (pass 'trait-row-toggle' from makeTraitRow only)
 */
function makeCondToggleHtml(name, ctxLabel, isActive, extraClass) {
    // Level-parity traits render a read-only live indicator instead of a checkbox.
    const bonus = CONDITIONAL_TOGGLE_BONUSES[name];
    const wrapClass = extraClass ? `cond-toggle-wrap ${extraClass}` : 'cond-toggle-wrap';
    const hintExtra = extraClass ? ` title="${ctxLabel}"` : '';
    if (bonus && bonus.parity) {
        const even = typeof charLevel === 'number' && charLevel % 2 === 0;
        const sideLabel = even ? 'EVEN · SOCIALS' : 'ODD · COMBAT';
        const state = even ? 'ON' : 'OFF';
        return `<span class="${wrapClass}" title="Level-locked (display only — never affects eligibility)">
            <label class="cond-toggle-lbl"><span class="cond-toggle-static">${sideLabel}</span></label>
            <span class="cond-toggle-state ${state === 'ON' ? 'on' : 'off'}">${state}</span>
            <span class="cond-toggle-hint"${hintExtra}>⚡</span>
            <span class="cond-toggle-ctx-label">${ctxLabel}</span>
        </span>`;
    }
    // Karma-driven traits/perks render a read-only indicator locked to the build's
    // karma — the effect auto-applies; there is no manual checkbox.
    if (bonus && bonus.karma) {
        const active = isKarmaActive(bonus.karma);
        const state = active ? 'ON' : 'OFF';
        return `<span class="${wrapClass}" title="Karma-locked (display only — never affects eligibility)">
            <label class="cond-toggle-lbl"><span class="cond-toggle-static">${ctxLabel}</span></label>
            <span class="cond-toggle-state ${state === 'ON' ? 'on' : 'off'}">${state}</span>
            <span class="cond-toggle-hint"${hintExtra}>⚡</span>
            <span class="cond-toggle-ctx-label">KARMA-LOCKED</span>
        </span>`;
    }
    const safeName  = name.replace(/'/g, "\\'");
    // Only the trait-row variant uses an extra title attribute on the hint icon
    return `<span class="${wrapClass}" title="Toggle: ${ctxLabel} (display only — never affects eligibility)">
            <label class="cond-toggle-lbl">
                <input type="checkbox" class="cond-toggle-input" ${isActive ? 'checked' : ''}
                    onchange="setConditionalToggle('${safeName}', this.checked)">
                <span class="cond-toggle-track"><span class="cond-toggle-thumb"></span></span>
            </label>
            <span class="cond-toggle-state ${isActive ? 'on' : 'off'}">${isActive ? 'ON' : 'OFF'}</span>
            <span class="cond-toggle-hint"${hintExtra}>⚡</span>
            <span class="cond-toggle-ctx-label">${ctxLabel}</span>
        </span>`;
}

/* ===== TRAIT ROW BUILDER ===== */
function makeTraitRow(slotId, levelLabel, chosenName) {
    const name = chosenName || '';
    const displayName = name || 'NONE SELECTED';
    const clearDisplay = name ? 'inline-block' : 'none';
    const btnLabel = name ? 'CHANGE' : 'SELECT';
    const isConditional = name && TRAIT_CONDITIONAL_NAMES.has(name);
    const isActive = isConditional && isConditionalActive(name);
    const ctxLabel = isConditional ? (COND_TOGGLE_LABELS[name] || 'ACTIVE') : '';

    const toggleHtml = isConditional ? makeCondToggleHtml(name, ctxLabel, isActive, 'trait-row-toggle') : '';

    return `<div class="prog-row trait-slot-row ${isActive ? 'cond-active' : ''}" id="${slotId}" data-chosen="${name.replace(/"/g,'&quot;')}">
        <div class="prog-card-header">
            <span class="lvl-tag is-trait">${levelLabel}</span>
            <button class="trait-slot-btn prog-clear-btn" onclick="openTraitModal('${slotId}')">${btnLabel}</button>
            <button class="trait-slot-clear prog-clear-btn" onclick="clearTraitSlot('${slotId}')" style="display:${clearDisplay}; color:rgba(255,80,80,0.8);">✕ CLEAR</button>
        </div>
        <div style="display:flex; align-items:center; gap:10px; padding:6px 10px;">
            <div class="trait-slot-name" style="flex:1; font-size:0.85rem; color:#c8ffd4; letter-spacing:0.05em; cursor:${name?'pointer':'default'};" ${name?`onclick="openTraitDetailModal('${name}', {type:'level', slotId:'${slotId}'})" title="Click for trait details"`:''}>
                ${displayName}${name?' <span style="font-size:0.6rem; opacity:0.4; margin-left:4px;">[INFO]</span>':''}
            </div>
            ${toggleHtml}
        </div>
    </div>`;
}

/* ===== LEVEL-UP TRAIT SLOT RE-RENDER =====
 * Rebuilds a single level-up trait slot row in place so a conditional trait's
 * ⚡ toggle appears immediately after it is chosen, cleared, or restored from
 * a saved build. Conditional bonuses are display-only and never affect
 * perk/trait eligibility (see effectiveSpecial / skillBaseForEligibility).
 */
function rerenderTraitSlot(slotId) {
    const row = document.getElementById(slotId);
    if (!row) return;
    const name = (row.getAttribute('data-chosen') || '').trim();
    const lvlM = /^trait-slot-lvl-(\d+)$/.exec(slotId || '');
    const lvlLabel = lvlM ? `LVL ${lvlM[1]} TRAIT` : '';
    row.outerHTML = makeTraitRow(slotId, lvlLabel, name);
}

/* ===== IMPLANTS ===== */
function getNVImplantLimit() {
    // Limit = base END — the END implant itself does NOT increase your implant slots
    // (matches vanilla FNV: Doctor Usanagi gives slots = base END, not modified END)
    const endImplant = IMPLANTS_DATA.find(i => i.stat === 'END' && i.cat === 'special');
    const endFromImplant = (endImplant && isImplantTaken(endImplant.name)) ? 1 : 0;
    return Math.max(0, (special.END || 1) - endFromImplant);
}

function getNVImplantCount() {
    // Only SPECIAL implants (cat === 'special') count against END limit
    let count = 0;
    IMPLANTS_DATA.forEach(imp => {
        if (imp.cat === 'special' && isImplantTaken(imp.name)) count++;
    });
    return count;
}

function toggleImplantByIndex(idx) {
    const imp = IMPLANTS_DATA[idx];
    if (imp) toggleImplant(imp.name);
}

function implantTakenLevel(name) {
    const v = implantsTaken[name];
    if (v === true) return 1;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 1) return Math.floor(v);
    return 0;
}
function isImplantTaken(name) { return implantTakenLevel(name) > 0; }

function toggleImplant(name, forceLevel) {
    const imp = IMPLANTS_DATA.find(i => i.name === name);
    if (!imp) return;
    if (isImplantTaken(name)) {
        // Remove
        implantsTaken[name] = false;
        // Reverse SPECIAL bonus
        if (imp.cat === 'special' && imp.stat) {
            special[imp.stat] = Math.max(1, (special[imp.stat] || 1) - 1);
        }
    } else {
        // Only check limit for SPECIAL implants
        if (imp.cat === 'special') {
            const limit = getNVImplantLimit();
            const current = getNVImplantCount();
            if (current >= limit) {
                const el = document.getElementById('implant-limit-warning');
                if (el) { el.style.display = 'block'; setTimeout(() => el.style.display = 'none', 2500); }
                return;
            }
        }
        if (imp.cat === 'special') {
            const lvl = Number.isFinite(forceLevel) ? Math.max(1, Math.min(50, Math.floor(forceLevel))) : Math.max(1, (typeof charLevel === 'number' ? charLevel : 1));
            implantsTaken[name] = lvl;
        } else {
            implantsTaken[name] = true;
        }
        // Apply SPECIAL bonus
        if (imp.cat === 'special' && imp.stat) {
            special[imp.stat] = Math.min(10, (special[imp.stat] || 1) + 1);
        }
    }
    renderImplants();
    updateAll();
    reCheckAllPerkRows();
    triggerAutosave();
}

function setImplantLevel(name, level) {
    const imp = IMPLANTS_DATA.find(i => i.name === name);
    if (!imp || imp.cat !== 'special' || !isImplantTaken(name)) return;
    const lvl = Math.max(1, Math.min(50, Math.floor(Number(level) || 1)));
    implantsTaken[name] = lvl;
    renderImplants();
    updateAll();
    reCheckAllPerkRows();
    triggerAutosave();
}

function renderImplants() {
    const container = document.getElementById('implants-list');
    if (!container) return;
    const limit = getNVImplantLimit();
    const count = getNVImplantCount();
    const header = document.getElementById('implants-limit-display');
    if (header) header.textContent = `SPECIAL IMPLANTS: ${count} / ${limit} (END ${special.END} LIMIT) — BODY & BIG MT: UNLIMITED`;

    const groups = { special: [], body: [], bigtmt: [] };
    IMPLANTS_DATA.forEach(imp => { if (groups[imp.cat]) groups[imp.cat].push(imp); });

    const groupLabels = { special: 'S.P.E.C.I.A.L. IMPLANTS', body: 'BODY IMPLANTS', bigtmt: 'BIG MT IMPLANTS' };

    const renderGroup = (cat, items) => {
        if (!items.length) return '';
        const atLimit = cat === 'special' && count >= limit;
        return `<div class="implant-group">
            <div class="implant-group-title">${groupLabels[cat]}${cat === 'special' ? ` <span class="implant-slot-counter">${count}/${limit}</span>` : ''}</div>
            <div class="implant-grid">
            ${items.map(imp => {
                const idx = IMPLANTS_DATA.indexOf(imp);
                const taken = isImplantTaken(imp.name);
                const blocked = cat === 'special' && !taken && atLimit;
                const statLabel = cat === 'special' && imp.stat ? `+1 ${imp.stat}` : '';
                const lvl = taken ? implantTakenLevel(imp.name) : 0;
                const lvlCtl = (cat === 'special' && taken)
                    ? `<span class="implant-level" onclick="event.stopPropagation()"><span class="implant-level-label">L</span><input class="implant-level-input" type="number" min="1" max="50" value="${lvl}" title="Level taken (used for perk eligibility timing)" onchange="setImplantLevel('${imp.name.replace(/'/g, "\\'")}', this.value)" onclick="event.stopPropagation()"></span>`
                    : '';
                return `<div class="implant-item ${taken ? 'implant-taken' : ''} ${blocked ? 'implant-locked' : ''}" onclick="toggleImplantByIndex(${idx})" title="${imp.how || ''}">
                    <div class="implant-item-top">
                        <span class="implant-check">${taken ? '◉' : '○'}</span>
                        <span class="implant-name">${imp.name}</span>
                        ${statLabel ? `<span class="implant-stat-badge">${statLabel}</span>` : ''}
                        ${lvlCtl}
                    </div>
                    <div class="implant-desc">${imp.desc}</div>
                </div>`;
            }).join('')}
            </div>
        </div>`;
    };

    container.innerHTML = renderGroup('special', groups.special)
        + renderGroup('body', groups.body)
        + renderGroup('bigtmt', groups.bigtmt);
}

/* ===== PERK ZOOM MODAL ===== */
/* Shared helper: wires Take/Wishlist buttons given a perkData entry (or null) */
function _setupPerkZoomButtons(perkData) {
    const actionsDiv = document.getElementById('perk-zoom-actions');
    const takeBtn    = document.getElementById('perk-zoom-take-btn');
    const wishlistBtn = document.getElementById('perk-zoom-wishlist-btn');
    if (perkData && actionsDiv && takeBtn && wishlistBtn) {
        actionsDiv.style.display = 'flex';
        const isIT = perkData.name.trim().toUpperCase() === 'INTENSE TRAINING';
        const escapedName = perkData.name.replace(/'/g, "\\'");
        const escapedReq  = perkData.req.replace(/'/g, "\\'");
        takeBtn.onclick = () => {
            addPerkToBuild(escapedName, escapedReq, isIT);
            document.getElementById('perk-zoom-modal').style.display = 'none';
        };
        takeBtn.textContent = isIT ? '+ ADD TO BUILD (PICK SPECIAL)' : '+ ADD TO BUILD';
        const isWishlisted = isPerkWishlisted(perkData.name);
        wishlistBtn.classList.toggle('wishlisted', isWishlisted);
        wishlistBtn.textContent = isWishlisted ? '★ WISHLISTED' : '★ WISHLIST';
        wishlistBtn.onclick = () => {
            togglePerkWishlist(perkData.name);
            const newState = isPerkWishlisted(perkData.name);
            wishlistBtn.classList.toggle('wishlisted', newState);
            wishlistBtn.textContent = newState ? '★ WISHLISTED' : '★ WISHLIST';
        };
    } else {
        if (actionsDiv) actionsDiv.style.display = 'none';
    }
}

function openPerkZoom(name, req, desc) {
    document.getElementById('perk-zoom-name').textContent = name;
    document.getElementById('perk-zoom-req').textContent = req ? 'REQ: ' + req : '';
    document.getElementById('perk-zoom-desc').textContent = desc;
    const perkData = findEntryByName(name, { pools: [SHEET_LOOKUP_POOLS[0]] });
    _setupPerkZoomButtons(perkData);
    document.getElementById('perk-zoom-modal').style.display = 'flex';
}

/* Shared lookup for perks, traits, internalized traits and reward perks.
   Order: perks → traits → internalized traits → reward perks.
   allowStatNote matches entries like "Intense Training (+1 STR)" to "Intense Training". */
const SHEET_LOOKUP_POOLS = [
    ['perk', PERKS_DATA],
    ['trait', TRAITS_DATA],
    ['inttrait', INTERNALIZED_TRAITS_DATA],
    ['reward', REWARD_PERKS_DATA]
];

function findEntryInfo(name, opts = {}) {
    const full = (name || '').trim().toLowerCase();
    if (!full) return { entry: null, type: null };
    const base = opts.allowStatNote ? full.replace(/\s*\([^)]*\)\s*$/, '').trim() : full;
    const pools = opts.pools || SHEET_LOOKUP_POOLS;
    for (const [type, pool] of pools) {
        const found = (pool || []).find(x => {
            const xn = (x.name || '').trim().toLowerCase();
            return xn === full || (x.id && x.id === full) || (base && xn === base);
        });
        if (found) return { entry: found, type };
    }
    return { entry: null, type: null };
}

function findEntryByName(name, opts = {}) {
    return findEntryInfo(name, opts).entry;
}

// Clicked from PERK & TRAIT LOG overview panel
function ovPerkClick(encodedName) {
    const name = decodeURIComponent(encodedName);
    const { entry, type } = findEntryInfo(name);
    const perk = type === 'perk' ? entry : null;
    
    // Always open the modal — show what we have, or a "custom entry" placeholder
    document.getElementById('perk-zoom-name').textContent = entry ? entry.name : name;
    document.getElementById('perk-zoom-req').textContent = entry ? (entry.req ? 'REQ: ' + entry.req : 'NO REQUIREMENTS') : 'CUSTOM ENTRY';
    document.getElementById('perk-zoom-desc').textContent = entry ? entry.desc : '(No description available — this is a custom or manually entered entry.)';
    
    const box = document.getElementById('perk-zoom-modal').querySelector('.perk-zoom-box');
    if (box) {
        box.removeAttribute('data-type');
        if (type === 'trait' || type === 'inttrait') box.setAttribute('data-type', 'trait');
    }
    
    _setupPerkZoomButtons(perk);
    document.getElementById('perk-zoom-modal').style.display = 'flex';
}


/* ===== ACTION STAR CHOICE MODAL ===== */
let _actionStarRow = null;

function openActionStarModal(row) {
    _actionStarRow = row;
    document.getElementById('action-star-modal').style.display = 'flex';
}

function closeActionStarModal() {
    document.getElementById('action-star-modal').style.display = 'none';
    _actionStarRow = null;
}

function confirmActionStarChoice(choice) {
    if (!_actionStarRow) { closeActionStarModal(); return; }
    const nameInput = _actionStarRow.querySelector('.prog-name-input');
    // Append the choice annotation to the perk name
    const choiceLabels = {
        ap:    'ACTION STAR [+TOTAL AP]',
        regen: 'ACTION STAR [+AP REGEN]',
        cost:  'ACTION STAR [-WEAP AP COST]'
    };
    nameInput.value = choiceLabels[choice] || 'ACTION STAR';
    closeActionStarModal();
    triggerAutosave();
}

/* ===== IMPLANT PICKER MODAL ===== */
function openImplantModal() {
    document.getElementById('implant-modal').style.display = 'flex';
    const srch = document.getElementById('implant-modal-search');
    if (srch) {
        srch.value = '';
        // Auto-focus for immediate typing
        setTimeout(() => srch.focus(), 50);
    }
    renderImplantModalGrid('');
}

function closeImplantModal() {
    document.getElementById('implant-modal').style.display = 'none';
}

function renderImplantModalGrid(search) {
    const container = document.getElementById('implant-modal-grid');
    const q = (search || '').toLowerCase();
    const limit = getNVImplantLimit();
    const count = getNVImplantCount();

    const catLabels = { special: 'S.P.E.C.I.A.L. IMPLANTS', body: 'BODY IMPLANTS', bigtmt: 'BIG MT IMPLANTS' };
    const catColors = { special: '#80d8ff', body: '#80ffb0', bigtmt: '#c0a0ff' };
    const groups = { special: [], body: [], bigtmt: [] };
    IMPLANTS_DATA.forEach(imp => { if (groups[imp.cat]) groups[imp.cat].push(imp); });

    let html = '';
    ['special', 'body', 'bigtmt'].forEach(cat => {
        const items = groups[cat].filter(imp =>
            !q || imp.name.toLowerCase().includes(q) || imp.desc.toLowerCase().includes(q)
        );
        if (!items.length) return;
        html += `<div style="margin-bottom:14px;">
            <div style="font-size:0.62rem; color:${catColors[cat]}; letter-spacing:0.12em; padding:4px 0 6px; border-bottom:1px solid rgba(128,216,255,0.15); margin-bottom:8px;">${catLabels[cat]}</div>`;
        items.forEach(imp => {
            const taken = isImplantTaken(imp.name);
            const statLabel = imp.cat === 'special' && imp.stat ? ` (+1 ${imp.stat})` : '';
            const atLimit = imp.cat === 'special' && !taken && count >= limit;
            const opacity = atLimit ? 'opacity:0.4;' : '';
            const cursor = atLimit ? 'cursor:not-allowed;' : 'cursor:pointer;';
            const takenStyle = taken ? `background:rgba(128,216,255,0.15); border-color:rgba(128,216,255,0.5);` : '';
            html += `<div class="trait-card" style="${takenStyle}${opacity}${cursor}" onclick="${atLimit ? "document.getElementById('implant-limit-warning').style.display='block';setTimeout(()=>document.getElementById('implant-limit-warning').style.display='none',2500)" : `pickImplantFromModal('${imp.name.replace(/'/g,"\\'")}')` }">
                <div class="trait-card-header">
                    <span class="trait-card-name" style="color:${catColors[cat]};">${taken ? '☑ ' : '☐ '}${imp.name}${statLabel}</span>
                    ${taken ? '<span style="font-size:0.6rem;color:#80ff80;margin-left:auto;">INSTALLED</span>' : ''}
                    ${atLimit ? '<span style="font-size:0.6rem;color:#ff8080;margin-left:auto;">LIMIT REACHED</span>' : ''}
                </div>
                <div class="trait-card-desc">${imp.desc}</div>
                <div class="trait-req" style="color:#888;margin-top:4px;font-size:0.58rem;">${imp.how}</div>
            </div>`;
        });
        html += '</div>';
    });
    container.innerHTML = html || '<div style="text-align:center;opacity:0.4;padding:24px;font-size:0.7rem;">NO IMPLANTS FOUND</div>';
}

function pickImplantFromModal(name) {
    toggleImplant(name);
    closeImplantModal();
}

/* ===== SKILL LOG ===== */
function renderSkillLog() {
    const wrap = document.getElementById('skilllog-table-wrap');
    const empty = document.getElementById('skilllog-empty');
    if (!wrap) return;

    if (!skillHistory.length) {
        if (empty) empty.style.display = 'block';
        wrap.innerHTML = '';
        return;
    }
    if (empty) empty.style.display = 'none';

    // Pre-compute row totals
    const totals = {};
    skills.forEach(s => { totals[s] = 0; });
    skillHistory.forEach(e => { skills.forEach(s => { totals[s] += (e.gains[s] || 0); }); });

    // Final skill values
    const finals = {};
    skills.forEach(s => { finals[s] = skillTotal(s); });

    // Tags as of most recent level
    const activeTags = new Set(skillHistory[skillHistory.length - 1]?.tagged || []);

    const totalPtsSpent = skillHistory.reduce((sum, e) =>
        sum + Object.values(e.allocation).reduce((a, b) => a + b, 0), 0);
    const ppl = skillHistory[0]?.pointsTotal ?? 0;

    // Summary bar
    let html = `<div class="skilllog-summary">
        <span>LEVELS: <b>${skillHistory.length}</b></span>
        <span>PTS SPENT: <b>${totalPtsSpent}</b></span>
        <span>PTS/LVL: <b>${ppl}</b></span>
        <span class="skilllog-legend"><span class="skilllog-legend-tagged">★</span> = tagged &nbsp; <span class="skilllog-legend-val">num</span> = final skill value</span>
    </div>`;

    // Table
    html += `<div class="skilllog-scroll"><table class="skilllog-table"><thead><tr>
        <th class="skilllog-th-skill">SKILL</th>
        ${skillHistory.map(e => `<th class="skilllog-th-lvl" title="Budget: ${e.pointsTotal} pts/lvl">LV${e.level}</th>`).join('')}
        <th class="skilllog-th-total">TOTAL</th>
        <th class="skilllog-th-final">FINAL</th>
    </tr></thead><tbody>`;

    // Rows — tagged first, then untagged (ALL skills shown, even with zero investment)
    const taggedSkills   = skills.filter(s =>  activeTags.has(s));
    const untaggedSkills = skills.filter(s => !activeTags.has(s));

    const renderRow = (s) => {
        const isTagged = activeTags.has(s);
        let rowTotal = 0;
        const cells = skillHistory.map(entry => {
            const gain = entry.gains[s] || 0;
            const wasTagged = entry.tagged && entry.tagged.includes(s);
            rowTotal += gain;
            if (gain === 0) return `<td class="skilllog-cell skilllog-zero">—</td>`;
            // Heat bar: intensity scales with share of that level's point budget spent
            const heat = Math.min(1, gain / Math.max(1, entry.pointsTotal || 1));
            return `<td class="skilllog-cell skilllog-gain${wasTagged ? ' skilllog-tagged' : ''}" style="--heat:${heat.toFixed(2)}" title="${wasTagged ? '★ Tagged — 2 pts gained per 1 spent' : `+${gain} pts`}">+${gain}${wasTagged ? '<span class="skilllog-star">★</span>' : ''}</td>`;
        }).join('');
        const tagMark = isTagged ? '<span class="skilllog-name-star">★</span>' : '';
        return `<tr class="skilllog-row${isTagged ? ' skilllog-row-tagged' : ''}">
            <td class="skilllog-skill-name">${tagMark}${s}</td>
            ${cells}
            <td class="skilllog-total-cell">${rowTotal > 0 ? '+'+rowTotal : '—'}</td>
            <td class="skilllog-final-cell">${finals[s]}</td>
        </tr>`;
    };

    if (taggedSkills.length) {
        html += `<tr class="skilllog-section-row"><td colspan="${skillHistory.length + 3}" class="skilllog-section-label">★ TAGGED SKILLS</td></tr>`;
        taggedSkills.forEach(s => { html += renderRow(s); });
    }
    if (untaggedSkills.length) {
        html += `<tr class="skilllog-section-row"><td colspan="${skillHistory.length + 3}" class="skilllog-section-label">UNTAGGED SKILLS</td></tr>`;
        untaggedSkills.forEach(s => { html += renderRow(s); });
    }

    // Budget footer row
    html += `<tr class="skilllog-pts-row">
        <td class="skilllog-skill-name skilllog-budget-label">PTS BUDGET</td>
        ${skillHistory.map(e => `<td class="skilllog-cell skilllog-budget-cell">${e.pointsTotal}</td>`).join('')}
        <td colspan="2" class="skilllog-budget-total">${totalPtsSpent} spent</td>
    </tr>`;

    html += `</tbody></table></div>`;

    // Compact per-skill cards for narrow phones (<=479px), where the wide
    // level-by-level table cannot fit without sideways scrolling. Only levels
    // with actual gains are listed, so a long run stays easy to read.
    let cardsHtml = `<div class="skilllog-cards">`;
    const renderCard = (s) => {
        const isTagged = activeTags.has(s);
        const gains = skillHistory
            .map(e => ({ level: e.level, gain: e.gains[s] || 0, tagged: !!(e.tagged && e.tagged.includes(s)) }))
            .filter(g => g.gain > 0);
        const chips = gains.length
            ? gains.map(g => `<span class="skilllog-chip${g.tagged ? ' skilllog-chip-tagged' : ''}">LV${g.level} +${g.gain}${g.tagged ? '★' : ''}</span>`).join('')
            : '<span class="skilllog-chip skilllog-chip-empty">NO POINTS SPENT</span>';
        return `<div class="skilllog-card${isTagged ? ' skilllog-card-tagged' : ''}">
            <div class="skilllog-card-head">
                <span class="skilllog-card-name">${isTagged ? '<span class="skilllog-name-star">★</span>' : ''}${s}</span>
                <span class="skilllog-card-stats">TOTAL <b>${totals[s] > 0 ? '+' + totals[s] : '—'}</b> · FINAL <b>${finals[s]}</b></span>
            </div>
            <div class="skilllog-card-gains">${chips}</div>
        </div>`;
    };
    if (taggedSkills.length) {
        cardsHtml += `<div class="skilllog-card-section">★ TAGGED SKILLS</div>`;
        taggedSkills.forEach(s => { cardsHtml += renderCard(s); });
    }
    if (untaggedSkills.length) {
        cardsHtml += `<div class="skilllog-card-section">UNTAGGED SKILLS</div>`;
        untaggedSkills.forEach(s => { cardsHtml += renderCard(s); });
    }
    cardsHtml += `<div class="skilllog-card-section">PTS BUDGET PER LEVEL</div>
        <div class="skilllog-card-gains">${skillHistory.map(e => `<span class="skilllog-chip skilllog-chip-budget">LV${e.level} ${e.pointsTotal}</span>`).join('')}</div>`;
    cardsHtml += `</div>`;
    html += cardsHtml;
    html += `<div class="skilllog-footnote">★ = tagged skill (1 pt spent = 2 pts gained) &nbsp;·&nbsp; FINAL = current skill value including base + all bonuses</div>`;

    wrap.innerHTML = html;
}

/* ===== STARTING TRAITS ===== */
function renderStartingTraitsList() {
    const container = document.getElementById('starting-traits-list');
    if (!container) return;
    const locked = isTraitsLocked();
    const addBtn = document.querySelector('.cs-start-trait-btn');
    if (addBtn) {
        if (locked) {
            addBtn.style.opacity = '0.3';
            addBtn.style.pointerEvents = 'none';
            addBtn.title = 'LOCKED AFTER FIRST LEVEL-UP';
        } else {
            addBtn.style.opacity = '';
            addBtn.style.pointerEvents = '';
            addBtn.title = 'ADD STARTING TRAIT';
        }
    }
    const progAddBtn = document.querySelector('.psbtn-trait');
    if (progAddBtn) {
        if (locked) { progAddBtn.disabled = true; progAddBtn.style.opacity = '0.3'; progAddBtn.title = 'LOCKED AFTER FIRST LEVEL-UP'; }
        else { progAddBtn.disabled = false; progAddBtn.style.opacity = ''; progAddBtn.title = ''; }
    }
    if (startingTraits.length === 0) {
        container.innerHTML = '<div style="font-size:0.58rem; opacity:0.3; padding:6px 0; letter-spacing:1px;">NO STARTING TRAITS SELECTED</div>';
        return;
    }
    container.innerHTML = startingTraits.map((t, idx) => {
        const isConditional = TRAIT_CONDITIONAL_NAMES.has(t.name);
        const isActive = isConditional && isConditionalActive(t.name);
        const ctxLabel = isConditional ? (COND_TOGGLE_LABELS[t.name] || 'ACTIVE') : '';
        const toggleHtml = isConditional ? makeCondToggleHtml(t.name, ctxLabel, isActive) : '';
        return `
        <div class="st-tag-chip ${isActive ? 'cond-active' : ''} ${locked ? 'creation-locked' : ''}">
            <span class="st-tag-name" onclick="openTraitDetailModal('${t.name}', {type:'starting', idx:${idx}})" style="cursor:pointer;">${t.name}${isConditional ? ' <span class="cond-icon">⚡</span>' : ''}</span>
            ${toggleHtml}
            <button class="st-tag-detail-btn" onclick="openTraitDetailModal('${t.name}', {type:'starting', idx:${idx}})" title="View / Remove" aria-label="View or remove trait">?</button>
            ${locked ? '' : `<button class="st-tag-remove" onclick="removeStartingTrait(${idx})" title="Remove trait" aria-label="Remove">✕</button>`}
        </div>`;
    }).join('');
}

function addStartingTrait(name) {
    if (isTraitsLocked()) { closeTraitModal(); showToast('STARTING TRAITS CANNOT CHANGE.', 3200); return; }
    if (startingTraits.some(t => t.name === name)) { closeTraitModal(); return; }
    if (!canAddStartingTraitHardercore(name)) {
        closeTraitModal();
        showToast('HARDERCORE LIMIT: 5 STARTING TRAITS (WILD WASTELAND FREE)', 'warning');
        return;
    }
    startingTraits.push({ name });
    renderStartingTraitsList();
    updateAll();
    closeTraitModal();
    triggerAutosave();
    checkAndOfferTraitPerk(name);
}

function removeStartingTrait(idx) {
    if (isTraitsLocked()) { showToast('STARTING TRAITS CANNOT CHANGE.', 3200); return; }
    const name = startingTraits[idx] && startingTraits[idx].name;
    if (name) delete conditionalToggles[name];
    startingTraits.splice(idx, 1);
    renderStartingTraitsList();
    updateAll();
    triggerAutosave();
}

function openStartingTraitModal() {
    if (isTraitsLocked()) { showToast('STARTING TRAITS CANNOT CHANGE.', 3200); return; }
    _traitSlotId = '__starting__';
    syncForceButtons();
    document.getElementById('trait-modal').style.display = 'flex';
    const srch = document.getElementById('trait-modal-search');
    if (srch) {
        srch.value = '';
        // Auto-focus for immediate typing
        setTimeout(() => srch.focus(), 50);
    }
    renderTraitGrid('');
}

/* ===== REWARD PERKS ===== */
function renderRewardPerksList() {
    const container = document.getElementById('reward-perks-list');
    if (!container) return;
    container.innerHTML = rewardPerksList.map((rp, idx) => {
        const isCond = typeof REWARD_PERK_CONDITIONAL_NAMES !== 'undefined' && REWARD_PERK_CONDITIONAL_NAMES.has(rp.name);
        const isActive = isCond && isConditionalActive(rp.name);
        const ctxLabel = isCond ? (COND_TOGGLE_LABELS[rp.name] || 'ACTIVE') : '';

        const toggleHtml = isCond ? makeCondToggleHtml(rp.name, ctxLabel, isActive) : '';

        return `
        <div class="prog-row${isActive ? ' cond-active' : ''}">
            <div class="prog-card-header">
                <span class="lvl-tag" style="background:rgba(255,180,50,0.15);color:#ffd080;border-color:rgba(255,180,50,0.3);">REWARD</span>
                <span style="flex:1;padding:0 8px;font-size:0.8rem;color:#ffd080;white-space:normal;word-break:break-word;">${rp.name}</span>
                ${toggleHtml}
                <button onclick="removeRewardPerk(${idx})" style="color:rgba(255,80,80,0.8);background:none;border:1px solid rgba(255,0,0,0.3);font-size:0.6rem;padding:2px 7px;cursor:pointer;flex-shrink:0;" aria-label="Remove">✕</button>
            </div>
            <input type="text" class="prog-notes-input" placeholder="NOTES..." value="${escHtml(rp.notes||'')}" oninput="rewardPerksList[${idx}].notes=this.value; triggerAutosave();">
        </div>`;
    }).join('');
}

function openRewardPerkSearch() {
    document.getElementById('reward-perk-modal').style.display = 'flex';
    const srch = document.getElementById('reward-perk-search');
    if (srch) {
        srch.value = '';
        // Auto-focus for immediate typing
        setTimeout(() => srch.focus(), 50);
    }
    renderRewardPerkGrid('');
}

function closeRewardPerkModal() {
    document.getElementById('reward-perk-modal').style.display = 'none';
}

function renderRewardPerkGrid(search) {
    const container = document.getElementById('reward-perk-modal-grid');
    const q = (search || '').toLowerCase();
    const filtered = REWARD_PERKS_DATA.filter(p =>
        !q || p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q) || (p.how||'').toLowerCase().includes(q)
    );
    container.innerHTML = filtered.map(p => {
        const isAutumn = p.how === 'AUTUMN LEAVES';
        const sourceBadge = p.how
            ? `<span class="rp-source-badge">${isAutumn ? '🍂 AUTUMN LEAVES' : p.how}</span>`
            : '';
        const isCond = typeof REWARD_PERK_CONDITIONAL_NAMES !== 'undefined' && REWARD_PERK_CONDITIONAL_NAMES.has(p.name);
        const condBadge = isCond
            ? `<span class="rp-cond-badge">⚡ CONDITIONAL</span>`
            : '';
        return `<div class="ptrait-card ptrait-card-gold" onclick="addRewardPerk('${p.name.replace(/'/g,"\\'")}')">
            <div class="pperk-card-top">
                <span class="rp-name">${p.name}</span>
                ${condBadge}
            </div>
            ${sourceBadge ? `<div style="margin-bottom:4px;">${sourceBadge}</div>` : ''}
            <div class="pperk-desc">${p.desc}</div>
            <button class="rp-add-btn">+ ADD TO BUILD</button>
        </div>`;
    }).join('') || '<div style="text-align:center;opacity:0.4;padding:24px;font-size:0.7rem;">NO REWARD PERKS FOUND</div>';
}

function addRewardPerk(name) {
    rewardPerksList.push({ name, notes: '' });
    closeRewardPerkModal();
    renderRewardPerksList();
    triggerAutosave();
}

function removeRewardPerk(idx) {
    const name = rewardPerksList[idx] && rewardPerksList[idx].name;
    if (name) delete conditionalToggles[name];
    rewardPerksList.splice(idx, 1);
    renderRewardPerksList();
    updateAll();
    triggerAutosave();
}

/* ===== INTERNALIZED TRAITS ===== */
function renderInternalizedTraitsList() {
    const container = document.getElementById('internalized-traits-list');
    if (!container) return;
    container.innerHTML = internalizedTraitsList.map((it, idx) => {
        const lvl = Math.max(5, Math.min(50, Number(it.level) || 5));
        return `
        <div class="prog-row">
            <div class="prog-card-header">
                <span class="lvl-tag is-trait" style="background: rgba(150,80,255,0.15); color:#c8a0ff; border-color:rgba(150,80,255,0.3);">INTERNALIZED</span>
                <span style="flex:1; padding: 0 8px; font-size:0.8rem; color:#c8a0ff;">${it.name}</span>
                <label class="implant-level-ctrl" title="Level internalized (min 5)">
                    <span class="implant-level-label">LVL</span>
                    <input type="number" min="5" max="50" class="implant-level-input" value="${lvl}"
                        onchange="internalizedTraitsList[${idx}].level=Math.max(5,Math.min(50,parseInt(this.value,10)||5)); syncInternalizedTraitGrantLevels(); renderInternalizedTraitsList(); updateOverview(); triggerAutosave();">
                </label>
                <button onclick="removeInternalizedTrait(${idx})" style="color:rgba(255,80,80,0.8);background:none;border:1px solid rgba(255,0,0,0.3);font-size:0.6rem;padding:2px 7px;cursor:pointer;">X</button>
            </div>
            <input type="text" class="prog-notes-input" placeholder="NOTES..." value="${escHtml(it.notes||'')}" oninput="internalizedTraitsList[${idx}].notes=this.value; triggerAutosave();">
        </div>`;
    }).join('');
}

function openInternalizedModal() {
    document.getElementById('internalized-modal').style.display = 'flex';
    const srch = document.getElementById('internalized-search');
    if (srch) {
        srch.value = '';
        // Auto-focus for immediate typing
        setTimeout(() => srch.focus(), 50);
    }
    renderInternalizedGrid('');
}

function closeInternalizedModal() {
    document.getElementById('internalized-modal').style.display = 'none';
}

function renderInternalizedGrid(search) {
    const container = document.getElementById('internalized-modal-grid');
    const q = (search || '').toLowerCase();
    const filtered = INTERNALIZED_TRAITS_DATA.filter(t =>
        !q || t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q)
    );
    container.innerHTML = filtered.map(t => {
        return `<div class="ptrait-card ptrait-card-purple" onclick="addInternalizedTrait('${t.name.replace(/'/g,"\\'")}')">
            <div class="pperk-card-top">
                <span class="it-name">${t.name}</span>
            </div>
            <div class="pperk-req">${t.req}</div>
            <div class="pperk-desc">${t.desc}</div>
            <button class="it-add-btn">+ ADD TO BUILD</button>
        </div>`;
    }).join('') || '<div style="text-align:center;opacity:0.4;padding:24px;font-size:0.7rem;">NO INTERNALIZED TRAITS FOUND</div>';
}

function addInternalizedTrait(name) {
    internalizedTraitsList.push({ name, notes: '', level: Math.max(5, charLevel || 5) });
    closeInternalizedModal();
    renderInternalizedTraitsList();
    triggerAutosave();
    checkAndOfferTraitPerk(name);
}

function syncInternalizedTraitGrantLevels() {
    // Keep bonus-perk rows granted by internalized traits at >= trait level
    document.querySelectorAll('#extra-perk-list .prog-row[data-grant-trait]').forEach(row => {
        const traitName = (row.getAttribute('data-grant-trait') || '').trim().toLowerCase();
        const it = internalizedTraitsList.find(x => (x.name||'').trim().toLowerCase() === traitName);
        if (!it) return;
        const traitLvl = Math.max(5, Math.min(50, Number(it.level) || 5));
        const cur = parseInt(row.getAttribute('data-grant-level') || '', 10);
        const next = Math.max(traitLvl, Number.isFinite(cur) && cur > 0 ? cur : traitLvl);
        row.setAttribute('data-grant-level', String(next));
    });
}

function removeInternalizedTrait(idx) {
    internalizedTraitsList.splice(idx, 1);
    renderInternalizedTraitsList();
    triggerAutosave();
}


/* --- DATA: QUESTS --- */
/* [questsData — moved to data.js] */

/* --- DATA: UNIQUES --- */
/* [uniqueWeaponData — moved to data.js] */

