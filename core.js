/* UX Enhancement Helper Functions - Optional enhancements, all core functionality preserved */

// Animate number changes
function animateNumber(el, val) {
    const old = parseInt(el.textContent) || 0;
    if (old === val) return;
    el.classList.add('number-changing');
    setTimeout(() => el.classList.remove('number-changing'), 250);
    el.textContent = val;
}

// Progressive reveal
function progressiveReveal(container) {
    const items = container.querySelectorAll('.prog-row, .perk-card, .trait-card');
    items.forEach((item, i) => {
        item.classList.add('progressive-reveal');
        item.style.animationDelay = `${i * 0.03}s`;
    });
}


/* --- BUILD CONSTANTS ---
 * Named constants for the magic strings used throughout the codebase.
 * Comparing against a named constant instead of a string literal makes typos a
 * loud ReferenceError rather than a silent logic failure. Existing string
 * literals remain valid for now; new code should prefer these constants.
 */
const ORIGIN     = Object.freeze({ CW:  'CW',          MW: 'MW' });
const TRAIT_SLOT = Object.freeze({ STARTING: '__starting__', LEVELUP: '__levelup__' });
const ATTR_BOOST = Object.freeze({ HP: 'hp', AP: 'ap', CW: 'cw' });

/* --- STATE VARIABLES --- */
let mode = 'std', origin = 'CW', hardercore = false, special = { STR: 5, PER: 5, END: 5, CHA: 5, INT: 5, AGI: 5, LCK: 5 };
let currentSort = 'az';
let skillPoints = { BARTER:0,'BIG GUNS':0,'ENERGY WEAPONS':0,EXPLOSIVES:0,GUNS:0,LOCKPICK:0,MEDICINE:0,'MELEE WEAPONS':0,REPAIR:0,SCIENCE:0,SNEAK:0,SPEECH:0,SURVIVAL:0,UNARMED:0 };
let charLevel = 1;
// Creation choices (SPECIAL, starting traits, tagged skills) lock once the
// character levels up for the first time. Lock is derived from level so that
// a ROLLBACK back to level 1 re-enables editing.
function isCreationLocked() { return charLevel > 1; }
// Starting traits stay editable even after level-up (SPECIAL and tagged
// skills remain gated by isCreationLocked).
function isTraitsLocked() { return false; }
let companions = []; // [{ name, butchBonus: 'improved' | 'worsened' | null }]
let levelUpBonuses = []; // Tracks level-up bonus choices: 'hp', 'ap', or 'cw' for each level
let showEligibleOnly = false;
let _forceEnable = false; // Global override: allow adding traits/perks regardless of requirements
let skillBooksFound = {
  CW: { BARTER:[],'BIG GUNS':[],'ENERGY WEAPONS':[],EXPLOSIVES:[],GUNS:[],LOCKPICK:[],MEDICINE:[],'MELEE WEAPONS':[],REPAIR:[],SCIENCE:[],SNEAK:[],SPEECH:[],SURVIVAL:[],UNARMED:[] },
  MW: { BARTER:[],'BIG GUNS':[],'ENERGY WEAPONS':[],EXPLOSIVES:[],GUNS:[],LOCKPICK:[],MEDICINE:[],'MELEE WEAPONS':[],REPAIR:[],SCIENCE:[],SNEAK:[],SPEECH:[],SURVIVAL:[],UNARMED:[] }
};
function resetSkillBooksFound() {
  skillBooksFound = { CW: {...Object.fromEntries(skills.map(k=>[k,[]]))}, MW: {...Object.fromEntries(skills.map(k=>[k,[]]))} };
}
let _lvlupSession = {}, _lvlupPointsLeft = 0;
let _lvlupAttributeChoice = null; // Tracks current level-up attribute choice: 'hp', 'ap', or 'cw'
let _itTargetRow = null; // tracks which prog-row triggered the Intense Training modal
let _itCancelled = false; // tracks if IT modal was cancelled
let _showBaseSpecial = false; // toggle: show base-only SPECIAL (allocated points before IT/implants/traits/perks)
let _showDetailedSpecial = false; // toggle: show detailed breakdown of SPECIAL bonuses by source
let _hydrating = false; // true during hydrate() — suppresses choice modals (IT, Action Star, Tag!)
let _specialModDebounce = null; // debounce timer for SPECIAL +/- button clicks
let _toastQueue = []; // queue for managing multiple toasts
// skillHistory entry schema: [{level, allocation:{skill:pts_spent}, gains:{skill:pts_gained}, tagged:[...], pointsTotal}]
let skillHistory = [];
const sKeys = ["STR", "PER", "END", "CHA", "INT", "AGI", "LCK"];
const skills = ["BARTER", "BIG GUNS", "ENERGY WEAPONS", "EXPLOSIVES", "GUNS", "LOCKPICK", "MEDICINE", "MELEE WEAPONS", "REPAIR", "SCIENCE", "SNEAK", "SPEECH", "SURVIVAL", "UNARMED"];

