# Partners, bootcamp and coach prices

As of 2026-12-13, task W-0004. Status: draft A chosen by the user. The preview with all 40 brands, the bootcamp page and the new coach prices was approved by the user on 2026-12-13. Read by an independent reviewer against the code afterwards, the findings are worked in. None of them changed what the user had seen.

The window described here was replaced on 2026-12-14 by one page for jobs and partners, see [2026-12-14-sponsoren-design.md](2026-12-14-sponsoren-design.md). The rules for partners still hold.

Legend: **[user]** means the user decided this. **[proposal]** was added by Claude and was approved with the preview.

## What this is about

The user wants partners and sponsors for the player and the club. They should pay money, make things possible, and be found behind the click on the profile. After seeing the first version the user noticed that the Hub already has a "Sponsors" window in the tab "Agency" and asked to extend that one instead. The rules stayed, only the place and the look changed.

Money alone does little in this game. Measured with the Hub's real engine and a copy of the user's career: about $746,000 a year come in (wage, Y payout, prizes, goal bonuses) and nothing regular goes out. The best coach costs $150,000 more than the one he has, he could pay that with his next wage. So the feature has two halves:

- **Partners** pay a moderate amount and each bring one benefit that plugs into scrims, showmatches and the bootcamp.
- **Things to spend it on:** a bootcamp with the team, and coaches that cost more.

## What the Hub already has

Checked in the code of 0.2.0-beta.38. All of it stays untouched.

| | What it is | When | Where the player sees it |
|---|---|---|---|
| Brand deals (`mediaOffers`) | One-off jobs from 41 parody brands, from 50,000 followers. The fee is paid at once, the player is away for 2 to 5 days or for weekends and misses matches. $12,000 to $33,000 in the user's career, 30 days of rest after each | on accepting | Agency, "Sponsors" |
| `sponsorIncome` | `sqrt(followers of the squad) x 30`, $19,600 for MIBR | once, in `startNextSeason` | inbox, ledger of the club |
| `platformPayout` | $45 per 1,000 followers, $15,222 | on the 1st of the month | Socials |
| `payday` | wage x 52 / 12, $38,100, minus the agent's cut | on the 1st of the month | inbox |

Partners are different from all of these: they run for months, have a goal, bring a benefit, and nobody is ever away for them. They share the Hub's "Sponsors" window, but are always called "Partners", and the Hub's own offers "Jobs", so that the two are not mixed up.

## Goals

1. Partners and sponsors for the player and the club, found in the tab "Agency" under "Sponsors". [user]
2. They give more money and make a lot possible. [user]
3. Many different invented brands: 40, of which 24 for the player and 16 for the club. [user: "clearly more"; the number is a proposal]
4. The pages look like the rest of the Hub's "Sponsors" window: cards on the left, the letter on the right. [user]
5. Coaches cost more, so that they are not affordable too quickly. [user]
6. The money stays reasonable, nobody becomes a millionaire right away. [user]
7. A bootcamp, as a page of its own in the tab "Ultimate" next to scrims and showmatches. [user]
8. Every text in the Hub's six languages. [proposal, same rule as before]

## What it will not be

- No car and jersey view (draft B). [user]
- No appearance fee for showmatch opponents. [user]
- Player careers only, like the rest of the tab "Ultimate".
- No staff of your own and no training house. The user likes both ideas, but for later.
- No dice while negotiating, no penalty payments, no reputation value, no shooting days, no partners for other clubs, no share of the club's money for the player.
- No real brands, nothing that resembles one or a real esports sponsor, no betting, alcohol, tobacco or crypto. All 40 names were searched on the web on 2026-12-13 without a hit for a company of that name in that trade.

## What must never happen

- A save is lost or can no longer be opened without the add-on.
- Money is booked twice, for example after loading a save again.
- A contract has a goal that cannot be reached in its time, for example wins at a tournament the club does not play.
- The calendar gets stuck on a bootcamp.
- An error in this feature stops scrims, showmatches, the profile window or the Hub.

## Rules

All numbers are starting values in one place in the code.

### Places and contracts

