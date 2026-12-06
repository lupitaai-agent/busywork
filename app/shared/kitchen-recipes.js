/* Busy Kitchen's set-up recipes: the groundwork of a kitchen that runs itself (groceries delivered from the list,
   the week's offers in the plan, the recipes you love in one box, a feast without stress), one step at a time, each
   step with a check that proves it worked. The same shape as shared/recipes.js. The Browser page shows them as a
   checklist with the steps beside the browser (no AI); in Busy Kitchen with Sal, Sal follows the same recipes in the
   Busy browser. Loaded by Busy Kitchen's pages only. */
(function () {
  'use strict';
  const BW = (window.BW = window.BW || {});

  BW.recipes = [
    {
      id: 'online-shop', emoji: '🛒', title: 'Groceries delivered from your list',
      goal: 'Your supermarket’s website ready for a weekly order: your address, a delivery slot and a basket from your shopping list.',
      time: 'About 20 minutes', need: ['An account at your supermarket’s website (making one is yours to do)', 'This week’s shopping list in Busy Kitchen'],
      steps: [
        { id: 'account', title: 'Sign in and check your address', at: '',
          do: ['Sign in on the supermarket’s website (the pinned shop), or make an account.', 'Check your delivery address, and whether they deliver to you or have a pick-up point nearby.'],
          check: 'The site shows your address and the first delivery slots.', yes: 'Making an account and signing in are yours to do.' },
        { id: 'basket', title: 'Fill the basket from the list', at: '',
          do: ['Search each item on your shopping list and add the size you need.', 'Note what the shop does not have, to buy elsewhere.'],
          check: 'The basket holds every item on the list, except the ones you noted.' },
        { id: 'favourites', title: 'Keep your weekly staples', at: '',
          do: ['Save what you buy every week as favourites, or as a list on the site, so next week starts half done.'],
          check: 'The site shows your favourites.' },
        { id: 'order', title: 'Choose a slot and pay', at: '',
          do: ['Pick a delivery slot and check the total.', 'The order is placed when you pay.'],
          check: 'You have an order confirmation.', yes: 'Ordering and paying are always yours to do.' },
      ],
    },
    {
      id: 'offers', emoji: '🏷️', title: 'This week’s offers in your plan',
      goal: 'Dinners planned around what is on offer this week, without changing what you like to eat.',
      time: 'About 15 minutes', need: ['Your supermarket’s offers page', 'Your household in Busy Kitchen'],
      steps: [
        { id: 'read', title: 'Read the offers', at: '',
          do: ['Open your supermarket’s offers page.', 'Note the fresh things on offer: vegetables, fish, meat, cheese.'],
          check: 'You have about five fresh things on offer this week.' },
        { id: 'plan', title: 'Plan dinners around them', at: '',
          do: ['In Week Plan & Shopping, pick dinners that use two or three of the offers.', 'Check the Pantry first for what needs using up.'],
          check: 'The week plan has at least three dinners that use an offer.' },
        { id: 'list', title: 'The list that follows', at: '',
          do: ['Let the shopping list fill from the plan, and take off what you already have.'],
          check: 'The shopping list holds only what you need to buy.' },
      ],
    },
    {
      id: 'recipe-box', emoji: '📖', title: 'The recipes you love, in one box',
      goal: 'The recipes you cook from websites, saved in your Recipe Box with their source, never lost in bookmarks again.',
      time: 'About 20 minutes', need: ['The recipe sites you use'],
      steps: [
        { id: 'collect', title: 'Find the ones you really cook', at: '',
          do: ['Go through your bookmarks, screenshots and the recipe sites you use: which recipes have you cooked more than once?'],
          check: 'You have a list of up to ten recipes.' },
        { id: 'save', title: 'Save each one with its source', at: '',
          do: ['For each: the name, the ingredients with amounts, the steps, the time, for how many people, and the address it came from.', 'Add your own notes: what you change, what goes with it.'],
          check: 'Each recipe is in the Recipe Box with its source address.' },
        { id: 'cook', title: 'Put one in this week', at: '',
          do: ['Pick one for this week and add it to the week plan.'],
          check: 'The week plan has a dinner from your Recipe Box.' },
      ],
    },
    {
      id: 'feast', emoji: '🎉', title: 'A feast, planned without stress',
      goal: 'The menu, the shopping and the timings for a feast day, planned a week ahead.',
      time: 'About 30 minutes, a week before', need: ['The Food calendar in Busy Kitchen', 'How many people are coming'],
      steps: [
        { id: 'menu', title: 'Choose the menu', at: '',
          do: ['Open the feast in the Food calendar: see what your kitchen traditionally cooks for it.', 'Pick a starter, a main and a dessert, at least one of them made the day before.'],
          check: 'You have a menu, and know what can be made ahead.' },
        { id: 'shop', title: 'Shop in two rounds', at: '',
          do: ['Add the dishes to the week plan on the feast day.', 'Split the shopping list: what keeps (buy now) and what is fresh (buy the day before).'],
          check: 'Two shopping lists, each with its day.' },
        { id: 'timing', title: 'A timing plan for the day', at: '',
          do: ['Work back from the time you eat: when each dish goes in the oven or on the stove.', 'Write it where the cook can see it.'],
          check: 'You have a timing plan, hour by hour.' },
      ],
    },
  ];

  BW.recipeById = (id) => BW.recipes.find((r) => r.id === id) || null;
})();
