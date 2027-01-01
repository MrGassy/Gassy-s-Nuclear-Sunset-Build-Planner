/* ═══════════════════════════════════════════════════════════════════════
   BUILD SHEET & SIDE-BY-SIDE COMPARISON
   ═══════════════════════════════════════════════════════════════════════ */
const SHEET_SPECIAL = ['STR', 'PER', 'END', 'CHA', 'INT', 'AGI', 'LCK'];

/* Pure mirror of the perk level cadence for a saved build (no live state). */
function _sheetPerkLevels(d) {
    const maxLvl = Math.max(1, Math.min(50, Number(d.charLevel) || 1));
    const hc = !!d.hardercore;
    const hLvl = Number(d.humbledLevel) || 0;
    const humbled = !!d.hasBeenHumbled && hLvl > 0;
    const levels = [];
    for (let lvl = 2; lvl <= maxLvl; lvl++) {
        const isPerk = humbled && lvl < hLvl
            ? (!hc && lvl % 4 === 0)
            : (lvl % (hc ? 3 : 2) === 0);
        if (isPerk) levels.push(lvl);
    }
    return levels;
}

function _sheetRows(rows, label) {
    return rows.length ? rows : [{ key: label + ':none', text: 'NONE' }];
}

function _sheetReqTag(name) {
    const entry = findEntryByName(name, {
        pools: SHEET_LOOKUP_POOLS.filter(([type]) => type === 'perk' || type === 'trait'),
        allowStatNote: true
    });
    return entry && entry.req ? ` [REQ: ${entry.req.trim()}]` : '';
}