- The player has one main place and two small ones, the club has the same. A main partner stays for 6 months, the others for 3.
- The last day is the last day of the month: an offer from 23 February for three months ends on 31 May. The end is fixed when the offer is made, so the goal always fits.
- Pay comes on the 1st of every month from the day of signing until the last day. The number of payments is fixed at signing, so a later end (injury, see below) brings more time but no more money. The player's goes into the wallet, the club's into the budget, with an entry in the Hub's ledger of the kind `sponsor`.
- Monthly pay: `sqrt(followers) x factor x pay of the brand`, rounded to $100, at least $200, fixed on the day of the offer. Factor for the player 7 (main) and 3, with the player's followers. Factor for the club 4 and 1.5, with the followers of the whole squad. In careers without the real economy everything is multiplied by 30, like the showmatches.

### Goals and negotiating

The player decides how much they promise. Nothing else is negotiated.

| Level | Goal | Bonus on the last day |
|---|---|---|
| Safe | 50 % of the recent form | 1 month's pay |
| Normal | 70 % | 2 months' pay |
| Bold | 90 % | 4 months' pay |

"Recent form" is the average of the last four RLCS tournaments the club played (3v3, earlier seasons included) times the number of **certain** tournaments that start after the offer and by the end of the contract. Wins per tournament are capped at 3.5. Without any tournament yet: 1.5 wins, 5 goals, 2 assists, 3 saves, place 9.

Certain is a tournament whose field is known and includes the club, and every Open without a known field if the club was in the field of the last Open. Only 16 clubs play an Open, and nobody is certain to play a Major, the Last Chance Qualifier or Worlds before the field is drawn.

| Goal | Counts | Safe / normal / bold |
|---|---|---|
| `siege` | RLCS series won. For the player only those they played in, for the club all | form |
| `tore`, `vorlagen`, `paraden` | the player's goals, assists, saves in RLCS matches | form |
| `platz` | RLCS tournaments with at least this place that started after the signing | average place up to 2: top 2 / a win / two wins. Up to 4: top 4 / top 2 / a win. Up to 8: top 8 / 4 / 2. Otherwise top 16 / 8 / 4 |
| `follower` | new followers since signing, without those from the raffle of a partner | 2 / 3 / 4 % of the followers per month of the contract |
| `shows` | showmatches played | 2 / 3 / 4 for three months, twice that for six |
| `rivale` | showmatches and RLCS series won against one of the current rivals | 1 / 2 / 3 |
| `scrims` | scrims played | 4 / 6 / 9 for three months, twice that for six |

If fewer than two certain tournaments fall into the contract, for example in summer, a brand whose goal depends on tournaments (the first three rows) asks for something else: new followers from the player, scrims from the club. So every goal can be reached.

Numbers are rounded down, but are at least 1, 2 and 3 for safe, normal and bold, so that the levels never mean the same.

**What counts when.** Everything that happened before the signature does not count, also on the same day. Goals of open offers are calculated again every day with the tournaments that are left, pay and end stay. So a goal still fits when an offer is signed after two weeks, by the player or by the coach.

**Whose form.** For the player's brands the last four tournaments they really played in, at any club. For the club's brands the last four of the club. After a change of club the new club starts with the default numbers.

**Fewer tournaments than planned.** The contract remembers how many certain tournaments it was made for. If the club plays fewer of them in the end (a change of club, not in the field after all), the goal shrinks in the same proportion, rounded down, at least 1. If it plays none, the contract ends without a result: no bonus, no rest, and the brand offers to stay.

**The end.** Goal reached: the bonus is paid, and the brand offers to stay for 15 % more with a new goal, at most three times in a row. This offer is valid for 14 days, the place stays reserved, the benefit stops until it is signed. Declining it, letting it pass, or a third extension that has ended means the brand rests for 60 days. Goal missed: no bonus, the place is free at once (the page still shows the old contract there until something new is signed, at most 14 days), the brand does not ask again for 180 days. The monthly pay is never taken back. The player can end a contract at any time, this counts as missed. Turning down an offer costs nothing, the brand asks again after 60 days at the earliest.

### Offers

- Every Monday there is a 40 % chance of one new offer for the player and one for the club, as long as a fitting place is free or becomes free within 30 days. At most three are open per side. An offer is valid for 14 days, or until 14 days after the place becomes free, whichever is later. So nobody gets an offer they could never sign. An offer that has passed means the brand rests for 60 days.
- A brand asks if it finds what it looks for, is not resting, and its benefit is not already there from another partner or offer on the same side. The same benefit never counts twice.
- On first opening there are up to three offers for each side right away, with a main partner among them if one is interested.
- Everything is drawn from a fixed seed, so loading the save again changes nothing.
- A new offer for the player and the end of one of their contracts stop the automatic "Advance" and create one message in the inbox. The club's events only create the message.

### The club

