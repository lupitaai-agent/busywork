# Busy data format

A business is a set of **collections**. Each collection is one JSON file in the business folder's
`data/` folder (or one `bw.data.<name>` entry in browser storage). The files are meant to be
readable by people, by other tools, and by future versions of Busy. This page is the contract;
[`app/shared/schema.js`](app/shared/schema.js) has the same thing field by field, and the tests
check the example business against it.

## The folder

```
My Business/
  data/            one <collection>.json per collection (below)
  receipts/        receipt photos and PDFs, named by the expense app
  backups/         busy-YYYY-MM-DD.json, one a day, the last 14 kept (older busywork-… copies age out too)
                   before-update-v<N>-….json, made before a data version update
                   before-restore-….json, made before a restore
  Olaf/            Olaf's workspace mirrored as markdown (paid edition only)
```

## Rules for anything that writes

1. **Records** are JSON objects with a string `id`. The store sets `createdAt` and `updatedAt`
   (ISO 8601). Collections are arrays of records, except `settings` and `meta`, which are one object.
2. **Keep fields you don't know.** Change a record by changing its fields, never by rebuilding it
   from the fields you know. That way a newer version's additions survive an older version's save.
3. **Types are loose:** a number typed into a form may be stored as text (`"12,50"`); read numbers
   with `BW.num()`. Dates are `YYYY-MM-DD`, months `YYYY-MM`, times ISO 8601.
4. **References** are ids: `clientId` points at a record in `clients`, and so on. A missing target
   means it was deleted; show the record without it.
5. **Example records** carry `example: true`, so "remove the example business" can find them.
6. **Changing the meaning or name of a field** needs a data version step (below), and a line here.

## Data versions

`data/meta.json` holds `{ dataVersion, savedBy, createdAt, updatedAt }`. Current version: **1**.

At start-up Busy compares the folder's `dataVersion` with its own `BW.DATA_VERSION`:

- **Lower:** it saves a full backup (`backups/before-update-v<N>-….json`), runs each update step
  in `MIGRATIONS` (core.js) in order, and records the version after each step. A step that stops
  halfway runs again next time, so steps must be safe to run twice.
- **Same:** nothing happens.
- **Higher** (the folder was saved by a newer version of Busy, say on another computer through Google
  Drive): the business opens **read-only**, with a bar saying so. Nothing can be saved until this
  copy is updated, so an old copy can never undo what a new one changed.

Data from before versions existed has no `meta` and counts as version 1.

| Version | Release | What changed |
|---|---|---|
| 1 | 0.9.0 | The format as described on this page |

## Backups

A backup is one JSON file with every collection under its own name, plus a few fields about the
file itself, which start with `_`:

```json
{ "_busywork": 1, "_made": "2026-10-25T09:00:00.000Z", "_app": "0.9.0",
  "meta": { "dataVersion": 1 }, "settings": { … }, "clients": [ … ], "invoices": [ … ] }
```

`_busywork` is the version of this envelope (1). Restoring writes each collection back; a backup
made by a newer data version is refused. A backup without `meta` is treated as version 1, and the
update steps run on the next start.

## Collections

### Core
- `meta`: the data version (above).
- `settings`: business details printed on documents (name, address, VAT and registration numbers,
  bank account, logo as a data URL) and preferences (currency, VAT rates as text such as
  `"21, 9, 0"`, payment terms in days, document language `en`/`nl`, brand colour, hourly rate,
  mileage rate, tax reserve, email signature fields).

- `licences`: licences for paid parts, one per record: `product` (`olaf` or `ivy`), `licenceId`, the
  signed `key` (`BWL1.…`) and the `licensee` it names. Checked offline against the public keys in
  the paid download; a record that no longer checks out is ignored, never deleted.

### Clients and money
- `clients`: the Client Book. Name, contact, email, phone, address, VAT number, language,
  payment days, default hourly rate, notes, and `source` (how they found you), which marketing uses.
