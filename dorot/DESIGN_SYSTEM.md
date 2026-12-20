# Design System: סדר הדורות (Generations of the Sages)

An interactive genealogy of Jewish sages from Shimon HaTzaddik to the last Amoraim. A working tool, read like a family tree: the reader lands inside the chart, not on a landing page. Hebrew, right-to-left, desktop and phone.

## 1. Visual language

- **Personality:** a sefer printed on clean paper, framed in the deep green of the source posters. Calm, exact, scholarly.
- **One structure:** rows are generations (oldest on top), columns are centres (where the sage worked). Everything else serves that grid.
- **Colour carries identity, never meaning by itself:** every colour sits under a written column title.
- **Quiet by default, loud on demand:** only succession lines are drawn at rest; a chosen sage shows all of their links while the rest fades.
- **Avoid:** cream grounds, gradients, glows, badges, eyebrow labels, purple or neon accents, decorative illustrations.

## 2. Colour

### Neutrals and frame

| Token | HEX | Use |
|---|---|---|
| `--green` | `#183a2c` | Header bar, primary buttons, current-generation dot |
| `--ink` | `#15201b` | Names, headings, all link lines |
| `--ink-2` | `#44514b` | Body text, secondary text |
| `--ink-3` | `#5a645f` | Meta text, years (passes 4.5:1 on `--side`) |
| `--line` | `#e3e6e2` | Hairlines |
| `--line-2` | `#cdd3cf` | Borders of controls and cards |
| `--ground` | `#ffffff` | Chart and list ground |
| `--side` | `#f5f7f5` | Timeline rail |

### Centres (fixed order, right to left; after the source poster's legend)

| Lane | Label | Fill `--x` | Mark `--x-d` |
|---|---|---|---|
| `malchut` | כהונה ומלכות | `#dcc8ae` | `#8a6d47` |
| `nasi` | נשיאים | `#8fc4e4` | `#2f74a3` |
| `tib` | טבריה | `#7fc6bd` | `#2b7d73` |
| `ey` | חכמי ארץ ישראל | `#acd29f` | `#4d8040` |
| `sura` | סורא, מתא מחסיא ונרש | `#f2cf56` | `#a07a00` |
| `pumb` | נהרדעא, פומבדיתא ומחוזא | `#f08a6c` | `#b4452a` |
| `bavel` | שאר בבל | `#f6ad67` | `#b36412` |
| `rg` | ראשי הגולה | `#c4a3d5` | `#74508a` |

Rules:
- Fills sit behind ink text (pills, panel header, column-title underline). Marks colour succession lines and pill strokes.
- These poster colours were chosen by the reader over a validated set. The dataviz validator flags `tib`/`nasi` as close, so identity never rests on colour alone: every column has a visible title and the list view groups by name.
- Lane background tint: the fill at 9% opacity. `#c0261b` is reserved for the martyr badge.

## 3. Typography

| Role | Family | Size / weight / line-height |
|---|---|---|
| Brand title | Frank Ruhl Libre | 30 / 700 / 1 |
| Panel name | Frank Ruhl Libre | 32 / 700 / 1.1 (26 on phone) |
| Period name (rail) | Frank Ruhl Libre | 17 / 700 / 1.2 |
| Generation heading (list) | Frank Ruhl Libre | 26 / 700 / 1.15 |
| Name in pill | Frank Ruhl Libre | 16 / 600 |
| Era column: generation / leaders | Frank Ruhl Libre | 23 / 700 · 19 / 600 |
| Era column: rulers, events | IBM Plex Sans Hebrew | 16 / 400 / 23px |
| UI text, labels, buttons | IBM Plex Sans Hebrew | 14–16 / 400–600 / 1.55 |
| Years, counts | IBM Plex Sans Hebrew | 12.5–13 / 400, tabular numerals |

- Names of people are always set in the serif; the interface speaks in the sans.
- Number ranges are wrapped in LRI…PDI (U+2066/U+2069) so "220–250" never flips in RTL.

## 4. Spacing and radius