- The coach signs, not the player. Every Monday he takes one of the offers that were already there the week before and whose place is free. If the player has recommended one and has at least 50 trust, he takes that one, otherwise the one that pays best. He always promises "normal" and extends by himself.
- The player cannot end a contract of the club. They see everything.
- The money goes into the club's budget, from which the Hub's coach buys players. The benefits apply to the team.

### The benefits

| Key | Effect |
|---|---|
| `zuschauer` | 20 % more viewers at showmatches |
| `praemie` | win bonus at showmatches doubled |
| `gage` | 50 % more fee at showmatches |
| `hype` | hype starts at 30 instead of 15, for showmatches accepted while the contract runs |
| `clip` | a clip brings 25 hype instead of 15 |
| `aktion` | two hype actions a day instead of one |
| `stream` | a stream brings 150 XP instead of 50 |
| `scrimxp` | 50 % more XP from scrims |
| `woche` | 100 XP every Monday |
| `rivale` | rivals accept showmatches more often, +15 |
| `zusage` | all other opponents accept showmatches more often, +10 |
| `follower` | 15 % more new followers from showmatches |
| `trost` | a lost showmatch brings 2.5 times the followers |
| `verlosung` | on the 1st of every month 500 new followers plus 0.3 % |
| `rabatt` | bootcamps cost 20 % less |
| `abende` | four free evenings a week instead of three |
| `abst` | 25 % more chemistry from scrims |
| `wissen` | 10 % points more knowledge per scrim |
| `zusagen` | opponents accept scrims more often, +10 |
| `halten` | chemistry does not drop in weeks without a scrim |
| `neu` | a new starter does not cost chemistry |
| `geheim` | opponents learn half as much about the club |
| `merken` | knowledge about opponents does not fade |
| `camp` | bootcamps bring 20 more chemistry |
| `sim` | simulated scrims count 75 % instead of half |

A benefit only works while the contract runs. The two that concern hype are written into the showmatch when it is accepted or the clip is posted.

The existing limits stay: chances 15 to 95 % and 10 to 95 %, hype and chemistry 100, the follower cap per showmatch.

### The 40 brands

"Pays" is the factor for the monthly pay. The last column is what the brand looks for.

**Player**

| Id | Trade | Main | Pays | Goal | Benefit | Looks for |
|---|---|---|---|---|---|---|
| `flinqo` Flinqo | Internet provider | yes | 1.1 | `follower` | `zuschauer` | `follower` 100000 |
| `tidewick` Tidewick | Watches | yes | 0.95 | `platz` | `praemie` | `titel` |
| `quillhopper` Quillhopper | Monitors | yes | 1.05 | `tore` | `scrimxp` | `wertung` 85 |
| `zingaroo` Zingaroo | E-scooters | yes | 1.15 | `shows` | `aktion` | `follower` 250000 |
| `orbunkel` Orbunkel | Phones | yes | 1 | `vorlagen` | `clip` | `mvp` |
| `glimmotter` Glimmotter | Lamps | yes | 0.85 | `siege` | `stream` | `follower` 25000 |
| `hushmoth` Hushmoth | Headsets |  | 1.1 | `shows` | `hype` | `wertung` 80 |
| `thumblewick` Thumblewick | Controller grips |  | 1 | `tore` | `scrimxp` | `wertung` 65 |
| `nappalo` Nappalo | Mattresses |  | 0.9 | `siege` | `woche` | `top` 4 |
| `rumblepelt` Rumblepelt | Sportswear |  | 1 | `rivale` | `rivale` | `rival` 40 |
| `loopadoo` Loopadoo | Clip app |  | 0.9 | `follower` | `follower` | `shows` 2 |
| `crumbolt` Crumbolt | Cereal bars |  | 0.8 | `siege` | `verlosung` | `follower` 2000 |
| `pudgewing` Pudgewing | Gaming chairs |  | 1 | `paraden` | `stream` | `wertung` 70 |
| `mintoffel` Mintoffel | Slippers |  | 0.85 | `scrims` | `rabatt` | `follower` 5000 |
| `krispolino` Krispolino | Popcorn |  | 1 | `shows` | `zuschauer` | `region` na, 10000 followers |
| `wobblegum` Wobblegum | Chewing gum |  | 0.85 | `vorlagen` | `clip` | `follower` 10000 |
| `toastrich` Toastrich | Toasters |  | 0.8 | `siege` | `woche` | `wertung` 55 |
| `gripmunk` Gripmunk | Mouse pads |  | 0.95 | `paraden` | `zusage` | `wertung` 75 |
| `noodlarm` Noodlarm | Instant noodles |  | 0.85 | `scrims` | `trost` | `scrims` 5 |
| `kettlewisp` Kettlewisp | Tea |  | 0.95 | `paraden` | `hype` | `region` rest, 10000 followers |
| `duskpaw` Duskpaw | Backpacks |  | 1.05 | `platz` | `rabatt` | `major` |
| `squintelope` Squintelope | Glasses |  | 1.1 | `vorlagen` | `gage` | `wertung` 88 |
| `tucanela` Tucanela | Fruit gums |  | 1 | `follower` | `verlosung` | `region` sam, 10000 followers |
| `fjordelina` Fjordelina | Woolen hats |  | 1 | `platz` | `zusage` | `region` eu, 10000 followers |