- `invoices`: invoices, quotes (`kind: "quote"`) and credit notes (`kind: "credit"`). `number`
  counts per year and kind (`2026-001`, `Q2026-001`, `C2026-001`). `client` is a copy of the client's
  details at the time of sending, so old invoices never change. `items` are lines
  `{ id, desc, qty, price, vat }`; `payments` `{ date, amount }`; `reminders` `{ date, tone }`;
  `repeat` `{ on, every: week|month|quarter|year, next }` for recurring invoices. Status:
  `draft`, `sent`, `paid` (quotes: `accepted`, `declined`). `creditFor` and `invoiceId` link
  a credit note to its invoice and an accepted quote to the invoice made from it.
- `catalog`: saved lines to add to invoices quickly.
- `time`: time entries; `dur` is `h:mm`; billed entries carry the `invoiceId`.
- `expenses`: costs with VAT rate and category; `receipt` is a path inside the folder
  (`receipts/…`); `paidBy` is `business` or `private`.
- `subscriptions`: repeating costs with `cycle` and `nextDate`.
- `trips`: mileage with `km` and `roundTrip` (1 or 2).

### Stock and projects
- `stock`: items with quantity, minimum, cost and price.
- `stockmoves`: every change to a count, with the reason and the count after.
- `projects`: shared by the Project Planner, the Project Board and Olaf. The brief: `goal`,
  `doneMeans`, `start`, `due` (deadline), `budgetHours` (a time budget: what it is worth, not what it
  takes), `ownerId` (a person), `status` (`active`, `paused`, `done`) and `health` (empty: worked out
  from the plan; or `green`, `amber`, `red` set by hand).
- `tasks`: cards on the Board, bars on the Planner's timeline. `status` is `todo`, `doing`,
  `waiting` or `done` (`doneAt` is the day it was done); `start` and `due` (a task with only `due`
  is one day long); `milestoneId`; `assigneeId` (a person); `hours` (estimate; none counts as 2);
  `after` (ids of tasks it waits for); `checklist` items are `{ id, text, done }`.
  Marketing work is linked in: every `mktplan` action and `mktcontent` post has a task in the
  project with `source: "marketing"`. The task carries `link` (`plan:<id>` or `content:<id>`) and
  `sync` (title, when and status at the last link); the marketing item carries `taskId`. Title, date
  and done-or-not follow whichever side changed (the newer change when both did); a marketing item
  whose `taskId` points nowhere had its task deleted on purpose and is not linked again
  (`BW.pm.linkMarketing` in `shared/projects.js`).
- `milestones`: per project, a `title`, a `due` date and `done`.
- `people`: the team, without accounts: `name`, `role`, `email`, `hours` a week for project work
  (none counts as 32).
- `projectlog`: per project, one record per risk (`kind: "risk"`, `likelihood` and `impact` 1 to 3,
  `next` step, `owner`, `state` open/closed), decision (`kind: "decision"`, `title`, `text` why) or
  weekly update (`kind: "update"`, `health`, `text`).
- `documents` and `doctemplates`: letters and agreements, and templates the owner saved.

### Marketing (shared by the free Marketing Studio and Olaf)
- `mktprofile`: one record, the brand profile: category, offer, area, buyers, the buying
  situations people are in when they think of a business like this (`ceps`), distinctive assets,
  tone, proof, barriers, competitors, channels, budget, goals, learnings.
- `mktplan`: the year plan, one action per record, by `month` with channel, cost and status
  (`planned`, `live`, `done`); `by` and `fromAI` say who added it.
- `mktwaves`: brand survey rounds.
- `mktruns`: skill results the owner saved.
- `mktnumbers`: one record per `month` with the numbers the owner tracks (keys in
  `mkt-insights.js` METRICS: Google profile views and calls, reviews, rating, visits, followers,
  reach, subscribers, open rate, enquiries, spend).
- `mktcontent`: the content calendar, one post per record with `date`, `channel`, `text` and
  `status` (`idea`, `draft`, `ready`, `posted`).