| Token | Value | Use |
|---|---|---|
| Base unit | 4px | All spacing is a multiple |
| Pill height | 32px | Name pills |
| Line pitch | 42px | Pill + 10px between wrapped lines |
| Pill gap | 8px | Between pills on a line |
| Cell padding | 14px | Inside a lane cell |
| Row padding | 16px | Top and bottom of a generation row |
| Radius | 7px pills · 8px buttons and chips · 10px inputs and cards · 14px floating cards · 16px phone sheet |

## 5. Components

- **Name pill:** fill = lane fill, 1px stroke = lane mark at 45%, inner stripe 4px at the start (right) edge in the lane mark. Marks after the stripe: crown (nasi / exilarch), diamond (head of academy), triangle (high priest). Martyr badge at the end (left): red circle with its number 1–10. Schools (not people) use a white fill and a dashed stroke. Hover: ink stroke. Selected: 3px ink stroke.
- **Era column (420px, right edge of the chart, `#f5f7f5`):** for every generation row, top to bottom: period name in green when a new period starts, generation label (serif 23/700), years, then three captioned blocks: "גדולי הדור" (serif 19/600), "השלטון" (sans 16) and "מה קרה" (bulleted events, sans 16, e.g. the Hasmonean revolt and Hanukkah, the destruction of the Temple, the Bar Kokhba revolt). The text is wrapped to the column; the row grows to fit it. The data lives in `data/eras.txt`.
- **Column titles:** sticky HTML bar above the chart, synced to pan and zoom, underlined 4px in the lane fill. Labels shorten (e.g. "סורא") and then hide as the column narrows.
- **Generation rail (desktop ≥1101px, 176px):** period separators in serif, then each generation's label and years; the current one is marked with a green start border. On tablet and phone it becomes a horizontal strip.
- **List view era box:** each generation section opens with the same leaders, rulers and events on a `--side` card.
- **Line toggles:** pill buttons in the toolbar, each with a sample of its stroke. Pressed = ink fill, white text.
- **Detail panel:** desktop: 390px at the left edge; phone: bottom sheet at 50dvh, expandable to 88dvh. The header takes the lane fill. Relations appear as chips with a lane swatch. Actions: chain back to Shimon HaTzaddik, all students and descendants, centre in chart.
- **List view:** generation sections with sticky headings, then per-lane groups; cards have a 6px start border in the lane mark. This is the default on phones.
- **Search:** combobox in the header, "/" focuses it, arrow keys move, Enter chooses. Ignores רבי / רב / רבן / מר and punctuation.

## 6. Lines

| Type | Stroke |
|---|---|
| Succession (shown at rest) | lane mark, 2.4px solid |
| Teacher → student | ink 1.4px (2.2px when highlighted) |
| Parent → child | ink 2.6px |
| In-law, spouse | ink 1.8px, dash 7 4 |
| Other kin | ink 1.8px, dots 1.5 4.5 |
| Peers | ink 1.5px, dots 1.5 6 |
| Uncertain | any of the above at 30% opacity, dash 3 4, and "(?)" in text |

Lines run from the bottom of the older pill to the top of the younger one as a vertical S-curve. Same-line links arc above the pills.

## 7. UX principles

1. **Time runs down.** Older is always above.
2. **Place runs across.** A sage keeps their column; the Eretz Israel / Babylonia divide is a solid line.
3. **One focus at a time.** Selecting a sage fades everything else to 22% and shows all of their links, whatever the toggles say.
4. **Every colour is named on screen.** Column titles stay visible, and the era column tells what each row is.
5. **Phone first for reading, desktop first for exploring.** Phones open in the list; the chart is one tab away and uses pinch, drag and a bottom sheet.
6. **Uncertainty is visible.** Uncertain links are faint and marked "(?)"; years are approximate ("כ־").
7. **Accessible:** every pill is a focusable button with an aria-label; keyboard pan (arrows) and zoom (+ / −); focus rings in `#1b6fd1`; reduced motion turns off animation.
