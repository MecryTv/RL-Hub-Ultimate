# Press conference (W-0014) and a fixed 2v2 partner (W-0015)

Approved on 2026-12-15 with drafts: "Alle Design sachen sehen gut aus … Baue alles so". Ideas P and D from the replay draft.

## Press conference

**When.** After a series of mine: the hub's own matches (checked the day after, once per fixture) and Ultimate's showmatches (right after the result). An occasion is a rival among the opponents (`rl.rivalenListe`), a final, or a streak of five wins or defeats (`rl.presse.serie`). A rival comes first. At most one a week, one at a time, open for three days, otherwise it lapses without effects.

**What.** Three questions of one kind (win, defeat, win or defeat against the rival), each with a humble, a confident and a cheeky answer. Questions come from invented outlets (Boost Gazette, Kickoff Weekly, Aerial Times, Rotation Report, Demo Daily). Every answer shows its effects before it is chosen:

| Answer | Followers | Rivalry (of 100) | Trust of the coach |
|---|---|---|---|
| Humble | 0.2 % of mine, at least 100 | −5 | +2 |
| Confident | 0.5 %, at least 250 | +8 | 0 |
| Cheeky | 0.9 %, at least 400 | +15 | −3 |

Rivalry only moves with a rival in the conference (`rl.extra`, a quarter of the shown points, like other rival points). After the third answer the boldest one becomes a news item, and a rival who did not get a humble answer replies on social media (in English, like every post of the hub). "Skip" closes it without effects.

**Where.** `addon/presse.js` (questions, answers, effects; main process and window), `ultimate.js` (occasions, actions \`presse\` with \`wahl\` and \`presse-weg\`), `addon/presse-fenster.js` (a dialog over the hub while one is open and no match runs), `addon/presse.css`.

## A fixed 2v2 partner

**Chemistry** per team mate, 0 to 100 (`rl.chemie[id]`): +8 for every 2v2 showmatch together, +4 more for a win, +6 for a series of the hub's 2v2 events next to him. −1 a week without a game together.

**Effects** in 2v2 showmatches with him: +1 strength for both of us from 25, +2 from 60 (through the strength bonus Ultimate already gives in RLCS matches), and 0.2 % more viewers per point of chemistry (13 % at 64).

**In the planner** the chosen partner is a card with photo, record together, chemistry bar and what it brings. The team mate with the highest chemistry is "Your duo". The other free team mates are a small link to switch, with their chemistry. Choosing stays free; nobody is locked in.

## Checks

`test/duo-presse.test.js`: chemistry rules, the bonus and the viewers, a played 2v2 showmatch, the occasions, three answers with their effects, news and the rival's post, skipping. Texts in six languages, checked by `test/sprachen.test.js`.