- `mktsettings`: one record with the marketing goal (`goalNew`: new customers per month).

### Busy Growth (a growth folder)
A growth folder holds one person's growth, not a business. Its `settings` add `suite: "growth"`,
`headline` (what they do now), `targetRole`, `goal` and `learnHoursWeek`. Files kept in the Library
sit in `library/` inside the folder; files dropped there outside Busy are picked up as records.
- `library`: the Library. `kind` is `link`, `note` or `file`; `url`, `path` (`library/…`) and
  `fileName`; `notes` (why it matters), `highlights`, `text` (the words of text, PDF, Word and other
  Office files, for search; `textTried` once Busy has tried), `tags` (comma-separated text), `skillIds`, `status` (`to-read`, `reading`, `read`),
  `addedAt`, `readAt`.
- `learning`: things to learn: `title`, `kind` (`course`, `book`, `video`, `project`, `certificate`,
  `other`), `provider`, `url`, `skillIds`, `start`, `due`, `hoursPlanned`, `status` (`planned`,
  `doing`, `done`, `dropped`), `doneAt`, `notes`, and `sessions`: `{ date, minutes }` per sitting.
- `skills`: the Skills Map: `name`, `category`, `level` and `target`, each 1 (aware) to 5 (expert).
- `wins`: the Wins Log: `date`, `title`, `what`, `result`, `proof`, `skillIds`, `tags`.
- `applications`: the Job Tracker. `company`, `role`, `url`, `location`, `salary`, `source`, `contact`;
  `status` is `saved`, `applied`, `interview`, `offer`, or closed as `accepted`, `rejected`, `withdrawn`,
  `no-answer`; `savedAt`, `appliedAt`, `closedAt`; `nextDate` and `nextStep` (the follow-up, set a week
  after applying); `reachedInterview` and `heardBack` for the stats; `adText` (the pasted job ad),
  `notes`, `letter` (the cover letter); `cvId` (the CV version sent), `contactId` (who you know there), `interest` (1 to 5), `storyIds`; `history`:
  `{ date, status }` per move.
- `career`: the career history every CV version picks from: `type` (`job`, `education`, `project`,
  `volunteer`), `title`, `org`, `place`, `start` and `end` (months), `current`, `bullets` (one per line).
- `cvs`: CV versions: `name`, `headline`, `summary`, `include` (career ids shown; absent means all),
  `skillIds` and `winIds` (in the order shown), `extras` (one per line). PDFs are saved in `CVs/`.
- `stories`: interview stories: `title`, `situation`, `task`, `action`, `result`, `skillIds`, `winId`
  (the win it grew from), `tags`, `practised` (times) and `lastPractised`.
- `contacts`: the network: `name`, `how` (`colleague`, `manager`, `mentor`, `recruiter`, `friend`,
  `event`, `linkedin`, `other`), `role`, `org`, `email`, `phone`, `linkedin`, `tags`, `notes`; `every` (keep in touch
  every N months, empty for no reminder), `nextDate` (a set catch-up date, which wins over `every`),
  `lastContact`, and `log`: `{ date, note }` per chat, newest first.