/* ===== SKILL ENGINE ===== */
/* [SKILL_GOVERNING — moved to data.js] */
/* [SKILL_BOOKS — moved to data.js] */
function hasIdeologue() {
    return getChosenTraitNames && getChosenTraitNames().some(n => n.toLowerCase() === 'ideologue');
}
function hasPawnToQueen() {
    // Check regular perks and extra perks
    const counts = getTakenPerkCounts();
    if (counts.has('PAWN TO QUEEN')) return true;
    
    // Also check reward perks list
    if (typeof rewardPerksList !== 'undefined') {
        return rewardPerksList.some(rp => rp.name && rp.name.toUpperCase() === 'PAWN TO QUEEN');
    }
    return false;
}
function bookBonus(s) {
    const count = (skillBooksFound.CW?.[s]?.length || 0) + (skillBooksFound.MW?.[s]?.length || 0);
    if (!count) return 0;
    return count * (hasIdeologue() ? 3 : 2);
}

function getSkillBooksForOrigin() {
    return origin === 'CW' ? SKILL_BOOKS_CW : SKILL_BOOKS_MW;
}

/* [SKILL_REQ_MAP — moved to data.js] */

// GECK formula: Skill = 2 + (GoverningSpecial * 2) + Ceil(Luck * 0.5)
function skillBaseRaw(governing, luck) {
    return 2 + (governing * 2) + Math.ceil(luck * 0.5);
}
function skillBase(s) {
    const stat = SKILL_GOVERNING[s];
    return skillBaseRaw(effectiveSpecial(stat) || 1, effectiveSpecial('LCK') || 1);
}
function getTaggedSkills() {
    const t = new Set();
    document.querySelectorAll('#tag-area input').forEach((cb, i) => { if (cb.checked && skills[i]) t.add(skills[i]); });
    // Include 4th tag from Tag! perk if set
    if (_fourthTagSkill && !t.has(_fourthTagSkill)) t.add(_fourthTagSkill);
    return t;
}
/* Level at which Tag! is taken in the current progression (null if absent). */
function tagPerkLevel() {
    let lvl = null;
    document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)').forEach(row => {
        if (lvl !== null) return;
        const name = (row.querySelector('.prog-name-input')?.value || '').trim();
        if (!/^tag!/i.test(name)) return;
        const tag = row.querySelector('.lvl-tag');
        const m = tag && tag.textContent.match(/\d+/);
        if (m) lvl = parseInt(m[0], 10);
    });
    return lvl;
}
/* Tags in force for the level being built right now. The fourth tag only counts
   from the level AFTER Tag! is taken: that level's points are spent before the
   perk is picked (confirmLevelUp runs before the perk prompt), so pre-perk rows
   must never record a tagged x2 on it. */
function getLevelUpTaggedSkills() {
    const t = getTaggedSkills();
    const tl = tagPerkLevel();
    if (_fourthTagSkill && tl !== null && (charLevel + 1) <= tl) t.delete(_fourthTagSkill);
    return t;
}
function skillTotal(s) {
    const c = getCachedBonuses();
    const _td = (c.trait.skillDelta[s]||0);
    const _pd = (c.perk.perkSkillDelta[s]||0);
    const _cdd = (c.cond.skillDelta[s]||0);
    const _gd = (getGearEffectsDelta().skillDelta[s]||0);
    const _bd = bookBonus(s);
    return Math.min(100, Math.max(0, skillBase(s) + _td + _pd + _cdd + _gd + (skillPoints[s]||0) + _bd));
}