**Club**

| Id | Trade | Main | Pays | Goal | Benefit | Looks for |
|---|---|---|---|---|---|---|
| `torvanta` Torvanta | Coach trips | yes | 1.1 | `platz` | `abende` | `major` |
| `stitchmoor` Stitchmoor | Team wear | yes | 0.95 | `siege` | `abst` | `kader` 200000 |
| `skyotter` Skyotter | Airline | yes | 1.15 | `platz` | `camp` | `welt` 10 |
| `grandolph` Grandolph | Furniture | yes | 0.85 | `siege` | `halten` | `kader` 50000 |
| `bytebadger` Bytebadger | Analysis software |  | 1.1 | `scrims` | `wissen` | `top` 4 |
| `scrimhalla` Scrimhalla | Training center |  | 1 | `scrims` | `zusagen` | `scrims` 3 |
| `fizzlewood` Fizzlewood | Juice spritzers |  | 0.9 | `siege` | `halten` | `top` 4 |
| `rainbeaver` Rainbeaver | Insurance |  | 0.9 | `platz` | `neu` | `nichts` |
| `crustavio` Crustavio | Bakery |  | 0.8 | `siege` | `zusagen` | `nichts` |
| `mufflemole` Mufflemole | Soundproofing |  | 1.05 | `siege` | `geheim` | `welt` 20 |
| `notefinch` Notefinch | Notes app |  | 1 | `scrims` | `merken` | `scrims` 5 |
| `heatherpuff` Heatherpuff | Heat patches |  | 0.9 | `siege` | `abst` | `kader` 20000 |
| `trophymoss` Trophymoss | Trophies |  | 1.1 | `platz` | `camp` | `titel` |
| `cablesnail` Cablesnail | Network hardware |  | 1 | `scrims` | `sim` | `top` 8 |
| `gondolux` Gondolux | Cable cars |  | 1.05 | `platz` | `abst` | `camp` |
| `burrowtown` Burrowtown | Youth hostels |  | 0.8 | `scrims` | `neu` | `nichts` |

"This season" means the running season, for the club the player is with now. `titel` is a tournament win, `top` the best place so far, `major` a start at a Major, `mvp` an event MVP. `scrims`, `shows` and `camp` count since the add-on keeps track. `welt` is the world ranking, `kader` the followers of the squad, `rest` every region except EU, NA and SAM.

German texts, letters, colors and SVG marks of all brands are in `.superpowers/sponsoren/quelle/marken.js`. They were drawn for this project and may go into the repo.

### Bootcamp

- The player books a whole week, Monday to Sunday, and pays it from their own money. At least two days ahead, within the five weeks of the calendar.
- The week needs to be completely free: no tournament day, nothing waiting or accepted, the player is not away. While it is booked, nothing else can be planned in it.
- At least 50 trust. At least 28 days between the end of one bootcamp and the start of the next.

| Place | Price | Chemistry | Knowledge about every club in the group | XP | Extra strength |
|---|---|---|---|---|---|
| The coach's basement | $5,000 | +20 | none | 200 | none |
| Training center | $30,000 | +40 | +20 % | 500 | +1 at the next tournament |
| Camp in Europe | $60,000 | +60 | +40 % | 1,000 | +1 at the next two tournaments |

