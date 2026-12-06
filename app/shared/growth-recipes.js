/* Busy Growth's set-up recipes: the groundwork of a career (a profile that gets found, alerts, your market rate,
   learning, recommendations), one step at a time, each step with a check that proves it worked. The same shape as
   shared/recipes.js (Busy Business). The Browser page shows them as a checklist with the steps beside the browser
   (no AI: the person opens each page and ticks it off); in Busy Growth with Ivy, Ivy follows the same recipes in the
   Busy browser. Loaded by Busy Growth's pages only. */
(function () {
  'use strict';
  const BW = (window.BW = window.BW || {});
  const PROFILE = 'https://www.linkedin.com/in/me/';

  BW.recipes = [
    {
      id: 'linkedin-profile', emoji: '💼', title: 'A LinkedIn profile that gets found',
      goal: 'Recruiters search LinkedIn by job title and skills: a full profile in your own words shows up for the roles you want.',
      time: 'About 45 minutes', need: ['A LinkedIn account', 'Your skills and wins in Busy Growth'],
      steps: [
        { id: 'headline', title: 'A clear photo and your headline', at: PROFILE,
          do: ['Open your profile and click the pencil beside your name.', 'Add a recent photo where your face fills most of the frame, against a plain background.', 'Headline: the role you want and what you bring, in the words a recruiter would search for, for example "Marketing manager · content strategy and SEO".'],
          check: 'Your profile shows the photo and the new headline under your name.', yes: 'Saving changes your public profile.', undo: 'Change the headline back: note the old one before you start.' },
        { id: 'about', title: 'Your About in your own words', at: PROFILE,
          do: ['Click the pencil beside About (or Add profile section, then About).', 'Three short paragraphs: what you do and for whom, two wins with a number, and what you are looking for next.', 'Take the words from your Wins Log and My worth, not from a template.'],
          check: 'The About shows on your profile, and its first two lines say who you are without "see more".', yes: 'Saving changes your public profile.' },
        { id: 'experience', title: 'Experience with results', at: PROFILE,
          do: ['For each of your last two or three roles, click the pencil and add what you were responsible for and one result per line, from your Wins Log.', 'Start each line with a verb and add the number: time saved, money, people, growth.'],
          check: 'Every recent role has at least two lines with a result.', yes: 'Saving changes your public profile.' },
        { id: 'skills', title: 'Your top skills', at: PROFILE,
          do: ['Open Skills and add the skills from your Skills Map that the roles you want ask for.', 'Link each skill to the role where you used it, and put the five that matter most at the top.'],
          check: 'Your five chosen skills show first on your profile.' },
        { id: 'open', title: 'Tell recruiters you are open', at: PROFILE,
          do: ['Click Open to, then Finding a new job.', 'Add the job titles, places and start date you want.', 'Choose "Recruiters only" if your current employer should not see it.'],
          check: 'Your profile shows "Open to work" to you, with the visibility you chose.', yes: 'Who can see that you are looking is your choice.', undo: 'Open to work, then the pencil, then Delete from profile.' },
      ],
    },
    {
      id: 'job-alerts', emoji: '🔔', title: 'Job alerts that fit you',
      goal: 'The right jobs come to you every day, instead of searching from scratch each time.',
      time: 'About 20 minutes', need: ['A LinkedIn account', 'An Indeed account (free)', 'The role you want, in Busy Growth'],
      steps: [
        { id: 'search', title: 'Search for the role you want', at: 'https://www.linkedin.com/jobs/',
          do: ['Search the job title you want and the city (or Remote).', 'Narrow it down: date posted, experience level, on-site, hybrid or remote.', 'Open three results: would you apply? If not, change the title or the filters.'],
          check: 'Most of the first ten results are jobs you would apply for.' },
        { id: 'alert', title: 'Turn the search into an alert', at: 'https://www.linkedin.com/jobs/',
          do: ['Switch on the job alert above the results.', 'Choose daily, by email and in the app.'],
          check: 'The alert is listed under your job alerts (Jobs, then Preferences).', undo: 'Job alerts, then delete the alert.' },
        { id: 'indeed', title: 'The same search on Indeed', at: 'https://www.indeed.com/',
          do: ['Search the same title and place on Indeed (your country’s Indeed opens from the pinned site).', 'Ask for new jobs for this search by email.', 'Keep your Indeed CV private unless you want employers to find you: Profile, then Privacy settings.'],
          check: 'Indeed lists the alert under Job alerts, or you received its confirmation email.', yes: 'Making your CV searchable is your choice.' },
      ],
    },
    {
      id: 'market-rate', emoji: '💶', title: 'Know your market rate',
      goal: 'Walk into every salary talk with a range and where it came from.',
      time: 'About 30 minutes', need: ['The role you want and the city', 'A Glassdoor account (free; it may ask you to share a salary first)'],
      steps: [
        { id: 'glassdoor', title: 'Look up the role on Glassdoor', at: 'https://www.glassdoor.com/Salaries/index.htm',
          do: ['Search the job title and the city.', 'Note the low, middle and high of the range, and how many salaries it is based on.'],
          check: 'You have a range, and know how many salaries it is based on.' },
        { id: 'second', title: 'A second source', at: '',
          do: ['Check one more: the pay in three job ads for the same role, a salary survey from a trade body or union, or your country’s official statistics.', 'Note each range and where it came from.'],
          check: 'You have two ranges from two sources, each with its link.' },
        { id: 'keep', title: 'Keep it in your Library', at: '',
          do: ['Save a note in your Library called Market rate, with the role, the city, both ranges, their links and today’s date.', 'Ranges change: look again before every salary talk or new job.'],
          check: 'Your Library has the Market rate note with both ranges, their sources and the date.' },
      ],
    },
    {
      id: 'learning-plan', emoji: '🎓', title: 'Learning that fits your week',
      goal: 'One course for the skill that matters most, booked into your week, and counted as proof when you finish.',
      time: 'About 30 minutes', need: ['Your Skills Map', 'An account at Coursera or LinkedIn Learning (many courses are free to follow)'],
      steps: [
        { id: 'gap', title: 'Pick the one skill that matters most', at: '',
          do: ['In your Skills Map, find the skill the role you want needs most and you rate lowest.', 'That is the course to look for first.'],
          check: 'You can name that one skill.' },
        { id: 'find', title: 'Find a course that fits', at: 'https://www.coursera.org/',
          do: ['Search the skill on Coursera or LinkedIn Learning.', 'Choose one with good reviews and a length that fits: its hours divided by your hours a week is the number of weeks.', 'On Coursera, Audit or Preview follows a course for free; a certificate costs money.'],
          check: 'You have one course with its link, length and cost.', yes: 'Paying for a course or a certificate is yours to do.' },
        { id: 'plan', title: 'Enrol and plan it', at: '',
          do: ['Enrol, or start the free audit.', 'Add the course to your Learning Planner with its hours a week and an end date.', 'Put the hours in your calendar like a meeting.'],
          check: 'The Learning Planner shows the course, and your calendar has the hours.', yes: 'Enrolling shares your details with the course provider.' },
      ],
    },
    {
      id: 'recommendations', emoji: '🤝', title: 'Two recommendations on your profile',
      goal: 'Two people who saw your work say so on your profile: the strongest proof a recruiter can read.',
      time: '15 minutes, then a week or two of waiting', need: ['Two people you worked closely with in the last few years', 'Their LinkedIn profiles'],
      steps: [
        { id: 'who', title: 'Choose who to ask', at: '',
          do: ['A manager and a colleague or client who saw the work you want to be known for.', 'Look them up in Contacts and note what you did together.'],
          check: 'Two names, each with the project you did together.' },
        { id: 'ask', title: 'Ask, with a hint of what to mention', at: 'https://www.linkedin.com/mynetwork/',
          do: ['On their profile: More, then Request a recommendation; choose how you know each other and the role.', 'Write a short personal note: the project, and one or two things they could mention.'],
          check: 'Both requests are sent, and noted in Contacts with the date.', yes: 'A request is a message in your name.' },
        { id: 'thank', title: 'Accept and thank', at: PROFILE,
          do: ['When a recommendation arrives, read it, then show it on your profile (or ask for a change).', 'Thank them, and offer to write one back.'],
          check: 'Your profile shows the recommendations.', yes: 'Showing a recommendation on your profile is your choice.' },
      ],
    },
  ];

  BW.recipeById = (id) => BW.recipes.find((r) => r.id === id) || null;
})();