/* skillBase WITHOUT conditional toggles — for eligibility/perk requirement checks */
function skillBaseForEligibility(s) {
    const c = getCachedBonuses();
    const _td = (c.trait.skillDelta[s]||0);
    const _pd = (c.perk.perkSkillDelta[s]||0);
    const _bd = bookBonus(s);
    return Math.min(100, Math.max(0, skillBase(s) + _td + _pd + (skillPoints[s]||0) + _bd));
}
// Skill points: 10 + floor(INT/2) (INT 10 = 15 pts)
// Hardercore uses the same INT calculation with a base of 2 instead of 10
// (INT 10 = 7 pts).
// Rule A: For an ODD effective INT, the per-level point total alternates with the
//         level being reached (even/odd). Odd levels use the value of INT-1, even
//         levels use the value of INT+1 (e.g. effective INT 5: level 1 = INT4 pts,
//         level 2 = INT6 pts, repeating). Even effective INT stays flat as before.
function pointsPerLevel(atLevel) {
    // Use effective INT (base + trait/perk/conditional/gear) so +INT modifiers affect skill points
    const int = Math.max(1, effectiveSpecial('INT') || 1);
    const eff = (int % 2 === 1)
        ? ((atLevel % 2 === 1) ? Math.max(1, int - 1) : int + 1)
        : int;
    const base = Math.floor(eff * 0.5 + (hardercore ? 2 : 10));
    // Architect toggle: +floor(INT/2) when indoors
    const { skillPtsPerLevel } = getCachedBonuses().cond;
    // Ideologue trait: +1 skill point per level
    const ideologueBonus = hasIdeologue() ? 1 : 0;
    // Pawn To Queen perk: +1 skill point per level
    const pawnToQueenBonus = hasPawnToQueen() ? 1 : 0;
    // Talented trait: +5 all skills at start but -1 skill point per level
    const talentedPenalty = getChosenTraitNames().some(n => n.toLowerCase() === 'talented') ? -1 : 0;
    return Math.max(0, base + (skillPtsPerLevel || 0) + ideologueBonus + pawnToQueenBonus + talentedPenalty);
}

/* --- PERSISTENCE OBJECT --- */
let regionalStorage = { 'CW': { quests: [], colls: [] }, 'MW': { quests: [], colls: [] } };

/* --- PERK DATA (from Nuclear Sunset Perk Sheet) --- */
/* [PERKS_DATA — moved to data.js] */

/* [TRAITS_DATA — moved to data.js] */

/* ===== TRAIT STAT / SKILL BONUS DEFINITIONS =====
   Permanent, unconditional changes only.
   Conditional bonuses stored in TRAIT_CONDITIONAL for tooltip display. */
/* [TRAIT_BONUSES — moved to data.js] */

// Traits with conditional SPECIAL or skill effects — shown with ⚡ indicator
/* [TRAIT_CONDITIONAL_NAMES — moved to data.js] */



/* ===== UNDO SYSTEM (last 5 states) ===== */
let _undoStack = [];  // each entry = JSON string of collectData()
let _undoPaused = false;  // prevent capture during hydrate

function pushUndoState() {
    if (_undoPaused) return;
    const snap = JSON.stringify(collectData());
    // Don't push duplicate of the last state
    if (_undoStack.length && _undoStack[_undoStack.length - 1] === snap) return;
    _undoStack.push(snap);
    if (_undoStack.length > 5) _undoStack.shift();
    updateUndoBtn();
}

function undoLastAction() {
    if (_undoStack.length < 2) return; // need at least current + one prior
    _undoStack.pop(); // discard current state
    const prev = _undoStack[_undoStack.length - 1];
    if (!prev) return;
    _undoPaused = true;
    try {
        hydrate(JSON.parse(prev));
    } finally {
        _undoPaused = false;
    }
    updateUndoBtn();
    // Flash the undo button
    const btn = document.getElementById('undo-btn');
    if (btn) { btn.classList.add('undo-flash'); setTimeout(() => btn.classList.remove('undo-flash'), 600); }
}