- `reviews`: weekly reviews, one per week: `week` (its Monday), `went`, `hard`, `energy` (1 to 5),
  `next` (next week's plan, one per line), `nextDone` (the line numbers ticked off a week later),
  `focusSkillId`, and that week's numbers as they were: `minutes` learned, `finished`, `wins`, `applied`, `read`.
  Growth settings also hold `phone` and `city`, for the CV, and from LinkedIn: `about` (the About text),
  `languages` (one per line) and `linkedinImportedAt`. Records imported from LinkedIn's data download
  carry `source: "linkedin"`; a career entry's `start` and `end` may be a year alone (`2019`) when that
  is all LinkedIn gives.

### Busy Home (a home folder)
A home folder holds one household's paperwork. Its `settings` add `suite: "house"`, `household`
(who lives there, as text; the first members are made from it once, when `members` does not exist yet),
`taxCountry` (the country chosen on the Tax time page: `uk`, `nl`, `de`, `es`, `it`, `br`, or `none`
for no tax time) and `taxTicks` (`{ "<country>:<tax year>": [ticked lines] }`), and use `ownerName`, `address`, `postcode`, `city`, `country`, `email`
and `phone` for letters. Scans and photos are files in the folder: `Papers/` and `Inventory/`; PDFs
Busy makes go to `Letters/` and `Home/`.
- `papers`: Paper Trail. `title`, `kind` (`id`, `insurance`, `contract`, `house`, `car`, `money`,
  `health`, `school`, `warranty`, `pet`, `other`), `person`, `reference`, `issued`, `expires`,
  `reviewAt` (a date to look at it again), `files` (paths in `Papers/`), `text` (the words of a PDF,
  for search), `where` (where the original is), `tags`, `notes`, `replaced` (`yes` for an older copy, never warned about),
  `who` (the member who looks after it), `taxYear` (kept for that year's tax return), `private` (only me).
- `contracts`: Contracts & Renewals. `name`, `kind`, `provider`, `reference`, `cost` per `per`
  (`month`, `quarter`, `year`), `start`, `end` (the current term's end), `renews` (`yes`: renews by
  `renewMonths`, default 12; `no`: just ends; `rolling`: after the first term, cancel any time),
  `notice` and `noticeUnit` (`day`, `week`, `month`), `cancelledAt`, `paperId` (the policy or contract
  in Paper Trail), `address` (where letters go), `website`, `phone`, `notes`, `who`, `lastCost` (the
  price before this term, for the renewal check). The last day to cancel
  is worked out, never stored: the next end minus the notice.
- `upkeep`: Home Upkeep. `task`, `area`, `every` (months), `last` (done), `next` (a date set by
  hand, which wins over `last` + `every`), `who`, `notes`, and `log`: `{ date, note, cost }`, newest first.
- `inventory`: Home Inventory. `name`, `room`, `kind`, `brand`, `model`, `serial`, `bought`, `price`
  (paid), `value` (what it is worth now, if different), `warrantyUntil`, `photos` and `receipt` (paths
  in `Inventory/`), `notes`.
- `letters`: `template`, `title`, `to` and `toAddress`, `contractId`, `body` (the letter as text,
  `# ` for headings), `sentAt`.
- `moves`: the Moving Planner. `date`, `from`, `to`, `tasks`: `{ id, task, due, done }`, `tell`:
  `{ who, done }`, `finished`, `notes`.
- `binder`: Just in Case. `section` (`people`, `where`, `money`, `home`, `digital`, `pets`, `wishes`,
  `notes`), `title`, `text`. Never passwords or PINs: where they are, not what they are.
- `members`: the household, any number of people and pets. `name`, `kind` (`person`, `pet`), `colour`,
  `role`, `born`, `share` (a weight for splitting costs by income, never the income itself), `notes`;
  for a pet also `species`, `chip`, `chipRegister`, `vet`, `vetPhone`, `passport`, `food`, `medicines`,
  `routines` and `care`: `{ what, last, every (months), next }`. Other records point at a member with
  `who` (who looks after it), which is different from `person` (whose it is). Which member a computer
  belongs to is kept on that computer, never in the folder.
- `costs`: Shared Costs. `date`, `what`, `amount`, `paidBy` (a member), `split` (`equal`, `income`,
  `shares`), `among` (the member ids it is shared between; Busy always writes them, and reads an empty list as everyone), `shares` (`{ memberId: weight }`), `note`.
- `settlements`: Shared Costs. `date`, `from`, `to` (members), `amount`, `note`. Balances are worked
  out, never stored.

### Busy Rentals (a rentals folder; not released: RENTALS_LIVE)
- `homes`: Homes & Tenancies. `name`, `address`, `postcode`, `city`, `country` (`england`, `nl`, `de`, or `other` for
  another country: the country pack in `shared/rentals.js` it follows; empty follows the landlord's own), `duties`
  (ids of optional duties that apply, such as a licence, or England's register once it has opened for the region),
  `keys`, `meters`, `suppliers`, `insurance`, `notes`. A home that still has a tenancy is not deleted.
- `tenancies`: one tenancy of one home. `homeId`, `tenants`, `email`, `phone`, `start`, `endedAt`, `rent` per `rentPer`
  (`month`, `week`): always the latest figure, `rents` (how the rent changed: `[{ from: 'YYYY-MM-DD', rent }]`, oldest
  first; empty or missing means the rent was always `rent`; written with `BW.rentals.changeRent`, which also sets
  `rent` and `lastRentChange`), `payDay` (a whole day 1 to 31 for a monthly rent; a weekly rent is due on the weekday
  of `start`), `partMonth` (how a month, or week, the tenancy is only partly in is charged: `full` for the whole rent;
  empty or missing means by its days), `lastRentChange`, `deposit`, `depositReceived`, `depositHeld`, `depositRef`, `depositProtectedAt`,
  `deductions`, `depositReturnedAt`, `letterLang` (the language letters to this tenancy are written in: en, nl, de, es,
  it, pt-br; empty means the home's country's), `notes`. What is due, late or allowed is worked out from the country
  pack, never stored. Deleting a tenancy deletes its rent payments, reports, letters and the checks recorded for it.
- `rentpayments`: rent received. `tenancyId`, `month` (YYYY-MM it was noted for), `date`, `amount`, `note`. What is open
  is a running balance: everything paid goes to the oldest amount due first, whatever `month` says.
- `checks`: a duty done for a home. `homeId`, `tenancyId` (for duties per tenancy: the check then counts for that
  tenancy only), `duty` (the pack's duty id), `last` (done on, never in the future), `next` (a booked date, which wins;
  only for duties that come back), `handedOverAt` (when the tenant got a copy), `handedOverTo` (the tenancy that got
  it: a later tenant is owed a copy of their own), `by`, `files`, `notes`.
- `rentletters`: Letters to Tenants. `template` (`welcome`, `access`, `repair`, `copy`, `deposit`), `tenancyId`, `to`,
  `title`, `body` (`# ` for headings), `lang` (the letter's language: the home's country's), `sentAt`.
- `reports`: a check-in (`kind: 'in'`) or check-out (`'out'`) report. `homeId`, `tenancyId`, `date`, `rooms`: `{ room
  (its name, which the two reports are compared by), condition (good, fair, poor), notes, photos (paths in Homes/) }`,
  `meters`, `keys`, `notes`. Saved once something is filled in.
- `rentcosts`: Costs & the Tax Year. `homeId` (empty: a cost of no one home, which still counts, as "No home"), `date`,
  `what`, `kind` (`repairs`, `insurance`, `interest`, `service`, `utilities`, `agent`, `legal`, `other`), `amount`,
  `receipt` (the path of its photo or PDF in Costs/), `note`. Each home counts in its own country's tax year and
  currency.

### Busy Kitchen (a kitchen folder; not released: KITCHEN_LIVE)

The six kitchens and their 1,886 dishes are part of the app (`shared/kitchen-data.js`, built by
`kitchen/build_app_data.py`), never stored in the folder. The folder holds only the household's own things.

- `recipes`: a recipe of your own or the family's. `name`, `kitchen` (one of the six: nl, de, es, it, pt, en, or
  empty), `country`, `from` (whose recipe), `family` ('yes' puts it in the family cookbook), `serves`, `minutes`,
  `gear` (oven, hob, onepot, airfryer or empty), `tags`, `ingredients` and `steps` (one per line), `story`, `source`,
  `photo` (true when `Recipe photos/<id>.jpg` is in the folder), `salNew` (true on a recipe Sal, the paid chef, made
  up and the household has not cooked yet; its `source` says so and `tags` has "not yet cooked").
- `plan`: a dinner on a day. `date`, `recipeId` or `dishId` (a dish of the six kitchens), `name`, `k` (its kitchen),
  `leftovers` (true when that day eats what was left).
- `shopping`: one thing to buy. `text`, `for` (the dinner it is for), `done`. "Send to my phone" writes
  `Shopping list.txt` into the folder.
- `pantry`: something in the house. `name`, `where` (fridge, freezer, cupboard), `useBy`, `qty`, `leftover` ('yes'),
  `note`. Used up means removed.
- `cooked`: a stamp in the kitchen passport. `dishId` or `recipeId`, `k`, `name`, `date`; after "Tell us how it went" also `how` (`good`, `changed` or `bad`) and `note`.
- Settings: `kitchenGear` ({ oven, airfryer, onepot }: true or false; `onepot` true means one pot only) and
  `kitchenHousehold` ({ name, people, allergies }: the household's name, "Our kitchen" when none was given, which marks
  the kitchen as set up; how many usually eat; allergies and diets in the household's own words). The first start asks
  for both; the Week Plan and Sal change `people` and `allergies` and keep the rest.

### Olaf (paid edition)
- `olaf-files`: Olaf's workspace, one markdown file per record by `path`.
- `busy-review` (Busy Business, optional): what the labels and the decisions need, beside the records and never in them.
  `kind` says what a record is: `since` (from when Busy notes who made what), `made` (Olaf made `collection`/`recordId`,
  with `from`), `edited` (the owner changed it later), `answer` (the owner's `answer`, `approved` or `declined`, to the
  decision `title` in the report `path`) and `seen` (a letter from Olaf the owner has read). Delete the file and the
  labels and answers are gone; nothing else changes. Older versions ignore it.
  An approved task has `answer-task-<id>`; the task itself is not changed.
- This week (Busy Business): a note in `output/` with a heading "Top three this week" (or "Top 3") and three numbered
  items, `**the action.** why (output/report.md)`, and optionally a `goal:` line, is shown on Today for the seven days
  after its date. Busy never picks the three itself.
- Olaf's activity (Busy Business) reads, and never writes, `Claude/bot-log/<date>.md` (lines `- 13:05 [saved] name.md`),
  `Claude/cards/`, `Claude/done/`, the reports, Olaf's plans and the next check-in. `Claude/connected.json` may name the
  assistant: `{"assistant": "..."}`; without it Busy only says "Connected".
- Which assistant the owner works with is a setting on this computer, not a guess: Busy shows the choice and never detects it.
- An assistant's schedule (Busy Business) is the newest `Claude/files/output/assistant-plan-<date>-<HHMM>.md`: the lines
  `assistant:`, `time zone:` and `updated:`, then a table with the English column names Routine, Schedule, Last run,
  Last result, Next run, Produced. Busy only reads it. Notes named `assistant-plan-`, `skill-rotation-` and
  `standing-instructions-` are not reports.
- Pause (Busy Business): the file `Claude/PAUSE`, made and removed by the owner's button. While it is there an assistant does nothing new.
- `olaf-sessions`: conversations, kept exactly as sent so they can continue (the newest 15
  finished ones are kept).
- `olaf-setup`: which setup steps the owner skipped.

### Ivy (paid, in a growth folder)
- `ivy-files`: Ivy's own files, one markdown file per record by `path`: `profile.md`, `notes.md` and
  `output/…`. Output is also written as plain files under `Ivy/` in the growth folder.
- `ivy-sessions`: conversations with Ivy, kept exactly as sent so they can continue (the newest 20
  finished ones are kept), with `cost` and `changes` (what Ivy saved in the tools).

## Kept outside the business folder

These belong to one browser, never to the business, and are never in a backup:
the Claude API key (`bw.claudeKey`), AI model and monthly limit, AI spend per month, the theme,
the storage choice (`bw.mode`; the folder handle itself is in IndexedDB), the last 30 problems for
the problem report (`bw.problems`), and small reminders such as when Olaf was last suggested.
