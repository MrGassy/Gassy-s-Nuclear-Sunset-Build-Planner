/* ===== UPDATE ALL ===== */
function renderLevelUpBonuses() {
    const container = document.getElementById('ov-levelup-bonuses');
    if (!container) return;
    
    // Only show if there are any level-up bonuses recorded
    if (!levelUpBonuses || levelUpBonuses.length === 0) {
        container.style.display = 'none';
        return;
    }
    
    // Calculate distribution
    const counts = { hp: 0, ap: 0, cw: 0 };
    levelUpBonuses.forEach(choice => {
        if (counts[choice] !== undefined) counts[choice]++;
    });
    
    const total = levelUpBonuses.length;
    if (total === 0) {
        container.style.display = 'none';
        return;
    }
    
    // Calculate percentages
    const hpPct = Math.round((counts.hp / total) * 100);
    const apPct = Math.round((counts.ap / total) * 100);
    const cwPct = Math.round((counts.cw / total) * 100);
    
    // Build display
    container.innerHTML = `
        <div class="levelup-dist-title">LEVEL-UP BONUSES (${total} levels)</div>
        <div class="levelup-dist-bars">
            <div class="levelup-dist-bar">
                <span class="levelup-dist-icon">❤️</span>
                <span class="levelup-dist-label">HEALTH</span>
                <div class="levelup-dist-track">
                    <div class="levelup-dist-fill hp-fill" style="width: ${hpPct}%;"></div>
                </div>
                <span class="levelup-dist-pct">${hpPct}%</span>
                <span class="levelup-dist-count">${counts.hp}×</span>
            </div>
            <div class="levelup-dist-bar">
                <span class="levelup-dist-icon">⚡</span>
                <span class="levelup-dist-label">ACTION PTS</span>
                <div class="levelup-dist-track">
                    <div class="levelup-dist-fill ap-fill" style="width: ${apPct}%;"></div>
                </div>
                <span class="levelup-dist-pct">${apPct}%</span>
                <span class="levelup-dist-count">${counts.ap}×</span>
            </div>
            <div class="levelup-dist-bar">
                <span class="levelup-dist-icon">📦</span>
                <span class="levelup-dist-label">CARRY WT</span>
                <div class="levelup-dist-track">
                    <div class="levelup-dist-fill cw-fill" style="width: ${cwPct}%;"></div>
                </div>
                <span class="levelup-dist-pct">${cwPct}%</span>
                <span class="levelup-dist-count">${counts.cw}×</span>
            </div>
        </div>
    `;
    container.style.display = 'block';
}

function isHardercoreSheetClean() {
    if (charLevel !== 1) return false;
    if (hasBeenHumbled) return false;
    if (Array.isArray(skillHistory) && skillHistory.length > 0) return false;
    if (Array.isArray(levelUpBonuses) && levelUpBonuses.length > 0) return false;
    if (Object.values(skillPoints || {}).some(v => (v || 0) !== 0)) return false;
    if (Array.isArray(startingTraits) && startingTraits.some(t => t && t.name)) return false;
    if (Array.isArray(rewardPerksList) && rewardPerksList.some(r => r && r.name)) return false;
    if (Array.isArray(internalizedTraitsList) && internalizedTraitsList.some(r => r && r.name)) return false;
    const anyExtraPerk = Array.from(document.querySelectorAll('#extra-perk-list .prog-name-input')).some(i => (i.value || '').trim());
    if (anyExtraPerk) return false;
    const anyLevelPerk = Array.from(document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row) .prog-name-input')).some(i => (i.value || '').trim());
    if (anyLevelPerk) return false;
    const anyLevelTrait = Array.from(document.querySelectorAll('#level-up-traits-list .trait-slot-row')).some(r => (r.getAttribute('data-chosen') || '').trim());
    if (anyLevelTrait) return false;
    return true;
}

function isHardercoreBlockedPerk(name) {
    const n = (name || '').trim().toLowerCase();
    return n === 'long haul' || n === 'cola comrade';
}

function hardercoreBlockedReason(perk) {
    return (hardercore && isHardercoreBlockedPerk(perk && (perk.name || perk)))
        ? 'DISABLED IN HARDERCORE'
        : '';
}

function hardercoreStartingTraitCount(list) {
    return (Array.isArray(list) ? list : []).filter(t => {
        const n = ((t && t.name) || '').trim().toLowerCase();
        return n && n !== 'wild wasteland';
    }).length;
}

function canAddStartingTraitHardercore(name) {
    if (!hardercore) return true;
    const n = (name || '').trim().toLowerCase();
    if (!n || n === 'wild wasteland') return true;
    return hardercoreStartingTraitCount(startingTraits) < 5;
}

function hardercoreStartingTraitCapReason(name, list) {
    if (!hardercore || _traitSlotId !== '__starting__') return '';
    const n = (name || '').trim().toLowerCase();
    if (!n || n === 'wild wasteland') return '';
    return hardercoreStartingTraitCount(list || startingTraits) >= 5
        ? 'HARDERCORE LIMIT: 5 STARTING TRAITS (WILD WASTELAND FREE)'
        : '';
}

function getPerkCadenceInterval() {
    return hardercore ? 3 : 2;
}

function isPerkLevelForCharLevel(lvl) {
    if (hasBeenHumbled && humbledLevel > 0 && lvl < humbledLevel) {
        return hardercore ? false : (lvl % 4 === 0);
    }
    return lvl % getPerkCadenceInterval() === 0;
}

function syncHardercoreLockdownClass() {
    document.body.classList.toggle('theme-vault-lockdown', !!hardercore);
}

let _vaultLockdownTimer = null;
function closeVaultLockdownOverlay() {
    if (_vaultLockdownTimer) { clearTimeout(_vaultLockdownTimer); _vaultLockdownTimer = null; }
    const overlay = document.getElementById('vault-lockdown-overlay');
    if (!overlay) return;
    overlay.classList.add('lockdown-exit');
    _vaultLockdownTimer = setTimeout(() => {
        overlay.style.display = 'none';
        overlay.classList.remove('lockdown-exit');
        const prompt = document.getElementById('vault-lockdown-prompt');
        const engaged = document.getElementById('vault-lockdown-engaged');
        if (prompt) prompt.style.display = 'block';
        if (engaged) engaged.style.display = 'none';
        _vaultLockdownTimer = null;
    }, 400);
}

function openVaultLockdownPrompt() {
    const overlay = document.getElementById('vault-lockdown-overlay');
    if (!overlay) return;
    const prompt = document.getElementById('vault-lockdown-prompt');
    const engaged = document.getElementById('vault-lockdown-engaged');
    if (prompt) prompt.style.display = 'block';
    if (engaged) engaged.style.display = 'none';
    overlay.classList.remove('lockdown-exit');
    overlay.style.display = 'flex';
}

function cancelHardercore() {
    closeVaultLockdownOverlay();
    showToast('HARDERCORE NOT APPLIED', 'info', 2200);
}

function confirmHardercore() {
    if (hardercore || !isHardercoreSheetClean()) { cancelHardercore(); return; }
    hardercore = true;
    updateHardercoreUI();
    renderProgression();
    reCheckAllPerkRows();
    renderHumbledBanner();
    updateAll();
    triggerAutosave();
    showToast('HARDERCORE ENABLED - LOCKED FOR THIS SHEET', 'warning');
    const prompt = document.getElementById('vault-lockdown-prompt');
    const engaged = document.getElementById('vault-lockdown-engaged');
    if (prompt) prompt.style.display = 'none';
    if (engaged) engaged.style.display = 'block';
    if (_vaultLockdownTimer) clearTimeout(_vaultLockdownTimer);
    _vaultLockdownTimer = setTimeout(() => closeVaultLockdownOverlay(), 1100);
}

function isHardercoreLocked() {
    return !!hardercore && charLevel >= 2;
}

function disableHardercore() {
    if (!hardercore || isHardercoreLocked()) return;
    hardercore = false;
    updateHardercoreUI();
    renderProgression();
    reCheckAllPerkRows();
    renderHumbledBanner();
    updateAll();
    triggerAutosave();
    showToast('HARDERCORE OFF — NORMAL SHEET', 'info');
}

function updateHardercoreUI() {
    const btn = document.getElementById('btn-hardercore');
    if (btn) {
        const locked = isHardercoreLocked();
        const canUndo = !!hardercore && !locked;
        btn.classList.toggle('active', !!hardercore);
        btn.classList.toggle('hc-undoable', canUndo);
        btn.textContent = hardercore ? 'ON' : 'OFF';
        btn.disabled = locked;
        btn.title = canUndo ? 'CLICK TO TURN OFF HARDERCORE (BEFORE LEVEL 2)'
            : (locked ? 'HARDERCORE IS LOCKED FOR THIS SHEET. RESET TO EMPTY SHEET TO CHANGE.'
                : 'ENABLE HARDERCORE (CLEAN EMPTY SHEET ONLY)');
    }
    const badge = document.getElementById('lockdown-badge');
    if (badge) badge.style.display = hardercore ? 'flex' : 'none';
    const note = document.getElementById('hardercore-lock-note');
    if (note) note.style.display = isHardercoreLocked() ? 'inline-block' : 'none';
    syncHardercoreLockdownClass();
}

async function toggleHardercore() {
    if (hardercore) {
        if (isHardercoreLocked()) {
            showAlertDialog({ title: 'HARDERCORE LOCKED', message: 'Hardercore is locked once you reach level 2. Use "Reset to empty sheet" to start a new normal sheet.' });
            return;
        }
        const confirmed = await showConfirmDialog({
            title: 'TURN OFF HARDERCORE',
            message: 'Leave Hardercore and return to a normal sheet? Your current level 1 choices stay as they are.',
            confirmText: 'TURN OFF',
            cancelText: 'Cancel'
        });
        if (confirmed) disableHardercore();
        return;
    }
    if (!isHardercoreSheetClean()) {
        showAlertDialog({ title: 'CLEAN SHEET REQUIRED', message: 'Hardercore can only be enabled on a clean, empty character sheet (level 1, no spent skills/level-ups/perks/traits, not humbled). Reset to an empty sheet first.' });
        return;
    }
    openVaultLockdownPrompt();
}

function getSPECIALPool() {
    // Head trauma permanently removes 1 point from each chosen stat - shrink the pool to match
    const lost = Object.values(humbledReductions || {}).reduce((a, b) => a + (b ? 1 : 0), 0);
    const base = hardercore ? 30 : 33;
    return Math.max(0, base - lost);
}
function getSpecialRemaining() {
    const pool = getSPECIALPool();
    let ib = 0, itb = 0;
    IMPLANTS_DATA.forEach(i => { if (i.cat === 'special' && i.stat && isImplantTaken(i.name)) ib++; });
    document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row), #extra-perk-list .prog-row').forEach(r => {
        if (/^Intense Training \(\+1 /i.test(r.querySelector('.prog-name-input')?.value || '')) itb++;
    });
    return Math.max(0, pool - (Object.values(special || {}).reduce((a, b) => a + b, 0) - 7 - ib - itb));
}

function getTraitForceIcon(name) {
    const td = findEntryByName(name, {
        pools: SHEET_LOOKUP_POOLS.filter(([type]) => type === 'trait' || type === 'inttrait')
    });
    if (!td || !td.req || td.req.trim() === '') return '';
    if (checkTraitEligible(td)) return '';
    return '<span class="ov-req-indicator ov-req-unmet" title="FORCED INTO BUILD — REQUIREMENTS NOT MET">⚡</span>';
}