function updateUndoBtn() {
    const btn = document.getElementById('undo-btn');
    if (!btn) return;
    const canUndo = _undoStack.length >= 2;
    btn.disabled = !canUndo;
    btn.title = canUndo ? `UNDO LAST ACTION (${_undoStack.length - 1} STEP${_undoStack.length > 2 ? 'S' : ''} AVAILABLE)` : 'NOTHING TO UNDO';
    btn.style.opacity = canUndo ? '1' : '0.35';
}

/* ===== SPECIAL RANK TITLES ===== */
/* [SPECIAL_RANKS — moved to data.js] */

function getSpecialRank(k) {
    const ranks = SPECIAL_RANKS[k];
    if (!ranks) return '';
    const val = Math.max(1, Math.min(10, special[k]));
    return ranks[val - 1] || '';
}

/* ===== PERK SKILL/SPECIAL BONUSES (permanent unconditional) ===== */
// Source tag: 'P' = perk, used to distinguish from trait 'T' deltas
/* [PERK_SKILL_BONUSES — moved to data.js] */

function getActivePerkBonuses() {
    // Collect all perk names currently in the build (prog-list, extra-perk-list, AND reward perks)
    const allPerkEls = document.querySelectorAll(
        '#prog-list .prog-name-input, #extra-perk-list .prog-name-input'
    );
    const perkSpecialDelta = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    const perkSkillDelta = {};
    const applyBonus = (name) => {
        if (!name) return;
        const bonus = PERK_SKILL_BONUSES[name];
        if (!bonus) return;
        if (bonus.special) {
            for (const [k,v] of Object.entries(bonus.special)) {
                if (perkSpecialDelta[k] !== undefined) perkSpecialDelta[k] += v;
            }
        }
        if (bonus.skills) {
            for (const [k,v] of Object.entries(bonus.skills)) {
                perkSkillDelta[k] = (perkSkillDelta[k]||0) + v;
            }
        }
    };
    for (const el of allPerkEls) applyBonus((el.value || '').trim());
    // Also apply unconditional bonuses from reward perks
    if (typeof rewardPerksList !== 'undefined') {
        for (const rp of rewardPerksList) applyBonus(rp.name);
    }
    return { perkSpecialDelta, perkSkillDelta };
}

function getActiveTraitBonuses() {
    const specialDelta = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    const skillDelta = {};
    const activeNames = getChosenTraitNames();
    for (const name of activeNames) {
        const bonus = TRAIT_BONUSES[name];
        if (!bonus) continue;
        if (bonus.special) {
            for (const [k,v] of Object.entries(bonus.special)) {
                if (specialDelta[k] !== undefined) specialDelta[k] += v;
            }
        }
        if (bonus.skills) {
            if (bonus.skills.__ALL__ !== undefined) {
                for (const s of skills) skillDelta[s] = (skillDelta[s]||0) + bonus.skills.__ALL__;
            } else {
                for (const [k,v] of Object.entries(bonus.skills)) {
                    skillDelta[k] = (skillDelta[k]||0) + v;
                }
            }
        }
    }
    // Flag which active traits are conditional
    const hasConditional = activeNames.some(n => TRAIT_CONDITIONAL_NAMES.has(n));
    return { specialDelta, skillDelta, hasConditional };
}

/* [REWARD_PERKS_DATA — moved to data.js] */
/* [INTERNALIZED_TRAITS_DATA — moved to data.js] */
/* [IMPLANTS_DATA — moved to data.js] */

/* ===== TRAIT SYSTEM STATE ===== */
let _traitSlotId = null; // which slot is pending selection
let implantsTaken = {};  // { "STR": true, "NEMEAN": true, ... }
let rewardPerksList = []; // [{ name, notes }]
let internalizedTraitsList = []; // [{ name, notes }]
let gearEffectsList = []; // [{ name, effect, notes, toggled }]
let _fourthTagSkill = null; // 4th tag skill from Tag! perk
let startingTraits = []; // free-form list of starting traits

