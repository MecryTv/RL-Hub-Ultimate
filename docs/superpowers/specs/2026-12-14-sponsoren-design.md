# Sponsors: jobs and partners on one page (W-0011)

Approved on 2026-12-14 with drafts: "Ja, einbauen" for the page, "Ja, mit allen dreien" for special offers, the agent and presented showmatches.

## Why

The hub has one-off jobs (`mediaOffers`), we have partners that pay every month (W-0004). They sat on separate pages and knew nothing of each other. You only saw after a click that a job costs a tournament, and after signing a partner nothing happened for months. On top of that, hub 0.2.0-beta.38 answers "That is the manager's call." when a player accepts a job: its handler `accept-media-offer` refuses every player career, although the engine can do it.

## Approaches

1. **One page in the tab area, own actions for jobs (chosen).** Takes the place of the hub's page like "Your team" does. Accepting goes through `set-day-note` to the engine, so jobs work again.
2. Extending the hub's window "Sponsors" further. Less to build, but there is no room for a calendar, and the broken button would stay.
3. Own jobs instead of the hub's. Two systems for the same thing, and the hub's 41 brands would be gone.

## Relationship

Every brand has points, kept in `rl.sponsor.marken[k]`. Brands of the hub have the key `h-<brandId>`.

| Level | From | Brings |
|---|---|---|
| New | 0 | |
| Known | 2 | Negotiating |
| Regular | 6 | 10 % more money for jobs and new contracts. Brands of the hub can now become partners |
| Ambassador | 15, and you say yes | 25 % more money, and the benefit of the brand stays without a contract. Two at most |

| Event | Points |
|---|---|
| Job taken, goal of a contract reached | +3 |
| New contract signed | +2 |
| Task of the month done | +1 |
| Presented showmatch won / lost | +2 / +1 |
| Goal missed, agreed job called off | -2 |
| Contract ended early, presented showmatch called off | -3 |

Points never fall below 0. Whoever steps down as ambassador falls back to 10. Whoever falls below 15 stays ambassador until 6. Contracts from before this version count: 2 points, 3 more for every extension.

## Jobs

- The fee of an open offer is worked out from the one the hub has set (`o.rlhu.grund`), so it can be done again at any time.
- **Negotiating**, once per offer, from "Known" on. The answer comes at once and is always the same for the same offer. Without success the offer stays as it is.

| What | Chance | Effect |
|---|---|---|
| More money | 45 % | fee +15 % |
| Shorter | 60 % | one day less. A campaign that hits a tournament leaves that weekend out, any other is one weekend shorter |
| Later | 75 % | starts on a day within the next six weeks, the player chooses it |

  Regular +10, ambassador +20, and the agent adds what he gets out of contracts (3 to 12). 95 at most.
- Partners can be asked for more money in the same way, once per offer or extension: 15 % more a month, same chance as for a job.
- A job that starts later is kept in `rl.sponsor.termin`. Until then no other job can be taken. On its day the engine accepts it. If that is not possible anymore (injured, other club), it is called off without a price.
- Leaving out a tournament: the hub respects `absence.since`. As soon as there is no day of the campaign before the tournament anymore, `since` moves behind it.

- A job that has been declined keeps its place until it expires. The hub fills free places up at once, so declining would otherwise be a free new offer.
- If the club has played a tournament match today, a job begins tomorrow. The hub looks one day back for matches I have missed.

## Tasks of the month

Every running partner of the player has one, from the 1st or from signing if at least ten days are left. Kept in the contract (`v.auf`).

| Task | Pays (share of the monthly pay) | Only if |
|---|---|---|
| Post about the brand | 20 % | |
| Play 2 rounds of Mans | 35 % | there are Mans in the region |
| Win a scrim | 40 % | club, 12 free days left |
| Win a league match | 40 % | a matchday is left this month |
| Play a showmatch presented by them | 50 % | 12 free days left |

No two partners ask for the same in one month. Nothing happens if it is not done.

## Special offers

After a won RLCS tournament or an event MVP, one brand raises its offer the next day: fee +60 %, open for five days (after the rest of the last job, if there is one), marked in the list. It takes the open job of the brand that likes the player most. Below 50,000 followers there are no jobs, then a brand that could become a partner pays 30 % more. One per tournament.

## Agent

`engine.agentOf` gives `pay` and `bids`. `pay` raises the chance when negotiating, `bids` multiplies the chance of a new partner offer on Mondays (40 %, at most 90 %).

## Presented showmatches

When asking for a showmatch, a running partner can present it, each of them once a month. If the contract is ended before, or the brand already has its match in that month when another day is accepted, nobody presents it. Then the match is called "<Brand> Showmatch" everywhere, fee +25 %, viewers +10 %.

## Page

Head with money and tabs (Overview, Brands, club). Overview: partners with goal and task on the left, calendar of eight weeks and all requests in the middle, the selected one on the right. Every request shows whether it hits a tournament. Brands: four columns by level. Club: same rules as before. The tile in the agency shows partners, new requests and open tasks.

## Not included

Haggling over several rounds, contract clauses, brands that compete with each other, sponsored videos, shoots with a team mate.
