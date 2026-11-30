# Slides

[`IP-retreat-workshop.pptx`](IP-retreat-workshop.pptx) — 12 slides, 16:9. Slides
1–4 are the three-minute intro; 5–12 run the session. Speaker notes are on every
slide.

| | |
| --- | --- |
| 1 | Title |
| 2 | The workflow in theory — eight stages, five human gates |
| 3 | The same pilot in reality — two stages did the work of eight |
| 4 | The gap — five stages nobody has written down |
| 5 | This workshop aims to build agentic skills |
| 6 | What a skill actually is: `SKILL.md`, annotated |
| 7 | The three rules, and the third is the point |
| 8 | Run of show, with the two checkpoints |
| 9 | The menu — nine skills, ordered by what finishes |
| 10 | Contributing: you cannot break the live app |
| 11 | Definition of done — four checks |
| 12 | Where everything is |

## Rebuilding them

`build-slides.mjs` generates the deck, so a wording change is an edit to the
script rather than to twelve text boxes. It is the only thing in this repository
with a dependency, and it is optional — the `.pptx` beside it is the deliverable.

```bash
npm install pptxgenjs          # not a dependency of the app; install it somewhere scratch
node build-slides.mjs IP-retreat-workshop.pptx
```

It needs `PPTX_SKILL` pointing at a copy of the pptx skill for the final theme
write, and `NODE_PATH` set to wherever `pptxgenjs` landed. Without those it still
writes a valid deck — only the theme palette falls back to Office's stock colors.

The script carries a crude text-fit check that warns rather than silently
shipping a slide with text running out of its box. If you change any wording,
watch for `overflow risk` in its output.