/* === CONDITIONAL TOGGLE STATE ===
 * Tracks which conditional perk/trait effects are currently "active" for display.
 * Key = perk or trait name, Value = true/false
 * Manual toggles default ON; only an explicit false turns one off.
 * IMPORTANT: These NEVER affect perk eligibility checks — only visual display.
 */
let conditionalToggles = {}; // e.g. { "Alertness": true, "Night Person": false }

function setConditionalToggle(name, val) {
    if (isKarmaDrivenConditional(name)) return;  // karma-driven → auto-applied, never stored manually
    conditionalToggles[name] = !!val;
    updateAll();          // full re-render so skills, SPECIAL badges, and overview all sync
    syncProgToggleStates(); // prog/extra rows persist in the DOM, so sync their checkboxes/highlight
    triggerAutosave();
}

function syncProgToggleStates() {
    document.querySelectorAll('#prog-list .prog-row, #level-up-traits-list .prog-row, #extra-perk-list .prog-row, #starting-traits-list .st-tag-chip').forEach(row => {
        const ni = row.querySelector('.prog-name-input');
        let base = '';
        if (ni) {
            base = ni.value.trim().replace(/\s*[\[(].*?[\])]$/, '').trim();
        } else {
            base = (row.getAttribute('data-chosen') || '').trim();
        }
        if (!base) return;
        const isCond = (CONDITIONAL_PERK_NAMES && CONDITIONAL_PERK_NAMES.has(base)) ||
                       (TRAIT_CONDITIONAL_NAMES && TRAIT_CONDITIONAL_NAMES.has(base));
        if (!isCond) return;
        const active = isConditionalActive(base);
        const cb = row.querySelector('.cond-toggle-input');
        if (cb) cb.checked = active;
        row.classList.toggle('cond-active', active);
        const st = row.querySelector('.cond-toggle-state');
        if (st) {
            st.textContent = active ? 'ON' : 'OFF';
            st.classList.toggle('on', active);
            st.classList.toggle('off', !active);
        }
    });
}

/* Karma-driven conditional traits/perks (e.g. Twisted, Devil's Advocate, Non Ducor,
 * Duco) have no manual toggle: the effect auto-applies from the karma selected on
 * the planner.  CTB entry shape: { karma: ['evil','very-evil'], special/skills: ... }
 */
function isKarmaActive(tiers) {
    return Array.isArray(tiers) && tiers.includes(buildKarma);
}

function isKarmaDrivenConditional(name) {
    const b = CONDITIONAL_TOGGLE_BONUSES && CONDITIONAL_TOGGLE_BONUSES[name];
    return !!(b && b.karma);
}

function isConditionalActive(name) {
    // Level-parity traits (e.g. Polar Personality) are locked to the current
    // character level — even = ON (SOCIALS), odd = OFF (COMBAT) — no checkbox.
    if (CONDITIONAL_TOGGLE_BONUSES[name] && CONDITIONAL_TOGGLE_BONUSES[name].parity) {
        return typeof charLevel === 'number' && charLevel % 2 === 0;
    }
    // Karma-driven traits/perks follow the build's karma automatically — no checkbox.
    if (isKarmaDrivenConditional(name)) {
        return isKarmaActive(CONDITIONAL_TOGGLE_BONUSES[name].karma);
    }
    // Manual toggles ship ON: only an explicit OFF turns one off.
    return conditionalToggles[name] !== false;
}

/* Whether the character currently holds a trait (starting or level-up slot). */
function characterHasTrait(name) {
    if (Array.isArray(startingTraits)) {
        for (const t of startingTraits) {
            if (t && (t.name === name || t === name)) return true;
        }
    }
    const rows = document.querySelectorAll('#level-up-traits-list .trait-slot-row');
    for (const row of rows) {
        if ((row.getAttribute('data-chosen') || '').trim() === name) return true;
    }
    return false;
}

/* Whether the character holds a trait/perk anywhere (starting, level-up, reward,
 * extra/internalized-grant) — scans the same DOM rows the cond toggles render in.
 */
