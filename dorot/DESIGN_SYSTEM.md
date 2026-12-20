# Design System: סדר הדורות (Generations of the Sages)

An interactive genealogy of Jewish sages from Shimon HaTzaddik to the last Amoraim. A working tool, read like a family tree: the reader lands inside the chart, not on a landing page. Hebrew, right-to-left, desktop and phone.

## 1. Visual language

- **Personality:** a sefer printed on clean paper, framed in the deep green of the source posters. Calm, exact, scholarly.
- **One structure:** rows are generations (oldest on top), columns are centres (where the sage worked). Everything else serves that grid.
- **Colour carries identity, never meaning by itself:** every colour sits under a written column title, and every mark is explained in the legend.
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

### Centres (categorical, fixed order, right to left)

Validated with the dataviz skill's `validate_palette.js --mode light`: lightness band, chroma floor, CVD separation and normal-vision floor all PASS. Contrast WARN is relieved by visible column titles and the list view.

| Lane | Label | Mark `--x-d` | Fill `--x` |
|---|---|---|---|
| `malchut` | כהונה ומלכות | `#b0742a` | mark 20% over white |
| `nasi` | נשיאים | `#2f5fd0` | mark 20% over white |
| `tib` | טבריה | `#0aa0b4` | mark 20% over white |
| `ey` | חכמי ארץ ישראל | `#6a9e1f` | mark 20% over white |
| `sura` | סורא, מתא מחסיא ונרש | `#e0ad00` | mark 24% over white |
| `pumb` | נהרדעא, פומבדיתא ומחוזא | `#d8432c` | mark 20% over white |
| `bavel` | שאר בבל | `#f28a24` | mark 22% over white |
| `rg` | ראשי הגולה | `#a160cf` | mark 20% over white |

Rules:
- The **mark** colour is used for small solid things: the stripe inside a pill, swatches, column-title underlines, succession lines.
- The **fill** is used behind text: pills, the panel header. Text on it is always `--ink`.
- Lane background tint: the mark colour at 4.5% opacity.
- Reserved: `#c0261b` only for the numbered martyr badge.
- Never generate a ninth centre colour.

## 3. Typography

| Role | Family | Size / weight / line-height |
|---|---|---|
| Brand title | Frank Ruhl Libre | 30 / 700 / 1 |
| Panel name | Frank Ruhl Libre | 32 / 700 / 1.1 (26 on phone) |
| Period name (rail) | Frank Ruhl Libre | 21 / 700 / 1.2 |
| Generation heading (list) | Frank Ruhl Libre | 26 / 700 / 1.15 |
| Name in pill | Frank Ruhl Libre | 16 / 600 |
| Leading sages line (rail), notes | Frank Ruhl Libre | 14–18 / 400 / 1.35–1.6 |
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
| Tier gap | 22px | Between tiers inside a generation |
| Radius | 7px pills · 8px buttons and chips · 10px inputs and cards · 14px floating cards · 16px phone sheet |

## 5. Components

- **Name pill:** fill = lane fill, 1px stroke = lane mark at 45%, inner stripe 4px at the start (right) edge in the lane mark. Marks after the stripe: crown (nasi / exilarch), diamond (head of academy), triangle (high priest). Martyr badge at the end (left): red circle with its number 1–10. Schools (not people) use a white fill and a dashed stroke. Hover: ink stroke. Selected: 3px ink stroke.
- **Tiers inside a generation:** a sage whose teacher, father, father-in-law or predecessor is in the same generation drops one tier (max 2). Tiers are separated by a dotted hairline; the gutter labels it "↓ למדו מבני דורם" when there is room.
- **Column titles:** sticky HTML bar above the chart, synced to pan and zoom, underlined 4px in the lane mark. Labels shorten (e.g. "סורא") and then hide as the column narrows.
- **Timeline rail (desktop ≥1101px, 260px wide):** periods as blocks (serif name, years, one-line description), generations as dots on a vertical line with label, years and the two or three leading sages. The current generation has a filled green dot. On tablet and phone it becomes a horizontal strip with period names as dividers.
- **Legend card:** opened from the "מקרא" button in the toolbar. Explains rows, tiers, columns (grouped Eretz Israel / Babylonia), marks and line types. It opens on a first desktop visit, remembers the reader's choice, and closes when a sage is selected.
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

1. **Time runs down.** Older is always above. No exception, including inside a generation (tiers).
2. **Place runs across.** A sage keeps their column; the Eretz Israel / Babylonia divide is a solid line.
3. **One focus at a time.** Selecting a sage fades everything else to 22% and shows all of their links, whatever the toggles say.
4. **Every colour and shape is named on screen.** Column titles stay visible; the legend is one click away.
5. **Phone first for reading, desktop first for exploring.** Phones open in the list; the chart is one tab away and uses pinch, drag and a bottom sheet.
6. **Uncertainty is visible.** Uncertain links are faint and marked "(?)"; years are approximate ("כ־").
7. **Accessible:** every pill is a focusable button with an aria-label; keyboard pan (arrows) and zoom (+ / −); focus rings in `#1b6fd1`; reduced motion turns off animation.
