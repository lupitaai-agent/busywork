/* Busy Home's set-up recipes: the groundwork of a household (the energy contract, every fixed cost, government
   post, a family calendar, the tax return), one step at a time, each step with a check that proves it worked. The
   same shape as shared/recipes.js. The Browser page shows them as a checklist with the steps beside the browser (no
   AI); in Busy Home with Juno, Juno follows the same recipes in the Busy browser. Sites differ per country, so most
   steps say what to look for rather than an address. Loaded by Busy Home's pages only. */
(function () {
  'use strict';
  const BW = (window.BW = window.BW || {});

  BW.recipes = [
    {
      id: 'energy-contract', emoji: '⚡', title: 'Your energy contract in view',
      goal: 'Know what you pay, until when, and the last day to switch, so a renewal never surprises you.',
      time: 'About 20 minutes', need: ['The sign-in for your energy supplier’s website or app'],
      steps: [
        { id: 'find', title: 'Find the contract', at: '',
          do: ['Sign in on your supplier’s website and open your contract (often under Contract, My products or Agreement).', 'Note the product, the end date, what happens after it, the notice period and the monthly payment.'],
          check: 'You have all five: product, end date, what happens after, notice period and monthly payment.', yes: 'Signing in is always yours to do.' },
        { id: 'record', title: 'Put it in Contracts & Renewals', at: '',
          do: ['Add the contract with its end date, notice period and monthly payment.', 'Busy Home works out the last day to cancel and reminds you before it.'],
          check: 'Contracts & Renewals shows the contract with its last day to cancel.' },
        { id: 'payment', title: 'Check the monthly payment', at: '',
          do: ['Compare the monthly payment with what you used last year (on the yearly statement, or under Usage).', 'A payment far from what you use means a big refund or a big bill later: most suppliers let you change it under Payments.'],
          check: 'Your monthly payment is close to a twelfth of a year’s costs.', yes: 'Changing the monthly payment is yours to do.' },
        { id: 'reading', title: 'The next meter reading', at: '',
          do: ['If you read the meter yourself, note when the supplier asks for it (often once a year, and when you move or switch).', 'Add it to Home Upkeep with its date.'],
          check: 'Home Upkeep shows the next meter reading with its date.' },
      ],
    },
    {
      id: 'fixed-costs', emoji: '🧾', title: 'Every fixed cost in one list',
      goal: 'Every subscription and direct debit you pay, with the last day to cancel each one.',
      time: 'About 30 minutes', need: ['Your bank’s website or app (you sign in)', 'Three months of payments'],
      steps: [
        { id: 'scan', title: 'Go through three months', at: '',
          do: ['Open your bank’s list of payments and look at the last three months.', 'Note every payment that comes back each month or year: energy, water, insurance, phone, internet, streaming, sport, memberships.', 'Many banks also list your direct debits in a menu of their own.'],
          check: 'You have a list with the name, amount and how often for each one.', yes: 'Signing in to your bank is always yours to do. Change nothing there.' },
        { id: 'record', title: 'Add them to Contracts & Renewals', at: '',
          do: ['Add each one with its amount, how often, and where you know them, the end date and notice period.', 'Missing the terms? They are in the welcome email, or on the provider’s website under your account.'],
          check: 'Contracts & Renewals adds up to the same amount a month as your bank shows.' },
        { id: 'cut', title: 'Pick one to cancel or switch', at: '',
          do: ['Sort the list by cost: is there one you no longer use, or could get for less?', 'Letters has a cancellation letter with your details filled in.'],
          check: 'You chose one, and its last day to cancel is in Contracts & Renewals.', yes: 'Cancelling is yours to do.' },
      ],
    },
    {
      id: 'government-mail', emoji: '📬', title: 'Government post that reaches you',
      goal: 'Letters from the government, the tax office and the council arrive where you look, with a message for each new one.',
      time: 'About 15 minutes', need: ['Your government sign-in (DigiD in the Netherlands, BundID or ELSTER in Germany, Cl@ve in Spain, SPID in Italy, gov.br in Brazil, GOV.UK One Login in the UK)'],
      steps: [
        { id: 'signin', title: 'Sign in to the portal', at: '',
          do: ['Open your country’s government portal (MijnOverheid, the BundID inbox, Carpeta Ciudadana, the IO app, gov.br or your GOV.UK account).', 'Sign in with your government sign-in.'],
          check: 'You see your messages.', yes: 'Signing in with your government sign-in is always yours to do.' },
        { id: 'notify', title: 'An email when a letter arrives', at: '',
          do: ['Open Settings (or Notifications) and add the email address you read every day.', 'Switch on a message for new post, and choose which organisations may write to you digitally if it asks.'],
          check: 'The settings show your email address and the messages switched on.', yes: 'Choosing digital post instead of paper is your choice.' },
        { id: 'read', title: 'Read what is waiting', at: '',
          do: ['Open each unread message.', 'Anything with a date or a payment goes in Paper Trail with its deadline.'],
          check: 'No unread messages, and every deadline is in Paper Trail.' },
      ],
    },
    {
      id: 'family-calendar', emoji: '🗓️', title: 'A family calendar everyone sees',
      goal: 'Renewals, upkeep and the dates that matter in one calendar the whole household sees on their phone.',
      time: 'About 20 minutes', need: ['A Google account (or the calendar your household already uses)', 'The email address of everyone who should see it'],
      steps: [
        { id: 'create', title: 'Make a calendar for home', at: 'https://calendar.google.com/',
          do: ['In Google Calendar: Other calendars, then +, then Create new calendar.', 'Call it Home, check the time zone and create it.'],
          check: 'Home is listed under My calendars.' },
        { id: 'share', title: 'Share it with the household', at: 'https://calendar.google.com/',
          do: ['Open the settings of the Home calendar, then Share with specific people, then Add people.', 'Add each person who may change events, or only see them.'],
          check: 'Each person is listed under Share with specific people.', yes: 'Sharing sends each person an invitation.', undo: 'Remove a person under Share with specific people.' },
        { id: 'dates', title: 'Put the first dates in', at: 'https://calendar.google.com/',
          do: ['Add the last days to cancel from Contracts & Renewals, the next jobs from Home Upkeep and the deadlines from Paper Trail.', 'Give each a reminder a week before.'],
          check: 'The Home calendar shows the coming dates, and someone else in the household sees them too.' },
      ],
    },
    {
      id: 'tax-return', emoji: '🏛️', title: 'Your tax return, papers ready',
      goal: 'Everything the tax return asks for, gathered before you start, so filling it in takes an hour, not an evening.',
      time: 'About an hour', need: ['Your government sign-in for the tax office', 'The year’s statements: salary, bank and savings, mortgage, pension, and care costs or gifts where they count'],
      steps: [
        { id: 'gather', title: 'Gather the year’s papers', at: '',
          do: ['Open Tax time in Busy Home: it lists what your country’s return usually asks for.', 'Find each statement in Paper Trail or your inbox, and add what is missing.'],
          check: 'Every item on the Tax time list has its paper, or is marked as not for you.' },
        { id: 'prefilled', title: 'Check the pre-filled return', at: '',
          do: ['Sign in on the tax office’s website and start this year’s return.', 'Many tax offices fill in salary, bank balances and the mortgage already: compare each figure with your statements.'],
          check: 'Each pre-filled figure matches a statement, or you noted the difference.', yes: 'Signing in to the tax office is always yours to do.' },
        { id: 'send', title: 'Fill in the rest and send', at: '',
          do: ['Add what is not filled in yet, from your papers.', 'Read the summary at the end: the amount to pay or get back should make sense next to last year’s.'],
          check: 'The return is sent, and its confirmation is saved in Paper Trail.', yes: 'Sending a tax return is always yours to do.' },
      ],
    },
  ];

  BW.recipeById = (id) => BW.recipes.find((r) => r.id === id) || null;
})();