function characterHasName(name) {
    if (Array.isArray(startingTraits)) {
        for (const t of startingTraits) {
            if (t && (t.name === name || t === name)) return true;
        }
    }
    const rows = document.querySelectorAll('#prog-list .prog-row, #level-up-traits-list .prog-row, #extra-perk-list .prog-row, #reward-perks-list .prog-row, #starting-traits-list .st-tag-chip');
    for (const row of rows) {
        const ni = row.querySelector('.prog-name-input');
        let base = '';
        if (ni) {
            base = ni.value.trim().replace(/\s*[\[(].*?[\])]$/, '').trim();
        } else {
            base = (row.getAttribute('data-chosen') || '').trim();
        }
        if (base === name) return true;
    }
    return false;
}

/* Returns only conditional toggle bonuses for currently active items */
function getConditionalToggleDelta() {
    const specDelta = {};
    const skillDelta = {};
    const paritySkillDelta = {};
    let skillPtsPerLevel = 0;
    // Manual toggles ship ON: apply every conditional the build actually carries
    // unless the user has explicitly switched it off (or it is karma/parity driven,
    // which are handled in their own passes below).
    for (const [name, bonus] of Object.entries(CONDITIONAL_TOGGLE_BONUSES)) {
        if (!bonus || bonus.karma || bonus.parity) continue;
        if (!characterHasName(name)) continue;
        if (!isConditionalActive(name)) continue;
        if (bonus.special) {
            for (const [k, v] of Object.entries(bonus.special)) {
                specDelta[k] = (specDelta[k] || 0) + v;
            }
        }
        if (bonus.skills) {
            for (const [k, v] of Object.entries(bonus.skills)) {
                skillDelta[k] = (skillDelta[k] || 0) + v;
            }
        }
        if (bonus.skillPtsPerLevel) {
            // Architect: +floor(INT / 2) skill points per level when indoors
            skillPtsPerLevel += Math.floor((special.INT || 1) / 2);
        }
    }
    // Level-parity traits: the side is derived from the current character level
    // and behaves like a toggle for DISPLAY only. The same swing is also returned
    // separately as paritySkillDelta so level-up caps can exclude it — the ledger
    // stays identical on both sides of the split.
    for (const [name, bonus] of Object.entries(CONDITIONAL_TOGGLE_BONUSES)) {
        if (!bonus || !bonus.parity) continue;
        if (!characterHasTrait(name)) continue;
        const even = typeof charLevel === 'number' && charLevel % 2 === 0;
        const side = even ? (bonus.on || {}) : (bonus.off || {});
        for (const [k, v] of Object.entries(side.skills || {})) {
            skillDelta[k] = (skillDelta[k] || 0) + v;
            paritySkillDelta[k] = (paritySkillDelta[k] || 0) + v;
        }
    }
    // Karma-driven traits/perks: the effect auto-applies for the karma selected
    // on the planner (display only — never counted in perk/trait eligibility).
    for (const [name, bonus] of Object.entries(CONDITIONAL_TOGGLE_BONUSES)) {
        if (!bonus || !bonus.karma) continue;
        if (!characterHasName(name)) continue;
        if (!isKarmaActive(bonus.karma)) continue;
        if (bonus.special) {
            for (const [k, v] of Object.entries(bonus.special)) {
                specDelta[k] = (specDelta[k] || 0) + v;
            }
        }
        if (bonus.skills) {
            for (const [k, v] of Object.entries(bonus.skills)) {
                skillDelta[k] = (skillDelta[k] || 0) + v;
            }
        }
        if (bonus.skillPtsPerLevel) {
            skillPtsPerLevel += Math.floor((special.INT || 1) / 2);
        }
    }
    return { specDelta, skillDelta, skillPtsPerLevel, paritySkillDelta };
}

/* ===== GEAR EFFECTS ===== */
const SPECIAL_STATS = ['STR','PER','END','CHA','INT','AGI','LCK'];