function buildSheetSections(d, live = false, withReqs = false) {
    const rq = (name) => withReqs ? _sheetReqTag(name) : '';
    const data = d || {};
    const sp = data.special || {};
    const tags = skills.filter((_, i) => data.tags && data.tags[i]);
    const tagSet = new Set(tags);
    const sections = [];

    sections.push({
        title: 'HEADER',
        rows: [
            { key: 'name', text: `NAME: ${data.name || 'UNNAMED'}` },
            { key: 'origin', text: `ORIGIN: ${(data.origin || 'CW') === 'CW' ? 'CAPITOL WASTELAND (CW)' : 'MOJAVE WASTELAND (MW)'}` },
            { key: 'hardercore', text: `HARDERCORE: ${data.hardercore ? 'ON' : 'OFF'}` },
            { key: 'level', text: `LEVEL: ${data.charLevel || 1}` },
            { key: 'karma', text: `KARMA: ${(data.buildKarma || 'neutral').toUpperCase()}` }
        ]
    });

    sections.push({
        title: 'S.P.E.C.I.A.L.',
        rows: SHEET_SPECIAL.map(k => {
            const base = sp[k] ?? 1;
            const mod = live ? modifiedSpecial(k) : base;
            return { key: 'special:' + k, text: `${k} ${base}${mod !== base ? ` (MOD ${mod})` : ''}` };
        })
    });

    sections.push({ title: 'TAGS', rows: [{ key: 'tags', text: tags.length ? tags.join(', ') : 'NONE' }] });

    const ptRows = [];
    skills.forEach(s => {
        const pts = (data.skillPoints && Number(data.skillPoints[s])) || 0;
        if (pts > 0) {
            const finalVal = live ? skillTotal(s) : null;
            ptRows.push({
                key: 'skill:' + s,
                text: `${s} ${pts} PTS${finalVal !== null ? ` / ${finalVal} FINAL` : ''}${tagSet.has(s) ? ' ★' : ''}`
            });
        }
    });
    sections.push({ title: 'SKILL POINTS', rows: _sheetRows(ptRows, 'skill') });

    const startRows = (data.startingTraits || []).map(t => {
        const name = typeof t === 'string' ? t : ((t && t.name) || '');
        return name ? { key: 'starttrait:' + name, text: `${name}${rq(name)}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'STARTING TRAITS', rows: _sheetRows(startRows, 'starttrait') });

    const lvlTraitRows = (data.traits || []).map((name, i) => {
        const lvl = LEVEL_UP_TRAIT_LEVELS[i];
        return (name && lvl) ? { key: `lvltrait:${lvl}:${name}`, text: `LVL ${lvl}: ${name}${rq(name)}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'LEVEL-UP TRAITS', rows: _sheetRows(lvlTraitRows, 'lvltrait') });

    const intRows = (data.internalizedTraitsList || []).map(t => {
        const name = (t && t.name) || '';
        return name ? { key: 'inttrait:' + name, text: `${name}${t.level ? ` (LVL ${t.level})` : ''}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'INTERNALIZED TRAITS', rows: _sheetRows(intRows, 'inttrait') });

    const perkLevels = _sheetPerkLevels(data);
    const perkRows = (data.perks || []).map((p, i) => {
        const name = Array.isArray(p) ? (p[0] || '') : ((p && p.name) || '');
        const notes = Array.isArray(p) ? (p[1] || '') : ((p && p.notes) || '');
        if (!name) return null;
        const lvl = perkLevels[i];
        return { key: 'perk:' + (lvl || ('#' + (i + 1))), text: `${lvl ? 'LVL ' + lvl + ': ' : ''}${name}${rq(name)}${notes ? ' — ' + notes : ''}` };
    }).filter(Boolean);
    sections.push({ title: 'LEVEL-UP PERKS', rows: _sheetRows(perkRows, 'perk') });

    const extraRows = (data.extraPerks || []).map(p => {
        const name = p[0] || '';
        if (!name) return null;
        const grant = p[2] ? ` [${p[2]}${p[3] ? ' LVL ' + p[3] : ''}]` : '';
        return { key: 'extra:' + name + grant, text: `${name}${rq(name)}${grant}${p[1] ? ' — ' + p[1] : ''}` };
    }).filter(Boolean);
    sections.push({ title: 'EXTRA PERKS', rows: _sheetRows(extraRows, 'extra') });

    const rewardRows = (data.rewardPerksList || []).map(p => {
        const name = typeof p === 'string' ? p : ((p && p.name) || '');
        return name ? { key: 'reward:' + name, text: `${name}${rq(name)}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'REWARD PERKS', rows: _sheetRows(rewardRows, 'reward') });

    const weaponRows = (data.weapons || []).map(w => {
        const name = w[0] || '';
        return name ? { key: 'weapon:' + name + ':' + (w[4] || ''), text: `${name}${w[4] ? ' (' + w[4] + ')' : ''}${w[2] ? ' · ' + w[2] : ''}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'WEAPONS', rows: _sheetRows(weaponRows, 'weapon') });

    const armorRows = (data.armor || []).map(a => {
        const name = a[0] || '';
        return name ? { key: 'armor:' + name + ':' + (a[2] || ''), text: `${name}${a[2] ? ' (' + a[2] + ')' : ''}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'ARMOR', rows: _sheetRows(armorRows, 'armor') });

    const gearRows = (data.gearEffectsList || []).map(g => {
        const name = (g && g.name) || '';
        return name ? { key: 'gear:' + name + ':' + (g.effect || ''), text: `${name}${g.effect ? ' — ' + g.effect : ''}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'GEAR EFFECTS', rows: _sheetRows(gearRows, 'gear') });

    const implantRows = Object.entries(data.implantsTaken || {}).filter(([, v]) => !!v)
        .map(([name, lvl]) => ({ key: 'implant:' + name, text: `${name}${typeof lvl === 'number' ? ` (LVL ${lvl})` : ''}` }));
    sections.push({ title: 'IMPLANTS', rows: _sheetRows(implantRows, 'implant') });

    const compRows = (data.companions || []).map(c => {
        const name = c && c.name;
        return name ? { key: 'comp:' + name, text: `${name}${c.butchBonus ? ` (${c.butchBonus})` : ''}` } : null;
    }).filter(Boolean);
    sections.push({ title: 'COMPANIONS', rows: _sheetRows(compRows, 'comp') });

    const condRows = Object.entries(data.conditionalToggles || {}).filter(([, v]) => !!v)
        .map(([name]) => ({ key: 'cond:' + name, text: name }));
    if (condRows.length) sections.push({ title: 'CONDITIONAL TOGGLES', rows: condRows });

    return sections;
}

function buildShareText() {
    const lines = ['=========================================', 'NUCLEAR SUNSET // BUILD SHEET', '========================================='];
    buildSheetSections(collectData(), true, true).forEach(sec => {
        lines.push('', `-- ${sec.title} --`);
        sec.rows.forEach(r => lines.push(r.text));
    });
    lines.push('', '=========================================');
    return lines.join('\n');
}

function openShareSheet() {
    const modal = document.getElementById('share-sheet-modal');
    const ta = document.getElementById('share-sheet-text');
    if (!modal || !ta) return;
    ta.value = buildShareText();
    modal.style.display = 'flex';
    updateShareDiscordUI();
}

function updateShareDiscordUI() {
    const info = document.getElementById('share-discord-info');
    const partsEl = document.getElementById('share-discord-parts');
    if (!info || !partsEl) return;
    const parts = buildDiscordParts();
    info.textContent = `DISCORD PART 1: ${parts[0].length} / 2000 CHARS • ${parts.length} PART${parts.length !== 1 ? 'S' : ''}` +
        (parts.length > 1 ? ' (USE PART BUTTONS TO COPY ALL)' : '');
    partsEl.innerHTML = parts.slice(1).map((_, i) =>
        `<button class="action-btn" onclick="copyDiscordShare(${i + 2})" style="border-color:#c0a0ff; color:#c0a0ff;">PART ${i + 2}</button>`
    ).join('');
}

function closeShareSheet() {
    const modal = document.getElementById('share-sheet-modal');
    if (modal) modal.style.display = 'none';
    _returnModalFocus();
}

function copyShareSheet() {
    const ta = document.getElementById('share-sheet-text');
    if (!ta) return;
    const fallback = () => {
        ta.focus();
        ta.select();
        try { document.execCommand('copy'); showToast('Build sheet copied!', 'success'); }
        catch(e) { showToast('Copy failed — select the text manually', 'error'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(() => showToast('Build sheet copied!', 'success'), fallback);
    } else fallback();
}

function copyTextToClipboard(text, okMsg) {
    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try { document.execCommand('copy'); showToast(okMsg, 'success'); }
        catch(e) { showToast('Copy failed — select the text manually', 'error'); }
        ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(okMsg, 'success'), fallback);
    } else fallback();
}

function buildDiscordParts() {
    const d = collectData();
    const secs = buildSheetSections(d, true, true).filter(s => s.rows.length);
    const blocks = secs.map(sec => {
        let body;
        if (sec.title === 'HEADER') {
            const name = d.name || 'UNNAMED';
            const origin = (d.origin || 'CW') === 'CW' ? 'CW' : 'MW';
            const hc = d.hardercore ? ' ☢HC' : '';
            body = `${name} • LVL ${d.charLevel || 1} • ${origin}${hc} • ${(d.buildKarma || 'neutral').toUpperCase()}`;
        } else {
            body = sec.rows.map(r => r.text.replace(/^LVL \d+: /, '')).join(' | ');
        }
        return `**${sec.title}** — \`${body.replace(/`/g, '')}\``;
    });
    const head = (i, n) => n > 1
        ? `**NUCLEAR SUNSET // BUILD SHEET (${i + 1}/${n})**`
        : '**NUCLEAR SUNSET // BUILD SHEET**';
    const chunks = [];
    let cur = [];
    blocks.forEach(b => {
        if (cur.length && cur.join('\n').length + b.length + 1 > 1950 - 60) {
            chunks.push(cur);
            cur = [];
        }
        cur.push(b);
    });
    if (cur.length) chunks.push(cur);
    if (!chunks.length) return [head(0, 1)];
    return chunks.map((c, i) => [head(i, chunks.length), ...c].join('\n'));
}

function buildDiscordShareText() {
    return buildDiscordParts()[0];
}

function copyDiscordShare(part = 1) {
    const parts = buildDiscordParts();
    const idx = Math.max(1, Math.min(part, parts.length)) - 1;
    copyTextToClipboard(parts[idx], parts.length > 1
        ? `Discord part ${idx + 1}/${parts.length} copied!`
        : 'Discord build sheet copied!');
}

function printShareSheet() {
    const d = collectData();
    const secs = buildSheetSections(d, true, true).filter(s => s.rows.length);
    const date = new Date().toLocaleDateString();
    const body = secs.map(sec => `<section><h2>${escHtml(sec.title)}</h2>` +
        sec.rows.map(r => `<div class="row">${escHtml(r.text)}</div>`).join('') + '</section>').join('');
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Nuclear Sunset — ${escHtml(d.name || 'Build Sheet')}</title>
<style>
@page { margin: 14mm; }
body { background:#fff; color:#111; font:11px/1.45 'Courier New', monospace; margin:0; }
h1 { font-size:18px; letter-spacing:2px; margin:0 0 4px; border-bottom:2px solid #111; padding-bottom:6px; }
.sub { font-size:10px; color:#555; margin-bottom:14px; letter-spacing:1px; }
section { margin:0 0 12px; break-inside:avoid; page-break-inside:avoid; }
h2 { font-size:11px; letter-spacing:1.5px; margin:0 0 4px; padding:3px 6px; background:#e8eee8; border-left:3px solid #1a5a1a; }
.row { padding:2px 6px; border-bottom:1px solid #e4e4e4; overflow-wrap:anywhere; }
.row:nth-child(even) { background:#f7f9f7; }
@media print { body { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
</style></head><body>
<h1>NUCLEAR SUNSET // BUILD SHEET</h1>
<div class="sub">${escHtml(d.name || 'UNNAMED')} • LVL ${d.charLevel || 1} • ${escHtml((d.origin || 'CW') + (d.hardercore ? ' • HARDERCORE' : ''))} • PRINTED ${escHtml(date)}</div>
${body}</body></html>`;
    const win = window.open('', '_blank');
    if (!win) { showToast('Pop-up blocked — use COPY TEXT instead', 'error'); return; }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
}

let _compareFiles = [];
let _compareFileInput = null;
let _compareLastSide = 'right';
const _cmpCollapsed = new Set();

function _compareOptionsHtml(selected) {
    const opts = [`<option value="current"${selected === 'current' ? ' selected' : ''}>CURRENT BUILD (${escHtml(document.getElementById('char-name')?.value || 'UNNAMED')})</option>`];
    if (savedBuilds.length) {
        opts.push('<optgroup label="SAVED BUILDS">');
        savedBuilds.forEach((b, i) => {
            const v = 'save:' + i;
            opts.push(`<option value="${v}"${selected === v ? ' selected' : ''}>${escHtml(b.name)} (LVL ${b.data?.charLevel || 1})</option>`);
        });
        opts.push('</optgroup>');
    }
    if (typeof ARCHETYPES_DATA !== 'undefined' && ARCHETYPES_DATA.length) {
        opts.push('<optgroup label="ARCHETYPES">');
        ARCHETYPES_DATA.forEach(a => {
            const v = 'arch:' + a.id;
            const hc = a.build?.hardercore ? ' ☢HC' : '';
            opts.push(`<option value="${v}"${selected === v ? ' selected' : ''}>${escHtml(a.name)} (LVL ${a.build?.charLevel || 1}${hc})</option>`);
        });
        opts.push('</optgroup>');
    }
    if (_compareFiles.length) {
        opts.push('<optgroup label="IMPORTED FILES">');
        _compareFiles.forEach((f, i) => {
            const v = 'file:' + i;
            opts.push(`<option value="${v}"${selected === v ? ' selected' : ''}>${escHtml(f.name)} (LVL ${f.data?.charLevel || 1})</option>`);
        });
        opts.push('</optgroup>');
    }
    return opts.join('');
}

function _refreshCompareOptions() {
    const left = document.getElementById('compare-left');
    const right = document.getElementById('compare-right');
    if (!left || !right) return;
    const lv = left.value, rv = right.value;
    left.innerHTML = _compareOptionsHtml(lv);
    right.innerHTML = _compareOptionsHtml(rv);
}

let _compareReturn = 'build-manager';
function openCompareModal(options = {}) {
    const modal = document.getElementById('compare-modal');
    const left = document.getElementById('compare-left');
    const right = document.getElementById('compare-right');
    if (!modal || !left || !right) return;
    loadSavedBuildsList();
    _compareReturn = options.returnTo || 'build-manager';
    const defaultLeft = options.left || 'current';
    const defaultRight = options.right || (savedBuilds.length ? 'save:0'
        : (typeof ARCHETYPES_DATA !== 'undefined' && ARCHETYPES_DATA.length ? 'arch:' + ARCHETYPES_DATA[0].id : 'current'));
    left.innerHTML = _compareOptionsHtml(defaultLeft);
    right.innerHTML = _compareOptionsHtml(defaultRight);
    renderCompare();
    if (_compareReturn === 'archetypes') closeArchetypesModal();
    else closeBuildManager();
    modal.style.display = 'flex';
}

function closeCompareModal() {
    const modal = document.getElementById('compare-modal');
    if (!modal || modal.style.display === 'none') return;
    modal.style.display = 'none';
    if (_compareReturn === 'archetypes') {
        openArchetypesModal();
        if (_selectedArchetypeId) selectArchetype(_selectedArchetypeId);
    } else if (savedBuilds.length) {
        openBuildManager();
    }
    if (_compareReturn === 'archetypes' || savedBuilds.length) _modalReturnFocus = null;
    else _returnModalFocus();
}

function swapCompareSides() {
    const left = document.getElementById('compare-left');
    const right = document.getElementById('compare-right');
    if (!left || !right) return;
    const lv = left.value, rv = right.value;
    left.value = rv;
    right.value = lv;
    renderCompare();
}

function importCompareFile() {
    if (!_compareFileInput) {
        _compareFileInput = document.createElement('input');
        _compareFileInput.type = 'file';
        _compareFileInput.accept = '.nsbuild,.json';
        _compareFileInput.style.display = 'none';
        _compareFileInput.addEventListener('change', () => {
            const file = _compareFileInput.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (ev) => {
                    try {
                        const safe = sanitizeImport(JSON.parse(ev.target.result));
                        if (!safe) throw new Error('Invalid build');
                        _compareFiles.push({ name: file.name.replace(/\.(nsbuild|json)$/i, ''), data: safe });
                        _refreshCompareOptions();
                        const side = document.getElementById(_compareLastSide === 'left' ? 'compare-left' : 'compare-right');
                        if (side) side.value = 'file:' + (_compareFiles.length - 1);
                        renderCompare();
                        showToast('File added to comparison', 'success');
                    } catch (err) {
                        showToast('Compare import failed: invalid .nsbuild file', 'error');
                    }
                };
                reader.readAsText(file);
            }
            _compareFileInput.value = '';
        });
        document.body.appendChild(_compareFileInput);
    }
    _compareFileInput.click();
}

function toggleCmpSection(btn) {
    const title = btn.dataset.sec;
    if (_cmpCollapsed.has(title)) _cmpCollapsed.delete(title);
    else _cmpCollapsed.add(title);
    let el = btn.nextElementSibling;
    while (el && !el.classList.contains('cmp-section')) {
        if (el.classList.contains('cmp-row')) el.style.display = _cmpCollapsed.has(title) ? 'none' : '';
        el = el.nextElementSibling;
    }
    btn.classList.toggle('collapsed', _cmpCollapsed.has(title));
    btn.setAttribute('aria-expanded', _cmpCollapsed.has(title) ? 'false' : 'true');
}

function _compareArch(id) {
    return typeof ARCHETYPES_DATA !== 'undefined'
        ? ARCHETYPES_DATA.find(x => x.id === id) || null
        : null;
}

function _compareData(val) {
    if (val === 'current') return collectData();
    if (val && val.startsWith('save:')) return savedBuilds[Number(val.slice(5))]?.data || collectData();
    if (val && val.startsWith('arch:')) return _compareArch(val.slice(5))?.build || collectData();
    if (val && val.startsWith('file:')) return _compareFiles[Number(val.slice(5))]?.data || collectData();
    return collectData();
}

function _compareLabel(val) {
    if (val === 'current') return 'CURRENT BUILD';
    if (val && val.startsWith('save:')) return savedBuilds[Number(val.slice(5))]?.name || 'SAVED BUILD';
    if (val && val.startsWith('arch:')) {
        const a = _compareArch(val.slice(5));
        return a ? 'ARCHETYPE: ' + a.name : 'ARCHETYPE';
    }
    if (val && val.startsWith('file:')) return 'FILE: ' + (_compareFiles[Number(val.slice(5))]?.name || 'IMPORTED');
    return 'BUILD';
}

function _compareQuickStats(d) {
    const tags = Array.isArray(d?.tags) ? d.tags.filter(Boolean).length : 0;
    return `LVL ${d?.charLevel || 1} • ${d?.origin || 'CW'} • ${d?.hardercore ? '☢ HC' : 'STD'} • ${tags} TAGS`;
}

function renderCompare() {
    const body = document.getElementById('compare-body');
    const summary = document.getElementById('compare-summary');
    const sideStats = document.getElementById('compare-side-stats');
    const leftSel = document.getElementById('compare-left');
    const rightSel = document.getElementById('compare-right');
    if (!body || !leftSel || !rightSel) return;
    const lVal = leftSel.value, rVal = rightSel.value;
    const dataA = _compareData(lVal), dataB = _compareData(rVal);
    const a = buildSheetSections(dataA, false);
    const b = buildSheetSections(dataB, false);
    const diffsOnly = !!document.getElementById('compare-diffs-only')?.checked;
    let diffCount = 0, rowCount = 0;
    let html = `<div class="cmp-col-heads"><div>${escHtml(_compareLabel(lVal))}</div><div>${escHtml(_compareLabel(rVal))}</div></div>`;
    const sections = [];
    a.forEach(secA => {
        const secB = b.find(s => s.title === secA.title) || { title: secA.title, rows: [] };
        const mapA = new Map(secA.rows.map(r => [r.key, r.text]));
        const mapB = new Map(secB.rows.map(r => [r.key, r.text]));
        const keys = [...new Set([...mapA.keys(), ...mapB.keys()])];
        let rowsHtml = '', secDiffs = 0, secRows = 0;
        keys.forEach(key => {
            const va = mapA.get(key) || '';
            const vb = mapB.get(key) || '';
            const isDiff = va !== vb;
            if (isDiff) { diffCount++; secDiffs++; }
            rowCount++; secRows++;
            if (diffsOnly && !isDiff) return;
            rowsHtml += `<div class="cmp-row${isDiff ? ' cmp-diff' : ''}"${_cmpCollapsed.has(secA.title) ? ' style="display:none;"' : ''}>
                <div class="cmp-cell${isDiff && !va ? ' cmp-empty' : ''}">${va ? escHtml(va) : '—'}</div>
                <div class="cmp-cell${isDiff && !vb ? ' cmp-empty' : ''}">${vb ? escHtml(vb) : '—'}</div>
            </div>`;
        });
        if (rowsHtml) sections.push({ title: secA.title, secDiffs, secRows, html: `<button type="button" class="cmp-section${_cmpCollapsed.has(secA.title) ? ' collapsed' : ''}" data-sec="${escHtml(secA.title)}" onclick="toggleCmpSection(this)" aria-expanded="${_cmpCollapsed.has(secA.title) ? 'false' : 'true'}"><span class="cmp-caret">▾</span> <span class="cmp-sec-title">${escHtml(secA.title)}</span> <span class="cmp-sec-count">${secDiffs}/${secRows} DIFF</span></button>${rowsHtml}` });
    });
    html += sections.map(s => s.html).join('');
    body.innerHTML = html;
    if (summary) summary.textContent = `${diffCount} DIFFERENCE${diffCount === 1 ? '' : 'S'} OUT OF ${rowCount} ROWS`;
    if (sideStats) sideStats.innerHTML = `<div>${escHtml(_compareQuickStats(dataA))}</div><div>${escHtml(_compareQuickStats(dataB))}</div>`;
}

/* ===== PERK WISHLIST SYSTEM ===== */

function togglePerkWishlist(perkName) {
    const index = perkWishlist.indexOf(perkName);
    if (index >= 0) {
        perkWishlist.splice(index, 1);
    } else {
        perkWishlist.push(perkName);
    }
    triggerAutosave();
    renderPerkPickerGrid();
    renderAllPerks();
    renderWishlist(); // Re-render wishlist modal if it's open
}

function isPerkWishlisted(perkName) {
    return perkWishlist.includes(perkName);
}

function openWishlist() {
    renderWishlist();
    const modal = document.getElementById('wishlist-modal');
    if (modal) modal.style.display = 'flex';
}

function closeWishlist() {
    const modal = document.getElementById('wishlist-modal');
    if (modal) modal.style.display = 'none';
}

function renderWishlist() {
    const container = document.getElementById('wishlist-container');
    if (!container) return;
    
    if (perkWishlist.length === 0) {
        container.innerHTML = '<div style="text-align:center; opacity:0.4; padding:24px;">NO WISHLISTED PERKS YET<br><span style="font-size:0.7em; margin-top:8px; display:block;">Click the ★ icon on perks to add them to your wishlist</span></div>';
        return;
    }
    
    const wishlistedPerks = PERKS_DATA.filter(p => perkWishlist.includes(p.name));
    
    container.innerHTML = wishlistedPerks.map(p => {
        const meets = meetsRequirements(p);
        const statusClass = meets ? 'wishlist-ready' : 'wishlist-not-ready';
        const statusText = meets ? '✓ READY TO TAKE' : '⚠ REQUIREMENTS NOT MET';
        
        return `<div class="wishlist-item ${statusClass}">
            <div class="wishlist-perk-info">
                <div class="wishlist-perk-name">${p.name}</div>
                <div class="wishlist-perk-req">${p.req}</div>
                <div class="wishlist-status">${statusText}</div>
            </div>
            <button class="wishlist-remove-btn" onclick="togglePerkWishlist('${p.name}')" title="Remove from wishlist" aria-label="Remove">✕</button>
        </div>`;
    }).join('');
}



/* ===== TAG! PERK — 4TH SKILL PICKER ===== */

function openTagModal() {
    const tagged = getTaggedSkills();
    const modal = document.getElementById('tag-pick-modal');
    if (!modal) return;
    const grid = document.getElementById('tag-pick-grid');
    grid.innerHTML = skills.map(s => {
        const isAlready = tagged.has(s);
        const cls = isAlready ? 'tag-pick-item tag-pick-taken' : 'tag-pick-item';
        const icon = isAlready ? '[★ TAGGED]' : '[ ]';
        return `<div class="${cls}" onclick="selectFourthTag('${s}')">
            <span class="tag-pick-icon">${icon}</span>
            <span class="tag-pick-name">${s}</span>
        </div>`;
    }).join('');
    modal.style.display = 'flex';
}

function selectFourthTag(skill) {
    _fourthTagSkill = skill;
    const modal = document.getElementById('tag-pick-modal');
    if (modal) modal.style.display = 'none';
    // Find the tag-area checkbox for this skill and check it
    const cbs = Array.from(document.querySelectorAll('#tag-area input'));
    const skillIndex = skills.indexOf(skill);
    if (skillIndex >= 0 && cbs[skillIndex]) {
        cbs[skillIndex].checked = true;
        cbs[skillIndex].disabled = false;
        const marker = cbs[skillIndex].parentElement.querySelector('.tag-marker');
        if (marker) marker.textContent = '[X]';
    }
    updateAll();
    triggerAutosave();
}

function closeTagModal() {
    const modal = document.getElementById('tag-pick-modal');
    if (modal) modal.style.display = 'none';
}

/* ===== RANDOMIZE BUILD ===== */
/* Vegas-style dice roll: a leather cup rattles, then tips and the dice roll out onto the
   table. On each roll one of several routines is picked at random (shake, tip, and arc). */
const DICE_ROLL_VARIANTS = [
    { shake: 'cupShakeA', toss: 'cupTossA', d1: 'tossA1', d2: 'tossA2', shakeMs: 700, tossMs: 640 },
    { shake: 'cupShakeB', toss: 'cupTossB', d1: 'tossB1', d2: 'tossB2', shakeMs: 760, tossMs: 720 },
    { shake: 'cupShakeC', toss: 'cupTossC', d1: 'tossC1', d2: 'tossC2', shakeMs: 840, tossMs: 800 }
];
function rollDiceAnimation() {
    return new Promise((resolve) => {
        const faces = ['⚀','⚁','⚂','⚃','⚄','⚅'];
        const pick = () => faces[Math.floor(Math.random() * faces.length)];
        const v = DICE_ROLL_VARIANTS[Math.floor(Math.random() * DICE_ROLL_VARIANTS.length)];
        const overlay = document.createElement('div');
        overlay.className = 'dice-roll-overlay';
        overlay.innerHTML = `
            <div class="dice-roll-box">
                <div class="dice-vault">
                    <div class="dice-table"></div>
                    <div class="dice-cup">
                        <div class="dice-vault-die d1">${pick()}</div>
                        <div class="dice-vault-die d2">${pick()}</div>
                    </div>
                </div>
                <div class="dice-roll-label">ROLLING THE BONES...</div>
            </div>
        `;
        document.body.appendChild(overlay);

        const cup = overlay.querySelector('.dice-cup');
        const d1 = overlay.querySelector('.d1');
        const d2 = overlay.querySelector('.d2');
        const finish = () => {
            overlay.classList.add('dice-roll-fade');
            setTimeout(() => { overlay.remove(); resolve(); }, 300);
        };

        // Respect reduced-motion: roll instantly, no show
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setTimeout(finish, 60);
            return;
        }

        const shakeMs = v.shakeMs + Math.floor(Math.random() * 140);
        cup.style.animation = `${v.shake} 0.1s linear infinite alternate`;
        d1.style.animation = 'cupRattle1 0.13s linear infinite alternate';
        d2.style.animation = 'cupRattle2 0.17s linear infinite alternate';
        setTimeout(() => {
            // Tip the cup and release the dice over the rim — they only become visible as they leave
            cup.style.animation = `${v.toss} ${v.tossMs}ms ease-out forwards`;
            d1.style.opacity = '1';
            d2.style.opacity = '1';
            d1.style.animation = `${v.d1} ${v.tossMs}ms cubic-bezier(.3,.7,.5,1) forwards`;
            d2.style.animation = `${v.d2} ${v.tossMs}ms cubic-bezier(.3,.7,.5,1) forwards`;
        }, shakeMs);
        setTimeout(() => {
            // Dice stop here — snap their landed values and cue a table clack
            d1.textContent = pick();
            d2.textContent = pick();
            overlay.querySelector('.dice-vault').classList.add('landed');
            if (nsAudio && typeof nsAudio.clack === 'function') nsAudio.clack();
            setTimeout(finish, 300);
        }, shakeMs + v.tossMs + 40);
    });
}

async function randomizeBuild() {
    const confirmed = await showConfirmDialog({
        title: '🎲 WASTELAND FORTUNA',
        message: 'Let the dice decide your new destiny?<br><span style="opacity:0.6; font-size:0.85em;">Randomize wasteland, karma, S.P.E.C.I.A.L., tags, and starting traits — this will overwrite your current selections and reset you to LEVEL 1.</span>',
        confirmText: 'SPIN THE DICE',
        cancelText: 'BACK OUT'
    });
    if (!confirmed) return;
    nsAudio.diceRoll();
    await rollDiceAnimation();

    // A reroll is a new character, so the archetype skin must not follow it.
    clearArchetypeTheme();

    // ── Clear slate: reset progress so the reroll reads as fresh char creation.
    // This lifts the first-level-up lock (SPECIAL/tags/starting traits unlocked).
    charLevel = 1;
    if (typeof skillHistory !== 'undefined') skillHistory = [];
    if (typeof levelUpBonuses !== 'undefined') levelUpBonuses = [];
    if (typeof skillPoints !== 'undefined') { Object.keys(skillPoints).forEach(k => { skillPoints[k] = 0; }); }

    // ── Step 0: Random wasteland (origin)
    setOrigin(Math.random() < 0.5 ? 'CW' : 'MW', true);

    // ── Step 1: Random karma
    buildKarma = KARMA_TIERS[Math.floor(Math.random() * KARMA_TIERS.length)].id;

    // ── Step 2: Random name
    const nameInput = document.getElementById('char-name');
    if (nameInput) nameInput.value = getRandomWastelandName();

    // ── Step 3: Randomize SPECIAL — distribute the FULL pool so all points are used
    const pool = getSPECIALPool();
    const newSpecial = { STR:1,PER:1,END:1,CHA:1,INT:1,AGI:1,LCK:1 };
    let remaining = pool; // pool = total SPECIAL to distribute (not extra above baseline)
    while (remaining > 0) {
        const available = sKeys.filter(k => newSpecial[k] < 10);
        if (!available.length) break; // all maxed (safety)
        const k = available[Math.floor(Math.random() * available.length)];
        newSpecial[k]++; remaining--;
    }
    Object.assign(special, newSpecial);

    // ── Step 4: Randomize 3 Tags
    const shuffledSkills = [...skills].sort(() => Math.random() - 0.5);
    const chosenTags = shuffledSkills.slice(0, 3);
    const cbs = Array.from(document.querySelectorAll('#tag-area input'));
    cbs.forEach((cb, i) => {
        cb.checked = chosenTags.includes(skills[i]);
        cb.disabled = false;
        const marker = cb.parentElement.querySelector('.tag-marker');
        if (marker) marker.textContent = cb.checked ? '[X]' : '[ ]';
    });

    // ── Step 5: Randomize starting traits — SPECIAL is set first so eligibility checks work
    startingTraits = []; // clear so checkTraitEligible sees a clean slate
    // Evaluate requirements against the freshly rolled SPECIAL only (no stale perk/IT/implant deltas),
    // and NOT conflicts against traits picked within this roll
    const chosenNamesSoFar = [];
    const traitEligible = (t) => checkTraitEligible(t, {
        stat: (k) => (special[k] ?? 0),
        chosen: chosenNamesSoFar
    });
    const eligibleTraits = TRAITS_DATA.filter(traitEligible);
    const shuffledTraits = [...eligibleTraits].sort(() => Math.random() - 0.5);
    // Pick up to 5 eligible traits (Hardercore: 5 + free Wild Wasteland), excluding conflicting NOT pairs
    const chosenTraits = [];
    let nonWwCount = 0;
    for (const t of shuffledTraits) {
        const isWW = t.name.trim().toLowerCase() === 'wild wasteland';
        if (!hardercore && chosenTraits.length >= 5) break;
        if (!isWW && nonWwCount >= 5) continue;
        if (traitEligible(t)) {
            chosenTraits.push(t);
            chosenNamesSoFar.push(t.name.toUpperCase());
            if (!isWW) nonWwCount++;
        }
    }
    startingTraits = chosenTraits.map(t => ({ name: t.name }));
    renderStartingTraitsList();

    updateAll();
    reCheckAllPerkRows();
    triggerAutosave();

    // Flash confirmation
    const banner = document.getElementById('perk-lvlup-banner');
    if (banner) {
        banner.innerHTML = `<span style="font-size:0.75rem; letter-spacing:1px;">🎲 BUILD RANDOMIZED — REVIEW YOUR WASTELAND, KARMA, S.P.E.C.I.A.L., TAGS &amp; TRAITS</span><button onclick="this.parentElement.style.display='none'" style="margin-left:12px; padding:3px 8px; font-size:0.6rem; background:none; border:1px solid var(--pip-color); color:var(--pip-color); cursor:pointer;">DISMISS</button>`;
        banner.style.display = 'flex';
        setTimeout(() => { banner.style.display = 'none'; }, 5000);
    }
}


/* ===== PERK PICKER MODAL (LEVEL UP + TRAIT BONUS) ===== */
/* Shared modal for: (a) level-up perk selection and (b) trait-granted bonus perk selection.
   Mode is signalled via data-mode="trait" attribute on the modal element. */
/* [PERK_GRANTING_TRAITS — moved to data.js] */

let _traitPerkPickerList = []; // full list used for trait perk modal (eligible + ineligible)

function checkAndOfferTraitPerk(traitName) {
    if (!PERK_GRANTING_TRAITS.has(traitName)) return;
    setTimeout(() => openTraitPerkPickerModal(traitName), 120);
}

function openTraitPerkPickerModal(traitName) {
    // Re-use the perk picker modal but in 'trait' mode
    _perkPickerLevel = null; // not a level-up
    const titleEl = document.getElementById('perk-picker-title');
    if (titleEl) titleEl.innerHTML = `◈ TRAIT BONUS &mdash; <span style="color:#c8ffd4;">${traitName}</span>: SELECT A FREE PERK`;
    const srchEl = document.getElementById('perk-picker-search');
    if (srchEl) {
        srchEl.value = '';
        // Auto-focus for immediate typing
        setTimeout(() => srchEl.focus(), 50);
    }
    // Reset sort
    _perkPickerSort = 'az';
    const azP = document.getElementById('ppick-sort-az');
    const lvlP = document.getElementById('ppick-sort-lvl');
    if (azP) azP.classList.add('active');
    if (lvlP) lvlP.classList.remove('active');
    // Sync force button state to the global override
    syncForceButtons();
    // Set mode flag so renderer knows
    const modal = document.getElementById('perk-picker-modal');
    if (modal) {
        modal.setAttribute('data-mode', 'trait');
        modal.setAttribute('data-trait', traitName);
    }
    renderPerkPickerGrid();
    if (modal) modal.style.display = 'flex';
}

let _perkPickerLevel = null;
let _perkPickerList  = [];
let _perkPickerSort  = 'az';    // 'az' | 'lvl'
let _perkPickerShowIneligible = false; // Toggle to show ineligible perks
let _perkPickerFilters = { level: true, stats: true, skills: true }; // What blocks to show
let perkWishlist = []; // Array of favorited perk names
let savedBuilds = []; // Array of saved builds
let currentBuildName = 'Current Build'; // Name of the active build

function openPerkPickerModal(lvl) {
    _perkPickerLevel = lvl;
    const titleEl = document.getElementById('perk-picker-title');
    if (titleEl) titleEl.textContent = `LEVEL ${lvl} — SELECT YOUR PERK`;
    const srchEl = document.getElementById('perk-picker-search');
    if (srchEl) {
        srchEl.value = '';
        // Auto-focus for immediate typing
        setTimeout(() => srchEl.focus(), 50);
    }
    // Reset sort to A-Z on each open
    _perkPickerSort = 'az';
    const azP = document.getElementById('ppick-sort-az');
    const lvlP = document.getElementById('ppick-sort-lvl');
    if (azP) azP.classList.add('active');
    if (lvlP) lvlP.classList.remove('active');
    // Sync force button state to the global override
    syncForceButtons();
    // Reset filter state
    _perkPickerShowIneligible = false;
    const toggleBtn = document.getElementById('ppick-toggle-ineligible');
    const filterOpts = document.getElementById('ppick-filter-options');
    if (toggleBtn) toggleBtn.classList.remove('active');
    if (filterOpts) filterOpts.style.display = 'none';
    // Reset checkboxes to all checked
    ['level', 'stats', 'skills'].forEach(type => {
        _perkPickerFilters[type] = true;
        const checkbox = document.getElementById(`ppick-filter-${type}`);
        if (checkbox) checkbox.checked = true;
    });
    renderPerkPickerGrid();
    const modal = document.getElementById('perk-picker-modal');
    if (modal) modal.style.display = 'flex';
}

function closePerkPickerModal() {
    const modal = document.getElementById('perk-picker-modal');
    const isTraitMode = modal && modal.getAttribute('data-mode') === 'trait';
    if (modal) {
        modal.style.display = 'none';
        modal.removeAttribute('data-mode');
        modal.removeAttribute('data-trait');
    }
    if (isTraitMode) {
        // Just close, no reminder banner for trait perks
        return;
    }
    // Show the classic banner as a reminder for level-up perks
    const banner = document.getElementById('perk-lvlup-banner');
    if (banner && _perkPickerLevel) {
        const lvl = _perkPickerLevel;
        banner.innerHTML = `<span style="font-size:0.75rem; letter-spacing:1px;">⬆ LVL ${lvl}: PERK AVAILABLE!</span><button onclick="openPerkPickerModal(${lvl})" style="margin-left:12px; padding:3px 12px; font-size:0.65rem; background:var(--pip-color); color:black; border:none; cursor:pointer; letter-spacing:1px; font-weight:bold;">→ PICK PERK</button><button onclick="this.parentElement.style.display='none'" style="margin-left:6px; padding:3px 8px; font-size:0.65rem; background:none; border:1px solid var(--pip-color); color:var(--pip-color); cursor:pointer;">LATER</button>`;
        banner.style.display = 'flex';
    }
    _perkPickerLevel = null;
}

function renderPerkPickerGrid() {
    beginBonusCache();
    try {
    const modal = document.getElementById('perk-picker-modal');
    const isTraitMode = modal && modal.getAttribute('data-mode') === 'trait';
    const forceOn = _forceEnable;
    const search = ((document.getElementById('perk-picker-search')||{}).value || '').toLowerCase().trim();

    const grid = document.getElementById('perk-picker-grid');
    if (!grid) return;

    // How many times is this perk already in the build?
    const takenCounts = getTakenPerkCounts();
    function takenCount(p) { return takenCounts.get(p.name.toUpperCase()) || 0; }
    // Is every rank of this perk already filled?
    function isFullyTaken(p) { return takenCount(p) >= p.ranks; }

    // Requirements evaluated once per perk per render (meetsRequirements cascades into
    // full bonus-tree recomputes on every call, so cache the per-render result)
    const reqOk = new Map();
    function meets(p) {
        if (!reqOk.has(p)) reqOk.set(p, meetsRequirements(p));
        return reqOk.get(p);
    }

    // Helper: parse the minimum level from a perk's req string
    function perkLevel(p) {
        const m = (p.req || '').match(/Level\s+(\d+)/i);
        return m ? parseInt(m[1]) : 0;
    }

    // Helper: determine what's blocking a perk (level, stats, or skills)
    function getBlockType(p) {
        const req = p.req;
        const lvlM = req.match(/Level\s+(\d+)/i);
        if (lvlM && charLevel < parseInt(lvlM[1])) return 'level';
        
        // Check each requirement chunk
        for (const chunk of req.split(',').map(s => s.trim())) {
            if (/^Level\s/i.test(chunk)) continue;
            const anyMet = chunk.split(/\s+or\s+/i).some(part => parsePartMet(part));
            if (!anyMet) {
                // Determine if it's a stat or skill requirement
                if (/\b(STR|PER|END|CHR|INT|AGL|LCK)\s+\d+/i.test(chunk)) return 'stats';
                // Check for skill requirements
                for (const { pattern } of SKILL_REQ_MAP) {
                    if (pattern.test(chunk)) return 'skills';
                }
                return 'stats'; // default to stats if unclear
            }
        }
        return null; // meets all requirements
    }

    // Comparator respecting _perkPickerSort
    function sortPerks(a, b) {
        if (_perkPickerSort === 'lvl') {
            const la = perkLevel(a), lb = perkLevel(b);
            if (la !== lb) return la - lb;
        }
        return a.name.localeCompare(b.name);
    }

    if (isTraitMode) {
        // Trait mode: show all perks except fully-taken ones
        const available = PERKS_DATA.filter(p => !isFullyTaken(p));
        const eligible = available
            .filter(p => forceOn ? true : meets(p))
            .filter(p => !search || fuzzyMatch(p.name, search) || p.desc.toLowerCase().includes(search))
            .sort(sortPerks);
        const ineligible = available
            .filter(p => !(forceOn ? true : meets(p)))
            .filter(p => !search || fuzzyMatch(p.name, search) || p.desc.toLowerCase().includes(search))
            .sort(sortPerks);

        _perkPickerList = [...eligible, ...ineligible];
        const countEl = document.getElementById('perk-picker-count');
        if (countEl) countEl.textContent = `${eligible.length} ELIGIBLE · ${ineligible.length} INELIGIBLE`;

        grid.innerHTML = _perkPickerList.map((p, i) => {
            const isElig = i < eligible.length;
            const isForced = forceOn && !meets(p);
            const blocked = hardercoreBlockedReason(p);
            const taken = takenCount(p);
            const lvlNum = perkLevel(p);
            const lvlBadge = lvlNum > 0 ? `<span class="pperk-lvl-badge">LVL ${lvlNum}</span>` : '';
            const rankBadge = p.ranks > 1
                ? `<span class="pperk-rank-badge pperk-rank-multi">★ ${taken}/${p.ranks} RANKS</span>`
                : `<span class="pperk-rank-badge">1 RANK</span>`;
            const isWishlisted = isPerkWishlisted(p.name);
            const wishlistBtn = `<button class="pperk-wishlist-btn ${isWishlisted ? 'wishlisted' : ''}" onclick="event.stopPropagation(); togglePerkWishlist('${p.name}')" title="${isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}">★</button>`;
            const cardTag = blocked
                ? `<span class="pperk-inelig-tag">${blocked}</span>`
                : isForced ? '<span class="pperk-inelig-tag pperk-forced-tag">⚡ FORCED</span>' : (!isElig ? '<span class="pperk-inelig-tag">REQ NOT MET</span>' : '');
            return `<div class="pperk-card pperk-trait-card ${isElig ? '' : 'pperk-ineligible'}" onclick="takePerkFromModal(${i})" title="${blocked ? blocked : isForced ? 'FORCE TAKE (REQ BYPASSED)' : isElig ? 'TAKE THIS PERK' : 'REQUIREMENTS NOT MET'}">
                ${wishlistBtn}
                <div class="pperk-card-top">
                    <span class="pperk-name">${p.name}</span>
                    ${lvlBadge}
                    ${rankBadge}
                    ${cardTag}
                </div>
                <div class="pperk-req">${p.req}</div>
                <div class="pperk-desc">${p.desc}</div>
                <button class="pperk-take-btn">${blocked ? '⚠ ' + blocked : isForced ? '⚡ FORCE TAKE' : isElig ? '✓ TAKE THIS PERK' : '⚠ REQ NOT MET'}</button>
            </div>`;
        }).join('') || '<div style="grid-column:1/-1;text-align:center;opacity:0.4;padding:24px;">NO PERKS FOUND</div>';
    } else {
        // Level-up mode: show eligible and optionally ineligible perks with filters
        const available = PERKS_DATA.filter(p => !isFullyTaken(p));
        const eligible = available.filter(p => meets(p));
        
        let list, ineligibleList = [];
        
        if (_perkPickerShowIneligible || forceOn) {
            // Get ineligible perks and filter by block type
            const allIneligible = available.filter(p => !meets(p));
            ineligibleList = allIneligible.filter(p => {
                if (forceOn) return true; // force mode ignores block-type filters
                const blockType = getBlockType(p);
                if (blockType === 'level' && !_perkPickerFilters.level) return false;
                if (blockType === 'stats' && !_perkPickerFilters.stats) return false;
                if (blockType === 'skills' && !_perkPickerFilters.skills) return false;
                return true;
            });
            
            // Apply search filter
            const eligibleFiltered = eligible.filter(p => 
                !search || p.name.toLowerCase().includes(search) || p.desc.toLowerCase().includes(search)
            );
            const ineligibleFiltered = ineligibleList.filter(p =>
                !search || p.name.toLowerCase().includes(search) || p.desc.toLowerCase().includes(search)
            );
            
            list = [...eligibleFiltered.sort(sortPerks), ...ineligibleFiltered.sort(sortPerks)];
            _perkPickerList = list;
            
            const countEl = document.getElementById('perk-picker-count');
            if (countEl) countEl.textContent = `${eligibleFiltered.length} ELIGIBLE · ${ineligibleFiltered.length} INELIGIBLE`;
        } else {
            // Show only eligible perks (original behavior)
            list = search ? eligible.filter(p =>
                p.name.toLowerCase().includes(search) || p.desc.toLowerCase().includes(search)
            ) : eligible;
            list = list.slice().sort(sortPerks);
            _perkPickerList = list;
            
            const countEl = document.getElementById('perk-picker-count');
            if (countEl) countEl.textContent = `${_perkPickerList.length} ELIGIBLE`;
        }

        // Hardercore-disabled perks stay visible with a warning, but never selectable.
        const disabledPerks = hardercore
            ? available.filter(p => hardercoreBlockedReason(p) && !list.includes(p)
                && (!search || p.name.toLowerCase().includes(search) || p.desc.toLowerCase().includes(search)))
            : [];
        if (disabledPerks.length) list = [...list, ...disabledPerks];
        _perkPickerList = list;

        grid.innerHTML = _perkPickerList.map((p, i) => {
            const blocked = hardercoreBlockedReason(p);
            const natElig = meets(p);
            const isElig = blocked ? false : (forceOn ? true : natElig);
            const taken = takenCount(p);
            const lvlNum = perkLevel(p);
            const lvlBadge = lvlNum > 0 ? `<span class="pperk-lvl-badge">LVL ${lvlNum}</span>` : '';
            const rankBadge = p.ranks > 1
                ? `<span class="pperk-rank-badge pperk-rank-multi">★ ${taken}/${p.ranks} RANKS</span>`
                : `<span class="pperk-rank-badge">1 RANK</span>`;
            
            // Show what's blocking if ineligible
            let blockInfo = '';
            if (blocked) {
                blockInfo = `<span class="pperk-inelig-tag">${blocked}</span>`;
            } else if (forceOn && !natElig) {
                blockInfo = `<span class="pperk-inelig-tag pperk-forced-tag">⚡ FORCED</span>`;
            } else if (!natElig && _perkPickerShowIneligible) {
                const blockType = getBlockType(p);
                const blockLabels = { level: '⏱ LEVEL', stats: '⚡ STATS', skills: '📖 SKILLS' };
                blockInfo = `<span class="pperk-inelig-tag">${blockLabels[blockType] || 'REQ NOT MET'}</span>`;
            }
            
            const isWishlisted = isPerkWishlisted(p.name);
            const wishlistBtn = `<button class="pperk-wishlist-btn ${isWishlisted ? 'wishlisted' : ''}" onclick="event.stopPropagation(); togglePerkWishlist('${p.name}')" title="${isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}">★</button>`;
            
            return `<div class="pperk-card ${isElig ? '' : 'pperk-ineligible'}" onclick="takePerkFromModal(${i})" title="${blocked ? blocked : forceOn && !natElig ? 'FORCE TAKE (REQ BYPASSED)' : ''}">
                ${wishlistBtn}
                <div class="pperk-card-top">
                    <span class="pperk-name">${p.name}</span>
                    ${lvlBadge}
                    ${rankBadge}
                    ${blockInfo}
                </div>
                <div class="pperk-req">${p.req}</div>
                <div class="pperk-desc">${p.desc}</div>
                <button class="pperk-take-btn">${blocked ? '⚠ ' + blocked : forceOn && !natElig ? '⚡ FORCE TAKE' : isElig ? '✓ TAKE THIS PERK' : '⚠ REQ NOT MET'}</button>
            </div>`;
        }).join('') || '<div style="grid-column:1/-1;text-align:center;opacity:0.4;padding:24px;">NO PERKS FOUND</div>';
    }
    } finally { endBonusCache(); }
}

function setPerkPickerSort(mode) {
    _perkPickerSort = mode;
    document.getElementById('ppick-sort-az')  && document.getElementById('ppick-sort-az').classList.toggle('active',  mode === 'az');
    document.getElementById('ppick-sort-lvl') && document.getElementById('ppick-sort-lvl').classList.toggle('active', mode === 'lvl');
    renderPerkPickerGrid();
}

function togglePerkPickerIneligible() {
    _perkPickerShowIneligible = !_perkPickerShowIneligible;
    const btn = document.getElementById('ppick-toggle-ineligible');
    const filterOpts = document.getElementById('ppick-filter-options');
    if (btn) btn.classList.toggle('active', _perkPickerShowIneligible);
    if (filterOpts) filterOpts.style.display = _perkPickerShowIneligible ? 'flex' : 'none';
    renderPerkPickerGrid();
}

function togglePerkPickerForce() {
    toggleForceEnable();
}

function togglePerkPickerFilter(type, enabled) {
    _perkPickerFilters[type] = enabled;
    renderPerkPickerGrid();
}

function setTraitPickerSort(mode) {
    _traitPickerSort = mode;
    document.getElementById('tpick-sort-az')  && document.getElementById('tpick-sort-az').classList.toggle('active',  mode === 'az');
    document.getElementById('tpick-sort-req') && document.getElementById('tpick-sort-req').classList.toggle('active', mode === 'req');
    const search = (document.getElementById('trait-modal-search') || {}).value || '';
    renderTraitGrid(search);
}

function toggleTraitPickerForce() {
    toggleForceEnable();
}

/* Global FORCE ENABLE override — applies to the perk picker, trait picker, and the
 * main ALL PERKS / TRAITS tabs. Stays on until toggled off, so force-taken perks
 * and traits survive reloads. */
function syncForceButtons() {
    ['tpick-force', 'ppick-force', 'force-main-perks', 'force-main-traits'].forEach(id => {
        const b = document.getElementById(id);
        if (b) b.classList.toggle('active', _forceEnable);
    });
}

function toggleForceEnable() {
    setForceEnable(!_forceEnable);
}

function setForceEnable(on) {
    _forceEnable = on;
    syncForceButtons();
    showToast(on ? '⚡ FORCE ENABLE ON — trait/perk requirements are ignored' : 'FORCE ENABLE OFF', 'info', 2600);
    const search = (document.getElementById('trait-modal-search') || {}).value || '';
    renderTraitGrid(search);
    renderPerkPickerGrid();
    renderAllPerks();
}

function takePerkFromModal(idx) {
    const perk = _perkPickerList[idx];
    if (!perk) return;
    const blockedReason = hardercoreBlockedReason(perk);
    if (blockedReason) { showToast(`${perk.name.toUpperCase()} — ${blockedReason}`, 'warning'); return; }
    if (!_forceEnable && !meetsRequirements(perk)) return;

    const modal = document.getElementById('perk-picker-modal');
    const isTraitMode = modal && modal.getAttribute('data-mode') === 'trait';

    if (isTraitMode) {
        // Add as a bonus perk in extra-perk-list
        addExtraPerk();
        const extras = document.querySelectorAll('#extra-perk-list .prog-row');
        const last = extras[extras.length - 1];
        if (last) selectPerkInRow(last, perk.name);
        // Remember which trait granted this bonus perk so the PERK & TRAIT
        // LOG can interleave it directly under the granting trait
        if (last && modal) {
            const trait = modal.getAttribute('data-trait');
            if (trait) {
                last.setAttribute('data-grant-trait', trait);
                // If granted by an internalized trait, tie perk level to trait level (trait must be >= perk level)
                const itMatch = internalizedTraitsList.find(it => (it.name||'').trim().toLowerCase() === trait.trim().toLowerCase());
                const grantLevel = itMatch ? Math.max(5, Math.min(50, Number(itMatch.level) || 5)) : Math.max(1, charLevel || 1);
                last.setAttribute('data-grant-level', String(grantLevel));
            }
        }
        // Clean up modal state
        if (modal) { modal.style.display = 'none'; modal.removeAttribute('data-mode'); modal.removeAttribute('data-trait'); }
        showPerkToast(perk.name);
        triggerAutosave();
        return;
    }

    const lvl = _perkPickerLevel;
    let targetRow = null;

    // Try to find the exact prog-row for this level
    if (lvl) {
        document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)').forEach(row => {
            if (targetRow) return;
            const tag = row.querySelector('.lvl-tag');
            if (tag) {
                const tagLvl = parseInt((tag.textContent.match(/\d+/) || ['0'])[0]);
                if (tagLvl === lvl) targetRow = row;
            }
        });
    }

    // Fall back to first empty perk row
    if (!targetRow) {
        document.querySelectorAll('#prog-list .prog-row:not(.trait-slot-row)').forEach(row => {
            if (targetRow) return;
            if (!((row.querySelector('.prog-name-input')?.value || '').trim())) targetRow = row;
        });
    }

    if (targetRow) selectPerkInRow(targetRow, perk.name);

    // Close modal and hide banner
    if (modal) modal.style.display = 'none';
    const banner = document.getElementById('perk-lvlup-banner');
    if (banner) banner.style.display = 'none';
    _perkPickerLevel = null;

    showPerkToast(perk.name);
}

/* ===== RANDOM NAME LISTS ===== */
/* [RAND_MALE_FIRST — moved to data.js] */
/* [RAND_FEMALE_FIRST — moved to data.js] */
/* [RAND_LAST — moved to data.js] */

function getRandomWastelandName() {
    const gender = Math.random() < 0.5 ? 'M' : 'F';
    const firsts = gender === 'M' ? RAND_MALE_FIRST : RAND_FEMALE_FIRST;
    const first = firsts[Math.floor(Math.random() * firsts.length)];
    const last = RAND_LAST[Math.floor(Math.random() * RAND_LAST.length)];
    return first + ' ' + last;
}

/* ===== SPECIAL INFO DATA ===== */
/* [SPECIAL_INFO — moved to data.js] */

function hasMagneticPersonalityPerk() {
    const allPerkInputs = document.querySelectorAll('#prog-list .prog-name-input, #extra-perk-list .prog-name-input');
    for (const inp of allPerkInputs) {
        if ((inp.value || '').trim().toUpperCase() === 'MAGNETIC PERSONALITY') return true;
    }
    return false;
}

function openSpecialInfoModal(k) {
    const info = SPECIAL_INFO[k];
    if (!info) return;
    const val = special[k];
    const modal = document.getElementById('special-info-modal');
    const title = document.getElementById('sinfo-title');
    const valEl = document.getElementById('sinfo-val');
    const effects = document.getElementById('sinfo-effects');
    const extra = document.getElementById('sinfo-extra');

    if (title) { title.textContent = info.label; title.style.color = info.color; }
    if (valEl) { valEl.textContent = val; valEl.style.color = info.color; }
    if (effects) {
        effects.innerHTML = info.effects.map(e => `<div class="sinfo-effect-row">▸ ${e}</div>`).join('');
    }
    if (extra) {
        extra.innerHTML = info.extra ? info.extra(val) : '';
    }
    if (modal) modal.style.display = 'flex';
}

function closeSpecialInfoModal() {
    const modal = document.getElementById('special-info-modal');
    if (modal) modal.style.display = 'none';
}

/* ===== TRAIT DETAIL MODAL ===== */
let _traitDetailIdx = null;
let _traitDetailIsLevel = false;
let _traitDetailSlotId = null;

function openTraitDetailModal(name, opts) {
    // opts: { type: 'starting', idx: N } or { type: 'level', slotId: 'xxx' }
    const trait = TRAITS_DATA.find(t => t.name === name);
    const modal = document.getElementById('trait-detail-modal');
    if (!modal) return;

    document.getElementById('td-name').textContent = name;
    document.getElementById('td-req').textContent = trait ? (trait.req || 'NO REQUIREMENTS') : '';
    document.getElementById('td-desc').textContent = trait ? trait.desc : name;

    // Delta badge info
    const bonus = TRAIT_BONUSES ? TRAIT_BONUSES[name] : null;
    const deltaEl = document.getElementById('td-delta');
    if (deltaEl && bonus) {
        let parts = [];
        if (bonus.special) {
            for (const [k,v] of Object.entries(bonus.special)) {
                parts.push(`<span class="${v>0?'sdelta-pos':'sdelta-neg'}" style="padding:1px 6px; border-radius:2px; font-size:0.65rem; font-weight:bold;">${k} ${v>0?'+':''}${v}</span>`);
            }
        }
        if (bonus.skills) {
            for (const [k,v] of Object.entries(bonus.skills)) {
                if (k === '__ALL__') parts.push(`<span class="${v>0?'sdelta-pos':'sdelta-neg'}" style="padding:1px 6px; border-radius:2px; font-size:0.65rem; font-weight:bold;">ALL SKILLS ${v>0?'+':''}${v}</span>`);
                else parts.push(`<span class="${v>0?'sdelta-pos':'sdelta-neg'}" style="padding:1px 6px; border-radius:2px; font-size:0.65rem; font-weight:bold;">${k} ${v>0?'+':''}${v}</span>`);
            }
        }
        deltaEl.innerHTML = parts.length ? `<div style="margin-bottom:8px; display:flex; flex-wrap:wrap; gap:4px;">${parts.join('')}</div>` : '';
    } else if (deltaEl) {
        deltaEl.innerHTML = '';
    }

    // Wire up remove button
    const removeBtn = document.getElementById('td-remove-btn');
    if (removeBtn) {
        if (opts.type === 'starting') {
            removeBtn.onclick = () => { removeStartingTrait(opts.idx); closeTraitDetailModal(); };
            removeBtn.style.display = 'inline-block';
        } else if (opts.type === 'level') {
            removeBtn.onclick = () => { clearTraitSlot(opts.slotId); closeTraitDetailModal(); };
            removeBtn.style.display = 'inline-block';
        } else {
            removeBtn.style.display = 'none';
        }
    }

    // Wire up change button
    const changeBtn = document.getElementById('td-change-btn');
    if (changeBtn) {
        if (opts.type === 'starting') {
            changeBtn.onclick = () => { closeTraitDetailModal(); openStartingTraitModal(); };
            changeBtn.style.display = 'inline-block';
        } else if (opts.type === 'level') {
            changeBtn.onclick = () => { closeTraitDetailModal(); openTraitModal(opts.slotId); };
            changeBtn.style.display = 'inline-block';
        } else {
            changeBtn.style.display = 'none';
        }
    }
    
    // Wire up wishlist button (traits can be wishlisted too)
    const wishlistBtn = document.getElementById('td-wishlist-btn');
    if (wishlistBtn) {
        const isWishlisted = isPerkWishlisted(name);
        wishlistBtn.classList.toggle('wishlisted', isWishlisted);
        wishlistBtn.textContent = isWishlisted ? '★ WISHLISTED' : '★ WISHLIST';
        wishlistBtn.onclick = () => {
            togglePerkWishlist(name);
            // Update button state
            const newState = isPerkWishlisted(name);
            wishlistBtn.classList.toggle('wishlisted', newState);
            wishlistBtn.textContent = newState ? '★ WISHLISTED' : '★ WISHLIST';
        };
        wishlistBtn.style.display = 'inline-block';
    }

    modal.style.display = 'flex';
}

function closeTraitDetailModal() {
    const modal = document.getElementById('trait-detail-modal');
    if (modal) modal.style.display = 'none';
}

/* ===== INITIALIZATION ===== */

/* ═══════════════════════════════════════════════
   CUSTOM HUD THEMES
═══════════════════════════════════════════════ */
/* [CUSTOM_THEMES — moved to data.js] */
let _activeCustomTheme = '';
let _activeArchetypeTheme = '';

/* ── Karma & Humbled ── */
let buildKarma = 'neutral';  // 'very-good'|'good'|'neutral'|'evil'|'very-evil'
let humbledLevel = 0;        // level at time of transit (0 = not yet humbled)
let humbledReductions = {};  // {STR:1, PER:1, ...} — 4 stats chosen, each -1
let hasBeenHumbled = false;

/* ── Archetype themes ────────────────────────────────────────────────
   Loading an archetype applies its own body.theme-arch-<id> skin. The
   choice is remembered separately from the manual HUD theme so a manual
   pick can take over without the archetype theme fighting it on reload. */
function updateArchetypeThemeTile() {
    const row = document.getElementById('hud-archetype-theme');
    if (!row) return;
    const a = ARCHETYPES_DATA.find(x => x.id === _activeArchetypeTheme);
    if (!a) {
        row.style.display = 'none';
        return;
    }
    const icon = document.getElementById('hud-arch-icon');
    const name = document.getElementById('hud-arch-name');
    if (icon) icon.textContent = a.icon || '◈';
    if (name) name.textContent = a.name.toUpperCase();
    row.style.display = 'flex';
}

function applyArchetypeTheme(id, save) {
    const a = ARCHETYPES_DATA.find(x => x.id === id);
    if (!a) return;
    _activeArchetypeTheme = id;
    // An archetype load takes over from any manual faction theme.
    _activeCustomTheme = '';
    try { localStorage.removeItem('NS_CustomTheme'); } catch(e) {}
    if (save !== false) {
        try { localStorage.setItem('NS_ArchetypeTheme', id); } catch(e) {}
    }
    const originClass = (origin === 'MW') ? 'theme-mw' : 'theme-cw';
    keepDrawers(originClass);
    document.body.classList.add('theme-arch-' + id);
    syncHardercoreLockdownClass();
    // Quote bar prints the build's own tagline.
    const quoteBar = document.getElementById('faction-quote-bar');
    if (quoteBar) {
        quoteBar.innerHTML = `<span class="faction-quote-text">❝ ${a.tagline} ❞</span><span class="faction-quote-label">${a.name.toUpperCase()}</span>`;
        quoteBar.style.display = 'flex';
    }
    document.querySelectorAll('.hud-theme-tile').forEach(tile => tile.classList.remove('active-tile'));
    updateArchetypeThemeTile();
    const hudBtn = document.getElementById('hud-theme-btn');
    if (hudBtn) hudBtn.classList.add('theme-active');
}

function clearArchetypeTheme() {
    const had = _activeArchetypeTheme;
    _activeArchetypeTheme = '';
    try { localStorage.removeItem('NS_ArchetypeTheme'); } catch(e) {}
    if (had) setCustomTheme(_activeCustomTheme, true);
    else {
        updateArchetypeThemeTile();
        const hudBtn = document.getElementById('hud-theme-btn');
        if (hudBtn && !_activeCustomTheme) hudBtn.classList.remove('theme-active');
    }
}

function setCustomTheme(name, skipSave) {
    _activeCustomTheme = name || '';
    // A manual HUD THEME pick overrides and clears the archetype skin.
    _activeArchetypeTheme = '';
    try { localStorage.removeItem('NS_ArchetypeTheme'); } catch(e) {}
    const originClass = (origin === 'MW') ? 'theme-mw' : 'theme-cw';
    keepDrawers(originClass);
    if (_activeCustomTheme) document.body.classList.add('theme-' + _activeCustomTheme);
    syncHardercoreLockdownClass();
    if (!skipSave) {
        try { localStorage.setItem('NS_CustomTheme', _activeCustomTheme); } catch(e) {}
    }
    // Inject faction quote
    const quoteBar = document.getElementById('faction-quote-bar');
    if (quoteBar) {
        const themeData = FACTION_THEMES[_activeCustomTheme] || FACTION_THEMES[''];
        if (themeData && themeData.quote) {
            quoteBar.innerHTML = `<span class="faction-quote-text">❝ ${themeData.quote} ❞</span><span class="faction-quote-label">${themeData.label}</span>`;
            quoteBar.style.display = 'flex';
        } else {
            quoteBar.style.display = 'none';
        }
    }
    // Play theme jingle on switch (not on initial load via skipSave)
    if (!skipSave) {
        nsAudio.playThemeJingle(_activeCustomTheme);
    }
    // Sync HUD THEME panel tile highlight + button state
    document.querySelectorAll('.hud-theme-tile').forEach(tile => {
        tile.classList.toggle('active-tile', (tile.dataset.theme || '') === _activeCustomTheme);
    });
    updateArchetypeThemeTile();
    const hudBtn = document.getElementById('hud-theme-btn');
    if (hudBtn) {
        if (_activeCustomTheme || _activeArchetypeTheme) {
            hudBtn.classList.add('theme-active');
        } else {
            hudBtn.classList.remove('theme-active');
        }
    }
}

function applyStoredTheme() {
    let saved = ''; try { saved = localStorage.getItem('NS_CustomTheme') || ''; } catch(e) {}
    if (saved) {
        // Manual choice wins over any stored archetype skin.
        setCustomTheme(saved, true);
        return;
    }
    _activeCustomTheme = '';
    // Restore the archetype skin only while its build is still the loaded one.
    let archId = ''; try { archId = localStorage.getItem('NS_ArchetypeTheme') || ''; } catch(e) {}
    let restored = false;
    if (archId) {
        const a = ARCHETYPES_DATA.find(x => x.id === archId);
        if (a && currentBuildName === a.name) {
            applyArchetypeTheme(archId, false);
            restored = true;
        } else {
            try { localStorage.removeItem('NS_ArchetypeTheme'); } catch(e) {}
        }
    }
    if (!restored) {
        updateArchetypeThemeTile();
        const hudBtn = document.getElementById('hud-theme-btn');
        if (hudBtn) hudBtn.classList.remove('theme-active');
    }
    // Sync HUD panel tiles
    document.querySelectorAll('.hud-theme-tile').forEach(tile => {
        tile.classList.toggle('active-tile', (tile.dataset.theme || '') === _activeCustomTheme);
    });
}

function toggleThemePanel() {
    const panel = document.getElementById('hud-theme-panel');
    if (!panel) return;
    const open = panel.style.display !== 'none';
    panel.style.display = open ? 'none' : 'block';
    const btn = document.getElementById('hud-theme-btn');
    if (btn) btn.textContent = open ? '🎨 HUD THEME' : '🎨 CLOSE THEME';
}

function closeThemePanel() {
    const panel = document.getElementById('hud-theme-panel');
    if (panel) panel.style.display = 'none';
    const btn = document.getElementById('hud-theme-btn');
    if (btn) btn.textContent = '🎨 HUD THEME';
}

/* ═══════════════════════════════════════════════
   KARMA SYSTEM
═══════════════════════════════════════════════ */
/* [KARMA_TIERS — moved to data.js] */

function setKarma(k) {
    buildKarma = k;
    document.querySelectorAll('.karma-btn').forEach(b => {
        b.classList.toggle('karma-active', b.dataset.karma === k);
    });
    updateKarmaFace(k);
    updateAll();            // karma-driven trait/perk bonuses auto-follow the selected karma
    syncProgToggleStates(); // sync the read-only karma indicators on prog/extra rows
    triggerAutosave();
}

function renderKarmaSelector() {
    const el = document.getElementById('karma-selector');
    if (!el) return;
    el.innerHTML = KARMA_TIERS.map(t =>
        `<button class="karma-btn${buildKarma === t.id ? ' karma-active' : ''}"
            data-karma="${t.id}"
            style="--kc:${t.color}"
            onclick="setKarma('${t.id}')"
            title="${t.label}">${t.label}</button>`
    ).join('');
}

/* ═══════════════════════════════════════════════
   HUMBLED / WASTELAND TRANSIT SYSTEM
═══════════════════════════════════════════════ */
let _humbledPickedStats = [];

function openHardercoreRulesModal() {
    const el = document.getElementById('hardercore-rules-modal');
    if (el) el.style.display = 'flex';
}

function closeHardercoreRulesModal() {
    const el = document.getElementById('hardercore-rules-modal');
    if (el) el.style.display = 'none';
    _returnModalFocus();
}

function openHumbledModal() {
    if (hasBeenHumbled) { showAlertDialog({ title: 'HEAD TRAUMA', message: 'Transit already applied. Your SPECIAL has already been humbled.' }); return; }
    const ruleEl = document.getElementById('humbled-perk-rule-text');
    if (ruleEl) ruleEl.textContent = hardercore
        ? 'No perks until your pre-transit level is reached, then every 3 levels.'
        : 'Perks every 4 levels until pre-transit level.';
    _humbledPickedStats = [];
    renderHumbledPicker();
    document.getElementById('humbled-modal').style.display = 'flex';
}

function closeHumbledModal() {
    document.getElementById('humbled-modal').style.display = 'none';
    _humbledPickedStats = [];
    renderHumbledPicker();
}

function renderHumbledPicker() {
    const grid = document.getElementById('humbled-special-grid');
    if (!grid) return;
    const stats = ['STR','PER','END','CHA','INT','AGI','LCK'];
    grid.innerHTML = stats.map(s => {
        const picked = _humbledPickedStats.includes(s);
        const cur = special[s] || 5;
        const canDrop = cur > 1;
        return `<button class="humbled-stat-btn${picked ? ' humbled-stat-picked' : ''}${canDrop ? '' : ' humbled-stat-disabled'}"
            ${canDrop ? `onclick="toggleHumbledStat('${s}')"` : 'disabled'}
            title="${s}: ${cur} → ${cur - 1}">
            <span class="hs-name">${s}</span>
            <span class="hs-val">${cur}</span>
            ${picked ? '<span class="hs-arrow">→ '+(cur-1)+'</span>' : ''}
        </button>`;
    }).join('');
    const cntEl = document.getElementById('humbled-pick-count');
    if (cntEl) cntEl.textContent = _humbledPickedStats.length;
    const confirmBtn = document.getElementById('humbled-confirm-btn');
    if (confirmBtn) confirmBtn.disabled = _humbledPickedStats.length !== 4;
}

function toggleHumbledStat(s) {
    if (_humbledPickedStats.includes(s)) {
        _humbledPickedStats = _humbledPickedStats.filter(x => x !== s);
    } else if (_humbledPickedStats.length < 4) {
        _humbledPickedStats.push(s);
    }
    renderHumbledPicker();
}

function confirmHumbled() {
    if (_humbledPickedStats.length !== 4) return;
    // Record state
    hasBeenHumbled = true;
    humbledLevel = charLevel;
    humbledReductions = {};
    _humbledPickedStats.forEach(s => {
        humbledReductions[s] = 1;
        // Apply the permanent -1 to the chosen SPECIAL stats (floor 1)
        if ((special[s] || 5) > 1) special[s] -= 1;
    });
    // Reset level and skills
    charLevel = 1;
    Object.keys(skillPoints).forEach(k => { skillPoints[k] = 0; });
    // Clear skill history too
    if (typeof skillHistory !== 'undefined') skillHistory = [];
    // Clear attribute-boost history — a humbled restart starts from scratch
    if (typeof levelUpBonuses !== 'undefined') levelUpBonuses = [];
    // Close modal
    document.getElementById('humbled-modal').style.display = 'none';
    _humbledPickedStats = [];
    // Switch wasteland — transit completes only here, after stats confirmed
    const newOrigin = (origin === 'CW') ? 'MW' : 'CW';
    setOrigin(newOrigin, true);
    // Rebuild progression (wipe level rows, keep perks/traits from previous run)
    updateAll();
    reCheckAllPerkRows();
    renderHumbledBanner();
    triggerAutosave();
}

function renderHumbledBanner() {
    const el = document.getElementById('humbled-status-banner');
    if (!el) return;
    if (!hasBeenHumbled) { el.style.display = 'none'; return; }
    const stats = Object.keys(humbledReductions);
    const reachedOld = charLevel >= humbledLevel;
    const normalRule = hardercore ? 'PERKS EVERY 3 LEVELS' : 'PERKS EVERY 2 LEVELS';
    const perkRule = reachedOld
        ? `PERK PENALTY LIFTED - ${normalRule}`
        : (hardercore
            ? `NO PERKS UNTIL LVL ${humbledLevel} (CURRENTLY LVL ${charLevel})`
            : `PERKS EVERY 4 LEVELS UNTIL LVL ${humbledLevel} (CURRENTLY LVL ${charLevel})`);
    el.style.display = 'flex';
    el.innerHTML = `
        <span class="hb-icon">☣</span>
        <span class="hb-main">HEAD TRAUMA ACTIVE - PRE-TRANSIT LEVEL: <b>${humbledLevel}</b></span>
        <span class="hb-sep">|</span>
        <span class="hb-stats">SPECIAL REDUCTIONS: ${stats.map(s=>`${s} -1`).join(', ')}</span>
        <span class="hb-sep">|</span>
        <span class="hb-rule">${perkRule}</span>
    `;
}

/* ===== AUDIO SYSTEM ===== */
const nsAudio = (() => {
    let ctx = null, muted = false, crtNode = null;

    function getCtx() {
        if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }

    function playTone(freq, type, duration, vol, attack=0.005, startOffset=0) {
        if (muted) return;
        try {
            const c = getCtx();
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.connect(gain); gain.connect(c.destination);
            osc.type = type;
            osc.frequency.setValueAtTime(freq, c.currentTime + startOffset);
            gain.gain.setValueAtTime(0, c.currentTime + startOffset);
            gain.gain.linearRampToValueAtTime(vol, c.currentTime + startOffset + attack);
            gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + startOffset + duration);
            osc.start(c.currentTime + startOffset);
            osc.stop(c.currentTime + startOffset + duration + 0.01);
        } catch(e) {}
    }

    function playNoise(duration, vol, filterFreq=800, startOffset=0) {
        if (muted) return;
        try {
            const c = getCtx();
            const buf = c.createBuffer(1, c.sampleRate * duration, c.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            const src = c.createBufferSource();
            src.buffer = buf;
            const filter = c.createBiquadFilter();
            filter.type = 'lowpass'; filter.frequency.value = filterFreq;
            const gain = c.createGain();
            gain.gain.setValueAtTime(vol, c.currentTime + startOffset);
            gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + startOffset + duration);
            src.connect(filter); filter.connect(gain); gain.connect(c.destination);
            src.start(c.currentTime + startOffset);
            src.stop(c.currentTime + startOffset + duration + 0.01);
        } catch(e) {}
    }

    return {
        click() {
            if (muted) return;
            // Theme-specific click SFX
            const t = typeof _activeCustomTheme !== 'undefined' ? _activeCustomTheme : '';
            if (t === 'bos') {
                // Heavy armoured clunk — low square thud
                playNoise(0.035, 0.18, 500);
                playTone(180, 'square', 0.04, 0.08);
            } else if (t === 'enclave') {
                // Cold institutional beep — clean sine double-tap
                playTone(1800, 'sine', 0.02, 0.05);
                playTone(2200, 'sine', 0.015, 0.03, 0.002, 0.025);
            } else if (t === 'vault21') {
                // Vegas coin-drop chime — bright triangle ping
                playTone(1046, 'triangle', 0.06, 0.09);
                playTone(1318, 'sine', 0.04, 0.04, 0.002, 0.03);
            } else if (t === 'legion') {
                // Roman war drum snap — sharp noise burst
                playNoise(0.05, 0.22, 350);
                playTone(90, 'sawtooth', 0.03, 0.07);
            } else if (t === 'ncr') {
                // Frontier typewriter clack
                playNoise(0.045, 0.16, 900);
                playTone(600, 'square', 0.025, 0.04);
            } else if (t === 'house') {
                // Neon flicker buzz — quick electric zap
                playTone(440, 'sawtooth', 0.025, 0.06);
                playNoise(0.02, 0.10, 3000);
            } else if (t === 'shi') {
                // Soft bamboo knock — muted sine tap
                playTone(320, 'sine', 0.045, 0.07);
                playNoise(0.02, 0.06, 400);
            } else if (t === 'vaulttec') {
                // Cheerful plastic click — high sine pop
                playTone(1400, 'sine', 0.025, 0.07);
                playTone(1800, 'triangle', 0.015, 0.03, 0.002, 0.018);
            } else {
                // Default NS green terminal click
                playNoise(0.04, 0.15, 1200);
                playTone(1200, 'square', 0.03, 0.06);
            }
        },
        clack() {
            if (muted) return;
            playNoise(0.06, 0.2, 600);
            playTone(400, 'sawtooth', 0.05, 0.04);
        },
        diceRoll() {
            if (muted) return;
            try {
                const c = getCtx();
                for (let i = 0; i < 8; i++) {
                    setTimeout(() => {
                        playNoise(0.07, 0.18, 900);
                        playTone(300 + Math.random()*400, 'triangle', 0.06, 0.05);
                    }, i * 80);
                }
            } catch(e) {}
        },
        // Quick ascending pentatonic jingle — G4 B4 D5 G5 E5 G5 (Mojave western fanfare)
        mojaveJingle() {
            if (muted) return;
            const notes = [392, 494, 587, 784, 659, 784];
            const durs  = [0.12, 0.10, 0.10, 0.18, 0.10, 0.28];
            let t = 0;
            notes.forEach((freq, i) => {
                playTone(freq, 'triangle', durs[i] + 0.05, 0.09, 0.008, t);
                playTone(freq * 2, 'sine', durs[i], 0.022, 0.005, t);
                t += durs[i] + 0.03;
            });
        },
        // ── Faction theme switch jingles ────────────────────────────────────
        bosJingle() {
            if (muted) return;
            // Heavy march motif — low square tones with metallic noise
            playNoise(0.12, 0.12, 300);
            const notes = [196, 220, 196, 262];
            const durs  = [0.14, 0.10, 0.10, 0.32];
            let t = 0.05;
            notes.forEach((f, i) => { playTone(f, 'square', durs[i]+0.06, 0.07, 0.01, t); t += durs[i]+0.04; });
        },
        enclaveJingle() {
            if (muted) return;
            // Cold military fanfare — clean sine fourths
            const notes = [880, 1174, 1318, 1760];
            const durs  = [0.08, 0.08, 0.08, 0.22];
            let t = 0;
            notes.forEach((f, i) => { playTone(f, 'sine', durs[i]+0.04, 0.06, 0.005, t); t += durs[i]+0.03; });
        },
        vault21Jingle() {
            if (muted) return;
            // Vegas coin cascade — descending triangle glitter
            const notes = [1318, 1174, 1046, 880, 1046, 1318];
            const durs  = [0.06, 0.06, 0.06, 0.06, 0.08, 0.22];
            let t = 0;
            notes.forEach((f, i) => {
                playTone(f, 'triangle', durs[i]+0.04, 0.08, 0.004, t);
                playNoise(0.03, 0.05, 4000, t);
                t += durs[i]+0.02;
            });
        },
        legionJingle() {
            if (muted) return;
            // Roman war drums — low sawtooth march
            playNoise(0.3, 0.14, 250);
            const beats = [0, 0.18, 0.32, 0.46];
            beats.forEach(bt => { playTone(80, 'sawtooth', 0.10, 0.10, 0.005, bt); playNoise(0.05, 0.12, 300, bt); });
        },
        ncrJingle() {
            if (muted) return;
            // Frontier harmonica riff — sine slides
            const notes = [392, 440, 494, 440, 523];
            const durs  = [0.12, 0.10, 0.12, 0.10, 0.35];
            let t = 0;
            notes.forEach((f, i) => { playTone(f, 'sine', durs[i]+0.08, 0.06, 0.02, t); t += durs[i]+0.04; });
        },
        houseJingle() {
            if (muted) return;
            // Neon casino arpeggio — electric sawtooth glimmer
            const notes = [494, 622, 784, 988, 784, 622, 784];
            const durs  = [0.06, 0.06, 0.06, 0.10, 0.06, 0.06, 0.22];
            let t = 0;
            notes.forEach((f, i) => {
                playTone(f, 'sawtooth', durs[i]+0.03, 0.055, 0.006, t);
                t += durs[i]+0.02;
            });
        },
        shiJingle() {
            if (muted) return;
            // Pentatonic eastern motif — soft sine
            const notes = [523, 587, 659, 784, 659, 523];
            const durs  = [0.14, 0.10, 0.12, 0.20, 0.10, 0.32];
            let t = 0;
            notes.forEach((f, i) => { playTone(f, 'sine', durs[i]+0.10, 0.055, 0.025, t); t += durs[i]+0.05; });
        },
        vaulttecJingle() {
            if (muted) return;
            // Cheerful retro major arpeggio — triangle waves
            const notes = [523, 659, 784, 1046, 784, 1046, 1318];
            const durs  = [0.07, 0.07, 0.07, 0.12, 0.07, 0.07, 0.28];
            let t = 0;
            notes.forEach((f, i) => {
                playTone(f, 'triangle', durs[i]+0.04, 0.08, 0.006, t);
                playTone(f*2, 'sine', durs[i]+0.02, 0.02, 0.003, t);
                t += durs[i]+0.02;
            });
        },
        dosJingle() {
            if (muted) return;
            // Classic computer beeps — square wave DOS boot sequence
            const notes = [880, 1174, 1318, 1760, 2093];
            const durs  = [0.08, 0.08, 0.08, 0.10, 0.20];
            let t = 0;
            notes.forEach((f, i) => {
                playTone(f, 'square', durs[i], 0.04, 0.002, t);
                t += durs[i]+0.04;
            });
            // Terminal click
            playNoise(0.06, 0.03, 2500, t);
        },
        nukacolaJingle() {
            if (muted) return;
            // Bright fizzy pop — triangle sparkle with noise bursts
            const notes = [659, 784, 880, 1046, 784, 880, 1046, 1318];
            const durs  = [0.06, 0.06, 0.06, 0.10, 0.06, 0.06, 0.08, 0.28];
            let t = 0;
            notes.forEach((f, i) => {
                playTone(f, 'triangle', durs[i]+0.03, 0.08, 0.004, t);
                playTone(f*2, 'sine', durs[i]+0.02, 0.02, 0.002, t);
                // Fizz bursts
                if (i % 2 === 0) playNoise(0.04, 0.04, 5000, t);
                t += durs[i]+0.02;
            });
        },
        sierramadreJingle() {
            if (muted) return;
            // Ghostly casino — haunting sine with rumble and distant echo
            playNoise(0.08, 0.35, 180); // Deep rumble (The Cloud)
            const notes = [392, 330, 294, 247, 220, 196];
            const durs  = [0.18, 0.16, 0.18, 0.20, 0.22, 0.40];
            let t = 0.08;
            notes.forEach((f, i) => {
                playTone(f, 'sine', durs[i]+0.15, 0.05, 0.035, t);
                // Ghostly echo
                playTone(f*1.5, 'sine', durs[i]+0.12, 0.015, 0.020, t+0.08);
                t += durs[i]+0.06;
            });
        },
        playThemeJingle(themeName) {
            const jingles = {
                'bos':      () => this.bosJingle(),
                'enclave':  () => this.enclaveJingle(),
                'vault21':  () => this.vault21Jingle(),
                'legion':   () => this.legionJingle(),
                'ncr':      () => this.ncrJingle(),
                'house':    () => this.houseJingle(),
                'shi':      () => this.shiJingle(),
                'vaulttec': () => this.vaulttecJingle(),
                'dos':      () => this.dosJingle(),
                'nukacola': () => this.nukacolaJingle(),
                'sierramadre': () => this.sierramadreJingle(),
                '':         () => this.cwMotif(),
            };
            if (jingles[themeName] !== undefined) jingles[themeName]();
        },
        // Slow descending minor melody with low rumble & geiger ticks (Capital Wasteland)
        cwMotif() {
            if (muted) return;
            const notes = [440, 370, 330, 277, 294];
            const durs  = [0.22, 0.20, 0.22, 0.28, 0.45];
            let t = 0;
            notes.forEach((freq, i) => {
                playTone(freq, 'sine', durs[i] + 0.12, 0.06, 0.025, t);
                if (i === 0) playNoise(0.5, 0.04, 160, t);
                t += durs[i] + 0.06;
            });
            // Scattered geiger-counter ticks
            for (let k = 0; k < 5; k++) {
                const tickT = 0.08 + k * 0.26 + Math.random() * 0.1;
                playNoise(0.025, 0.07, 3500, tickT);
                playTone(2400 + Math.random() * 600, 'sine', 0.02, 0.04, 0.002, tickT);
            }
        },
        startCRT() {
            if (muted || crtNode) return;
            try {
                const c = getCtx();
                const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
                crtNode = c.createBufferSource();
                crtNode.buffer = buf; crtNode.loop = true;
                const filter = c.createBiquadFilter();
                filter.type = 'bandpass'; filter.frequency.value = 60; filter.Q.value = 0.5;
                const gain = c.createGain(); gain.gain.value = 0.015;
                crtNode.connect(filter); filter.connect(gain); gain.connect(c.destination);
                crtNode.start();
            } catch(e) {}
        },
        stopCRT() {
            try { if (crtNode) { crtNode.stop(); crtNode = null; } } catch(e) { crtNode = null; }
        },
        isMuted() { return muted; },
        toggleMute() {
            muted = !muted;
            if (muted) { this.stopCRT(); }
            else { this.startCRT(); }
            const btn = document.getElementById('ns-mute-btn');
            if (btn) btn.textContent = muted ? '🔇 MUTED' : '🔊 SFX';
            return muted;
        },
        init() {
            // Universal delegated sound — fires on every interactive click.
            // Elements with their own explicit nsAudio calls are skipped to avoid doubling.
            document.addEventListener('click', (e) => {
                const t = e.target;
                if (t.closest('.tab-nav')) return;       // showTab() calls click() itself
                if (t.closest('#mobile-more-sheet')) return; // showTab() calls click() itself
                if (t.matches('.randomize-btn')) return;  // diceRoll() called directly
                if (t.matches('#ns-mute-btn')) return;    // toggleMute handles its own sound
                // Checkboxes
                if (t.tagName === 'INPUT' && t.type === 'checkbox') { this.clack(); return; }
                // Grid / book cards
                if (t.classList.contains('grid-item') || t.closest('.grid-item')) { this.clack(); return; }
                if (t.classList.contains('book-card') || t.closest('.book-card')) { this.clack(); return; }
                // Everything else interactive
                if (t.tagName === 'BUTTON' || t.closest('button')) { this.click(); return; }
                if (t.tagName === 'SELECT') { this.click(); return; }
                if (t.tagName === 'LABEL') { this.click(); return; }
                if (t.closest('.trait-slot-row') || t.closest('.karma-option') ||
                    t.closest('.perk-row') || t.closest('.implant-cell') ||
                    t.closest('.skill-row') || t.closest('.special-cell') ||
                    t.closest('.origin-btn') || t.closest('.cs-entry')) {
                    this.click(); return;
                }
            }, { capture: true });
            document.addEventListener('keydown', (e) => {
                const t = e.target;
                if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') { this.click(); }
            }, { passive: true });
            this.startCRT();
        }
    };
})();

/* ═══════════════════════════════════════════════
   TOAST NOTIFICATION SYSTEM
═══════════════════════════════════════════════ */
let _lastToastMessage = '';
let _lastToastTime = 0;

function showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) {
        console.warn('Toast container not found');
        return;
    }
    
    // Prevent duplicate toasts within 500ms
    const now = Date.now();
    if (message === _lastToastMessage && (now - _lastToastTime) < 500) {
        return;
    }
    _lastToastMessage = message;
    _lastToastTime = now;
    
    // Limit to max 5 toasts
    const existingToasts = container.querySelectorAll('.toast:not(.toast-exit)');
    if (existingToasts.length >= 5) {
        // Remove oldest toast
        const oldest = existingToasts[0];
        if (oldest) {
            dismissToast(oldest);
        }
    }
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };
    
    toast.innerHTML = `
        <span class="toast-icon">${icons[type] || icons.info}</span>
        <span class="toast-message">${message}</span>
    `;
    
    // Click to dismiss
    toast.style.cursor = 'pointer';
    toast.addEventListener('click', () => {
        dismissToast(toast);
    });
    
    // Add close button
    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.innerHTML = '×';
    closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dismissToast(toast);
    });
    toast.appendChild(closeBtn);
    
    container.appendChild(toast);
    
    // Sound feedback only for success/error
    if (type === 'success' || type === 'error') {
        try {
            nsAudio.click();
        } catch(e) {
            // Ignore audio errors
        }
    }
    
    // Auto-dismiss after duration
    const timeoutId = setTimeout(() => {
        try {
            dismissToast(toast);
        } catch(e) {
            console.error('Toast auto-dismiss failed:', e);
            if (toast && toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }
    }, duration);
    
    toast._timeoutId = timeoutId;
}

function dismissToast(toast) {
    if (!toast) {
        console.warn('dismissToast called with null/undefined toast');
        return;
    }
    
    if (toast.classList.contains('toast-exit')) {
        return;
    }
    
    if (toast._timeoutId) {
        clearTimeout(toast._timeoutId);
        delete toast._timeoutId;
    }
    
    toast.classList.add('toast-exit');
    
    setTimeout(() => {
        try {
            if (toast && toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        } catch(e) {
            console.error('Toast removal failed:', e);
        }
    }, 300);
}

function clearAllToasts() {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const allToasts = container.querySelectorAll('.toast');
    allToasts.forEach(toast => {
        dismissToast(toast);
    });
}

window.onload = () => {
    document.getElementById('tag-area').innerHTML = skills.map(s => `<div class="grid-item" onclick="toggleTag(this)"><input type="checkbox"><span class="tag-marker">[ ]</span><span>${s}</span></div>`).join('');
    renderUniques();
    renderUniqueArmor();
    applyUniquesVisibility();
    // Re-apply filter button highlight after render
    document.querySelectorAll('#uni-filter-bar .uni-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tag === uniFilter);
    });
    
    const saved = localStorage.getItem('Nuclear_Sunset_Permanent_Vault');
    if (saved) {
        try {
            const raw = JSON.parse(saved);
            const safe = sanitizeImport(raw);
            if (safe) hydrate(safe);
            else { setMode('std', true); setOrigin('CW', true); renderImplants(); }
        } catch(e) {
            setMode('std', true); setOrigin('CW', true); renderImplants();
        }
    } else {
        setMode('std', true);
        setOrigin('CW', true);
        renderImplants();
    }
    
    applyStoredTheme();
    nsAudio.init();
    renderBooksTab();
    loadSavedBuildsList(); // Load saved builds list
    loadCollapsedSections(); // Load collapsed section states
    loadNotesCollapsed(); // Load notes log pop-out state
    loadNotesHidden(); // Load desktop notes-hidden state
    
    // Clear any stale toasts from previous session
    const toastContainer = document.getElementById('toast-container');
    if (toastContainer) {
        toastContainer.innerHTML = '';
    }
    
    showTab('ov');
    applyAccessibilityLabels();
    updateUnsavedIndicator();
};

// Give icon/title-only controls a screen-reader name
function applyAccessibilityLabels() {
    document.querySelectorAll('button:not([aria-label])').forEach(btn => {
        if ((btn.textContent || '').trim()) return;
        const title = btn.getAttribute('title');
        if (title) btn.setAttribute('aria-label', title);
    });
    const tc = document.getElementById('toast-container');
    if (tc) tc.setAttribute('aria-live', 'polite');
}

/* Return keyboard focus to the button that opened a modal */
let _modalReturnFocus = null;
document.addEventListener('click', (e) => {
    if (!_activeFocusOverlay()) {
        const btn = e.target.closest('button, [role="button"]');
        if (btn) _modalReturnFocus = btn;
    }
    setTimeout(() => {
        const ov = _activeFocusOverlay();
        if (!ov || ov.contains(document.activeElement)) return;
        const first = ov.querySelector('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])');
        if (first) first.focus();
    }, 0);
}, true);

function _returnModalFocus() {
    const el = _modalReturnFocus;
    _modalReturnFocus = null;
    if (el && el.isConnected && !el.disabled) el.focus();
}

/* ═══════════════════════════════════════════════
   POP-OUT MODULES: NOTES & SPECIAL DRAWERS
   Keeps the original 3-column layout; these slide over it.
═══════════════════════════════════════════════ */
let _notesDrawerOpen = false;
let _charPanelOpen = false;

function toggleNotesLog(force) {
    _notesDrawerOpen = typeof force === 'boolean' ? force : !_notesDrawerOpen;
    document.body.classList.toggle('notes-drawer-open', _notesDrawerOpen);
    const toggleBtn = document.getElementById('notes-toggle-btn');
    if (toggleBtn) toggleBtn.textContent = _notesDrawerOpen ? '✕ CLOSE' : '▸ POP OUT';
    const restoreBtn = document.getElementById('notes-restore-btn');
    if (restoreBtn) restoreBtn.setAttribute('aria-expanded', _notesDrawerOpen ? 'true' : 'false');
    if (_notesDrawerOpen && _charPanelOpen) toggleCharPanel(false);
    if (_notesDrawerOpen) {
        const notes = document.getElementById('user-notes');
        if (notes) setTimeout(() => notes.focus(), 0);
    }
    try { localStorage.setItem('ns_notes_collapsed', _notesDrawerOpen ? '0' : '1'); }
    catch(e) {}
}

function loadNotesCollapsed() {
    try {
        const saved = localStorage.getItem('ns_notes_collapsed');
        if (saved === '0') toggleNotesLog(true);
    } catch(e) {}
}

/* Desktop: hide the whole notes tab and show an edge restore tab */
function toggleNotesHide(force) {
    if (window.matchMedia('(max-width: 1200px)').matches) {
        toggleNotesLog(false);
        return;
    }
    const hidden = typeof force === 'boolean' ? force : !document.body.classList.contains('notes-collapsed');
    document.body.classList.toggle('notes-collapsed', hidden);
    const tab = document.getElementById('notes-collapsed-tab');
    if (tab) tab.style.display = hidden ? 'block' : 'none';
    const hideBtn = document.getElementById('notes-hide-btn');
    if (hideBtn) hideBtn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    if (hidden && _notesDrawerOpen) toggleNotesLog(false);
    try { localStorage.setItem('ns_notes_hidden', hidden ? '1' : '0'); }
    catch(e) {}
}

function loadNotesHidden() {
    try {
        if (localStorage.getItem('ns_notes_hidden') === '1') toggleNotesHide(true);
    } catch(e) {}
}

function toggleCharPanel(force) {
    _charPanelOpen = typeof force === 'boolean' ? force : !_charPanelOpen;
    document.body.classList.toggle('char-panel-open', _charPanelOpen);
    if (_charPanelOpen && _notesDrawerOpen) toggleNotesLog(false);
    const btn = document.getElementById('char-panel-btn');
    if (btn) btn.setAttribute('aria-expanded', _charPanelOpen ? 'true' : 'false');
    if (_charPanelOpen) {
        const first = document.querySelector('.char-drawer input, .char-drawer button');
        if (first) setTimeout(() => first.focus(), 0);
    }
}

function keepDrawers(bodyClass) {
    const open = ['char-panel-open', 'notes-drawer-open', 'notes-collapsed'].filter(c => document.body.classList.contains(c));
    document.body.className = [bodyClass].concat(open).join(' ');
}

document.addEventListener('keydown', (e) => {
    const bar = document.getElementById('char-bar');
    if (bar && document.activeElement === bar && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        toggleCharPanel();
    }
});

/* ═══════════════════════════════════════════════
   COLLAPSIBLE SECTIONS
═══════════════════════════════════════════════ */
let _collapsedSections = new Set();

function toggleSectionCollapse(sectionId) {
    const content = document.getElementById(`collapsible-${sectionId}`);
    const icon = document.getElementById(`collapse-icon-${sectionId}`);
    const btn = icon?.closest('.section-collapse-btn');
    
    if (!content) return;
    
    const isCollapsed = _collapsedSections.has(sectionId);
    
    if (isCollapsed) {
        // Expand
        content.classList.remove('collapsed');
        if (btn) btn.classList.remove('collapsed');
        if (icon) icon.textContent = '▼';
        _collapsedSections.delete(sectionId);
    } else {
        // Collapse
        content.classList.add('collapsed');
        if (btn) btn.classList.add('collapsed');
        if (icon) icon.textContent = '▶';
        _collapsedSections.add(sectionId);
    }
    
    // Save state to localStorage
    try {
        localStorage.setItem('collapsed_sections', JSON.stringify(Array.from(_collapsedSections)));
    } catch(e) {
        console.warn('Failed to save collapsed state');
    }
}

function loadCollapsedSections() {
    try {
        const saved = localStorage.getItem('collapsed_sections');
        if (saved) {
            _collapsedSections = new Set(JSON.parse(saved));
            
            // Apply collapsed state on load
            _collapsedSections.forEach(sectionId => {
                const content = document.getElementById(`collapsible-${sectionId}`);
                const icon = document.getElementById(`collapse-icon-${sectionId}`);
                const btn = icon?.closest('.section-collapse-btn');
                
                if (content) content.classList.add('collapsed');
                if (btn) btn.classList.add('collapsed');
                if (icon) icon.textContent = '▶';
            });
        }
    } catch(e) {
        console.warn('Failed to load collapsed state');
    }
}

/* ═══════════════════════════════════════════════
   KEYBOARD SHORTCUTS SYSTEM
═══════════════════════════════════════════════ */
/* Keep keyboard focus inside whichever modal or full-screen overlay is open */
function _activeFocusOverlay() {
    const ids = OPENABLE_MODALS.concat(['vault-lockdown-overlay']);
    return ids.map(id => document.getElementById(id)).concat(document.querySelector('.confirm-dialog-overlay'))
        .find(el => _modalOpen(el)) || null;
}
function _trapModalTab(overlay, e) {
    const focusables = Array.from(overlay.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.getClientRects().length > 0);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (!overlay.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    }
}

document.addEventListener('keydown', function(e) {
    const focusOverlay = _activeFocusOverlay();
    if (focusOverlay && e.key === 'Tab') { _trapModalTab(focusOverlay, e); return; }
    // The in-planner confirm/alert overlay owns the keyboard while it is open
    if (document.querySelector('.confirm-dialog-overlay')) return;
    // Hardercore confirmation terminal: ESC turns back without applying
    const hcOverlay = document.getElementById('vault-lockdown-overlay');
    if (hcOverlay && hcOverlay.style.display !== 'none') {
        if (e.key === 'Escape') { e.preventDefault(); cancelHardercore(); }
        return;
    }
    // Don't trigger shortcuts when typing in input fields
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        // Allow ESC to blur/close even from inputs
        if (e.key === 'Escape') {
            e.target.blur();
            if (typeof closeOmniSearch === 'function') closeOmniSearch();
            if (_charPanelOpen || _notesDrawerOpen) {
                toggleCharPanel(false);
                toggleNotesLog(false);
            } else closeAnyOpenModal();
            return;
        }
        return;
    }
    
    // ESC - Close search, pop-out drawers, or any open modal (or clear toasts)
    if (e.key === 'Escape') {
        e.preventDefault();
        const omni = document.getElementById('omni-search-modal');
        if (omni && omni.style.display === 'flex') { closeOmniSearch(); return; }
        if (_charPanelOpen || _notesDrawerOpen) {
            toggleCharPanel(false);
            toggleNotesLog(false);
        } else if (hasAnyModalOpen()) {
            closeAnyOpenModal();
        } else {
            clearAllToasts();
        }
        return;
    }
    
    // Ctrl/Cmd + S - Export build
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        exportBuild();
        return;
    }
    
    // Ctrl/Cmd + Z - Undo
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (_undoStack.length >= 2) {
            undoLastAction();
            showToast('Undid last action', 'info');
        }
        return;
    }
    
    // ? - Show keyboard shortcuts help (future implementation)
    if (e.key === '?' && !e.shiftKey) {
        // Could show a help modal in the future
        showToast('Shortcuts: ESC=Close, Ctrl+S=Export, Ctrl+Z=Undo', 'info', 5000);
        return;
    }
});

/* All openable modals — used by closeAnyOpenModal() and hasAnyModalOpen().
   Element IDs match the real markup (build-manager-modal, tag-pick-modal, ...). */
const OPENABLE_MODALS = [
    'trait-modal', 'implant-modal', 'archetypes-modal', 'lvlup-modal', 'perk-picker-modal',
    'reward-perk-modal', 'internalized-modal', 'it-modal', 'perk-zoom-modal', 'trait-detail-modal',
    'special-info-modal', 'humbled-modal', 'build-manager-modal', 'tag-pick-modal', 'gear-effect-modal',
    'rollback-modal', 'action-star-modal', 'wishlist-modal', 'companion-modal', 'butch-modal',
    'companion-zoom-modal', 'share-sheet-modal', 'compare-modal'
];

function _modalOpen(el) {
    if (!el) return false;
    return el.classList.contains('active')
        || (el.style.display !== '' && el.style.display !== 'none');
}

function hasAnyModalOpen() {
    return OPENABLE_MODALS.some(id => _modalOpen(document.getElementById(id)));
}

function closeAnyOpenModal() {
    OPENABLE_MODALS.forEach(id => {
        const modal = document.getElementById(id);
        if (!_modalOpen(modal)) return;
        // Route modals that keep state through their real close handlers
        if (id === 'it-modal') { closeITModal(); return; }
        if (id === 'lvlup-modal') { closeLevelUpModal(); return; }
        if (id === 'compare-modal') { closeCompareModal(); return; }
        if (id === 'share-sheet-modal') { closeShareSheet(); return; }
        // Handle both open mechanisms: inline display (flex/block) and .active class
        modal.classList.remove('active');
        modal.style.display = '';
        if (id === 'perk-zoom-modal') {
            const box = document.querySelector('.perk-zoom-box');
            if (box) box.dataset.type = '';
        }
    });
    _returnModalFocus();
}



/* ═══════════════════════════════════════════════
   CONFIRMATION DIALOG SYSTEM
═══════════════════════════════════════════════ */
function showConfirmDialog(options) {
    return new Promise((resolve) => {
        const {
            title = 'Confirm Action',
            message = 'Are you sure?',
            confirmText = 'Confirm',
            cancelText = 'Cancel',
            isDanger = false
        } = options;
        
        // Create overlay
        const overlay = document.createElement('div');
        overlay.className = 'confirm-dialog-overlay';
        
        // Create dialog
        const dialog = document.createElement('div');
        dialog.className = 'confirm-dialog';
        
        const icon = isDanger ? '⚠' : 'ℹ';
        
        dialog.innerHTML = `
            <div class="confirm-dialog-title">
                <span>${icon}</span>
                <span>${title}</span>
            </div>
            <div class="confirm-dialog-message">${message}</div>
            <div class="confirm-dialog-actions">
                <button class="confirm-btn confirm-btn-cancel" data-action="cancel">${cancelText}</button>
                <button class="confirm-btn ${isDanger ? 'confirm-btn-danger' : 'confirm-btn-primary'}" data-action="confirm">${confirmText}</button>
            </div>
        `;
        
        document.body.appendChild(overlay);
        document.body.appendChild(dialog);
        
        const handleEsc = (e) => { if (e.key === 'Escape') cleanup(false); };
        const cleanup = (result) => {
            document.removeEventListener('keydown', handleEsc);
            overlay.remove();
            dialog.remove();
            resolve(result);
        };
        
        // Handle button clicks
        dialog.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                cleanup(btn.getAttribute('data-action') === 'confirm');
            });
        });
        
        // Handle overlay click to cancel
        overlay.addEventListener('click', () => cleanup(false));
        
        // Handle ESC key
        document.addEventListener('keydown', handleEsc);
        
        // Focus confirm button
        setTimeout(() => {
            const confirmBtn = dialog.querySelector('[data-action="confirm"]');
            if (confirmBtn) confirmBtn.focus();
        }, 100);
    });
}

/* ═══════════════════════════════════════════════
   IN-PLANNER ALERT DIALOG
═══════════════════════════════════════════════ */
function showAlertDialog(options) {
    const title = options.title || 'NOTICE';
    const message = options.message || '';
    return new Promise((resolve) => {
        // Create overlay
        const overlay = document.createElement('div');
        overlay.className = 'confirm-dialog-overlay';
        
        // Create dialog
        const dialog = document.createElement('div');
        dialog.className = 'confirm-dialog';
        
        dialog.innerHTML = `
            <div class="confirm-dialog-title">
                <span>⚠</span>
                <span>${escHtml(title)}</span>
            </div>
            <div class="confirm-dialog-message">${message}</div>
            <div class="confirm-dialog-actions">
                <button class="confirm-btn confirm-btn-primary" data-action="ok">OK</button>
            </div>
        `;
        
        document.body.appendChild(overlay);
        document.body.appendChild(dialog);
        
        const handleEsc = (e) => { if (e.key === 'Escape') cleanup(); };
        const cleanup = () => {
            document.removeEventListener('keydown', handleEsc);
            overlay.remove();
            dialog.remove();
            resolve(true);
        };
        
        const okBtn = dialog.querySelector('[data-action="ok"]');
        okBtn.addEventListener('click', cleanup);
        overlay.addEventListener('click', cleanup);
        document.addEventListener('keydown', handleEsc);
        setTimeout(() => okBtn.focus(), 10);
    });
}

/* ═══════════════════════════════════════════════
   IN-PLANNER PROMPT DIALOG
═══════════════════════════════════════════════ */
function showPromptDialog(options) {
    const title = options.title || 'ENTER VALUE';
    const message = options.message || '';
    const placeholder = options.placeholder || '';
    const initial = options.initial || '';
    const confirmText = options.confirmText || 'OK';
    const cancelText = options.cancelText || 'Cancel';
    const maxlength = options.maxlength || 40;
    return new Promise((resolve) => {
        // Create overlay
        const overlay = document.createElement('div');
        overlay.className = 'confirm-dialog-overlay';
        
        // Create dialog
        const dialog = document.createElement('div');
        dialog.className = 'confirm-dialog';
        
        dialog.innerHTML = `
            <div class="confirm-dialog-title">
                <span>✎</span>
                <span>${escHtml(title)}</span>
            </div>
            <div class="confirm-dialog-message">${message}</div>
            <input type="text" class="confirm-dialog-input" value="${escHtml(initial)}" placeholder="${escHtml(placeholder)}" maxlength="${maxlength}" autocomplete="off">
            <div class="confirm-dialog-actions">
                <button class="confirm-btn confirm-btn-cancel" data-action="cancel">${escHtml(cancelText)}</button>
                <button class="confirm-btn confirm-btn-primary" data-action="ok">${escHtml(confirmText)}</button>
            </div>
        `;
        
        document.body.appendChild(overlay);
        document.body.appendChild(dialog);
        
        const inputEl = dialog.querySelector('.confirm-dialog-input');
        const finish = (result) => {
            document.removeEventListener('keydown', onKey);
            inputEl.removeEventListener('keydown', onInputKey);
            overlay.remove();
            dialog.remove();
            resolve(result);
        };
        const submit = () => {
            const v = inputEl.value.trim();
            finish(v ? v : null);
        };
        const onInputKey = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submit();
                return;
            }
            e.stopPropagation();
        };
        const onKey = (e) => { if (e.key === 'Escape') finish(null); };
        
        dialog.querySelector('[data-action="ok"]').addEventListener('click', submit);
        dialog.querySelector('[data-action="cancel"]').addEventListener('click', () => finish(null));
        overlay.addEventListener('click', () => finish(null));
        inputEl.addEventListener('keydown', onInputKey);
        document.addEventListener('keydown', onKey);
        setTimeout(() => { inputEl.focus(); inputEl.select(); }, 10);
    });
}

/* ═══════════════════════════════════════════════
   ENHANCED SEARCH WITH FUZZY MATCHING
═══════════════════════════════════════════════ */
function fuzzyMatch(text, search) {
    const textLower = text.toLowerCase();
    const searchLower = search.toLowerCase();
    
    // Exact match or substring match gets highest priority
    if (textLower.includes(searchLower)) return true;
    
    // Fuzzy match: all characters in search appear in order in text
    let searchIndex = 0;
    for (let i = 0; i < textLower.length && searchIndex < searchLower.length; i++) {
        if (textLower[i] === searchLower[searchIndex]) {
            searchIndex++;
        }
    }
    return searchIndex === searchLower.length;
}

function searchByEffect(items, query, getEffectText) {
    // Search in effect descriptions, requirements, and names
    const q = query.toLowerCase();
    return items.filter(item => {
        const name = item.name?.toLowerCase() || '';
        const desc = item.desc?.toLowerCase() || '';
        const req = item.req?.toLowerCase() || '';
        const effect = getEffectText ? getEffectText(item)?.toLowerCase() : '';
        
        return fuzzyMatch(name, q) || 
               desc.includes(q) || 
               req.includes(q) || 
               effect.includes(q);
    });
}










