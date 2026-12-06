/* Olaf sets it up: the recipes (shared/recipes.js) and the Busy browser inside the app (desktop/main.js).

   Olaf picks a recipe and works through it step by step. In the Mac and Windows app he works in the Busy browser,
   shown beside his conversation (the same browser as the Browser page, with the same sign-ins): the owner signs in
   there themselves, and Olaf either points at each click (Guide) or clicks and types with them
   (Do). The rules are kept here and in main.js, not left to the model:
   - the first time in a conversation, the owner chooses Guide, Do or no browser;
   - in Guide mode Olaf can look and point, nothing else;
   - in Do mode anything public, paid or final (Olaf says so, or the button looks like it) waits for a yes;
   - main.js never types into a password, code or card field, and never lets the expert download;
   - every click and every typed text goes into memory/browser-log.md with the page it happened on.
   Without the app (the browser download) Olaf has the recipes only, and guides by hand. */
(function () {
  'use strict';
  // i18n: skip (what the model reads: the recipes' tools, the rules and the recipe text stay in English)
  const PROMPT_RECIPES = 'Demo edition.';
  const PROMPT_WEB = 'Demo edition.';

  // The engine (the plan, the owner's turn, the browser itself, the recipes as tools) is shared with every expert:
  // experts/webtools.js. A plan from a recipe ticks the owner's set-up checklist, the same one the free Set-up Guides keep.
  BW.olafWeb = BW.expertWebTools({
    name: 'Olaf',
    ws: () => BW.olafWs,
    log: 'memory/browser-log.md',
    recipes: BW.expertRecipes('technical marketing jobs (Google Analytics, Search Console, key events, leaving out your own visits, Bing, alerts)'),
    prompt: (web) => (web ? PROMPT_RECIPES + '\n\n' + PROMPT_WEB : PROMPT_RECIPES + '\n\nYou have no browser here (the Busy browser is part of the Mac and Windows app): guide the owner through the steps by hand.'),
    // A follow-up goes on the owner's board (the Projects tool).
    async followUp(title, due, from) {
      if (!BW.store) return false;
      await BW.store.put('tasks', { title, status: 'todo', due, projectId: '', notes: `From Olaf: ${from}` });
      return true;
    },
  });
  // i18n: end
})();
