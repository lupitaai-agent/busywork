/* Busy Rentals' set-up recipes: the groundwork of letting (a listing that matches the home, calendars in step, the
   rules, rent that arrives, the tax year), one step at a time, each step with a check that proves it worked. The
   same shape as shared/recipes.js. The Browser page shows them as a checklist with the steps beside the browser (no
   AI); in Busy Rentals with Wren, Wren follows the same recipes in the Busy browser. Loaded by Busy Rentals' pages only. */
(function () {
  'use strict';
  const BW = (window.BW = window.BW || {});

  BW.recipes = [
    {
      id: 'listing', emoji: '🏘️', title: 'A listing that matches the home',
      goal: 'The rent, size, rooms and rules in your listing match the home and the tenancy, so the right people reply.',
      time: 'About 30 minutes', need: ['Your account on the listing site you use', 'The home’s details in Busy Rentals'],
      steps: [
        { id: 'compare', title: 'Compare the listing with the home', at: '',
          do: ['Open your listing’s edit page.', 'Check the rent, service costs, deposit, size, rooms, energy label, the date it is free, and the rules on pets and smoking against Homes & Tenancies.'],
          check: 'You have a list of what differs, or nothing differs.' },
        { id: 'text', title: 'A description that answers the first questions', at: '',
          do: ['First line: the home in one sentence (type, rooms, area, what makes it special).', 'Then what is included, the costs a month, the deposit, from when and for how long.', 'Describe the home, not the tenant you want: leave out anything about who may apply that the law does not allow.'],
          check: 'Someone who reads only the description knows the monthly cost and when they can move in.' },
        { id: 'photos', title: 'Photos in the right order', at: '',
          do: ['Living room first, then the kitchen, bedrooms, bathroom and outside space, and a floor plan if you have one.', 'Daylight, lights on, tidy, taken from a corner.'],
          check: 'The first photo is the best one, and every room is shown.' },
        { id: 'publish', title: 'Save and look as a visitor', at: '',
          do: ['Save the changes.', 'Open the listing in a private window, as a visitor would, and read it once more.'],
          check: 'The public listing shows the new rent and description.', yes: 'Publishing a listing is yours to do.', undo: 'Edit the listing again, or take it offline.' },
      ],
    },
    {
      id: 'calendar-sync', emoji: '📅', title: 'Calendars in step, no double bookings',
      goal: 'A booking on one site blocks the same nights on the other, because their calendars are linked.',
      time: 'About 20 minutes', need: ['Your Airbnb hosting account', 'Your Booking.com Extranet account'],
      steps: [
        { id: 'airbnb', title: 'Copy the Airbnb calendar link', at: 'https://www.airbnb.com/hosting/listings',
          do: ['Open the listing, then Availability (or Calendar settings), then Connect calendars.', 'Choose to export the calendar and copy the link: it ends in .ics.'],
          check: 'You have a link that ends in .ics.' },
        { id: 'into-booking', title: 'Import it into Booking.com', at: 'https://admin.booking.com/',
          do: ['In the Extranet: Rates & Availability, then Sync calendars, then add a calendar connection.', 'Paste the Airbnb link, call it Airbnb and save.'],
          check: 'Booking.com lists the Airbnb calendar as connected.' },
        { id: 'into-airbnb', title: 'And the other way round', at: 'https://www.airbnb.com/hosting/listings',
          do: ['In Booking.com’s Sync calendars, copy the export link.', 'In Airbnb’s Connect calendars, choose to import a calendar, paste the link and call it Booking.com.'],
          check: 'Each site lists the other as connected. Nights blocked on one show on the other within a few hours.' },
        { id: 'payouts', title: 'Keep the payout reports', at: '',
          do: ['Each month, save the payout report of both sites in your rentals folder (Airbnb: Earnings; Booking.com: Finance).', 'At the end of the year they add up to your income from short stays.'],
          check: 'Your rentals folder has last month’s payout reports from both sites.' },
      ],
    },
    {
      id: 'rules', emoji: '⚖️', title: 'The rules for your homes',
      goal: 'Know the rules that apply to your homes: rent limits, deposits, notice, safety checks and, for short stays, registration.',
      time: 'About 45 minutes', need: ['The address of each home', 'The official rules site for your country (the pinned rules site, or your city’s website for short stays)'],
      steps: [
        { id: 'read', title: 'Read the official rules', at: '',
          do: ['Open the official site for renting in your country.', 'For your kind of tenancy, note the highest rent or yearly increase allowed, the largest deposit, the notice periods and the checks you must do (gas, electricity, smoke alarms, energy label).'],
          check: 'You have each rule with the page it came from.' },
        { id: 'short', title: 'Short stays: a registration number', at: '',
          do: ['Letting for short stays? Look up your city’s rules: many ask for a registration number on every listing and limit the nights a year.', 'Apply for the number on the city’s website if you need one.'],
          check: 'You know whether you need a number, and you have it or applied for it.', yes: 'Applying to the city is yours to do.' },
        { id: 'dates', title: 'Put the dates on the homes', at: '',
          do: ['Add every check with its due date to the home in Homes & Tenancies, and the next allowed rent review to the tenancy.'],
          check: 'The landlord’s year shows each check and rent review with its date.' },
      ],
    },
    {
      id: 'rent-in', emoji: '💶', title: 'Rent that arrives on time',
      goal: 'Every rent payment matched to its tenancy each month, and a late one seen on the first day.',
      time: 'About 20 minutes, then 5 minutes a month', need: ['Your bank’s website or app (you sign in)', 'Your tenancies in Busy Rentals'],
      steps: [
        { id: 'reference', title: 'One reference per tenancy', at: '',
          do: ['Ask each tenant to pay by standing order with a fixed reference, for example the address and their name.', 'Note the reference in the tenancy’s notes in Homes & Tenancies.'],
          check: 'Each tenancy has its reference in its notes.', yes: 'Sending a message to a tenant is yours to do.' },
        { id: 'match', title: 'Match this month’s payments', at: '',
          do: ['In your bank’s list of payments, find each rent by its reference.', 'Record each one in Rent & Deposits with its date and amount.'],
          check: 'Rent & Deposits shows every tenancy as paid, or the one that is late.', yes: 'Signing in to your bank is always yours to do. Change nothing there.' },
        { id: 'notice', title: 'A message from your bank', at: '',
          do: ['Most banking apps can tell you when money comes in: switch it on for the account the rent arrives on.'],
          check: 'Your bank shows the message switched on.', yes: 'Changing your bank’s settings is yours to do.' },
      ],
    },
    {
      id: 'tax-year', emoji: '🧾', title: 'Rental income ready for tax',
      goal: 'The year’s rent and costs per home, with receipts, ready for the tax return.',
      time: 'About an hour', need: ['The year’s rent and costs in Busy Rentals', 'Your government sign-in for the tax office'],
      steps: [
        { id: 'totals', title: 'Check the year’s totals', at: '',
          do: ['Open Costs & the Tax Year and choose last year.', 'Compare the rent received with your bank, and check every cost has its receipt.'],
          check: 'The totals match your bank, and no cost is without a receipt.' },
        { id: 'how', title: 'How your country taxes rent', at: '',
          do: ['Look up how rental income is taxed where the home is (in the Netherlands mostly as wealth in box 3, in England as income in Self Assessment).', 'Note which costs count and which figures the form asks for.'],
          check: 'You know which figures the form asks for.' },
        { id: 'file', title: 'Fill in the form and send', at: '',
          do: ['Sign in on the tax office’s website and fill in the rental part from your totals.', 'Save the confirmation in your folder.'],
          check: 'The return is sent and its confirmation saved.', yes: 'Signing in to the tax office and sending the return are always yours to do.' },
      ],
    },
  ];

  BW.recipeById = (id) => BW.recipes.find((r) => r.id === id) || null;
})();