- The result is booked when the Monday after begins, with one message. "The group" is the group of the next tournament, as for the scrims. If the club is not in the field, there is no knowledge, and the page says so before booking.
- The extra strength counts in the next one or two RLCS 3v3 tournaments in which the club really plays. It comes on top of the limit of +3 from scrims, so +4 at most. Measured in 2,000 simulated best of 5 each with +0 / +3 / +4: Gentle Mates 39 / 59 / 67 %, Team Vitality 31 / 50 / 56 %, FURIA 65 / 81 / 85 %.
- Cancelling is possible until the day before and returns half the price. If the week can no longer take place (change of club, the player is injured or otherwise away on Monday, the week gets locked), everything is returned. Accepting one of the Hub's brand deals that covers the Monday counts as cancelling.
- A cancelled bootcamp does not count for the 28 days, but the one before it still does.
- Extra strength that has not been used up yet is kept when the next bootcamp is booked, the tournaments add up, the strength does not. It ends with a change of club, like the chemistry.
- In careers without the real economy prices are multiplied by 30.

### Coach prices

| | Tom | SwiFT Mashi | Grayson | Freecant | Shallow | Gyro |
|---|---|---|---|---|---|---|
| Hub | $10,000 | $30,000 | $60,000 | $100,000 | $175,000 | $250,000 |
| New | $15,000 | $45,000 | $100,000 | $200,000 | $400,000 | $750,000 |

The lower ones rise little, so that young careers do not suffer. The Hub charges the difference when upgrading, that stays. Whoever has a coach keeps him. The new prices apply to every player career, also without the tab "Ultimate" ever being opened. [proposal: the numbers. The user asked for "somewhat" higher prices and knows these numbers from the preview.]

### Special cases

- **Change of club:** the player's partners stay, their goals shrink if the new club plays fewer tournaments. The club side starts empty with the new club, nothing of the old one is paid any more, from the first day on. A booked bootcamp is cancelled and paid back.
- **Injury or other absence:** every day away moves the end of the player's running contracts back by one day. The number of payments stays the same. Days away for the Hub's brand deals do not count.
- **New season:** contracts continue. The results of the last day are counted before the Hub clears the matches, and the monthly pay that falls into the jump to the preseason is paid.
- **No club:** the Hub does not let days pass, so everything waits. The club side says why it is empty.
- **Add-on removed:** money already paid stays, benefits and payments stop. After more than 31 missing days all dates of the partners move by the gap. Nothing is paid for that time, the payments that are left come later.
- **First start after the update from 0.2.0:** the data is added to the existing `state.rlhu`, see "How it attaches".

## A year in the user's career

Median of 20 runs, 366 days from 2028-02-22, real engine, all 40 brands, every place filled as soon as possible. Scrims and showmatches were assumed, not played.

| | Safe | Normal | Bold |
|---|---|---|---|
| Everything else the player earns | $746,000 | $746,000 | $746,000 |
| Monthly pay from partners | $95,300 | $93,800 | $92,700 |
| Bonuses | $14,900 | $28,200 | $40,800 |
| Partners in relation to the rest | 15 % | 16 % | 18 % |
| Club: pay and bonuses | $64,000 | $71,600 | $63,200 |
| Goals reached / missed, both sides | 13 / 1 | 12 / 2 | 6 / 7 |

About 21 offers from 19 different brands come in a year, and "Advance" stops about 25 times for them.

What it buys: Shallow ($200,000 more than Freecant) in March or April, Gyro directly ($550,000) around August. Three bootcamps in the training center cost $90,000.

On 2028-02-22: wage $38,100 and Y $15,222 a month. A main partner pays $3,500 to $4,700, a small one $1,400 to $1,900.

## Screens

