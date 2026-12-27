/* The handoff, shared by the experts (owner, 6 December 2026): the free model on this computer leads, and hands heavier
   work to a stronger one. The app decides when, from the kind of job: a small model is a poor judge of what it cannot do.
   The person decides how, on a card in the conversation: a stronger model for this job, together (one question at a time,
   free), or let the free model do it. Their answer can be kept for that kind of job.

   The kinds (by skill; a skill not listed is thinking on paper):
   quick   in your own app: no question asked
   paper   thinking on paper
   name    goes out under your name
   web     on the web, or sets up everything

   The stronger model stays with that conversation, with a button to go back; every new one starts on the free model.
   The agents call start() before the first request, skill() after use_skill, and before() ahead of a tool that writes
   something that goes out. Each may set s.model: the agent's loop carries on with that model from its next request. */
(function () {
  'use strict';
  const esc = (x) => BW.esc(x), t = (x) => BW.t(x);
  const KEY = 'bw.handoff'; // { kind: choice }, the answers to keep
  const ids = (s) => s.trim().split(/\s+/);
  const KINDS = {
    quick: ids(`today marketing-foundation project-foundation project-weekly-checkin project-status-update project-task-brief project-meeting-actions project-close
      growth-foundation weekly-checkin find-my-wins library-answers
      home-foundation monthly-briefing sunday-sitting tray sort-pile pet-care phone-drop
      rentals-foundation this-month sort-receipts
      kitchen-foundation cook-with-whats-left leftovers-into-lunch whats-in-season shopping-run plan-my-week fix-this-dish teach-me`),
    name: ids(`social-media content-writer copywriting newsletter email-sequence pr-local-press ad-creative paid-ads case-studies product-launch social-selling author-authority
      wordpress-article inbox-writer content-refresher geo-content-optimizer meta-tags-optimizer creative-check image-prompts
      cover-letter cv-tailoring linkedin-profile pitch raise-case networking worth-page
      letter-writer claim-helper phone-script
      late-rent repair-reply rent-review checkout-deposit`),
    web: ids(`onboarding marketing-journey page-audit technical-seo-checker keyword-research competitor-analysis serp-analysis content-gap-analysis backlink-analyzer
      internal-linking-optimizer schema-markup-generator entity-optimizer domain-authority-auditor content-quality-auditor rank-tracker alert-manager marketing-analytics
      setup form-helper`),
  };
  // Tools whose text goes out under the person's name.
  const OUTWARD = { content_add: (i) => (Array.isArray(i.items) ? i.items : []).some((x) => x && x.text), content_update: (i) => !!i.text, document_add: () => true,
    letter_create: () => true, letter_draft: (i) => !!i.body, // Juno and Wren; a letter Busy fills in itself needs no stronger model
    application_update: (i) => !!i.letter, profile_update: (i) => !!i.about, cv_create: () => true }; // Ivy
  const kindOf = (skill) => { if (!skill) return ''; for (const k of Object.keys(KINDS)) if (KINDS[k].includes(skill)) return k; return 'paper'; };

  const kept = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const keep = (k, v) => { const all = kept(); if (v) all[k] = v; else delete all[k]; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* private window */ } };
  const find = (id) => (BW.ai.MODELS || []).find((x) => x.id === id);
  const free = (m) => !!(m && m.supplier === 'local' && !m.cloud);
  const QWEN = 'qwen3.6:35b', HAIKU = 'claude-haiku-5-5', KIMI = 'kimi-k3:cloud';
  const strong = [HAIKU, 'glm-5.3-flash:cloud', KIMI]; // GLM: Busy Business only

  // i18n: skip (what the model reads)
  const NOTE = {
    switched: (m) => `(Busy) The owner handed this job to ${m.model}, the model that answers from here on. What was written before in this conversation came from a small model: check it against the files before you build on it, and do the whole job yourself.`,
    together: '(Busy) The owner wants to do this together. Ask one question at a time and wait for the answer. For each part, propose one or two short options and let them choose. Never fill in a fact, name, number or date they did not give you or that is not in the files. Save only when they say it is right.',
    free: '',
  };
  // i18n: end

  async function decide(s, kind, m, ask, info) {
    if (!kind || kind === 'quick' || !free(m)) return '';
    // Qwen is strong enough for thinking on paper.
    if (kind === 'paper' && m.id === QWEN) return '';
    s.handoffs = s.handoffs || {};
    if (s.handoffs[kind]) return '';
    let choice = kept()[kind] || '', always = false;
    if (/^switch:/.test(choice)) { const to = find(choice.slice(7)); if (!to || !BW.ai.ready(to) || to.id === m.id) choice = ''; } // no longer set up: ask again
    if (!choice) {
      if (!ask) return '';
      let a = await ask(Object.assign({ kind, model: m.id }, info || {}));
      a = String(a || ''); always = /^always /.test(a); choice = a.replace(/^always /, '');
    }
    if (!/^(switch:.+|together|free)$/.test(choice)) return ''; // stopped, or another conversation is on screen
    s.handoffs[kind] = choice;
    if (always) keep(kind, choice);
    if (choice === 'together') return NOTE.together;
    if (choice === 'free') { s.readFirst = true; return ''; }
    const to = find(choice.slice(7));
    if (!to || !BW.ai.ready(to)) return '';
    s.handBack = s.handBack || m.id; s.model = to.id;
    return NOTE.switched(to);
  }

  const H = (BW.expertHandoff = {
    KINDS, kindOf, free,
    // A conversation that starts with a skill: before its first request. The note belongs to the first message.
    async start(s, m, ask) {
      if (s.handStart) return;
      s.handStart = true;
      const note = await decide(s, kindOf(s.skillId), m, ask, { skill: s.skillId });
      const last = s.messages[s.messages.length - 1];
      if (note && last && last.role === 'user') BW.expertAddWords(last, '\n\n' + note);
    },
    // The expert picked a skill in the middle of a conversation: what to add to that skill's text.
    async skill(s, id, m, ask) { const n = await decide(s, kindOf(id), m, ask, { skill: id }); return n ? '\n\n' + n : ''; },
    // Ahead of a tool whose text goes out: why it waits ('' to go ahead).
    async before(s, tool, input, m, ask) {
      const out = OUTWARD[tool];
      if (!out || !out(input || {})) return '';
      const was = s.model, n = await decide(s, 'name', m, ask, {});
      // i18n: skip
      if (s.model !== was) return `Not saved yet. ${n} Write the text again, better, and save it then.`;
      return n ? `Not saved yet. ${n}` : '';
      // i18n: end
    },
    // Back to the free model in this conversation.
    back(s) { if (s.handBack) { s.model = s.handBack; delete s.handBack; } },
    remembered: () => Object.keys(kept()).length > 0,
    askAgain() { try { localStorage.removeItem(KEY); } catch (e) { /* private window */ } },

    /* The card. info: { kind, model, skill }. who: { name, mark }. */
    html(info, who) {
      const cur = find(info.model) || BW.ai.model, ready = strong.map(find).filter((x) => x && BW.ai.ready(x)), q = find(QWEN);
      const qwen = q && cur.id !== QWEN && BW.ai.ready(q) ? q : null;
      const say = {
        paper: cur.id === QWEN ? '' : 'This is thinking work. {0} is free and quick, and makes more mistakes on it. We recommend Claude Haiku (a few cents) or Kimi K3 on your Ollama account.',
        name: 'People will read this with your name on it, so we recommend Claude Haiku (a cent or two) or Kimi K3 on your Ollama account. {0} is free and can write it too: it gets facts and dates wrong, so read every line.',
        web: 'A lot builds on this, so we recommend Claude Haiku (a few cents) or Kimi K3 on your Ollama account. {0} is free, takes longer, and makes mistakes you would correct yourself.',
      }[info.kind] || '';
      const btn = (v, label, first, title) => `<button type="button" class="btn${first ? ' btn-primary' : ''}" data-hand="${esc(v)}"${title ? ` title="${esc(title)}"` : ''}>${label}</button>`;
      const where = (m) => t(m.supplier === 'anthropic' ? 'On your Claude account' : m.cloud ? 'On your Ollama account' : 'Free, on this computer');
      const paid = ready.map((m, i) => btn('switch:' + m.id, `⚡ ${esc(m.model)}`, i === 0, where(m)));
      return `<div class="bubble ask-card hand-card" data-ask><p><b>${who.mark} ${esc(t('Who does this job?'))}</b></p>
        <p>${esc(t(say).replace('{0}', cur.model))}</p>
        <div class="ask-btns">${paid.join('')}${qwen ? btn('switch:' + qwen.id, `🖥️ ${esc(qwen.model)} · ${esc(t('free, takes minutes'))}`, !paid.length && info.kind === 'paper') : ''}${!paid.length ? `<button type="button" class="btn${qwen && info.kind === 'paper' ? '' : ' btn-primary'}" data-handset>⚡ ${esc(t('Set up Claude Haiku'))}</button>` : ''}</div>
        <div class="ask-btns">${btn('together', `🤝 ${esc(t('Do it together (free)'))}`)}${btn('free', `🖥️ ${esc(t('Let {0} do it (free)').replace('{0}', cur.model))}`)}</div>
        <label class="faint" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" data-handkeep> ${esc(t('Do the same next time for this kind of job'))}</label>
        <small class="faint" style="display:block;margin-top:6px">🔒 ${esc(t('The free models keep everything on this computer. On Claude or your Ollama account, this conversation and the files it uses go there.'))}</small></div>`;
    },
    // answer(value) takes the choice; repaint() draws the card again once Claude is set up.
    bind(root, who, answer, repaint) {
      root.querySelectorAll('[data-hand]').forEach((b) => (b.onclick = () => { const k = root.querySelector('[data-handkeep]'); answer((k && k.checked ? 'always ' : '') + b.dataset.hand); }));
      const set = root.querySelector('[data-handset]');
      // Setting Claude up makes it the model for everything: here it is for this job, so the default goes back.
      if (set) set.onclick = () => { const was = BW.ai.model.id; BW.ai.setup({ who: who.name, at: 'paste', onDone: () => { BW.ai.model = was; repaint(); } }); };
    },
    /* Under the conversation, while a stronger model has it: who works, and the way back. */
    bar(s) {
      if (!s.handBack || s.finished) return '';
      const now = find(s.model), was = find(s.handBack);
      return now && was ? `<div class="hand-bar faint" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:4px 0"><small>⚡ ${esc(t('{0} has this job.').replace('{0}', now.model))}</small><button type="button" class="link" data-handback>🖥️ ${esc(t('Back to {0} (free)').replace('{0}', was.model))}</button></div>` : '';
    },
    // Under a piece of work the free model made by itself.
    readFirst: () => `<p class="faint" style="margin-top:8px"><small>👀 ${esc(t('Made by the free model. Read this before you use it.'))}</small></p>`,
  });
  void H;
})();
