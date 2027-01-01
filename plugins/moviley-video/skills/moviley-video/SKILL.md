---
name: moviley-video
description: Creates short vertical faceless videos (Reels, TikTok, Shorts) for מובילי חינוך from a text or a survey figure. Use for סרטון, ריל, אנימציה, הזמנה לניוזלטר.
---

# סרטונים של מובילי חינוך

Makes 20-30 second vertical videos (1080x1920) without filming anyone: large Hebrew headlines, flat animated drawings, the movement's colours and logo, music and light sound effects. The input is a text or one figure. The output is an mp4 ready to publish.

Talk to the user in Hebrew, in short plain sentences. Don't use an em dash in Hebrew. The user approves pictures, so show pictures: never ask for approval of a concept described only in words.

## Workflow

Stop at each ✋ and wait for the answer.

1. **Read the text.** Write down in one sentence what the video says. Two messages means two videos. If a fact or figure appears, find its source (`references/facts.md`, or ask). Never publish a figure without one.
2. **Plan 5-8 scenes.** One headline of 2-3 short lines per scene, in the user's own words, without niqqud. One object travels through the film: each scene's drawing grows out of the one before (page → four pages → envelope → seal → clock).
3. **Create the project** from the closer template:
   ```bash
   bash scripts/new-video.sh newsletter <folder>   # invitation or message built from text, 22 s
   bash scripts/new-video.sh data <folder>         # one survey figure and up to four proposals, 29 s
   ```
   Edit `index.html` and `storyboard.json`. Read `references/editing.md` first.
4. **Storyboard.** `node scripts/render.mjs <folder> --sheet`, look at `storyboard.png` yourself, fix what is wrong, then send it. ✋
5. **Draft.** Run `--check` and fix every line it prints. Then `--out draft.mp4 --draft`, and look at frames in the middle of each transition (`--frames`). Send the draft. ✋ Ask one thing: is any part too fast or too slow?
6. **Final.** `node scripts/render.mjs <folder> --out final.mp4`. Send the file, and say that the sound was measured and not heard, so someone should listen once before publishing.

If a command is cut off by a time limit, add `--max-seconds 40` and run the same command until it stops printing `PARTIAL`. Finished frames are kept.

## Rules

- **Headlines are big.** They fill the width (900 px) and the script shrinks a long line by itself. If a line comes out much smaller than its neighbour, split it into two lines.
- **Zoom.** Every headline zooms in on entry and zooms out on exit (`show`, `hide`). It stands still while it is being read.
- **The first frame is the thumbnail.** The opening question is complete at 0:00, never faded in.
- **Night, then day.** Questions and problems on navy with a yellow accent line. Answers and proposals on white with a blue accent line.
- **Evergreen.** No dates, holidays or "שבת שלום", so a video can run again. Add them only if the user insists, and say that the video will then expire.
- **Works muted.** Everything important is written on screen.
- **Fixed ending:** full logo and movileyhinuch.org.il.
- **Drawings:** flat shapes and simple icons (school, book, school bag, envelope, clock). No people, faces or hands, no gradients, shadows or 3D, no AI images of the logo or of Hebrew text.
- **No parties or politicians** by name or hint. Criticise policy, not people.
- **Reading time:** opening about 3 s, other scenes 2.5-3.5 s. One action at a time while a headline enters.

## Colours and type

Night `#001a45`, navy `#00307a`, blue `#0081e1`, yellow `#ffd23f`, white. Navy and blue were sampled from the logo. Yellow only on night. Font: Rubik 700/800 (in `assets/fonts`).

## Voice (optional)

The user can record 3-4 sentences as a voice message. Write the text to match the scenes. Put the file in `assets/`, add it as an `<audio>` tag, move the scene times to the sentences, and lower the music to about `data-volume="0.2"`.

## Requirements

Node 22+, ffmpeg and Chrome or Chromium. The script finds Chrome by itself. If it is missing, run `npx playwright install chromium`. If that is blocked, say so plainly and deliver the project folder, which can be rendered on any computer that has the three tools. Don't replace the video with a different format without asking.