function getGearEffectsDelta() {
    const specDelta = {STR:0,PER:0,END:0,CHA:0,INT:0,AGI:0,LCK:0};
    const skillDelta = {};
    for (const ge of gearEffectsList) {
        if (!ge.toggled || !ge.effect) continue;
        const m = ge.effect.match(/^([+-]\d+)\s+(.+)$/);
        if (!m) continue;
        const val = parseInt(m[1], 10);
        const target = m[2].toUpperCase().trim();
        if (SPECIAL_STATS.includes(target)) {
            specDelta[target] = (specDelta[target]||0) + val;
        } else if (skills.includes(target)) {
            skillDelta[target] = (skillDelta[target]||0) + val;
        }
    }
    return { specDelta, skillDelta };
}

function setGearEffectToggle(idx, val) {
    if (gearEffectsList[idx]) {
        gearEffectsList[idx].toggled = !!val;
        updateAll();
        triggerAutosave();
    }
}

function renderGearEffectsList() {
    const container = document.getElementById('gear-effects-list');
    if (!container) return;
    container.innerHTML = gearEffectsList.map((ge, idx) => {
        const isActive = ge.toggled;
        return `
        <div class="prog-row${isActive ? ' cond-active' : ''}">
            <div class="prog-card-header">
                <span class="lvl-tag" style="background:rgba(100,220,255,0.12);color:#80d8ff;border-color:rgba(100,220,255,0.3);">GEAR</span>
                <span style="flex:1;padding:0 8px;font-size:0.8rem;color:#80d8ff;white-space:normal;word-break:break-word;">
                    ${escHtml(ge.name)}${ge.effect ? ' <span style="opacity:0.6;">— ' + escHtml(ge.effect) + '</span>' : ''}
                </span>
                <span class="cond-toggle-wrap" title="Toggle gear effect (display only — never affects eligibility)">
                    <label class="cond-toggle-lbl">
                        <input type="checkbox" class="cond-toggle-input" ${isActive ? 'checked' : ''}
                            onchange="setGearEffectToggle(${idx}, this.checked)">
                        <span class="cond-toggle-track"><span class="cond-toggle-thumb"></span></span>
                    </label>
                    <span class="cond-toggle-hint">⚡</span>
                </span>
                <button onclick="removeGearEffect(${idx})" style="color:rgba(255,80,80,0.8);background:none;border:1px solid rgba(255,0,0,0.3);font-size:0.6rem;padding:2px 7px;cursor:pointer;flex-shrink:0;" aria-label="Remove">✕</button>
            </div>
            <input type="text" class="prog-notes-input" placeholder="NOTES..." value="${escHtml(ge.notes||'')}" oninput="gearEffectsList[${idx}].notes=this.value; triggerAutosave();">
        </div>`;
    }).join('');
}

function _populateGearEffectSkills() {
    const sel = document.getElementById('ge-skill');
    if (!sel || sel.options.length > 0) return;
    skills.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s; opt.textContent = s;
        sel.appendChild(opt);
    });
}

function toggleGearEffectFields() {
    const cat = document.getElementById('ge-category').value;
    document.getElementById('ge-special-fields').style.display = cat === 'special' ? 'flex' : 'none';
    document.getElementById('ge-skill-fields').style.display = cat === 'skill' ? 'flex' : 'none';
    document.getElementById('ge-other-field').style.display = cat === 'other' ? 'block' : 'none';
}

function openGearEffectModal() {
    document.getElementById('gear-effect-modal').style.display = 'flex';
    document.getElementById('ge-name').value = '';
    document.getElementById('ge-category').value = 'special';
    document.getElementById('ge-other-text').value = '';
    document.getElementById('ge-notes').value = '';
    document.getElementById('ge-skill-val').value = 15;
    _populateGearEffectSkills();
    toggleGearEffectFields();
    setTimeout(() => document.getElementById('ge-name').focus(), 50);
}

function closeGearEffectModal() {
    document.getElementById('gear-effect-modal').style.display = 'none';
}

