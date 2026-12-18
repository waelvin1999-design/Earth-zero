# Fighter Career mode — design (v5.0 update)

**Pitch:** Live one fighter's life from age 16 to retirement. Every choice shapes them. When you retire, open your own gym and continue in the existing Iron Will management game.

Original take on the "life sim" genre, built on Iron Will's own fight engine, rankings and world. No copying of other games' UI, text or structure.

---

## 1. Core loop
- **Time unit:** a "block" = 4 weeks (13 per year). Tap **Next** to advance.
- Each block: pick **1 focus** + respond to **0–2 events**, then see results.
- Fights happen when booked (offers like the main game, but you choose them yourself).
- **Ends:** retirement (chosen, or forced by age/health) → **Open your gym**.

## 2. Fighter stats
| Stat | What it does |
|---|---|
| Skills (str, wre, bjj, cardio…) | reuse existing fighter attrs + potential cap |
| Health | injuries, long-term damage; 0 = forced retirement |
| Happiness | low = bad events, quitting risk |
| Fame (love/hate) | reuse existing fame; sponsors, PPV, offers |
| Money | living costs, rent, purses, sponsors |
| Discipline (hidden) | affects training gains and temptation events |
| Relationships | coach, partner, family, rival, friend (−100 to +100) |

## 3. Focus choices (one per block)
- **Train hard / normal / light:** gains vs injury risk
- **Work a job:** money, slower training (amateur years)
- **Rest & recover:** health and happiness
- **Media & social:** fame, small money, risk of drama
- **Study / side hustle:** unlocks post-career options (coaching, commentary)
- **Party:** happiness, risk events, discipline down

## 4. Events (target ~150 at launch)
- **Grouped by stage:** youth 16–18, amateur, semi-pro, pro, veteran 33+.
- **Format:** short text + 2–3 choices with hidden odds.
- **Categories:**
  - Training (sparring injury, new coach offer)
  - Personal (family, partner, money trouble)
  - Fame (viral clip, callout, interview)
  - Temptation (party, shortcut supplements → suspension risk)
  - Career (gym switch, manager scam, sponsor)
  - Rivals (reuse the rivals system)
- Chain events: a rival appears in the amateurs and returns as a pro.
- Data-driven: events live in `js/career_events.js` as `{id, stage, when(), text, choices:[{t, odds, ok:{…}, fail:{…}}]}` so they're easy to add.

## 5. Fights
- Reuse `makeFight` / watchFight / commentary / tale of the tape.
- Before a fight: camp choice (cut weight hard/safe, game plan).
- Rankings: reuse `js/ranks.js` ladders (amateur → semi-pro → pro, titles).
- Promotion: same rules (2 amateur wins at 18+ → semi-pro, etc.).

## 6. Retirement → gym (the hook)
- Retire anytime after 30 (forced if health ≤ 0 or age 40).
- **Legacy screen:** record, belts, fame, money, Hall of Fame check.
- **Carry-over into a new gym save:**
  - Starting cash = career savings (capped, e.g. £5k–£250k)
  - Gym reputation bonus from fame + belts
  - You become the head coach (stat boost to training based on your skills)
  - 1 free recruit (relative or protégé from career events)
  - Your old rival may own a rival gym
- Main-menu option: **New game → Fighter Career** or **Gym Owner** (existing).

## 7. Screens (landscape, reuse current style)
1. Create fighter: name, nationality, weight class, style, look (reuse portraits)
2. Career home: portrait, age, stats bars, money, rank, **Next block** button
3. Focus picker: 6 tiles
4. Event card: text + choices, then result toast
5. Fight offers / camp / fight (existing)
6. Life tab: relationships, money, injuries, trophies
7. Retirement & legacy → "Open your gym"

## 8. Build plan (≈4 sessions)
| # | Milestone |
|---|---|
| 1 | Save slot type `career`, create-fighter screen, home screen, block loop, focus choices, stats |
| 2 | Event engine + first 60 events, relationships, money/living costs |
| 3 | Fights, rankings, offers, camp, injuries, suspensions; 60 more events |
| 4 | Retirement, legacy screen, carry-over into gym mode, 30 more events, tutorial, balance sim, release v5.0 |

## 9. Success checks
- First fight within 5 minutes of starting.
- A full career (16 → retire) takes ~45–90 minutes.
- No event repeats within one career (except generic ones).
- Headless sim: 50 careers → spread of outcomes (bum, journeyman, champion, burnout).

## 10. Marketing hooks
- Store/“What's new”: *"NEW: Fighter Career — live it, then run the gym."*
- Clips: "I went from teenage nobody to world champion, then opened my own gym."