The drafts in `.superpowers/sponsoren/` (local only, they contain the Hub's images) still show the bootcamp page as it is. The partners were drawn there as a page of the profile, that part is replaced by the following.

- **Sponsors window:** three pages next to the title: "Jobs" (the Hub's own page, unchanged), "My partners" and the name of the club. A red number shows open offers and finished contracts that need an answer, on the page and on the tile in the agency.
- **Locked tile:** the Hub opens "Sponsors" only from 50,000 followers. With partners it is always open and starts with "My partners", "Jobs" then says what the Hub's locked tile says.
- **Left:** the main place across the whole width, two small places, up to three offers, and "All brands". Running contracts are green like an accepted job, with a bar for the goal. Free places are only outlined.
- **Right:** plate, brand, pay, remaining time, the letter with the benefit and the three levels, a sentence on what is realistic, "Decline" and the big button "Sign". For a running contract the progress and "End it", which asks once more.
- **All brands:** every brand of this side, partners first, then offers, then interested ones, then the others with what they look for and how close the player is.
- **States:** new offer, running, ends within 14 days, goal reached with extension, goal missed, no offers yet, no club, getting ready, and the error from the first opening.
- **Bootcamp:** third page in the tab "Ultimate". Five weeks as rows, a week is chosen as a whole. Planning panel with the three places, what it brings, and the money before and after. Below that the strength at the next tournament in four steps, and the chemistry before and after.
- Colors, letters and the light theme come from the Hub. The Hub starts in a window of 1280 x 800, there the cards scroll.

## How it attaches

Checked on 2026-12-13 with Hub 0.2.0-beta.38, with the real engine and a copy of a real save, not yet in a running Hub.

- **Coach prices:** the engine exports the table `COACHES`. Changing `COACHES[x].price` changes the shop, the upgrade price and the purchase. Verified with `coachesView`, `coachCost` and `hireCoach`.
- **Own data:** `state.rlhu.partner`, `state.rlhu.camp` and the traces of earlier bootcamps. The version of the data goes from 2 to 3. The current step for old saves (`anpassen` in `ultimate.js`) runs everything again for every older version, it has to become one step per version, otherwise the rivals' points from posts would be reset. The copy of the career is only made once per Hub version today, so the check has to include the version of the data as well.
- **Days of the partners:** `rl.partner.heute` is the last day they know. Each day runs once. Before every advance, every action and a new season three things happen in this order: a gap of more than 31 days moves the dates, an older version of the data gets what is missing, a new club empties the club side.
- **Passing days:** the existing catch-up (`nachholen`) handles every day by date. Partners and bootcamp hook in there. `startNextSeason` sets the date to the preseason in one jump, so the last day and the skipped 1st of the month are handled in that wrapper. A fault there must never keep the Hub from starting the season.
- **Counting:** played fixtures with `eventId`, without `duelId`, `wcId` and `kickoff`, each once, remembered by its id. This happens on the day after and before every signature. The lines contain `goals`, `assists`, `saves` per player. Scrims and showmatches are counted where their rewards are booked (`werten`). Places come from `event.standings` as soon as `event.stage` is `done`, every event once.
- **Money:** `state.wallet.balance` and `team.budget` with `engine.pushLedger(state, 'sponsor', amount, note)`, which is exported.
- **Absence:** `player.absence` with `cat` (injury, life) or `media: true` for the Hub's brand deals.
- **Strength:** `R.bonus` already feeds `boostFor` and `talkBoostFor`. The bootcamp adds 1 there.
- **Actions:** through `setDayNote` with the day `rlhu`, like the existing ones.
- **In the window:** `partner-fenster.js` wraps `mediaWindowHtml`, `agencySponsorsPanelHtml` and `render`. If one of the functions is missing, it says so in the console and the Hub's window stays as it is. The page "Jobs" is always drawn by the Hub itself.

## Options that were considered

**Where the effects live.** Chosen: one function `hat(rl, key)` that the existing rules ask. The alternative, changing the constants while a contract runs, would also change the window's preview and other careers.

**How a goal is set.** Chosen: the recent form of the player. Fixed numbers would be trivial for the user and impossible for a young career.

**What limits the money.** Less pay from partners, higher coach prices, or running costs. The first two are in. Running costs (a coach's salary, own staff) would work best against a full account, but they change how the Hub feels every month. The user put them aside for later.

## Files

- `addon/marken.js`: the 40 brands and 25 benefits, data only.
- `addon/partner.js`: the rules, pure functions, used by the main process and the window.
- `addon/partner-ablauf.js` (main process): signing, counting, paying, ending.
- `addon/partner-fenster.js` and `addon/partner.css`: the two pages in the Sponsors window.
- `addon/trainer.js`: coach prices, an independent feature in `main.js`.
- Changed: `regeln.js` (benefits, bootcamp), `ultimate.js` (hooks, bootcamp, migration), `ultimate-fenster.js` and `ultimate.css` (bootcamp page), `main.js`, `sprachen.json`.

## How it is tested

- Unit tests for every rule and for the daily work with the small fake engine, in the repo.
- Locally with the real engine and a copy of the save: two seasons with partners on both sides, bootcamps, scrims and showmatches. After each month the wallet and budget must match the Hub's own bookings plus the contracts, to the dollar.
- The window in a headless browser with the Hub's real style in six languages, light and dark.
- With the user in the real game before the release: sign one partner, book one bootcamp, look at the coach prices.

## Left to the builder

Wording in the other five languages, exact animation, splitting files further, and the order of the candidates when several brands fit.