function addGearEffect() {
    const name = document.getElementById('ge-name').value.trim();
    if (!name) return;
    const cat = document.getElementById('ge-category').value;
    let effect = '';
    if (cat === 'special') {
        const stat = document.getElementById('ge-stat').value;
        const val = document.getElementById('ge-stat-val').value;
        effect = `+${val} ${stat}`;
    } else if (cat === 'skill') {
        const skill = document.getElementById('ge-skill').value;
        const val = document.getElementById('ge-skill-val').value;
        effect = `+${val} ${skill}`;
    } else {
        effect = document.getElementById('ge-other-text').value.trim();
    }
    if (!effect) return;
    const notes = document.getElementById('ge-notes').value.trim();
    gearEffectsList.push({ name, effect, notes, toggled: true });
    closeGearEffectModal();
    renderGearEffectsList();
    updateAll();
    triggerAutosave();
}

function removeGearEffect(idx) {
    gearEffectsList.splice(idx, 1);
    renderGearEffectsList();
    updateAll();
    triggerAutosave();
}

/* ===== TRAIT REQUIREMENTS ===== */
const TRAIT_STAT_MAP = {
  STR:'STR', PER:'PER', END:'END', CHR:'CHA', CHA:'CHA', INT:'INT', AGL:'AGI', AGI:'AGI', LCK:'LCK'
};

function getChosenTraitNames() {
    const names = [];
    document.querySelectorAll('.trait-slot-row').forEach(row => {
        const n = (row.getAttribute('data-chosen') || '').trim();
        if (n) names.push(n);
    });
    startingTraits.forEach(t => { if (t.name) names.push(t.name); });
    return names;
}

/* Returns a Map of UPPERCASE perk name → number of times it appears in the build */
function getTakenPerkCounts() {
    const counts = new Map();
    document.querySelectorAll(
        '#prog-list .prog-row:not(.trait-slot-row) .prog-name-input, #extra-perk-list .prog-row .prog-name-input'
    ).forEach(input => {
        const raw = (input.value || '').trim();
        if (!raw) return;
        // Strip rank suffix like " (Rank 2)" added by selectPerkInRow
        const name = raw.replace(/\s*\(Rank\s+\d+\)\s*$/i, '').trim().toUpperCase();
        if (name) counts.set(name, (counts.get(name) || 0) + 1);
    });
    return counts;
}

function checkTraitEligible(trait, opts) {
    if (!trait.req || trait.req.trim() === '') return true;
    // Defaults read live build state; randomize passes overrides to evaluate against a clean SPECIAAL only
    const chosen = (opts && opts.chosen) ? opts.chosen : getChosenTraitNames().map(n => n.toUpperCase());
    const levelForReq = (opts && Number.isFinite(opts.level)) ? opts.level : ((typeof charLevel === 'number' && charLevel > 0) ? charLevel : 1);
    const statOf = (opts && opts.stat) ? opts.stat : (k) => effectiveSpecialAtLevel(k, levelForReq);
    const parts = trait.req.split(',').map(p => p.trim());
    for (const part of parts) {
        const up = part.toUpperCase();
        // NOT check
        if (up.startsWith('NOT ')) {
            const blocked = up.slice(4).trim();
            if (chosen.includes(blocked)) return false;
            continue;
        }
        // Level check
        const lvlM = up.match(/^LEVEL\s+(\d+)$/);
        if (lvlM) {
            if (levelForReq < parseInt(lvlM[1])) return false;
            continue;
        }
        // SPECIAL max cap: STAT < N
        const capM = up.match(/^(STR|PER|END|CHR|CHA|INT|AGL|AGI|LCK)\s*<\s*(\d+)$/);
        if (capM) {
            const key = TRAIT_STAT_MAP[capM[1]] || capM[1];
            const cap = parseInt(capM[2]);
            if (statOf(key) >= cap) return false;
            continue;
        }
        // SPECIAL min: STAT N
        const minM = up.match(/^(STR|PER|END|CHR|CHA|INT|AGL|AGI|LCK)\s+(\d+)$/);
        if (minM) {
            const key = TRAIT_STAT_MAP[minM[1]] || minM[1];
            const req = parseInt(minM[2]);
            if (statOf(key) < req) return false;
            continue;
        }
        // (No further checks needed - the NOT branch above already handles exclusion and continues)
    }
    return true;
}