/* ===== COMPANION RECRUITMENT ===== */
function companionCapacity() {
    const val = special.CHA;
    // Hardercore: one follower at 5 CHA, two at 10 CHA; Magnetic Personality still adds +1.
    const slots = hardercore
        ? (val >= 10 ? 2 : val >= 5 ? 1 : 0)
        : (val >= 10 ? 3 : val >= 7 ? 2 : val >= 4 ? 1 : 0);
    return slots + (hasMagneticPersonalityPerk() ? 1 : 0);
}
function _companionEntry(c) { return COMPANIONS_DATA.find(x => x.name === c.name); }
function _selectedCompanionNames() { return companions.map(c => c.name); }
function _escQuote(s) { return s.replace(/'/g, "\\'"); }

function closeCompanionModal() {
    document.getElementById('companion-modal').style.display = 'none';
    nsAudio.click();
}

function addCompanion(name) {
    if (!COMPANIONS_DATA.some(x => x.name === name)) return;
    if (_selectedCompanionNames().includes(name)) { removeCompanion(name); return; }
    if (companions.length >= companionCapacity()) {
        showToast('NO COMPANION SLOTS AVAILABLE — raise permanent Charisma (CHA 4/7/10) or take Magnetic Personality.', 4200);
        return;
    }
    if (name === 'Butch') {
        _pendButchName = 'Butch';
        document.getElementById('butch-modal').style.display = 'flex';
        return;
    }
    companions.push({ name, butchBonus: null });
    showToast('RECRUITED: ' + name.toUpperCase());
    updateCompanionUI();
    triggerAutosave();
}
function removeCompanion(name) {
    const idx = companions.findIndex(c => c.name === name);
    if (idx === -1) return;
    companions.splice(idx, 1);
    showToast('DISMISSED: ' + name.toUpperCase());
    updateCompanionUI();
    triggerAutosave();
}

let _pendButchName = null;
let _companionOriginFilter = 'ALL';
function cancelButchChoice() { _pendButchName = null; document.getElementById('butch-modal').style.display = 'none'; nsAudio.click(); }
function syncCompanionFilterButtons() {
    document.querySelectorAll('#companion-origin-filter button').forEach(b => b.classList.toggle('active', b.dataset.origin === _companionOriginFilter));
}
function setCompanionOriginFilter(o) {
    _companionOriginFilter = o;
    syncCompanionFilterButtons();
    renderCompanionModal();
    nsAudio.click();
}
function openCompanionModal() {
    document.getElementById('companion-modal').style.display = 'flex';
    syncCompanionFilterButtons();
    renderCompanionModal();
    nsAudio.click();
}
function renderCompanionModal() {
    const cap = companionCapacity();
    document.getElementById('companion-capacity').innerHTML =
        `ACTIVE: <b>${companions.length}</b> / <b>${cap}</b> SLOTS &nbsp;·&nbsp; PERMANENT CHARISMA: CHA 4 → 1, CHA 7 → 2, CHA 10 → 3${hasMagneticPersonalityPerk() ? ' &nbsp;·&nbsp; <span style="color:var(--pip-color); letter-spacing:0.08em;">MAGNETIC PERSONALITY: +1 SLOT</span>' : ''}`;
    const q = (document.getElementById('companion-search').value || '').trim().toLowerCase();
    const cont = document.getElementById('companion-container');
    const list = COMPANIONS_DATA.filter(c => {
        if (_companionOriginFilter !== 'ALL' && c.origin !== _companionOriginFilter) return false;
        if (q && !c.name.toLowerCase().includes(q)) return false;
        return true;
    });
    cont.innerHTML = list.map(c => {
        const has = _selectedCompanionNames().includes(c.name);
        const atCap = !has && companions.length >= cap;
        return `<div class="companion-grid-entry ${has ? 'companion-added' : ''}${atCap ? ' companion-capped' : ''}" ${atCap ? '' : 'onclick="addCompanion(\'' + _escQuote(c.name) + '\')"'}${atCap ? 'title="NO COMPANION SLOTS AVAILABLE — raise Charisma to unlock more"' : ''}>
            <div class="companion-icon">${c.icon}</div>
            <div class="companion-body">
                <div class="companion-name-row"><span class="companion-name">${c.name}</span><span class="companion-origin-tag tag-${c.origin}">${c.origin}</span><span class="companion-state">${has ? '✔ IN PARTY' : ''}</span></div>
                <div class="companion-desc">${c.desc}</div>
            </div>
        </div>`;
    }).join('') || '<div style="opacity:0.4; font-size:0.75rem; padding:14px; text-align:center;">NO COMPANIONS MATCH YOUR SEARCH</div>';
}
function confirmButchBonus(b) {
    if (_pendButchName) {
        const existing = companions.find(c => c.name === _pendButchName);
        if (existing) existing.butchBonus = b;
        else companions.push({ name: _pendButchName, butchBonus: b });
        _pendButchName = null;
    }
    document.getElementById('butch-modal').style.display = 'none';
    showToast('BUTCH DISPOSITION: ' + (b === 'improved' ? 'IMPROVED — -75% ENEMY CRIT. CHANCE' : 'WORSENED — +50% CRIT. DAMAGE'));
    updateCompanionUI();
    triggerAutosave();
}
function reChooseButch() {
    _pendButchName = 'Butch';
    document.getElementById('butch-modal').style.display = 'flex';
    nsAudio.click();
}

function updateCompanionUI() {
    const badge = document.getElementById('companion-count');
    if (badge) badge.textContent = companions.length;
    const modal = document.getElementById('companion-modal');
    if (modal && modal.style.display === 'flex') openCompanionModal();
    renderCompanionsPanel();
}
function renderCompanionsPanel() {
    const el = document.getElementById('ov-companions');
    if (!el) return;
    const cap = companionCapacity();
    const card = document.getElementById('companions-card');
    if (card) card.classList.toggle('companions-off', cap <= 0 && !companions.length);
    if (!companions.length) {
        el.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;"><span style="opacity:0.35;">NONE</span><button class="companion-mini-btn" onclick="openCompanionModal()">+ RECRUIT</button></div>`;
        return;
    }
    el.innerHTML = companions.map(c => {
        const d = _companionEntry(c);
        const butchTxt = c.name === 'Butch'
            ? `<div class="butch-row"><span class="butch-badge">${c.butchBonus === 'improved' ? '▶ IMPROVED: -75% ENEMY CRIT. CHANCE' : c.butchBonus === 'worsened' ? '▶ WORSENED: +50% CRIT. DAMAGE' : '⚑ DISPOSITION PENDING'}</span><button class="companion-mini-btn" onclick="event.stopPropagation(); reChooseButch()">SWITCH</button></div>`
            : '';
        return `<div class="companion-panel-row">
            <span class="companion-panel-icon">${d ? d.icon : '❓'}</span>
            <div class="companion-panel-body">
                <div class="companion-panel-name companion-name-btn" onclick="openCompanionZoom('${_escQuote(c.name)}')">${c.name}<span class="companion-origin-tag tag-${d ? d.origin : 'CW'}">${d ? d.origin : ''}</span></div>
                ${butchTxt}
            </div>
            <button class="companion-remove-btn" title="Dismiss" onclick="event.stopPropagation(); removeCompanion('${_escQuote(c.name)}')" aria-label="Remove">✕</button>
        </div>`;
    }).join('') + `<div style="margin-top:6px; font-size:0.68rem; color:rgba(255,255,255,0.35);">${companions.length} / ${cap} SLOT${cap !== 1 ? 'S' : ''} USED${cap - companions.length > 0 ? ' — ' + (cap - companions.length) + ' OPEN' : ''}${hasMagneticPersonalityPerk() ? ' — MAGNETIC PERSONALITY: +1 SLOT' : ''}</div>`;
}

function openCompanionZoom(name) {
    const d = _companionEntry({ name });
    const modal = document.getElementById('companion-zoom-modal');
    const iconEl = document.getElementById('companion-zoom-icon');
    const nameEl = document.getElementById('companion-zoom-name');
    const reqEl = document.getElementById('companion-zoom-req');
    const descEl = document.getElementById('companion-zoom-desc');
    if (iconEl) iconEl.textContent = d ? d.icon : '❓';
    if (nameEl) nameEl.textContent = d ? d.name : name;
    if (reqEl) reqEl.textContent = d ? `ORIGIN: ${d.origin === 'MW' ? 'MOHAVE WASTELAND' : 'CAPITAL WASTELAND'}` : '';
    if (descEl) descEl.textContent = d ? d.desc : '';
    if (modal) modal.style.display = 'flex';
}

function updateAll() {
    beginBonusCache();
    try {
    const locked = isCreationLocked();
    // Toggle lock indicator notes on the SPECIAL / TAGS / TRAITS headers
    const specNote = document.getElementById('spec-lock-note');
    if (specNote) specNote.style.display = locked ? 'inline-block' : 'none';
    const tagsNote = document.getElementById('tags-lock-note');
    if (tagsNote) tagsNote.style.display = locked ? 'inline-block' : 'none';
    const traitsNote = document.getElementById('traits-lock-note');
    if (traitsNote) traitsNote.style.display = isTraitsLocked() ? 'inline-block' : 'none';
    updateHardercoreUI();
    const pool = getSPECIALPool();
    let _ib=0; IMPLANTS_DATA.forEach(i=>{if(i.cat==='special'&&i.stat&&isImplantTaken(i.name))_ib++;});
    // Cache the prog-row query — used for IT tracking and perks overview
    const _progRows = document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row), #extra-perk-list .prog-row');
    let _itb=0;
    const itBonus = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    _progRows.forEach(r => {
        const v = r.querySelector('.prog-name-input')?.value||'';
        if (/^Intense Training \(\+1 \w+\)/i.test(v)) _itb++;
        const m = v.match(/^Intense Training \(\+1 (STR|PER|END|CHA|INT|AGI|LCK)\)/i);
        if (m) itBonus[m[1].toUpperCase()]++;
    });
    const rem = getSpecialRemaining();
    document.getElementById('pts-left').innerText = rem;
    const { specialDelta, skillDelta, hasConditional } = getCachedBonuses().trait;
    const { perkSpecialDelta, perkSkillDelta } = getCachedBonuses().perk;
    const { specDelta: ctDelta, skillDelta: condSkillDelta } = getCachedBonuses().cond;
    const { specDelta: gearSpecDelta, skillDelta: gearSkillDelta } = getGearEffectsDelta();
    // Merge perk deltas into combined display deltas
    const combSpecDelta = {};
    for (const k of Object.keys(specialDelta)) {
        combSpecDelta[k] = (specialDelta[k]||0) + (perkSpecialDelta[k]||0);
    }
    const combSkillDelta = {};
    const allSkillKeys = new Set([...Object.keys(skillDelta), ...Object.keys(perkSkillDelta)]);
    for (const k of allSkillKeys) {
        combSkillDelta[k] = (skillDelta[k]||0) + (perkSkillDelta[k]||0);
    }
    // Build per-stat implant bonus lookup
    const implantBonus = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    IMPLANTS_DATA.forEach(i => { if (i.cat==='special' && i.stat && isImplantTaken(i.name)) implantBonus[i.stat]++; });

    document.getElementById('special-list').innerHTML = sKeys.map(k => {
        const td  = specialDelta[k] || 0;
        const pd  = perkSpecialDelta[k] || 0;
        const cd  = ctDelta[k] || 0;
        const gd  = gearSpecDelta[k] || 0;
        const imp = implantBonus[k] || 0;
        const it  = itBonus[k] || 0;
        const rank = getSpecialRank(k);

        // special[k] already embeds IT increments (confirmIT) and implant increments (toggleImplant).
        // baseVal  = pure allocated points only — subtract both to get the number the player typed in
        const baseVal = special[k] - it - imp;
        // effectiveTotal = special[k] (base+IT+implants) + external modifiers (trait/perk/conditional)
        // NOTE: do NOT add imp again — it's already in special[k]
        const effectiveTotal = Math.max(1, special[k] + td + pd + cd + gd);
        // what the number shows in the UI
        const dispVal = _showBaseSpecial ? baseVal : special[k];
        // bar fills against the full effective total
        const _ds = Math.max(1, Math.min(10, _showBaseSpecial ? baseVal : effectiveTotal));

        // Show = badge when external modifiers (trait / perk / conditional) are active.
        // Intense Training and implants are permanent — already embedded in the shown
        // base number — so they are never listed as a separate modifier in the badges.
        const hasExternalBonus = !_showBaseSpecial && (td + pd + cd + gd) !== 0;
        const hasAnyModifier = (td + pd + cd + gd) !== 0;
        const hasAnyPermanent = (it || imp) !== 0;
        const hasBonus = !_showBaseSpecial && (_showDetailedSpecial ? hasAnyModifier : hasExternalBonus);
        
        const tooltipParts = [];
        if (it  !== 0) tooltipParts.push(`+${it} IT`);
        if (imp !== 0) tooltipParts.push(`+${imp} Impl`);
        if (td  !== 0) tooltipParts.push(`${td>0?'+':''}${td} Trait`);
        if (pd  !== 0) tooltipParts.push(`${pd>0?'+':''}${pd} Perk`);
        if (cd  !== 0) tooltipParts.push(`${cd>0?'+':''}${cd} Cond`);
        if (gd  !== 0) tooltipParts.push(`${gd>0?'+':''}${gd} Gear`);
        const bonusTooltip = tooltipParts.length
            ? `BASE ${baseVal}: ` + tooltipParts.join(' / ') + ` = ${effectiveTotal}`
            : rank;
        
        // Compact single delta badge (simplified mode)
        const totalDelta = (td||0) + (pd||0) + (cd||0) + (gd||0);
        let deltaBadge = '';
        if (!_showBaseSpecial && totalDelta !== 0 && !_showDetailedSpecial) {
            const sign = totalDelta > 0 ? '+' : '';
            const cls = totalDelta > 0 ? 'sdelta-pos' : 'sdelta-neg';
            deltaBadge = `<span class="spec-delta-badge ${cls}" title="${bonusTooltip}">${sign}${totalDelta}</span>`;
        }
        
        // Detailed breakdown badges (detailed mode)
        // Shows individual modifiers, even if they cancel out to zero.
        // IT / implants are permanent and embedded in the base number — excluded
        // so users don't misread them as still-missing SPECIAL.
        let detailedBadges = '';
        if (!_showBaseSpecial && _showDetailedSpecial) {
            const badges = [];
            if (td !== 0) badges.push(`<span class="spec-source-badge spec-badge-trait" title="Trait">T ${td>0?'+':''}${td}</span>`);
            if (pd !== 0) badges.push(`<span class="spec-source-badge spec-badge-perk" title="Perk">P ${pd>0?'+':''}${pd}</span>`);
            if (cd !== 0) badges.push(`<span class="spec-source-badge spec-badge-cond" title="Conditional">C ${cd>0?'+':''}${cd}</span>`);
            if (gd !== 0) badges.push(`<span class="spec-source-badge spec-badge-gear" title="Gear Effect">G ${gd>0?'+':''}${gd}</span>`);
            // Always show the container in detailed mode for consistent layout
            detailedBadges = `<div class="spec-detailed-sources">${badges.length > 0 ? badges.join('') : (hasAnyPermanent ? '<span class="spec-no-mods">NO EXTERNAL MODIFIERS (IT/IMPLANT IN BASE)</span>' : '<span class="spec-no-mods">NO MODIFIERS</span>')}</div>`;
        }


        // Glow tier based on effective display value (1–10)
        const glowTier = _ds >= 10 ? 'spec-glow-max' : _ds >= 8 ? 'spec-glow-high' : _ds >= 6 ? 'spec-glow-mid' : _ds >= 4 ? 'spec-glow-low' : 'spec-glow-dim';
        
        // Bar fill percentage (1-10 scale = 10% per point)
        const barPercent = Math.max(0, Math.min(100, _ds * 10));
        
        // Bar tier classes similar to skill system
        const barTier = _ds >= 10 ? 'spec-bar-max' : _ds >= 8 ? 'spec-bar-high' : _ds >= 6 ? 'spec-bar-mid' : _ds >= 4 ? 'spec-bar-low' : 'spec-bar-dim';

        return `<div class="special-row${_showBaseSpecial?' spec-base-mode':''}${_showDetailedSpecial?' spec-detailed-mode':''} ${glowTier}${isCreationLocked()?' creation-locked':''}" data-key="${k}">
            <div class="spec-card-top">
                <span class="spec-abbr-lg spec-info-btn" title="${bonusTooltip}" onclick="openSpecialInfoModal('${k}')">${k}</span>
                ${deltaBadge}
            </div>
            <div class="spec-card-mid">
                <button class="special-btn" onclick="mod('${k}',-1)" aria-label="Decrease ${k}" ${isCreationLocked()||special[k]<=1?'disabled':''}>−</button>
                <span class="spec-val special-val">${dispVal}</span>
                <button class="special-btn" onclick="mod('${k}',1)" aria-label="Increase ${k}" ${isCreationLocked()||rem<=0 || special[k]>=10?'disabled':''}>+</button>
                ${hasBonus ? `<span class="spec-eq-badge" title="${bonusTooltip}">= ${effectiveTotal}</span>` : ''}
            </div>
            ${detailedBadges}
            <div class="spec-bar-container">
                <div class="spec-bar-bg">
                    <div class="spec-bar-fill ${barTier}" style="width: ${barPercent}%"></div>
                </div>
            </div>
            <div class="spec-card-bot">
                <span class="spec-rank-title">${rank}</span>
            </div>
        </div>`;
    }).join('');

    document.getElementById('ov-name').innerText = (document.getElementById('char-name').value || "NO_ID").toUpperCase();
    document.getElementById('ov-spec').innerHTML = sKeys.map(k => `<div class="char-banner-stat"><span class="char-banner-stat-key">${k}</span><span class="char-banner-stat-val">${special[k]}</span></div>`).join('');
    const ovTagsEl = document.getElementById('ov-tags');
    if (ovTagsEl) ovTagsEl.innerHTML = (() => {
        const entries = Array.from(document.querySelectorAll('#tag-area input:checked')).map(c => {
            const label = c.parentElement.querySelectorAll('span')[1];
            const skillName = label ? label.innerText : '';
            const isFourth = _fourthTagSkill && skillName === _fourthTagSkill;
            return `<div class="ov-entry"><span>${skillName}${isFourth ? '<span style="font-size:0.6rem;color:rgba(255,200,80,0.8);margin-left:5px;letter-spacing:0.5px;opacity:0.9;">TAG!</span>' : ''}</span></div>`;
        });
        // If Tag! perk taken but the 4th skill isn't already showing via checkbox, add it explicitly
        if (_fourthTagSkill && !Array.from(document.querySelectorAll('#tag-area input:checked')).some(c => { const l = c.parentElement.querySelectorAll('span')[1]; return l && l.innerText === _fourthTagSkill; })) {
            entries.push(`<div class="ov-entry"><span>${_fourthTagSkill}<span style="font-size:0.6rem;color:rgba(255,200,80,0.8);margin-left:5px;letter-spacing:0.5px;opacity:0.9;">TAG!</span></span></div>`);
        }
        return entries.join('') || 'NONE';
    })();
        const startingTraitHTML = startingTraits.map((t) => {
        const td = TRAITS_DATA.find(x => x.name.trim().toLowerCase() === t.name.trim().toLowerCase())
                 || INTERNALIZED_TRAITS_DATA.find(x => x.name.trim().toLowerCase() === t.name.trim().toLowerCase());
        const safeN = encodeURIComponent(t.name).replace(/'/g, '%27');
        // always clickable — ovPerkClick searches perks, traits, internalized, rewards
        return `<div class="ov-entry ov-entry-clickable" onclick="ovPerkClick('${safeN}')" title="${td ? 'CLICK FOR TRAIT DETAILS' : 'CLICK FOR DETAILS'}"><span>${getTraitForceIcon(t.name)}◈ ${t.name}</span></div>`;
    }).join('');
    const levelTraitHTML = Array.from(document.querySelectorAll('#level-up-traits-list .trait-slot-row')).map(r => {
        const n = r.getAttribute('data-chosen')||'';
        if (!n) return '';
        const td = TRAITS_DATA.find(x => x.name.trim().toLowerCase() === n.trim().toLowerCase())
                 || INTERNALIZED_TRAITS_DATA.find(x => x.name.trim().toLowerCase() === n.trim().toLowerCase());
        const safeN = encodeURIComponent(n).replace(/'/g, '%27');
        return `<div class="ov-entry ov-entry-clickable" onclick="ovPerkClick('${safeN}')" title="${td ? 'CLICK FOR TRAIT DETAILS' : 'CLICK FOR DETAILS'}"><span>${getTraitForceIcon(n)}▸ ${n}</span></div>`;
    }).join('');
    const traitHTML = startingTraitHTML + levelTraitHTML || 'NONE';
    const ovT = document.getElementById('ov-traits'); if(ovT) ovT.innerHTML = traitHTML;

    document.getElementById('ov-perks').innerHTML = (() => {
        // Strip annotations like [+AP REGEN] or (+1 STR) from perk names for lookup
        function baseName(v) { return v.replace(/\s*[\[(].*?[\])]$/, '').trim(); }
        // Helper: check if perk meets requirements
        function getReqIndicator(perkName) {
            const perk = PERKS_DATA.find(p => p.name.trim().toUpperCase() === perkName.trim().toUpperCase());
            if (!perk) return ''; // Not a standard perk
            const meets = meetsRequirements(perk);
            return meets
                ? '<span class="ov-req-indicator ov-req-met" title="REQUIREMENTS CURRENTLY MET">&#10003;</span>'
                : '<span class="ov-req-indicator ov-req-unmet" title="FORCED INTO BUILD - REQUIREMENTS NOT MET">!</span>';
        }
        function fmtLevel(level) {
            return (typeof level === 'number' && isFinite(level) && level < 1e8) ? `LVL ${level}` : 'LVL \u2014';
        }
        function entry(level, name, label, opts) {
            const safe = encodeURIComponent(baseName(name || '')).replace(/'/g, '%27');
            const clickable = opts && opts.clickable !== false;
            const indent = opts && opts.indent ? ' style="padding-left:18px;"' : '';
            const req = (opts && opts.req) ? opts.req : '';
            const note = (opts && opts.note) ? ` <span style="opacity:0.55;font-size:0.6rem;">${opts.note}</span>` : '';
            const cls = clickable ? 'ov-entry ov-entry-clickable' : 'ov-entry';
            const onclick = clickable ? ` onclick="ovPerkClick('${safe}')" title="CLICK FOR DETAILS"` : '';
            const icon = (opts && opts.icon) ? `<span class="ov-type-icon">${opts.icon}</span>` : '';
            return `<div class="${cls}"${indent}${onclick}><span class="ov-lvl">${fmtLevel(level)}</span><span class="ov-perk-name">${icon}${req}${name}${note}</span><span class="ov-perk-note">${label}</span></div>`;
        }

        // Map level-up trait -> granted bonus perk name (rows carry data-grant-trait)
        const bonusMap = new Map();
        Array.from(document.querySelectorAll('#extra-perk-list .prog-row')).forEach(r => {
            const t = r.getAttribute('data-grant-trait') || '';
            const v = r.querySelector('.prog-name-input')?.value || '';
            if (t && v && !bonusMap.has(t)) bonusMap.set(t, v);
        });
        // Names of level-up traits actually chosen (only these nest their bonus perk below them)
        const chosenLevelTraits = new Set(
            Array.from(document.querySelectorAll('#level-up-traits-list .trait-slot-row'))
                .map(r => (r.getAttribute('data-chosen') || '').trim())
                .filter(Boolean)
        );
        // Merged chronological list
        const entries = [];
        let seq = 0;
        function pushEntry(level, html, name) { entries.push({ level, seq: seq++, html, name: name || '' }); }

        // Perks
        Array.from(document.querySelectorAll('#prog-list .prog-row')).forEach(r => {
            const lvlTag = r.querySelector('.lvl-tag')?.innerText || '';
            const val = r.querySelector('.prog-name-input')?.value || '';
            if (!val) return;
            const lvlNum = parseInt((lvlTag.match(/\d+/) || [''])[0]) || 0;
            const reqIndicator = getReqIndicator(baseName(val));
            const isTagPerk = baseName(val).trim().toUpperCase() === 'TAG!';
            const tagAnnotation = (isTagPerk && _fourthTagSkill) ? ` - ${_fourthTagSkill}` : '';
            pushEntry(lvlNum, entry(lvlNum, val + tagAnnotation, 'PERK', { req: reqIndicator }), baseName(val));
        });

        // Level-up traits + nested bonus perks
        Array.from(document.querySelectorAll('#level-up-traits-list .trait-slot-row')).forEach(r => {
            const n = r.getAttribute('data-chosen') || '';
            if (!n) return;
            const lvlNum = parseInt(((r.querySelector('.lvl-tag')?.innerText || '').match(/\d+/) || [''])[0]) || 0;
            pushEntry(lvlNum, entry(lvlNum, n, 'TRAIT', { icon: '&#9670;' }), n);
            const bonusPerk = bonusMap.get(n);
            if (bonusPerk) {
                const reqBonus = getReqIndicator(baseName(bonusPerk));
                pushEntry(lvlNum, entry(lvlNum, bonusPerk, 'BONUS PERK', { req: reqBonus, indent: true, icon: '&#8627;' }), baseName(bonusPerk));
            }
        });

        // Reward perks
        rewardPerksList.forEach(rp => {
            if (!rp || !rp.name) return;
            const reqIndicator = getReqIndicator(rp.name);
            pushEntry(1e9, entry(1e9, rp.name, 'REWARD', { req: reqIndicator }), rp.name);
        });

        // Internalized traits (level tracked, min 5)
        internalizedTraitsList.forEach(it => {
            if (!it || !it.name) return;
            const n = it.name;
            const lvl = Math.max(5, Math.min(50, Number(it.level) || 5));
            pushEntry(lvl, entry(lvl, n, 'INT. TRAIT', { icon: '&#9670;' }), n);
        });

        // Standalone bonus perks (not nested under a chosen level-up trait)
        Array.from(document.querySelectorAll('#extra-perk-list .prog-row')).forEach(r => {
            const t = r.getAttribute('data-grant-trait') || '';
            const val = r.querySelector('.prog-name-input')?.value || '';
            if (!val) return;
            if (t && chosenLevelTraits.has(t)) return; // already emitted beneath the trait
            // If granted by an internalized trait, tie to that trait's level (trait must be >= perk level)
            const itMatch = t ? internalizedTraitsList.find(it => (it.name||'').trim().toLowerCase() === t.trim().toLowerCase()) : null;
            const itLevel = itMatch ? Math.max(5, Math.min(50, Number(itMatch.level) || 5)) : null;
            const rowLevelAttr = parseInt(r.getAttribute('data-grant-level') || '', 10);
            const perkLevelNum = Number.isFinite(rowLevelAttr) && rowLevelAttr > 0 ? rowLevelAttr : (itLevel || 1e9);
            // Enforce: internalized trait level must be >= perk taken level
            const finalLevel = (itLevel !== null) ? Math.max(perkLevelNum === 1e9 ? itLevel : perkLevelNum, itLevel) : perkLevelNum;
            const reqIndicator = getReqIndicator(baseName(val));
            pushEntry(finalLevel, entry(finalLevel, val, 'BONUS PERK', { req: reqIndicator, icon: '&#8627;', indent: !!itMatch }), baseName(val));
        });

        entries.sort((a, b) => (a.level - b.level) || (a.seq - b.seq));
        // Rank numerals: annotate every instance of a repeated perk (I, II, III...)
        const rankTotals = {};
        entries.forEach(e => { if (e.name) rankTotals[e.name] = (rankTotals[e.name] || 0) + 1; });
        const rankSeen = {};
        const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
        function nameSideInsert(html, name) {
            const nameSpan = html.indexOf('class="ov-perk-name"');
            const searchFrom = nameSpan >= 0 ? nameSpan : 0;
            const k = html.indexOf(name, searchFrom);
            if (k >= 0) return k + name.length;
            const s1 = html.indexOf('<span');
            const gt = html.indexOf('>', s1 + 5);
            return gt + 1;
        }
        return entries.map(e => {
            if (e.name && rankTotals[e.name] >= 2) {
                const n = (rankSeen[e.name] = (rankSeen[e.name] || 0) + 1) - 1;
                const badge = `<span class="ov-rank">${ROMAN[Math.min(n, ROMAN.length - 1)]}</span>`;
                const at = nameSideInsert(e.html, e.name);
                return e.html.slice(0, at) + badge + e.html.slice(at);
            }
            return e.html;
        }).join('') || '<span style="opacity:0.3; font-size:0.65rem;">NONE YET</span>';
    })();

    let gearHTML = Array.from(document.querySelectorAll('#weapon-list .gear-card')).map(c => {
        const ins = c.querySelectorAll('.gear-field-input');
        const n = ins[0]?.value||''; const a = ins[2]?.value||''; const str = ins[3]?.value||''; const sel = c.querySelector('.gear-skill-type-select'); const st = sel?.value||''; const sr = ins[4]?.value||'';
        const wcls = gearWeaponClass(c); const wicon = GEAR_WEAPON_ICONS[wcls] || '⚔';
        return n ? `<div class="ov-entry"><span>${wicon} ${n}</span><div style="display:flex;gap:6px;align-items:center;">${st?`<span style="font-size:0.68rem;color:rgba(255,220,80,0.7);border:1px solid rgba(255,220,80,0.25);padding:0 4px;">${st}${sr?' '+sr:''}</span>`:''}${str?`<span style="font-size:0.68rem;color:rgba(100,180,255,0.7);border:1px solid rgba(100,180,255,0.2);padding:0 4px;">STR ${str}</span>`:''}${a?`<span style="opacity:0.55;">${a}</span>`:''}</div></div>` : '';
    }).join('');
    gearHTML += Array.from(document.querySelectorAll('#armor-list .gear-card')).map(c => {
        const ins = c.querySelectorAll('.gear-field-input');
        const n = ins[0]?.value||''; const sel = c.querySelector('.gear-field-select'); const w = sel?.value||'';
        const aicon = ({ LIGHT: '🧥', MEDIUM: '🪖', HEAVY: '⛓', 'POWER ARMOR': '🤖' })[w] || '🛡';
        return n ? `<div class="ov-entry"><span>${aicon} ${n}</span><span style="opacity:0.6;">${w}</span></div>` : '';
    }).join('');
    document.getElementById('ov-gear').innerHTML = gearHTML || "EMPTY";
    updateGearCounts();

    // Implants overview
    const ovImplants = document.getElementById('ov-implants');
    if (ovImplants) {
        const takenList = Object.entries(implantsTaken).filter(([k,v]) => v === true || (typeof v === 'number' && v > 0)).map(([k,v]) => {
            const imp = IMPLANTS_DATA.find(i => i.name === k);
            const lvl = (typeof v === 'number' && !Number.isNaN(v)) ? Math.max(1, Math.round(v)) : 1;
            const statNote = imp && imp.cat==='special'&&imp.stat ? ` (+1 ${imp.stat})` : '';
            return imp ? `<div class="ov-entry"><span class="ov-lvl">LVL ${lvl}</span><span>${imp.name}${statNote}</span></div>` : `<div class="ov-entry"><span class="ov-lvl">LVL ${lvl}</span><span>${k}</span></div>`;
        }).join('');
        ovImplants.innerHTML = takenList || '<span style="opacity:0.35;">NONE</span>';
    }

    // Companions overview
    renderCompanionsPanel();

    // Update ov-traits-inline visibility
    const ovTI = document.getElementById('ov-traits-inline');
    const ovTEmpty = document.getElementById('ov-traits-empty');
    const startingTraitHTML2 = startingTraits.map(t => {
        const safeN2 = encodeURIComponent(t.name).replace(/'/g, '%27');
        const td2 = TRAITS_DATA.find(x => x.name.trim().toLowerCase() === t.name.trim().toLowerCase())
                 || INTERNALIZED_TRAITS_DATA.find(x => x.name.trim().toLowerCase() === t.name.trim().toLowerCase());
        return `<div class="ov-trait-entry ov-trait-clickable" onclick="ovPerkClick('${safeN2}')" title="${td2 ? 'CLICK FOR TRAIT DETAILS' : 'CLICK FOR DETAILS'}"><span class="ov-trait-dot" style="color:#c8ffd4;">◈</span>${getTraitForceIcon(t.name)}<span>${t.name}</span></div>`;
    }).join('');
    const levelTraitHTML2 = Array.from(document.querySelectorAll('#level-up-traits-list .trait-slot-row')).map(r => { const n = r.getAttribute('data-chosen')||''; if (!n) return ''; const safeN2 = encodeURIComponent(n).replace(/'/g, '%27'); const td2 = TRAITS_DATA.find(x => x.name.trim().toLowerCase() === n.trim().toLowerCase()) || INTERNALIZED_TRAITS_DATA.find(x => x.name.trim().toLowerCase() === n.trim().toLowerCase()); return `<div class="ov-trait-entry ov-trait-clickable" onclick="ovPerkClick('${safeN2}')" title="${td2 ? 'CLICK FOR TRAIT DETAILS' : 'CLICK FOR DETAILS'}"><span class="ov-trait-dot">▸</span>${getTraitForceIcon(n)}<span>${n}</span></div>`; }).join('');
    const traitHTML2 = startingTraitHTML2 + levelTraitHTML2;
    if (ovTI) ovTI.innerHTML = traitHTML2;
    if (ovTEmpty) ovTEmpty.style.display = traitHTML2 ? 'none' : 'block';

    syncTagLimit();
    renderStartingTraitsList();
    const tagged = getTaggedSkills();
    const ptsLvl = pointsPerLevel(charLevel + 1);
    const lvlBtn = document.getElementById('lvlup-open-btn');
    if (lvlBtn) {
        document.getElementById('char-level-display').textContent = charLevel;
        renderKarmaSelector();
        renderHumbledBanner();
        document.getElementById('lvlup-pts-preview').textContent = ptsLvl + ' PTS';
        const ready = tagged.size >= 3;
        lvlBtn.classList.toggle('lvlup-btn-ready', ready);
        lvlBtn.classList.toggle('lvlup-btn-locked', !ready);
    }
    // Fix 5: Show/hide rollback button based on level
    const rollbackBtn = document.getElementById('rollback-btn');
    if (rollbackBtn) {
        rollbackBtn.style.display = charLevel > 1 ? 'inline-block' : 'none';
    }
    const skillListEl = document.getElementById('skill-list');
    if (skillListEl) {
        skillListEl.innerHTML = skills.map(s => {
            const isFourthTag = s === _fourthTagSkill;
            const isTagged = tagged.has(s);
            const base = skillBase(s);
                        const spent = skillPoints[s] || 0;
            const tDelta = skillDelta[s] || 0;
            const pDelta = perkSkillDelta[s] || 0;
            const cDelta = condSkillDelta[s] || 0;
            const bDelta = bookBonus(s);
            const val = Math.min(100, Math.max(0, base + tDelta + pDelta + cDelta + spent + bDelta));
            let deltaBadges = '';
            if (tDelta !== 0) deltaBadges += `<span class="skill-delta-badge ${tDelta>0?'sdelta-pos':'sdelta-neg'}" title="FROM TRAIT">${tDelta>0?'+':''}${tDelta}<span class="delta-src-tag">T</span></span>`;
            if (pDelta !== 0) deltaBadges += `<span class="skill-delta-badge ${pDelta>0?'sdelta-pos':'sdelta-neg'} sdelta-perk" title="FROM PERK">${pDelta>0?'+':''}${pDelta}<span class="delta-src-tag">P</span></span>`;
            if (bDelta !== 0) deltaBadges += `<span class="skill-delta-badge sdelta-pos sdelta-book" title="FROM SKILL BOOKS (×${(skillBooksFound.CW?.[s]?.length||0)+(skillBooksFound.MW?.[s]?.length||0)}${hasIdeologue()?', IDEOLOGUE':''})">+${bDelta}<span class="delta-src-tag">B</span></span>`;
            const breakdown = ('BASE:'+base+(isTagged?' TAG:x2'+(isFourthTag?' [TAG!]':''):'')+(spent?' LVL:+'+spent:'')+(tDelta?' TRAIT:'+(tDelta>0?'+':'')+tDelta:'')+(pDelta?' PERK:'+(pDelta>0?'+':'')+pDelta:'')+(cDelta?' COND:'+(cDelta>0?'+':'')+cDelta:'')+(bDelta?' BOOK:+'+bDelta:'')).trim();
            const tagClass = isFourthTag ? ' skill-row-tagged skill-row-tag4' : (isTagged ? ' skill-row-tagged' : '');
            const tagIcon = isFourthTag ? '✦ ' : (isTagged ? '★ ' : '');
            return `<div class="skill-row${tagClass}" title="${breakdown}">
                <span class="skill-row-name">${tagIcon}${s}</span>
                <div class="skill-row-bar ${isTagged || isFourthTag ? '' : val >= 100 ? 'bar-tier-max' : val >= 70 ? 'bar-tier-high' : val >= 50 ? 'bar-tier-mid' : val >= 30 ? 'bar-tier-low' : 'bar-tier-dim'}"><div class="skill-row-fill" style="width:${val}%"></div></div>
                <span class="skill-row-val">${val}</span>${deltaBadges}
            </div>`;
        }).join('');
    }
    // Keep implant list in sync (limit changes when END changes)
    renderImplants();
    renderBadges();
    updateKarmaFace(buildKarma);
    updateTransitBtn();
    // Keep build summary drawer in sync if open
    const drawerEl = document.getElementById('build-summary-drawer');
    if (drawerEl && drawerEl.classList.contains('drawer-open')) updateBuildSummaryDrawer();
    // Fix 4: Real-time requirement updates - refresh All Perks tab if currently visible
    const perksTab = document.getElementById('tab-perks');
    if (perksTab && perksTab.style.display !== 'none') {
        renderAllPerks();
    }
    
    // Update wishlist count badge
    const wishlistCountEl = document.getElementById('wishlist-count');
    if (wishlistCountEl) {
        const count = perkWishlist.length;
        wishlistCountEl.textContent = count;
        wishlistCountEl.style.display = count > 0 ? 'inline-block' : 'none';
    }
    
    // Update level-up bonuses distribution display
    renderLevelUpBonuses();
    filterChosenTraits();
    } finally { endBonusCache(); }
}

function mod(k, v) {
    if (!SPECIAL_STATS.includes(k)) return;
    if (isCreationLocked()) return; // creation choices are locked after first level-up
    const val = special[k] || 1;
    if (v > 0) {
        if (val >= 10) return;
        // Enforce the point pool here (not just via rendered button state) so rapid
        // clicks between renders can't overshoot allocations. IT rows and implants
        // live inside special[] already, so subtract them from the "allocated" count.
        let ib = 0, itb = 0;
        IMPLANTS_DATA.forEach(i => { if (i.cat === 'special' && i.stat && isImplantTaken(i.name)) ib++; });
        document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row), #extra-perk-list .prog-row').forEach(r => {
            if (/^Intense Training \(\+1 /i.test(r.querySelector('.prog-name-input')?.value || '')) itb++;
        });
        const baseAlloc = Object.values(special || {}).reduce((a, b) => a + b, 0) - 7 - ib - itb;
        if (baseAlloc >= getSPECIALPool()) return;
    } else {
        if (val <= 1) return;
    }
    special[k] = val + v; 
    
    // Immediate visual feedback - just update SPECIAL display (lightweight, fast)
    refreshSPECIALDisplay();
    
    // Debounce expensive operations (full UI re-render, perk checks, autosave)
    clearTimeout(_specialModDebounce);
    _specialModDebounce = setTimeout(() => {
        updateAll(); 
        reCheckAllPerkRows();
        
        // Autosave without duplicate updateAll call
        pushUndoState();
        clearTimeout(_autosaveDebounce);
        _autosaveDebounce = setTimeout(() => {
            try {
                const data = collectData();
                localStorage.setItem('Nuclear_Sunset_Permanent_Vault', JSON.stringify(data));
                document.getElementById('sync-status').innerText = "V_MEMORY_SYNCED_" + new Date().toLocaleTimeString();
            } catch(e) {
                console.warn('Autosave failed (storage unavailable):', e);
                const s = document.getElementById('sync-status');
                if (s) s.innerText = 'V_MEMORY_SYNC_FAILED';
            }
        }, 100);
    }, 50); // Small delay for responsiveness while batching rapid clicks
}

function toggleBaseSpecial() {
    _showBaseSpecial = !_showBaseSpecial;
    const btn = document.getElementById('spec-base-toggle');
    if (btn) {
        btn.classList.toggle('spec-base-toggle-active', _showBaseSpecial);
        btn.title = _showBaseSpecial
            ? 'Showing BASE allocated only — click to show full with all bonuses'
            : 'Showing FULL SPECIAL with all bonuses — click to show base only';
    }
    updateAll();
}

function toggleDetailedSpecial() {
    _showDetailedSpecial = !_showDetailedSpecial;
    const btn = document.getElementById('spec-detail-toggle');
    if (btn) {
        btn.classList.toggle('spec-detail-toggle-active', _showDetailedSpecial);
        btn.title = _showDetailedSpecial
            ? 'Showing DETAILED breakdown — click for simplified view'
            : 'Showing SIMPLIFIED view — click for detailed breakdown';
    }
    updateAll();
}

function addTrait() {
    document.getElementById('trait-list').insertAdjacentHTML('beforeend',
        `<div style="display:flex; margin-bottom:2px;"><input type="text" oninput="triggerAutosave()" style="flex:1; background:transparent; border:none; border-bottom:1px solid #444; color:#fff;" placeholder="TRAIT NAME..."><button onclick="this.parentElement.remove();updateAll();triggerAutosave();" style="color:red; background:none; border:none; cursor:pointer;">X</button></div>`);
    updateAll();
}

function addWeapon() {
    document.getElementById('weapon-list').insertAdjacentHTML('beforeend',
        `<div class="gear-card gear-weapon-card">
            <div class="gear-card-topbar">
                <span class="gear-card-type-badge">⚔ WEAPON</span>
                <button class="gear-card-remove" onclick="this.closest('.gear-card').remove();updateGearCounts();updateAll();triggerAutosave();">✕ REMOVE</button>
            </div>
            <div class="gear-card-fields">
                <div class="gear-field-group gear-field-primary">
                    <label class="gear-field-label">WEAPON NAME</label>
                    <input type="text" class="gear-field-input" oninput="updateWeaponBadge(this.closest('.gear-card'));triggerAutosave()" placeholder="E.G. LUCKY, THIS MACHINE...">
                </div>
                <div class="gear-field-row">
                    <div class="gear-field-group">
                        <label class="gear-field-label">FOUND / LOCATION</label>
                        <input type="text" class="gear-field-input" oninput="triggerAutosave()" placeholder="LOCATION...">
                    </div>
                    <div class="gear-field-group">
                        <label class="gear-field-label">AMMO TYPE</label>
                        <input type="text" class="gear-field-input" oninput="updateWeaponBadge(this.closest('.gear-card'));triggerAutosave()" placeholder=".357 MAG, 5MM...">
                    </div>
                </div>
                <div class="gear-field-row gear-weapon-req-row">
                    <div class="gear-field-group gear-str-req-group">
                        <label class="gear-field-label">STR REQ</label>
                        <input type="text" class="gear-field-input gear-stat-input gear-str-req-input" oninput="triggerAutosave()" placeholder="—">
                    </div>
                    <div class="gear-field-group gear-skill-type-group">
                        <label class="gear-field-label">SKILL TYPE</label>
                        <select class="gear-field-select gear-skill-type-select" onchange="updateWeaponBadge(this.closest('.gear-card'));triggerAutosave()">
                            <option value="">— NONE —</option>
                            <option value="GUNS">GUNS</option>
                            <option value="BIG GUNS">BIG GUNS</option>
                            <option value="ENERGY WEAPONS">ENERGY WEAPONS</option>
                            <option value="EXPLOSIVES">EXPLOSIVES</option>
                            <option value="MELEE WEAPONS">MELEE WEAPONS</option>
                            <option value="UNARMED">UNARMED</option>
                        </select>
                    </div>
                    <div class="gear-field-group gear-skill-req-group">
                        <label class="gear-field-label">SKILL REQ</label>
                        <input type="text" class="gear-field-input gear-stat-input gear-skill-req-input" oninput="triggerAutosave()" placeholder="—">
                    </div>
                </div>
            </div>
        </div>`);
    updateGearCounts();
}

function addArmor() {
    document.getElementById('armor-list').insertAdjacentHTML('beforeend',
        `<div class="gear-card gear-armor-card">
            <div class="gear-card-topbar">
                <span class="gear-card-type-badge armor-badge">🛡 APPAREL</span>
                <button class="gear-card-remove" onclick="this.closest('.gear-card').remove();updateGearCounts();updateAll();triggerAutosave();">✕ REMOVE</button>
            </div>
            <div class="gear-card-fields">
                <div class="gear-field-group gear-field-primary">
                    <label class="gear-field-label">APPAREL NAME</label>
                    <input type="text" class="gear-field-input" oninput="triggerAutosave()" placeholder="E.G. COMBAT ARMOR, ROVING TRADER...">
                </div>
                <div class="gear-field-row">
                    <div class="gear-field-group">
                        <label class="gear-field-label">FOUND / LOCATION</label>
                        <input type="text" class="gear-field-input" oninput="triggerAutosave()" placeholder="LOCATION...">
                    </div>
                    <div class="gear-field-group">
                        <label class="gear-field-label">CLASS</label>
                        <select class="gear-field-select" onchange="updateArmorBadge(this);triggerAutosave()">
                            <option>LIGHT</option><option>MEDIUM</option><option>HEAVY</option><option>POWER ARMOR</option>
                        </select>
                    </div>
                </div>
                <div class="gear-field-row gear-armor-stats-row">
                    <div class="gear-field-group">
                        <label class="gear-field-label">DT</label>
                        <input type="text" class="gear-field-input gear-stat-input" oninput="triggerAutosave()" placeholder="0">
                    </div>
                    <div class="gear-field-group">
                        <label class="gear-field-label">DR</label>
                        <input type="text" class="gear-field-input gear-stat-input" oninput="triggerAutosave()" placeholder="0%">
                    </div>
                    <div class="gear-field-group gear-field-effect">
                        <label class="gear-field-label">EFFECT / BONUS</label>
                        <input type="text" class="gear-field-input" oninput="triggerAutosave()" placeholder="E.G. +5 SNEAK, CHEM RESIST...">
                    </div>
                </div>
            </div>
        </div>`);
    const sel = document.getElementById('armor-list').querySelector(':scope > .gear-card:last-child .gear-field-select');
    if (sel) updateArmorBadge(sel);
    updateGearCounts();
}

function updateArmorBadge(sel) {
    const card = sel.closest('.gear-card');
    const badge = card.querySelector('.gear-card-type-badge');
    const icons = { LIGHT: '🧥', MEDIUM: '🪖', HEAVY: '⛓', 'POWER ARMOR': '🤖' };
    badge.textContent = (icons[sel.value] || '🛡') + ' ' + sel.value;
}

const GEAR_WEAPON_ICONS = {
    'PISTOLS & REVOLVERS': '🔫',
    'SMGS & RIFLES': '🎯',
    'SHOTGUNS': '🧨',
    'BIG GUNS': '💣',
    'ENERGY WEAPONS': '⚡',
    'EXPLOSIVES': '💥',
    'MELEE WEAPONS': '⚔️',
    'UNARMED': '👊',
};
const GEAR_PISTOL_CALIBERS = /\.(357|44|45|38|32|22|25)(?:\s|$)|9MM|10MM|\bBB\b/;
const GEAR_SHOTGUN_HINTS = /GAUGE|SHOTGUN|SHOTTY/;

function gearWeaponClass(card) {
    const sel = card.querySelector('.gear-skill-type-select');
    const skill = sel ? sel.value : '';
    if (skill !== 'GUNS' && skill !== '' && GEAR_WEAPON_ICONS[skill]) return skill;
    const ins = card.querySelectorAll('.gear-field-input');
    const name = (ins[0] && ins[0].value || '').toUpperCase();
    const ammo = (ins[2] && ins[2].value || '').toUpperCase();
    if (!name && !ammo) return '';
    if (GEAR_SHOTGUN_HINTS.test(name) || GEAR_SHOTGUN_HINTS.test(ammo)) return 'SHOTGUNS';
    if (GEAR_PISTOL_CALIBERS.test(ammo)) return 'PISTOLS & REVOLVERS';
    return 'SMGS & RIFLES';
}

function updateWeaponBadge(card) {
    const badge = card.querySelector('.gear-card-type-badge');
    if (!badge) return;
    const cls = gearWeaponClass(card);
    badge.textContent = (GEAR_WEAPON_ICONS[cls] || '⚔') + ' ' + (cls || 'WEAPON');
    badge.classList.toggle('weapon-class-badge', !!cls);
}

function updateGearCounts() {
    const wc = document.querySelectorAll('#weapon-list .gear-card').length;
    const ac = document.querySelectorAll('#armor-list .gear-card').length;
    const wcEl = document.getElementById('gear-weapon-count');
    const acEl = document.getElementById('gear-armor-count');
    if (wcEl) wcEl.textContent = wc;
    if (acEl) acEl.textContent = ac;
    const we = document.getElementById('weapon-empty');
    const ae = document.getElementById('armor-empty');
    if (we) we.style.display = wc ? 'none' : 'block';
    if (ae) ae.style.display = ac ? 'none' : 'block';
}

function addExtraPerk() {
    document.getElementById('extra-perk-list').insertAdjacentHTML('beforeend', makeProgRow('BONUS PERK', false, true));
}

/* ===== PROGRESSION AUTOCOMPLETE ENGINE ===== */
let _acCloseTimer = null;

function onProgNameInput(input) {
    const row = input.closest('.prog-row');
    const dropdown = row.querySelector('.prog-ac-dropdown');
    const query = input.value.trim().toUpperCase();

    // If empty, just hide
    if (!query) { dropdown.style.display = 'none'; dropdown.innerHTML = ''; return; }

    // Filter perks (Hardercore-disabled perks never appear in autocomplete)
    const matches = PERKS_DATA.filter(p =>
        !hardercoreBlockedReason(p) &&
        (p.name.toUpperCase().includes(query) || p.req.toUpperCase().includes(query))
    ).slice(0, 12);

    if (!matches.length) {
        dropdown.innerHTML = `<div class="ac-no-results">NO MATCHING PERKS</div>`;
        dropdown.style.display = 'block';
        return;
    }

    dropdown.innerHTML = matches.map((p, i) => {
        const multiLabel = p.ranks > 1 ? ` <span style="color:var(--pip-color);font-size:0.58rem;">[★${p.ranks}]</span>` : '';
        const safeName = p.name.replace(/'/g, '&#39;').replace(/"/g, '&quot;');
        return `<div class="prog-ac-item" data-idx="${i}"
            onmousedown="selectPerkInRow(this.closest('.prog-row'), ${JSON.stringify(p.name)})">
            <span class="ac-item-name">${p.name}${multiLabel}</span>
            <span class="ac-item-req">${p.req}</span>
        </div>`;
    }).join('');
    dropdown.style.display = 'block';
}

function onProgNameKey(e, input) {
    const row = input.closest('.prog-row');
    const dropdown = row.querySelector('.prog-ac-dropdown');
    const items = Array.from(dropdown.querySelectorAll('.prog-ac-item'));
    if (!items.length) { if (e.key === 'Enter') triggerAutosave(); return; }

    const focused = dropdown.querySelector('.ac-focused');
    let idx = focused ? parseInt(focused.dataset.idx) : -1;

    if (e.key === 'ArrowDown') {
        e.preventDefault();
        idx = Math.min(idx + 1, items.length - 1);
        items.forEach(i => i.classList.remove('ac-focused'));
        items[idx].classList.add('ac-focused');
        items[idx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        idx = Math.max(idx - 1, 0);
        items.forEach(i => i.classList.remove('ac-focused'));
        items[idx].classList.add('ac-focused');
        items[idx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
        e.preventDefault();
        if (focused) { selectPerkInRow(row, focused.querySelector('.ac-item-name').textContent.replace(/\[★\d+\]/g,'').trim()); }
        else { dropdown.style.display = 'none'; triggerAutosave(); }
    } else if (e.key === 'Escape') {
        dropdown.style.display = 'none';
    }
}

function scheduleCloseAC(input) {
    _acCloseTimer = setTimeout(() => {
        const row = input.closest('.prog-row');
        if (row) { const d = row.querySelector('.prog-ac-dropdown'); if(d) d.style.display='none'; }
        if (hardercore && isHardercoreBlockedPerk((input.value || '').trim())) {
            input.value = '';
            showToast('PERK DISABLED IN HARDERCORE', 'warning');
            reCheckAllPerkRows();
        }
        triggerAutosave();
    }, 180);
}

// Map perk req abbreviations → special object keys
const REQ_STAT_MAP = { STR:'STR', PER:'PER', END:'END', CHR:'CHA', CHA:'CHA', INT:'INT', AGL:'AGI', AGI:'AGI', LCK:'LCK' };
const STAT_FULL = { STR:'Strength', PER:'Perception', END:'Endurance', CHR:'Charisma', INT:'Intelligence', AGL:'Agility', LCK:'Luck' };

// Cache for trait/perk/conditional bonus lookups — active only during updateAll()
let _bonusCache = null;
let _bonusCacheActive = false;
function beginBonusCache() {
    _bonusCache = { trait: getActiveTraitBonuses(), perk: getActivePerkBonuses(), cond: getConditionalToggleDelta() };
    _bonusCacheActive = true;
}
function endBonusCache() { _bonusCacheActive = false; _bonusCache = null; }
function getCachedBonuses() {
    return _bonusCacheActive ? _bonusCache : { trait: getActiveTraitBonuses(), perk: getActivePerkBonuses(), cond: getConditionalToggleDelta() };
}

/**
 * Returns the BASE value of a SPECIAL stat for PERK ELIGIBILITY purposes.
 * Base = allocated points + permanent trait bonuses + permanent perk bonuses.
 * Conditional toggle bonuses are EXCLUDED — they must never count toward requirements.
 */
function _implantBonusAll() {
    const b = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    IMPLANTS_DATA.forEach(i => { if (i.cat==='special' && i.stat && isImplantTaken(i.name)) b[i.stat]++; });
    return b;
}
function _implantBonusAtLevel(level) {
    const b = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    IMPLANTS_DATA.forEach(i => {
        if (i.cat!=='special' || !i.stat || !isImplantTaken(i.name)) return;
        const lv = implantTakenLevel(i.name);
        if (level == null || lv <= level) b[i.stat]++;
    });
    return b;
}
function _itBonusAll() {
    const b = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    const rows = document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row), #extra-perk-list .prog-row');
    rows.forEach(r => {
        const v = r.querySelector('.prog-name-input')?.value || '';
        const m = v.match(/^Intense Training \(\+1 (STR|PER|END|CHA|INT|AGI|LCK)\)/i);
        if (m) b[m[1].toUpperCase()]++;
    });
    return b;
}
function _itBonusAtLevel(level) {
    const b = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    const rows = document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row), #extra-perk-list .prog-row');
    rows.forEach(r => {
        const v = r.querySelector('.prog-name-input')?.value || '';
        const m = v.match(/^Intense Training \(\+1 (STR|PER|END|CHA|INT|AGI|LCK)\)/i);
        if (!m) return;
        const rowLvl = parseInt((r.querySelector('.lvl-tag')?.textContent || '').match(/\d+/)?.[0] || '0', 10);
        if (level == null || rowLvl <= level) b[m[1].toUpperCase()]++;
    });
    return b;
}

/**
 * Returns the BASE value of a SPECIAL stat for PERK ELIGIBILITY purposes.
 * Base = allocated points + permanent trait bonuses + permanent perk bonuses.
 * Conditional toggle bonuses are EXCLUDED — they must never count toward requirements.
 */
function effectiveSpecial(key) {
    const base = special[key] ?? 0;
    const c = getCachedBonuses();
    const td = c.trait.specialDelta[key] ?? 0;
    const pd = c.perk.perkSpecialDelta[key] ?? 0;
    return Math.max(1, base + td + pd);
}

function effectiveSpecialAtLevel(key, level) {
    const base = special[key] ?? 0;
    const c = getCachedBonuses();
    const td = c.trait.specialDelta[key] ?? 0;
    const pd = c.perk.perkSpecialDelta[key] ?? 0;
    const impAll = _implantBonusAll();
    const itAll = _itBonusAll();
    const impAt = _implantBonusAtLevel(level);
    const itAt = _itBonusAtLevel(level);
    const trueBase = base - (impAll[key] || 0) - (itAll[key] || 0);
    return Math.max(1, trueBase + td + pd + (impAt[key] || 0) + (itAt[key] || 0));
}

function modifiedSpecial(key) {
    const base = effectiveSpecial(key);
    const { specDelta } = getCachedBonuses().cond;
    const { specDelta: gearDelta } = getGearEffectsDelta();
    return Math.max(1, base + (specDelta[key] ?? 0) + (gearDelta[key] ?? 0));
}

/* Refresh SPECIAL panel without full re-render */
function refreshSPECIALDisplay() {
    document.querySelectorAll('.special-row').forEach(row => {
        const key = row.dataset.key;
        if (!key) return;
        const baseVal = effectiveSpecial(key);
        const modVal = modifiedSpecial(key);
        const valEl = row.querySelector('.spec-val');
        const modEl = row.querySelector('.spec-mod-badge');
        if (valEl) valEl.textContent = baseVal;
        if (modEl) {
            const diff = modVal - baseVal;
            if (diff !== 0) {
                modEl.textContent = (diff > 0 ? '+' : '') + diff;
                modEl.className = 'spec-mod-badge ' + (diff > 0 ? 'spec-mod-pos' : 'spec-mod-neg');
                modEl.style.display = 'inline';
            } else {
                modEl.style.display = 'none';
            }
        }
        const rankEl = row.querySelector('.spec-rank-title');
        if (rankEl) rankEl.textContent = getSpecialRank(key);
        
        // Update bar fill and tier class
        const barFill = row.querySelector('.spec-bar-fill');
        if (barFill) {
            const displayValue = Math.max(1, Math.min(10, modVal));
            const barPercent = Math.max(0, Math.min(100, displayValue * 10));
            barFill.style.width = barPercent + '%';
            
            // Update bar tier class
            const barTier = displayValue >= 10 ? 'spec-bar-max' : displayValue >= 8 ? 'spec-bar-high' : displayValue >= 6 ? 'spec-bar-mid' : displayValue >= 4 ? 'spec-bar-low' : 'spec-bar-dim';
            barFill.className = 'spec-bar-fill ' + barTier;
        }
    });
}

// Returns whether a single OR-part of a requirement string is met
// ALWAYS uses BASE stats (no conditional toggles) for strict eligibility
function parsePartMet(part, atLevel) {
    const p = part.trim();
    // SPECIAL cap: "STR < 6"
    const capM = p.match(/\b(STR|PER|END|CHR|INT|AGL|LCK)\s*<\s*(\d+)/i);
    if (capM) {
        const key = REQ_STAT_MAP[capM[1].toUpperCase()];
        const val = (atLevel == null) ? effectiveSpecial(key) : effectiveSpecialAtLevel(key, atLevel);
        return key ? val < parseInt(capM[2]) : true;
    }
    // SPECIAL min: "STR 7"
    const specM = p.match(/\b(STR|PER|END|CHR|INT|AGL|LCK)\s+(\d+)/i);
    if (specM) {
        const key = REQ_STAT_MAP[specM[1].toUpperCase()];
        const val = (atLevel == null) ? effectiveSpecial(key) : effectiveSpecialAtLevel(key, atLevel);
        return key ? val >= parseInt(specM[2]) : true;
    }
    // Skill requirement - use base skill (no conditional toggles)
    for (const { pattern, skill } of SKILL_REQ_MAP) {
        const m = p.match(pattern);
        if (m) return skillBaseForEligibility(skill) >= parseInt(m[1]);
    }
    // Level handled elsewhere; karma/named-perk prereqs assumed met
    return true;
}

// Cache pre-parsed perk requirements (re-parsing 200+ perk strings on every render is wasteful)
const _reqCache = new WeakMap();
function meetsRequirements(perk, atLevel) {
    if (hardercoreBlockedReason(perk)) return false;
    let parsed = _reqCache.get(perk);
    if (!parsed) {
        const req = perk.req;
        const lvlM = req.match(/Level\s+(\d+)/i);
        parsed = {
            level: lvlM ? parseInt(lvlM[1]) : 0,
            partsArrays: req.split(',').map(s => s.trim()).filter(c => !/^Level\s/i.test(c)).map(c => c.split(/\s+or\s+/i))
        };
        _reqCache.set(perk, parsed);
    }
    const lvl = (atLevel == null) ? charLevel : atLevel;
    if (parsed.level && lvl < parsed.level) return false;
    for (const parts of parsed.partsArrays) {
        if (!parts.some(part => parsePartMet(part, lvl))) return false;
    }
    return true;
}

function checkPerkRequirements(row, perk) {
    const warningEl = row.querySelector('.prog-req-warning');
    if (!warningEl) return;
    const failures = [];
    const blockedReason = hardercoreBlockedReason(perk);
    if (blockedReason) failures.push(blockedReason);
    let parsed = _reqCache.get(perk);
    if (!parsed) {
        const req = perk.req;
        const lvlM = req.match(/Level\s+(\d+)/i);
        parsed = {
            level: lvlM ? parseInt(lvlM[1]) : 0,
            partsArrays: req.split(',').map(s => s.trim()).filter(c => !/^Level\s/i.test(c)).map(c => c.split(/\s+or\s+/i))
        };
        _reqCache.set(perk, parsed);
    }

    const rowLvl = parseInt((row.querySelector('.lvl-tag')?.textContent || '').match(/\d+/)?.[0] || '0');
    // Level check
    if (parsed.level) {
        if (rowLvl > 0 && rowLvl < parsed.level)
            failures.push(`Level: slot is Lvl ${rowLvl}, perk needs Lvl ${parsed.level}`);
    }

    // AND-grouped requirement chunks
    const reqLevel = rowLvl > 0 ? rowLvl : charLevel;
    for (const parts of parsed.partsArrays) {
        const anyMet = parts.some(part => parsePartMet(part, reqLevel));
        if (!anyMet) {
            const desc = parts.map(part => {
                const capM = part.match(/\b(STR|PER|END|CHR|INT|AGL|LCK)\s*<\s*(\d+)/i);
                if (capM) { const k=REQ_STAT_MAP[capM[1].toUpperCase()]; return `${STAT_FULL[capM[1].toUpperCase()]||capM[1]} < ${capM[2]} (have ${effectiveSpecialAtLevel(k, reqLevel)})`; }
                const specM = part.match(/\b(STR|PER|END|CHR|INT|AGL|LCK)\s+(\d+)/i);
                if (specM) { const k=REQ_STAT_MAP[specM[1].toUpperCase()]; return `${STAT_FULL[specM[1].toUpperCase()]||specM[1]} ${specM[2]} (have ${effectiveSpecialAtLevel(k, reqLevel)})`; }
                for (const { pattern, skill } of SKILL_REQ_MAP) {
                    const m = part.match(pattern);
                    if (m) return `${skill} ${m[1]} (have ${skillTotal(skill)})`;
                }
                return part.trim();
            }).join(' or ');
            failures.push(desc);
        }
    }

    const _rc=Array.from(document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row), #extra-perk-list .prog-row'))
        .filter(r=>{const v=(r.querySelector('.prog-name-input')?.value||'').trim().toUpperCase();return v===perk.name.toUpperCase()||v.startsWith(perk.name.toUpperCase());}).length;
    if(_rc>perk.ranks)failures.push('Rank cap: '+_rc+' taken, max '+perk.ranks);
    if (failures.length) {
        warningEl.innerHTML = `<div class="req-warn-label">⚠ REQUIREMENTS NOT MET:</div>` +
            failures.map(f => `<div class="req-warn-item">${f}</div>`).join('');
        warningEl.style.display = 'block';
        row.classList.add('req-fail');
    } else {
        warningEl.innerHTML = ''; warningEl.style.display = 'none';
        row.classList.remove('req-fail');
    }
}

function reCheckAllPerkRows() {
    // One bonus rebuild per pass: rows do not change while this runs.
    const cacheWasActive = _bonusCacheActive;
    if (!cacheWasActive) beginBonusCache();
    try {
        document.querySelectorAll('#prog-list .prog-row, #extra-perk-list .prog-row').forEach(row => {
            const name = (row.querySelector('.prog-name-input')?.value || '').trim();
            if (!name) return;
            const perk = PERKS_DATA.find(p => p.name.toUpperCase() === name.toUpperCase())
                || PERKS_DATA.find(p => name.toUpperCase().startsWith(p.name.toUpperCase()));
            if (perk) checkPerkRequirements(row, perk);
        });
    } finally {
        if (!cacheWasActive) endBonusCache();
    }
}

function selectPerkInRow(row, perkName) {
    if (_acCloseTimer) { clearTimeout(_acCloseTimer); _acCloseTimer = null; }
    const perk = PERKS_DATA.find(p => p.name === perkName);
    if (!perk) return;
    const blockedReason = hardercoreBlockedReason(perk);
    if (blockedReason) { showToast(`${perk.name.toUpperCase()} — ${blockedReason}`, 'warning'); return; }

    const nameInput = row.querySelector('.prog-name-input');
    const dropdown = row.querySelector('.prog-ac-dropdown');
    const info = row.querySelector('.prog-perk-info');
    const reqEl = row.querySelector('.prog-perk-req');
    const descEl = row.querySelector('.prog-perk-desc');
    const badge = row.querySelector('.prog-rank-badge');
    const clearBtn = row.querySelector('.prog-clear-btn');

    nameInput.value = perk.name;
    dropdown.style.display = 'none';
    dropdown.innerHTML = '';

    reqEl.textContent = 'REQ: ' + perk.req;
    descEl.textContent = perk.desc;
    info.style.display = 'block';

    // Add zoom button if not already there
    let zoomBtn = info.querySelector('.perk-zoom-btn');
    if (!zoomBtn) {
        zoomBtn = document.createElement('button');
        zoomBtn.className = 'perk-zoom-btn';
        zoomBtn.title = 'EXPAND TEXT';
        zoomBtn.textContent = '⊕ ZOOM';
        info.appendChild(zoomBtn);
    }
    zoomBtn.onclick = () => openPerkZoom(perk.name, perk.req, perk.desc);

    // Add conditional toggle for perks with situational bonuses
    let existingCondToggle = row.querySelector('.cond-toggle-row');
    if (existingCondToggle) existingCondToggle.remove();
    if (CONDITIONAL_PERK_NAMES && CONDITIONAL_PERK_NAMES.has(perk.name)) {
        const isActive = isConditionalActive(perk.name);
        const safeName = perk.name.replace(/'/g, "\\'");
        const ctxLabel = (typeof COND_TOGGLE_LABELS !== 'undefined' && COND_TOGGLE_LABELS[perk.name]) || 'ACTIVE';
        const condDiv = document.createElement('div');
        condDiv.className = 'cond-toggle-row';
        condDiv.innerHTML = `
            <span class="cond-toggle-label">
                <span class="cond-icon">⚡</span>
                <span class="cond-toggle-ctx-label">${ctxLabel}</span>
                <span class="cond-toggle-hint-text">(display only)</span>
            </span>
            <label class="cond-toggle-lbl">
                <input type="checkbox" class="cond-toggle-input" ${isActive?'checked':''}
                    onchange="setConditionalToggle('${safeName}', this.checked)">
                <span class="cond-toggle-track"><span class="cond-toggle-thumb"></span></span>
            </label>`;
        info.insertAdjacentElement('afterend', condDiv);
    }

    const multiRank = perk.ranks > 1;
    badge.textContent = multiRank ? `★ ${perk.ranks} RANKS` : `1 RANK`;
    badge.style.display = 'inline';
    badge.classList.toggle('multi', multiRank);
    clearBtn.style.display = 'inline';
    row.classList.add('has-perk');

    // Check requirements against current level + SPECIAL. During hydrate the
    // rows are still filling and the bonus cache is off, so the single
    // end-of-hydrate reCheckAllPerkRows() pass handles this instead.
    if (!_hydrating) checkPerkRequirements(row, perk);

    // If Intense Training / Tag! / Action Star — only trigger interactive modal when NOT hydrating
    if (!_hydrating) {
        if (perk.name.trim().toUpperCase() === 'INTENSE TRAINING') {
            openITModal(perk.name, perk.req, row);
        }
        if (perk.name.trim().toUpperCase() === 'TAG!') {
            setTimeout(() => openTagModal(), 80);
        }
        if (perk.name.trim().toUpperCase() === 'ACTION STAR') {
            setTimeout(() => openActionStarModal(row), 80);
        }
    }

    triggerAutosave();
}

function tryHydratePerkRow(row, name) {
    if (!name) return;
    const perk = PERKS_DATA.find(p => p.name.toUpperCase() === name.toUpperCase())
        || PERKS_DATA.find(p => name.toUpperCase().startsWith(p.name.toUpperCase()));
    if (perk) {
        selectPerkInRow(row, perk.name);
        // Restore actual typed name (may include IT annotation)
        row.querySelector('.prog-name-input').value = name;
    } else {
        // Plain text — just show it, no extra info
        row.querySelector('.prog-name-input').value = name;
    }
}

function clearProgRow(btn) {
    const row = btn.closest('.prog-row');
    const nameInput = row.querySelector('.prog-name-input');
    const oldName = (nameInput.value || '').trim();
    // Revert Intense Training's SPECIAL +1 when its row is cleared
    const it = oldName.match(/^Intense Training \(\+1 (STR|PER|END|CHA|INT|AGI|LCK)\)/i);
    if (it && (special[it[1]] || 5) > 1) special[it[1]] -= 1;
    // Clear the 4th-skill designation when the Tag! row is cleared
    const baseName = oldName.replace(/\s*[\[(].*?[\])]$/, '').trim().toUpperCase();
    if (baseName === 'TAG!' && _fourthTagSkill) _fourthTagSkill = null;
    // Purge conditional toggle state + widget when a conditional perk row is cleared
    const condBase = oldName.replace(/\s*[\[(].*?[\])]$/, '').trim();
    if (CONDITIONAL_PERK_NAMES && CONDITIONAL_PERK_NAMES.has(condBase)) {
        delete conditionalToggles[condBase];
    }
    const toggleRow = row.querySelector('.cond-toggle-row');
    if (toggleRow) toggleRow.remove();
    nameInput.value = '';
    row.querySelector('.prog-notes-input').value = '';
    row.querySelector('.prog-perk-info').style.display = 'none';
    row.querySelector('.prog-rank-badge').style.display = 'none';
    row.querySelector('.prog-clear-btn').style.display = 'none';
    row.classList.remove('has-perk', 'req-fail');
    const warn = row.querySelector('.prog-req-warning');
    if (warn) { warn.style.display = 'none'; warn.innerHTML = ''; }
    updateAll();
    triggerAutosave();
}

function makeProgRow(levelLabel, isTrait, removable) {
    const tagClass = isTrait ? 'lvl-tag is-trait' : 'lvl-tag';
    const removeBtn = removable
        ? `<button onclick="this.closest('.prog-row').remove();updateAll();triggerAutosave();" style="margin-left:auto;font-size:0.6rem;border:1px solid rgba(255,0,0,0.4);color:rgba(255,80,80,0.8);padding:2px 8px;cursor:pointer;background:rgba(255,0,0,0.05);border-bottom:1px solid rgba(255,0,0,0.4)!important;">✕ REMOVE</button>`
        : '';
    return `<div class="prog-row">
        <div class="prog-card-header">
            <span class="${tagClass}">${levelLabel}</span>
            <span class="prog-rank-badge"></span>
            <button class="prog-clear-btn" onclick="clearProgRow(this)">✕ CLEAR</button>
            ${removeBtn}
        </div>
        <div class="prog-input-wrap">
            <input type="text" class="prog-name-input" autocomplete="off"
                placeholder="TYPE TO SEARCH PERKS..."
                oninput="onProgNameInput(this)"
                onkeydown="onProgNameKey(event,this)"
                onblur="scheduleCloseAC(this)"
                onfocus="onProgNameInput(this)">
            <div class="prog-ac-dropdown"></div>
        </div>
        <div class="prog-perk-info">
            <div class="prog-req-warning" style="display:none;"></div>
            <div class="prog-perk-req"></div>
            <div class="prog-perk-desc"></div>
        </div>
        <input type="text" class="prog-notes-input" placeholder="NOTES / REQUIREMENTS..." oninput="triggerAutosave()">
    </div>`;
}

function renderProgression() {
    const div = document.getElementById('prog-list');
    const traitDiv = document.getElementById('level-up-traits-list');
    // Save current trait slot choices before wiping
    const savedTraits = {};
    (traitDiv || div).querySelectorAll('.trait-slot-row').forEach(r => {
        const id = r.id, chosen = r.getAttribute('data-chosen') || '';
        if (id && chosen) savedTraits[id] = chosen;
    });
    div.innerHTML = '';
    if (traitDiv) traitDiv.innerHTML = '';
    // Level progression rows (starting traits are managed separately).
    // Level-up trait slots (every 4 levels from 5) live in the visible
    // TRAITS & IMPLANTS tab, not the hidden ghost perk store.
    for(let i=2; i<=50; i++) {
        // Normal mode keeps its existing even-level rows even while humbled;
        // hardercore lays out only the levels that actually grant a perk.
        const isP = hardercore ? isPerkLevelForCharLevel(i) : (i % 2 === 0);
        const isT = (i>=5 && (i-5)%4===0);
        if(isP) div.insertAdjacentHTML('beforeend', makeProgRow(`LVL ${i} PERK`, false, false));
        if(isT) {
            const slotId = `trait-slot-lvl-${i}`;
            // Only render rows for traits that have actually been taken - no
            // pre-populated empty slots (rows appear when a trait is taken via level-up)
            if (savedTraits[slotId]) {
                (traitDiv || div).insertAdjacentHTML('beforeend', makeTraitRow(slotId, `LVL ${i} TRAIT`, savedTraits[slotId]));
            }
        }
    }
}

function syncTagLimit() {
    const cbs = Array.from(document.querySelectorAll('#tag-area input'));
    const count = cbs.filter(c => c.checked).length;
    const locked = isCreationLocked();
    cbs.forEach(c => {
        const item = c.parentElement;
        const marker = item.querySelector('.tag-marker');
        if (locked) {
            // Creation choices are locked after the first level-up — all tag toggles frozen
            c.disabled = true;
            item.classList.add('locked');
            item.classList.add('creation-locked');
            if (marker) marker.textContent = c.checked ? '[X]' : '[ ]';
        } else if(!c.checked && count >= 3) {
            c.disabled = true;
            item.classList.add('locked');
            if (marker) marker.textContent = '[ ]';
        } else {
            c.disabled = false;
            item.classList.remove('locked');
            item.classList.remove('creation-locked');
            if (marker) marker.textContent = c.checked ? '[X]' : '[ ]';
        }
    });
}

function toggleTag(itemEl) {
    const cb = itemEl.querySelector('input[type="checkbox"]');
    if (!cb || cb.disabled) return;
    if (!cb.checked) {
        // Enforce the 3-tag limit even when rapid clicks outpace the re-render
        const count = Array.from(document.querySelectorAll('#tag-area input:checked')).length;
        if (count >= 3) {
            showToast('MAX 3 TAGGED SKILLS — clear one first to tag another.', 3000);
            return;
        }
    }
    cb.checked = !cb.checked;
    syncTagLimit();
    const marker = itemEl.querySelector('.tag-marker');
    if (marker) marker.textContent = cb.checked ? '[X]' : '[ ]';
    triggerAutosave();
}

/* ===== AUTOSAVE & PERSISTENCE ===== */
let _autosaveDebounce = null;
let _undoPushTimer = null;
function triggerAutosave() {
    // Debounce undo snapshots: typing bursts collapse to one push instead of
    // serializing the whole build on every keystroke.
    clearTimeout(_undoPushTimer);
    _undoPushTimer = setTimeout(pushUndoState, 400);
    clearTimeout(_autosaveDebounce);
    _autosaveDebounce = setTimeout(() => {
        try {
            const data = collectData();
            localStorage.setItem('Nuclear_Sunset_Permanent_Vault', JSON.stringify(data));
            document.getElementById('sync-status').innerText = "V_MEMORY_SYNCED_" + new Date().toLocaleTimeString();
        } catch(e) {
            console.warn('Autosave failed (storage unavailable):', e);
            const s = document.getElementById('sync-status');
            if (s) s.innerText = 'V_MEMORY_SYNC_FAILED';
        }
        updateAll();
        updateUnsavedIndicator();
    }, 150);
}

const SNAPSHOT_KEY = 'NS_LastSavedSnapshot';
function _updateSavedSnapshot() {
    try { localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(collectData())); } catch(e) {}
    updateUnsavedIndicator();
}

function updateUnsavedIndicator() {
    const el = document.getElementById('unsaved-badge');
    if (!el) return;
    let snap = null;
    try { snap = localStorage.getItem(SNAPSHOT_KEY); } catch(e) {}
    const dirty = !!snap && snap !== JSON.stringify(collectData());
    el.style.display = dirty ? 'inline-block' : 'none';
}

function collectData() {
    const questChecks = Array.from(document.querySelectorAll('#quest-list-container input')).map(i => i.checked);
    const collChecks = Array.from(document.querySelectorAll('#coll-list input')).map(i => i.checked);
    regionalStorage[origin].quests = questChecks;
    regionalStorage[origin].colls = collChecks;
    return {
        name: document.getElementById('char-name').value, special, mode, hardercore: !!hardercore, origin,
        regionalStorage,
        notes: document.getElementById('user-notes').value,
        tags: Array.from(document.querySelectorAll('#tag-area input')).map(i => i.checked),
        traits: LEVEL_UP_TRAIT_LEVELS.map(lvl => {
            const row = document.getElementById('trait-slot-lvl-' + lvl);
            return row ? (row.getAttribute('data-chosen') || '') : '';
        }),
        // Note: startingTraits is serialized separately
        perks: Array.from(document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)')).map(r => [
            r.querySelector('.prog-name-input')?.value || '',
            r.querySelector('.prog-notes-input')?.value || ''
        ]),
        extraPerks: Array.from(document.querySelectorAll('#extra-perk-list .prog-row')).map(r => [
            r.querySelector('.prog-name-input')?.value || '',
            r.querySelector('.prog-notes-input')?.value || '',
            r.getAttribute('data-grant-trait') || '',
            r.getAttribute('data-grant-level') || ''
        ]),
        weapons: Array.from(document.querySelectorAll('#weapon-list .gear-card')).map(c => { const ins = c.querySelectorAll('.gear-field-input'); const sel = c.querySelector('.gear-skill-type-select'); return [ins[0]?.value||'', ins[1]?.value||'', ins[2]?.value||'', ins[3]?.value||'', sel?.value||'', ins[4]?.value||'']; }),
        armor: Array.from(document.querySelectorAll('#armor-list .gear-card')).map(c => { const ins = c.querySelectorAll('.gear-field-input'); const sel = c.querySelector('.gear-field-select'); return [ins[0]?.value||'', ins[1]?.value||'', sel?.value||'LIGHT', ins[2]?.value||'', ins[3]?.value||'', ins[4]?.value||'']; }),
        quests: questChecks,
        colls: collChecks,
        uniWpns: Array.from(document.querySelectorAll('.u-wpn-check')).map(i => i.checked),
        uniArmor: Array.from(document.querySelectorAll('.u-armor-check')).map(i => i.checked),
        skillPoints, charLevel, buildKarma,
        skillBooksFound: { CW: Object.fromEntries(skills.map(s => [s, [...(skillBooksFound.CW?.[s]||[])]])), MW: Object.fromEntries(skills.map(s => [s, [...(skillBooksFound.MW?.[s]||[])]])) },
        humbledLevel, humbledReductions, hasBeenHumbled,
        implantsTaken, rewardPerksList, internalizedTraitsList, gearEffectsList,
        fourthTagSkill: _fourthTagSkill || null,
        startingTraits: startingTraits,
        skillHistory: skillHistory,
        conditionalToggles: conditionalToggles,
        perkWishlist: perkWishlist || [],
        currentBuildName: currentBuildName || 'Current Build',
        levelUpBonuses: levelUpBonuses || [],
        forceEnable: _forceEnable,
        companions: companions.map(c => ({ name: c.name, butchBonus: c.butchBonus || null }))
    };
}


function exportBuild() {
    const data = collectData();
    const name = (data.name || 'dweller').replace(/[^a-zA-Z0-9_-]/g, '_');
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.nsbuild`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Build exported!', 'success');
}

function importBuildFromFile(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
        try {
            const raw = JSON.parse(ev.target.result);
            const safe = sanitizeImport(raw);
            if (!safe) {
                showToast('Import failed: Invalid file format', 'error');
                return;
            }
            clearArchetypeTheme();
            hydrate(safe);
            showToast('Build loaded successfully!', 'success');
        } catch(err) {
            showToast('Import failed: Could not parse JSON file', 'error');
        }
    };
    reader.readAsText(file);
}

let _importInput = null;
function importBuild() {
    if (!_importInput) {
        _importInput = document.createElement('input');
        _importInput.type = 'file';
        _importInput.accept = '.nsbuild,.json';
        _importInput.style.display = 'none';
        _importInput.addEventListener('change', () => {
            if (_importInput.files[0]) importBuildFromFile(_importInput.files[0]);
            _importInput.value = '';
        });
        document.body.appendChild(_importInput);
    }
    _importInput.click();
}

// Drag-and-drop import on the planner
let _dropOverlay = null;
function _initDragDrop() {
    if (_dropOverlay) return;
    _dropOverlay = document.createElement('div');
    _dropOverlay.id = 'drop-overlay';
    _dropOverlay.innerHTML = '<div class="drop-msg">DROP .nsbuild FILE TO LOAD BUILD</div>';
    _dropOverlay.style.cssText = 'display:none;position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.75);align-items:center;justify-content:center;pointer-events:none;';
    document.body.appendChild(_dropOverlay);

    let dragCount = 0;
    document.addEventListener('dragenter', e => {
        e.preventDefault();
        dragCount++;
        if (dragCount === 1) _dropOverlay.style.display = 'flex';
    });
    document.addEventListener('dragleave', e => {
        e.preventDefault();
        dragCount--;
        if (dragCount <= 0) { dragCount = 0; _dropOverlay.style.display = 'none'; }
    });
    document.addEventListener('dragover', e => e.preventDefault());
    document.addEventListener('drop', e => {
        e.preventDefault();
        dragCount = 0;
        _dropOverlay.style.display = 'none';
        const file = e.dataTransfer?.files?.[0];
        if (file && (file.name.endsWith('.nsbuild') || file.name.endsWith('.json'))) {
            importBuildFromFile(file);
        } else {
            showToast('Drop a .nsbuild or .json file', 'error');
        }
    });
}
// Initialize on first interaction
document.addEventListener('DOMContentLoaded', () => setTimeout(_initDragDrop, 100));

function hydrate(d) {
    if(!d) return;
    _hydrating = true;
    special = d.special;
    if (d.skillPoints && typeof d.skillPoints === 'object') {
        skills.forEach(s => { skillPoints[s] = typeof d.skillPoints[s] === 'number' ? d.skillPoints[s] : 0; });
    } else {
        skills.forEach(s => { skillPoints[s] = 0; });
    }
    charLevel = (typeof d.charLevel === 'number' && d.charLevel >= 1) ? d.charLevel : 1;
    buildKarma = d.buildKarma || 'neutral';
    // Detect format: new per-origin { CW: { BARTER: [0,2] } } vs old flat { BARTER: N }
    if (d.skillBooksFound && typeof d.skillBooksFound === 'object') {
        if ('CW' in d.skillBooksFound && typeof d.skillBooksFound.CW === 'object') {
            // New per-origin format (arrays of indices or legacy flat counts)
            skills.forEach(s => {
                const cw = d.skillBooksFound.CW[s];
                const mw = d.skillBooksFound.MW[s];
                if (Array.isArray(cw)) {
                    skillBooksFound.CW[s] = cw.filter(i => typeof i === 'number' && i >= 0);
                } else if (typeof cw === 'number' && cw > 0) {
                    // Migration: old per-origin flat count → array of first N indices
                    skillBooksFound.CW[s] = Array.from({length: cw}, (_, i) => i);
                } else {
                    skillBooksFound.CW[s] = [];
                }
                if (Array.isArray(mw)) {
                    skillBooksFound.MW[s] = mw.filter(i => typeof i === 'number' && i >= 0);
                } else if (typeof mw === 'number' && mw > 0) {
                    skillBooksFound.MW[s] = Array.from({length: mw}, (_, i) => i);
                } else {
                    skillBooksFound.MW[s] = [];
                }
            });
        } else {
            // Old flat format — migrate: assign combined total to the origin of the loaded data
            const targetOrigin = d.origin || origin;
            skills.forEach(s => {
                const v = parseInt(d.skillBooksFound[s]);
                const val = (!isNaN(v) && v >= 0) ? v : 0;
                skillBooksFound[targetOrigin][s] = Array.from({length: val}, (_, i) => i);
                skillBooksFound[targetOrigin === 'CW' ? 'MW' : 'CW'][s] = [];
            });
        }
    } else {
        resetSkillBooksFound();
    }
    humbledLevel = (typeof d.humbledLevel === 'number') ? d.humbledLevel : 0;
    humbledReductions = (d.humbledReductions && typeof d.humbledReductions === 'object') ? d.humbledReductions : {};
    hasBeenHumbled = !!d.hasBeenHumbled;
    document.getElementById('char-name').value = d.name || "";
    document.getElementById('user-notes').value = d.notes || "";
    if(d.regionalStorage) regionalStorage = d.regionalStorage;
    implantsTaken = d.implantsTaken || {};
    rewardPerksList = Array.isArray(d.rewardPerksList) ? d.rewardPerksList : [];
    internalizedTraitsList = Array.isArray(d.internalizedTraitsList) ? d.internalizedTraitsList.map(it => ({ name: sanitizeStr(it?.name||''), notes: sanitizeStr(it?.notes||''), level: Math.max(5, Math.min(50, Math.floor(Number(it?.level) || 5))) })) : [];
    gearEffectsList = Array.isArray(d.gearEffectsList) ? d.gearEffectsList : [];
    _fourthTagSkill = d.fourthTagSkill || null;
    // If we have a 4th tag skill, ensure its checkbox is checked in the tag area
    if (_fourthTagSkill) {
        const skills_list = ['BARTER','BIG GUNS','ENERGY WEAPONS','EXPLOSIVES','GUNS','LOCKPICK','MEDICINE','MELEE WEAPONS','REPAIR','SCIENCE','SNEAK','SPEECH','SURVIVAL','UNARMED'];
        const skillIdx = skills_list.indexOf(_fourthTagSkill);
        const tagCbs = document.querySelectorAll('#tag-area input');
        if (skillIdx >= 0 && tagCbs[skillIdx]) {
            tagCbs[skillIdx].checked = true;
            const marker = tagCbs[skillIdx].parentElement.querySelector('.tag-marker');
            if (marker) marker.textContent = '[X]';
        }
    }
    startingTraits = Array.isArray(d.startingTraits) ? d.startingTraits : [];
    if (hardercore) {
        let _nonWw = 0;
        startingTraits = startingTraits.filter(t => {
            const n = ((t && t.name) || '').trim().toLowerCase();
            if (n === 'wild wasteland') return true;
            if (_nonWw >= 5) return false;
            _nonWw++;
            return true;
        });
    }
    skillHistory = Array.isArray(d.skillHistory) ? d.skillHistory : [];
    companions = Array.isArray(d.companions)
        ? d.companions.map(c => ({
            name: c && c.name,
            butchBonus: (c && (c.butchBonus === 'improved' || c.butchBonus === 'worsened')) ? c.butchBonus : null
        })).filter(c => COMPANIONS_DATA.some(x => x.name === c.name))
        : [];
    conditionalToggles = (d.conditionalToggles && typeof d.conditionalToggles === 'object')
        ? Object.fromEntries(Object.entries(d.conditionalToggles).filter(([k,v]) => typeof k === 'string' && typeof v === 'boolean' && !isKarmaDrivenConditional(k)))
        : {};
    perkWishlist = Array.isArray(d.perkWishlist) ? d.perkWishlist : [];
    currentBuildName = d.currentBuildName || 'Current Build';
    levelUpBonuses = Array.isArray(d.levelUpBonuses) ? d.levelUpBonuses : [];
    hardercore = !!d.hardercore;
    setMode(d.mode, true);
    setOrigin(d.origin, true);
    _forceEnable = !!d.forceEnable;
    updateHardercoreUI();
    const tI = document.querySelectorAll('#tag-area input');
    d.tags.forEach((c, i) => {
        if(tI[i]) {
            tI[i].checked = c;
            const marker = tI[i].parentElement.querySelector('.tag-marker');
            if (marker) marker.textContent = c ? '[X]' : '[ ]';
        }
    });
    // Restore trait slots from saved traits array (legacy #trait-list element no longer used)
    document.getElementById('weapon-list').innerHTML = '';
    d.weapons.forEach(v => { addWeapon(); const c = document.querySelector('#weapon-list .gear-card:last-child'); const ins = c.querySelectorAll('.gear-field-input'); const sel = c.querySelector('.gear-skill-type-select'); if(ins[0]) ins[0].value = v[0]||''; if(ins[1]) ins[1].value = v[1]||''; if(ins[2]) ins[2].value = v[2]||''; if(ins[3]) ins[3].value = v[3]||''; if(sel && v[4]) sel.value = v[4]; if(ins[4]) ins[4].value = v[5]||''; updateWeaponBadge(c); });
    document.getElementById('armor-list').innerHTML = '';
    d.armor.forEach(v => { addArmor(); const c = document.querySelector('#armor-list .gear-card:last-child'); const ins = c.querySelectorAll('.gear-field-input'); const sel = c.querySelector('.gear-field-select'); if(ins[0]) ins[0].value = v[0]||''; if(ins[1]) ins[1].value = v[1]||''; if(sel && v[2]) { sel.value = v[2]; updateArmorBadge(sel); } if(ins[2]) ins[2].value = v[3]||''; if(ins[3]) ins[3].value = v[4]||''; if(ins[4]) ins[4].value = v[5]||''; });
    // Restore trait slots from saved traits array (level-indexed: index i -> LVL 5+i*4).
    // Rows are only shown for taken traits, so wipe any stale rows then create per trait.
    const traitList = document.getElementById('level-up-traits-list');
    if (traitList) traitList.innerHTML = '';
    if (d.traits && Array.isArray(d.traits)) {
        d.traits.forEach((traitName, i) => {
            if (!traitName) return;
            const slotId = 'trait-slot-lvl-' + (5 + i * 4);
            ensureTraitSlotRow(slotId);
            const row = document.getElementById(slotId);
            if (row) {
                row.setAttribute('data-chosen', traitName);
                // Rebuild the row so conditional traits get their ⚡ toggle rendered
                rerenderTraitSlot(slotId);
            }
        });
    }
    const pI = document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)');
    d.perks && d.perks.forEach((v, i) => {
        if(pI[i]) {
            tryHydratePerkRow(pI[i], v[0] || '');
            const ni = pI[i].querySelector('.prog-notes-input'); if(ni) ni.value = v[1] || '';
        }
    });
    document.getElementById('extra-perk-list').innerHTML = '';
    if (d.extraPerks) d.extraPerks.forEach(v => {
        addExtraPerk();
        const ep = document.querySelector('#extra-perk-list .prog-row:last-child');
        if(ep) {
            tryHydratePerkRow(ep, v[0] || '');
            const ni = ep.querySelector('.prog-notes-input'); if(ni) ni.value = v[1] || '';
            if (v[2]) ep.setAttribute('data-grant-trait', v[2]);
            if (v[3]) ep.setAttribute('data-grant-level', String(Math.max(1, Math.min(50, parseInt(v[3], 10) || 0))) || '');
            if (!v[3] && v[2]) {
                // Back-compat: derive granted-perk level from internalized trait level when possible
                const it = internalizedTraitsList.find(x => (x.name||'').trim().toLowerCase() === String(v[2]).trim().toLowerCase());
                if (it) ep.setAttribute('data-grant-level', String(Math.max(5, Math.min(50, Number(it.level) || 5))));
            }
        }
    });
    syncInternalizedTraitGrantLevels();
    const uC = document.querySelectorAll('.u-wpn-check');
    if(d.uniWpns) d.uniWpns.forEach((c, i) => { if(uC[i]) { uC[i].checked = c; updateUniqueMarker(uC[i]); } });
    const uA = document.querySelectorAll('.u-armor-check');
    if(d.uniArmor) d.uniArmor.forEach((c, i) => { if(uA[i]) { uA[i].checked = c; updateUniqueMarker(uA[i]); } });
    _hydrating = false;
    syncForceButtons();
    updateAll();
    reCheckAllPerkRows();
    renderImplants();
    renderRewardPerksList();
    renderInternalizedTraitsList();
    renderGearEffectsList();
    renderStartingTraitsList();
    if (document.getElementById('tab-skilllog')?.style.display !== 'none') {
        renderSkillLog();
    }
}

/* ===== BUILD ARCHETYPES SYSTEM ===== */

function openArchetypesModal() {
    const modal = document.getElementById('archetypes-modal');
    if (!modal) return;
    renderArchetypeGrid();
    document.getElementById('archetype-detail').style.display = 'none';
    modal.style.display = 'flex';
}

function closeArchetypesModal() {
    const modal = document.getElementById('archetypes-modal');
    if (modal) modal.style.display = 'none';
}

let _selectedArchetypeId = null;

function renderArchetypeGrid() {
    const grid = document.getElementById('archetype-grid');
    if (!grid || typeof ARCHETYPES_DATA === 'undefined') return;
    // Build the grid once. Selecting a card only toggles classes, so opening
    // and browsing the roster no longer rewrites every card on each click.
    if (grid.dataset.rendered === '1' && grid.children.length === ARCHETYPES_DATA.length) {
        updateArchetypeSelection();
        return;
    }
    grid.dataset.rendered = '1';
    grid.innerHTML = ARCHETYPES_DATA.map(a => {
        return `<div class="archetype-card" data-arch-id="${a.id}" data-arch-color="${a.color}" onclick="selectArchetype('${a.id}')">
            <div class="archetype-card-icon" style="background:${a.color}22;border-color:${a.color}55;color:${a.color};">${a.icon}</div>
            <div class="archetype-card-body">
                <div class="archetype-name">${a.name}</div>
                <div class="archetype-tagline">${a.tagline}</div>
                <div class="archetype-badges">
                    <span class="archetype-badge" style="text-transform:capitalize;">${a.buildKarma.replace('-',' ')}</span>
                </div>
            </div>
        </div>`;
    }).join('');
    updateArchetypeSelection();
}

function updateArchetypeSelection() {
    const grid = document.getElementById('archetype-grid');
    if (!grid) return;
    grid.querySelectorAll('.archetype-card').forEach(card => {
        const isSel = card.dataset.archId === _selectedArchetypeId;
        card.classList.toggle('archetype-selected', isSel);
        card.style.borderColor = isSel ? (card.dataset.archColor || '') : 'rgba(255,255,255,0.1)';
    });
}

function selectArchetype(id) {
    _selectedArchetypeId = id;
    updateArchetypeSelection();
    const a = ARCHETYPES_DATA.find(x => x.id === id);
    if (!a) return;

    const detail = document.getElementById('archetype-detail');
    if (!detail) return;

    // Archetype builds are stored directly in ARCHETYPES_DATA (no share codes)
    const bd = a.build || a;

    const skillNames = ['BARTER','BIG GUNS','ENERGY WEAPONS','EXPLOSIVES','GUNS','LOCKPICK','MEDICINE','MELEE WEAPONS','REPAIR','SCIENCE','SNEAK','SPEECH','SURVIVAL','UNARMED'];
    const taggedSkills = skillNames.filter((_,i) => bd.tags && bd.tags[i]);

    const perkLvls = [];
    for (let i = 2; i <= (bd.charLevel || 30); i++) {
        if (i % 2 === 0) perkLvls.push(i);
    }

    const specHtml = ['STR','PER','END','CHA','INT','AGI','LCK'].map(k => {
        const v = (bd.special && bd.special[k]) || 0;
        const bars = Array.from({length:10},(_,i)=>`<span class="aspec-pip${i<v?' aspec-pip-on':''}"></span>`).join('');
        return `<div class="aspec-row"><span class="aspec-key">${k}</span>${bars}<span class="aspec-num">${v}</span></div>`;
    }).join('');

    const allPerks = (bd.perks || []).filter(p => p && p[0]);
    const perksPreview = allPerks.slice(0, 8).map((p, i) =>
        `<div class="arch-perk-row"><span class="arch-perk-lvl">LVL ${perkLvls[i] || '?'}</span><span class="arch-perk-name">${p[0]}</span></div>`
    ).join('');
    const remaining = allPerks.length - 8;

    const traitNames = (bd.startingTraits || []).map(t => t.name).join(', ') || 'None';

    // Description: the Vault-Tec dossier on the archetype meta entry.
    const descText = a.description || '';

    detail.style.display = 'block';
    detail.innerHTML = `
    <div class="archetype-detail-box" style="border-color:${a.color}44;">
        <div class="arch-detail-header" style="border-bottom-color:${a.color}33;">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
                <div class="archetype-card-icon" style="background:${a.color}22;border-color:${a.color}55;color:${a.color};font-size:1.5rem;width:44px;height:44px;">${a.icon}</div>
                <div>
                    <div style="font-size:0.95rem;font-weight:bold;letter-spacing:1px;color:var(--pip-color);">${a.name}</div>
                    <div style="font-size:0.65rem;opacity:0.6;margin-top:2px;">${a.tagline}</div>
                </div>
            </div>
            ${descText ? `<p style="font-size:0.68rem;opacity:0.7;line-height:1.7;margin:0;overflow-wrap:break-word;white-space:pre-line;">${descText}</p>` : ''}
        </div>
        <div class="arch-detail-cols">
            <div class="arch-detail-col">
                <div class="arch-section-label">S.P.E.C.I.A.L.</div>
                <div class="aspec-grid">${specHtml}</div>
                <div class="arch-section-label" style="margin-top:12px;">TAGGED SKILLS</div>
                <div style="font-size:0.72rem;color:var(--pip-color);letter-spacing:0.5px;">${taggedSkills.join(' · ') || 'None'}</div>
                <div class="arch-section-label" style="margin-top:12px;">STARTING TRAITS</div>
                <div style="font-size:0.72rem;color:#c8a0ff;letter-spacing:0.5px;">${traitNames}</div>
            </div>
            <div class="arch-detail-col">
                <div class="arch-section-label">SUGGESTED PERK PATH (LVL 2–${perkLvls[Math.min(7, allPerks.length - 1)] || '?'})</div>
                ${perksPreview}
                ${remaining > 0 ? `<div style="font-size:0.6rem;opacity:0.4;margin-top:6px;letter-spacing:1px;">+ ${remaining} MORE PERKS LOADED INTO BUILD</div>` : ''}
            </div>
        </div>
        <div style="margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.07);display:flex;gap:10px;flex-wrap:wrap;">
            <button class="action-btn" onclick="loadArchetype('${a.id}')"
                style="background:${a.color}22;border-color:${a.color};color:${a.color};font-size:0.72rem;padding:8px 20px;flex:1;letter-spacing:1px;">
                ◈ LOAD THIS ARCHETYPE
            </button>
            <button class="action-btn cmp-open-btn" onclick="openCompareModal({ returnTo: 'archetypes', right: 'arch:${a.id}' })"
                style="border-color:#ffd860;color:#ffd860;">
                ⚖ COMPARE
            </button>
            <button class="modal-cancel-btn" onclick="closeArchetypesModal()" style="font-size:0.68rem;padding:8px 16px;">CANCEL</button>
        </div>
        <div style="font-size:0.58rem;opacity:0.35;margin-top:10px;text-align:center;letter-spacing:1px;">
            ★ LOADING WILL OVERWRITE YOUR CURRENT BUILD — EXPORT FIRST IF YOU WANT TO KEEP IT
        </div>
    </div>`;
    detail.scrollIntoView({ block:'nearest' });
}

async function loadArchetype(id) {
    const a = ARCHETYPES_DATA.find(x => x.id === id);
    if (!a) return;
    const confirmed = await showConfirmDialog({
        title: 'LOAD ARCHETYPE',
        message: 'Load "' + escHtml(a.name).toUpperCase() + '"?<br><span style="opacity:0.6; font-size:0.85em;">This will overwrite your current build. Export first if you want to keep it.</span>',
        confirmText: 'LOAD',
        cancelText: 'CANCEL',
        isDanger: true
    });
    if (!confirmed) return;
    // Embedded full build data (modern) — hydrate directly
    if (a.build) {
        const safe = sanitizeImport(a.build);
        if (!safe) { showAlertDialog({ title: 'ARCHETYPE DATA VALIDATION FAILED', message: 'This archetype could not be loaded from its embedded data.' }); return; }
        closeArchetypesModal();
        _selectedArchetypeId = null;
        hydrate(safe);
        applyArchetypeTheme(id, true);
        nsAudio.diceRoll();
        showPerkToastMsg('ARCHETYPE LOADED: ' + a.name.toUpperCase());
        triggerAutosave();
        const btn = document.getElementById('tab-btn-prog');
        if (btn) {
            btn.style.boxShadow = '0 0 12px var(--pip-color)';
            btn.style.background = 'var(--pip-color)';
            btn.style.color = 'black';
            setTimeout(() => { if (!btn.classList.contains('active')) { btn.style.boxShadow=''; btn.style.background=''; btn.style.color=''; } }, 1200);
        }
        return;
    }
    // Legacy full-data archetype (no embedded build)
    const buildData = {
        name: a.name,
        notes: a.notes || ('Archetype: ' + a.name + ' — ' + a.tagline),
        mode: a.mode,
        origin: a.origin,
        buildKarma: a.buildKarma,
        special: Object.assign({}, a.special),
        tags: a.tags.slice(),
        traits: a.traits ? a.traits.slice() : Array(12).fill(''),
        startingTraits: a.startingTraits ? a.startingTraits.map(t => ({ name: t.name })) : [],
        perks: a.perks.slice(),
        extraPerks: [],
        weapons: [],
        armor: [],
        quests: [],
        colls: [],
        uniWpns: a.uniWpns ? a.uniWpns.slice() : [],
        uniArmor: a.uniArmor ? a.uniArmor.slice() : [],
        skillPoints: a.skillPoints ? Object.assign({}, a.skillPoints) : Object.fromEntries(skills.map(s => [s, 0])),
        skillBooksFound: { CW: Object.fromEntries(skills.map(s => [s, []])), MW: Object.fromEntries(skills.map(s => [s, []])) },
        charLevel: a.charLevel || 1,
        skillHistory: a.skillHistory ? a.skillHistory.slice() : [],
        conditionalToggles: {},
        implantsTaken: a.implantsTaken ? Object.assign({}, a.implantsTaken) : {},
        rewardPerksList: [],
        internalizedTraitsList: [],
        fourthTagSkill: (() => {
            // Detect 4th tag skill if build has Tag! perk in its perks list
            const hasTagPerk = a.perks.some(p => p && p[0] && p[0].trim().toUpperCase() === 'TAG!');
            if (!hasTagPerk) return null;
            // Starting tags come from a.tags boolean array
            const skillNames = ['BARTER','BIG GUNS','ENERGY WEAPONS','EXPLOSIVES','GUNS','LOCKPICK','MEDICINE','MELEE WEAPONS','REPAIR','SCIENCE','SNEAK','SPEECH','SURVIVAL','UNARMED'];
            const startingTagged = new Set(skillNames.filter((_, i) => a.tags[i]));
            // Find any skill in the last skillHistory entry's tagged array that isn't a starting tag
            const lastEntry = a.skillHistory && a.skillHistory[a.skillHistory.length - 1];
            if (lastEntry && Array.isArray(lastEntry.tagged)) {
                const fourth = lastEntry.tagged.find(s => !startingTagged.has(s));
                if (fourth) return fourth;
            }
            return null;
        })(),
        perkWishlist: [],
        currentBuildName: a.name,
        levelUpBonuses: a.levelUpBonuses ? a.levelUpBonuses.slice() : [],
        humbledLevel: 0,
        humbledReductions: {},
        hasBeenHumbled: false,
        regionalStorage: { CW:{quests:[],colls:[]}, MW:{quests:[],colls:[]} },
    };
    const safe = sanitizeImport(buildData);
    if (!safe) { showAlertDialog({ title: 'ARCHETYPE LOAD ERROR', message: 'This archetype could not be loaded.' }); return; }
    closeArchetypesModal();
    _selectedArchetypeId = null;
    hydrate(safe);
    applyArchetypeTheme(id, true);
    nsAudio.diceRoll();
    showPerkToastMsg('ARCHETYPE LOADED: ' + a.name.toUpperCase());
    triggerAutosave();
    const btn = document.getElementById('tab-btn-prog');
    if (btn) {
        btn.style.boxShadow = '0 0 12px var(--pip-color)';
        btn.style.background = 'var(--pip-color)';
        btn.style.color = 'black';
        setTimeout(() => { if (!btn.classList.contains('active')) { btn.style.boxShadow=''; btn.style.background=''; btn.style.color=''; } }, 1200);
    }
}

async function purgeMemory() {
    const confirmed = await showConfirmDialog({
        title: '⚛ TOTAL ATOMIC ANNIHILATION',
        message: 'This will reset your current build to defaults. Your saved builds in Build Manager will be preserved. Continue?',
        confirmText: 'ANNIHILATE',
        cancelText: 'Cancel',
        isDanger: true
    });
    
    if (!confirmed) return;

    // Nuclear countdown — centered display
    const countdownEl = document.createElement('div');
    countdownEl.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);font-size:5rem;font-weight:bold;color:#ff2020;text-shadow:0 0 40px rgba(255,0,0,0.6),0 0 80px rgba(255,0,0,0.3);font-family:monospace;letter-spacing:0.1em;pointer-events:none;';
    document.body.appendChild(countdownEl);
    const countSteps = ['☢ 3', '☢ 2', '☢ 1', '☢ ANNIHILATING'];
    for (let i = 0; i < countSteps.length; i++) {
        countdownEl.textContent = countSteps[i];
        await new Promise(r => setTimeout(r, 1000));
    }
    countdownEl.remove();

    try {
        // Preserve saved builds and collapsed sections before nuking
        const savedBuildsBackup = localStorage.getItem('NS_SavedBuilds');
        const collapsedSectionsBackup = localStorage.getItem('collapsed_sections');
        const themeBackup = localStorage.getItem('ns_custom_theme');
        
        // Clear everything
        localStorage.clear();
        
        // Restore preserved data
        if (savedBuildsBackup) {
            localStorage.setItem('NS_SavedBuilds', savedBuildsBackup);
        }
        if (collapsedSectionsBackup) {
            localStorage.setItem('collapsed_sections', collapsedSectionsBackup);
        }
        if (themeBackup) {
            localStorage.setItem('ns_custom_theme', themeBackup);
        }
        
        // CRT shutdown effect
        const shroud = document.createElement('div');
        shroud.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#000;opacity:0;transition:opacity 0.4s;pointer-events:none;';
        document.body.appendChild(shroud);
        // Quick flicker then fade to black
        setTimeout(() => { shroud.style.opacity = '0.15'; }, 30);
        setTimeout(() => { shroud.style.opacity = '0'; }, 80);
        setTimeout(() => { shroud.style.opacity = '0.25'; }, 110);
        setTimeout(() => { shroud.style.opacity = '0'; }, 140);
        setTimeout(() => { shroud.style.transition = 'opacity 0.6s'; shroud.style.opacity = '1'; }, 180);
        await new Promise(r => setTimeout(r, 900));

        location.reload();
    } catch(e) {
        console.error('Purge failed:', e);
        showToast('Reset failed - check console for details', 'error');
    }
}
/* ═══════════════════════════════════════════════════════════════════════
   SHARE-CODE (NSB3/NSB5) SYSTEM REMOVED
   Legacy relic: archetype builds now embed their full data in data.js.
   No share-code encoding/decoding exists in the planner anymore.
═══════════════════════════════════════════════════════════════════════ */
/* ===== BUILD MANAGEMENT SYSTEM ===== */

// Load saved builds from localStorage
const BACKUP_VERSION = 1;
const BACKUP_REMINDER_DAYS = 7;

function _lastBackupTime() {
    try { return Number(localStorage.getItem('NS_LastBackup')) || 0; } catch(e) { return 0; }
}

function _markBackupDone() {
    try { localStorage.setItem('NS_LastBackup', String(Date.now())); } catch(e) {}
}

// Load saved builds; accepts versioned backups and legacy plain arrays
function loadSavedBuildsList() {
    let stored = null;
    try { stored = localStorage.getItem('NS_SavedBuilds'); } catch(e) {}
    let parsed = [];
    if (stored) {
        try { parsed = JSON.parse(stored); } catch(e) { parsed = []; }
    }
    if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.savedBuilds)) parsed = parsed.savedBuilds;
    savedBuilds = (Array.isArray(parsed) ? parsed : [])
        .filter(b => b && typeof b.name === 'string' && b.data)
        .map(b => ({ version: BACKUP_VERSION, ...b, timestamp: b.timestamp || Date.now() }));
    return savedBuilds;
}

// Save builds list to localStorage (versioned format)
function saveBuildsList() {
    try {
        localStorage.setItem('NS_SavedBuilds', JSON.stringify({
            version: BACKUP_VERSION,
            savedBuilds: savedBuilds
        }));
    } catch(e) {}
}

// Save current build to the builds list
async function saveCurrentBuild() {
    const name = await showPromptDialog({
        title: 'ENTER BUILD NAME',
        initial: currentBuildName || 'My Build',
        confirmText: 'SAVE'
    });
    if (!name) return;
    
    const buildData = collectData();
    buildData.currentBuildName = name;
    
    // Check if build with this name exists
    const existingIndex = savedBuilds.findIndex(b => b.name === name);
    
    if (existingIndex >= 0) {
        const confirmed = await showConfirmDialog({
            title: 'OVERWRITE BUILD',
            message: 'A saved build named "' + escHtml(name) + '" already exists. Overwrite it?',
            confirmText: 'OVERWRITE',
            cancelText: 'Cancel',
            isDanger: true
        });
        if (!confirmed) return;
        savedBuilds[existingIndex] = {
            name: name,
            data: buildData,
            timestamp: Date.now()
        };
    } else {
        savedBuilds.push({
            name: name,
            data: buildData,
            timestamp: Date.now()
        });
    }
    
    currentBuildName = name;
    saveBuildsList();
    _updateSavedSnapshot();
    showPerkToastMsg(`BUILD SAVED: ${name}`);
    renderBuildsManager();
}

// Load a build
function loadBuild(index) {
    if (index < 0 || index >= savedBuilds.length) return;
    
    const build = savedBuilds[index];
    const safe = sanitizeImport(build.data);
    if (safe) {
        clearArchetypeTheme();
        hydrate(safe);
        currentBuildName = build.name;
        _updateSavedSnapshot();
        showPerkToastMsg(`BUILD LOADED: ${build.name}`);
        closeBuildManager();
    }
}

// Delete a build
async function deleteBuild(index) {
    if (index < 0 || index >= savedBuilds.length) return;
    
    const build = savedBuilds[index];
    const confirmed = await showConfirmDialog({
        title: 'DELETE BUILD',
        message: 'Delete saved build "' + escHtml(build.name) + '"?',
        confirmText: 'DELETE',
        cancelText: 'Cancel',
        isDanger: true
    });
    if (!confirmed) return;
    
    savedBuilds.splice(index, 1);
    saveBuildsList();
    showPerkToastMsg(`BUILD DELETED`);
    renderBuildsManager();
}

// Duplicate a build
async function duplicateBuild(index) {
    if (index < 0 || index >= savedBuilds.length) return;
    
    const original = savedBuilds[index];
    const copy = JSON.parse(JSON.stringify(original));
    copy.name = await showPromptDialog({
        title: 'ENTER NAME FOR COPY',
        initial: original.name + ' (Copy)',
        confirmText: 'DUPLICATE'
    });
    if (!copy.name) return;
    
    copy.timestamp = Date.now();
    savedBuilds.push(copy);
    saveBuildsList();
    showPerkToastMsg(`BUILD DUPLICATED`);
    renderBuildsManager();
}

// Rename a saved build
async function renameBuild(index) {
    if (index < 0 || index >= savedBuilds.length) return;
    const oldName = savedBuilds[index].name;
    const name = await showPromptDialog({
        title: 'RENAME BUILD',
        initial: oldName,
        confirmText: 'RENAME'
    });
    if (!name || name === oldName) return;
    savedBuilds[index].name = name;
    if (currentBuildName === oldName) currentBuildName = name;
    saveBuildsList();
    showPerkToastMsg(`BUILD RENAMED: ${name}`);
    renderBuildsManager();
}

let _backupInput = null;
function exportAllBuilds() {
    if (!savedBuilds.length) {
        showToast('No saved builds to export', 'info');
        return;
    }
    const backup = {
        version: BACKUP_VERSION,
        exported: new Date().toISOString(),
        savedBuilds: savedBuilds
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {type: 'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'NS_SavedBuilds_Backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
    _markBackupDone();
    renderBuildsManager();
    showToast(`Exported ${savedBuilds.length} saved build(s)`, 'success');
}

function importAllBuilds() {
    if (!_backupInput) {
        _backupInput = document.createElement('input');
        _backupInput.type = 'file';
        _backupInput.accept = '.json';
        _backupInput.style.display = 'none';
        _backupInput.addEventListener('change', async () => {
            const file = _backupInput.files[0];
            if (file) {
                try {
                    const parsed = JSON.parse(await file.text());
                    const items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.savedBuilds) ? parsed.savedBuilds : null);
                    if (!items || !items.length) throw new Error('No builds');
                    const clean = items.filter(b => b && typeof b.name === 'string' && b.data && sanitizeImport(b.data))
                        .map(b => ({ version: BACKUP_VERSION, name: b.name, data: sanitizeImport(b.data), timestamp: b.timestamp || Date.now() }));
                    if (!clean.length) throw new Error('No valid builds');
                    const confirmed = await showConfirmDialog({
                        title: 'IMPORT BUILD BACKUP',
                        message: `Merge ${clean.length} build(s) into your saved list? Builds with the same name will be replaced.`,
                        confirmText: 'IMPORT',
                        cancelText: 'Cancel'
                    });
                    if (confirmed) {
                        clean.forEach(b => {
                            const idx = savedBuilds.findIndex(x => x.name === b.name);
                            if (idx >= 0) savedBuilds[idx] = b;
                            else savedBuilds.push(b);
                        });
                        saveBuildsList();
                        _markBackupDone();
                        showToast(`Imported ${clean.length} build(s)`, 'success');
                        renderBuildsManager();
                    }
                } catch (err) {
                    showToast('Backup import failed: invalid file', 'error');
                }
            }
            _backupInput.value = '';
        });
        document.body.appendChild(_backupInput);
    }
    _backupInput.click();
}

let _buildsSort = 'date';

// Open build manager modal
function openBuildManager() {
    loadSavedBuildsList();
    const sortSel = document.getElementById('builds-sort');
    if (sortSel) sortSel.value = _buildsSort;
    renderBuildsManager();
    const modal = document.getElementById('build-manager-modal');
    if (modal) modal.style.display = 'flex';
}

// Close build manager
function closeBuildManager() {
    const modal = document.getElementById('build-manager-modal');
    if (modal) modal.style.display = 'none';
    _returnModalFocus();
}

// Clear all saved builds
async function clearAllSavedBuilds() {
    if (savedBuilds.length === 0) {
        showToast('No saved builds to clear', 'info');
        return;
    }
    
    const confirmed = await showConfirmDialog({
        title: 'Clear All Saved Builds',
        message: `This will permanently delete all ${savedBuilds.length} saved build${savedBuilds.length !== 1 ? 's' : ''}. This cannot be undone. Continue?`,
        confirmText: 'Delete All',
        cancelText: 'Cancel',
        isDanger: true
    });
    
    if (!confirmed) return;
    
    savedBuilds = [];
    try {
        saveBuildsList();
        showToast('All saved builds cleared', 'success');
        renderBuildsManager();
    } catch(e) {
        showToast('Failed to clear builds', 'error');
    }
}

// Render builds list
function renderBuildsManager() {
    const list = document.getElementById('builds-list');
    const countDisplay = document.getElementById('builds-count-display');
    
    if (!list) return;
    
    // Update count display
    if (countDisplay) {
        const count = savedBuilds.length;
        countDisplay.textContent = `${count} saved build${count !== 1 ? 's' : ''}`;
    }

    const statusEl = document.getElementById('bm-backup-status');
    if (statusEl) {
        const last = _lastBackupTime();
        const stale = !last || (Date.now() - last) > BACKUP_REMINDER_DAYS * 86400000;
        const warn = savedBuilds.length >= 3 && stale;
        statusEl.textContent = `BACKUP: ${last ? new Date(last).toLocaleDateString() : 'NEVER'}` +
            (warn ? ' • ⚠ USE 📦 EXPORT ALL TO SAVE A COPY' : '');
        statusEl.classList.toggle('warn', warn);
    }
    
    if (savedBuilds.length === 0) {
        list.innerHTML = '<div style="text-align:center; opacity:0.4; padding:24px;">NO SAVED BUILDS YET</div>';
        return;
    }
    
    const order = savedBuilds.map((build, index) => ({ build, index }));
    if (_buildsSort === 'name') order.sort((a, b) => a.build.name.localeCompare(b.build.name));
    else if (_buildsSort === 'level') order.sort((a, b) => (b.build.data?.charLevel || 1) - (a.build.data?.charLevel || 1) || a.build.name.localeCompare(b.build.name));
    else order.sort((a, b) => (b.build.timestamp || 0) - (a.build.timestamp || 0));

    list.innerHTML = order.map(({ build, index: i }) => {
        const date = new Date(build.timestamp).toLocaleString();
        const isCurrent = build.name === currentBuildName;
        const d = build.data || {};
        const hc = d.hardercore ? ' <span class="build-hc-badge">☢ HC</span>' : '';
        const tagNames = Array.isArray(d.tags) ? skills.filter((_, si) => d.tags[si]) : [];
        const tags = tagNames.length ? tagNames.slice(0, 3).join(', ') + (tagNames.length > 3 ? '…' : '') : 'NO TAGS';
        return `<div class="build-item ${isCurrent ? 'build-current' : ''}">
            <div class="build-info">
                <div class="build-name">${escHtml(build.name)} ${isCurrent ? '<span class="build-current-badge">ACTIVE</span>' : ''}${hc}</div>
                <div class="build-meta">LVL ${d.charLevel || 1} • ${escHtml(d.origin || 'CW')} • ${escHtml(tags)}</div>
                <div class="build-meta">${escHtml(date)}</div>
            </div>
            <div class="build-actions">
                <button class="build-action-btn" onclick="loadBuild(${i})" title="LOAD THIS BUILD">LOAD</button>
                <button class="build-action-btn" onclick="renameBuild(${i})" title="RENAME BUILD">RENAME</button>
                <button class="build-action-btn" onclick="duplicateBuild(${i})" title="DUPLICATE BUILD">COPY</button>
                <button class="build-action-btn build-action-delete" onclick="deleteBuild(${i})" title="DELETE BUILD">DELETE</button>
            </div>
        </div>`;
    }).join('');
}

