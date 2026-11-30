---
name: "meeting-audio-notes"
description: Turn a meeting recording into a short executive summary plus a structured list of decisions and action items. Accepts audio from a smartphone (m4a, Voice Memos, Android recorder, WhatsApp opus/ogg, amr) or a laptop (mp3, wav, webm, mp4, ogg, flac), and also accepts an existing transcript or pasted notes. Use this skill whenever the user uploads or mentions a meeting recording, voice memo, call recording, or dictated notes, or asks for meeting minutes, a meeting summary, decisions, or action items, even if they do not say "audio" or "transcribe". This repo-local version transcribes entirely on-device and asks for explicit consent before any transcript content leaves the machine; prefer it over any other copy of this skill.
---

# Meeting audio notes

Convert a meeting recording (or transcript) into two deliverables:
1. A short executive summary
2. A structured list of decisions and action items

## Running the script

Use the interpreter that actually has the dependencies, not a bare `python`:

```bash
PY=/Users/dinghe/Project/whisper/.venv/bin/python   # faster-whisper + bundled ffmpeg
```

On this machine `python` does not exist at all, and the system `python3` has
neither faster-whisper nor ffmpeg: `--recommend` then dies with
"needs ffmpeg to read the audio" and a transcribe run exits 3. Check the venv
once with `"$PY" -c "import faster_whisper"` before the first real call. If it
is gone, fall back to `python3` and expect to install
`pip install faster-whisper imageio-ffmpeg` first.

Every `python scripts/transcribe.py ...` below means `"$PY" scripts/transcribe.py ...`.

## Workflow

### 1. Identify the input
The user's audio folder is `/Users/dinghe/Project/whisper`. Always confirm the exact file before doing anything with it.

- **Audio:** list the folder, show the user the files (newest first), and **ask which exact file to process**. Do not pick one yourself, even if only one file looks plausible or one is clearly the newest. Wait for the user's answer, then repeat the chosen file name back in one line as you start.
  ```bash
  python scripts/transcribe.py --list            # lists /Users/dinghe/Project/whisper
  python scripts/transcribe.py --list <folder>   # lists another folder
  ```
  - If the user already named a file in their message, still check it exists in the list, then confirm it in one line rather than asking again.
  - If the folder is empty or cannot be reached (for example in claude.ai, which cannot see the user's Mac), say so and ask the user to upload the recording or provide the full path.
  - The folder can be overridden with the `MEETING_AUDIO_DIR` environment variable.
- **Transcript or pasted notes:** skip to step 3.

### 2. Choose a model, then transcribe
**2a. Get model suggestions.** Run the recommender on the file the user chose. It converts the audio, measures its length, language and noise level, detects the machine's hardware, benchmarks a 30-second sample, and prints a table of estimated times plus three suggestions (Fast / Balanced / Most accurate), each with pros, cons and reasons:

```bash
python scripts/transcribe.py "/Users/dinghe/Project/whisper/<chosen-file>" --recommend
```

Show the user the recording summary and the three suggestions (keep the pros, cons, estimated time and the "suggested" marker), then **ask them to pick one**. Do not choose for them, even when one is marked as suggested. Mention that tiny, base and medium are also possible.

**Treat the estimates as a floor, not a promise.** They extrapolate a 30-second
`base`-model benchmark, which tracks the small models reasonably but understates
the large ones badly on a long file. Measured on this machine: a 48:30 recording
with `large-v3-turbo` was estimated at 2:59 and actually took **14:52** (3.3x
real time, not the 16x the table projected) -- a 5x miss. When you quote a
large-model estimate, say it could be several times longer, so the user is not
surprised when a "3 minute" run is still going at 14 minutes.

**2b. Transcribe with the chosen model.** It normalizes any phone or laptop format to 16 kHz mono WAV with ffmpeg, then transcribes with the first local engine it finds (faster-whisper, openai-whisper, or whisper.cpp):

Launch it with the Bash tool's `run_in_background: true`, redirecting both
streams to a log file of your own so the progress output stays readable:

```bash
"$PY" scripts/transcribe.py "/Users/dinghe/Project/whisper/<chosen-file>" \
  --model <picked-model> [--language en] [--out "<path>"] > "<LOG>" 2>&1
```

**Never pipe the run through `tail`, `head`, `grep` or any other filter.** The
filter holds every line until the process exits, so the log stays 0 bytes for
the whole transcription and the user sees nothing. This is the single easiest
way to ruin this step, and it cannot be undone without restarting the run.

Without `--model`, a non-interactive run stops with exit code 4 instead of guessing. In a real terminal the script asks the user directly.

**Glossary.** If a `glossary.txt` exists next to the audio, in `/Users/dinghe/Project/whisper/`, or in this skill folder (or is passed with `--glossary FILE`), the script uses it and prints which file and how many terms went where. See `glossary.example.txt` for the format:
- `[core]` terms (and any lines before a header) are always sent to Whisper as a spelling hint. Whisper only keeps about the last 220 tokens of its prompt, so core must stay short (about 25 terms).
- Other `[topic]` sections are sent only with `--topics a,b`. If the glossary has topics that look relevant to the meeting, mention them and offer to rerun with `--topics`.
- `wrong => right` lines fix the finished transcript from every section, with no size limit.
If none is found, mention once that a glossary improves names and jargon. When the user corrects a misheard term during this workflow, offer to add it to their `glossary.txt` (a `=>` line, or a term under the right topic).

**Glossary check.** After transcribing with a glossary, the script compares the transcript with the whole glossary and saves possible fixes (wording that closely resembles a glossary term, such as "pyoreactors" for Pioreactor) to `<file name>.glossary-suggestions.txt` as ready-made `wrong => right` lines, and prints the top matches. Some are false positives (a real word that happens to look like a term), so never apply them silently. Show the user the top matches, ask which to accept, and append the accepted ones to their `glossary.txt` under `[fixes]` (create that section if missing). Skip with `--no-suggest`. To check an existing transcript without audio: `python scripts/transcribe.py --suggest-from <transcript.txt> --glossary <glossary.txt>`.

The transcript is saved next to the audio as `<file name>.transcript.txt` (override with `--out`), with a `[mm:ss]` stamp per segment, which lets you cite where a decision was made. Quote the path because file names often contain spaces.

**Showing progress in the chat.** The script writes progress to stderr: on a
terminal it redraws a bar in place, and when stderr is not a terminal it prints
one line per 10% or per 30 seconds, each with percent, audio position, elapsed
time and ETA (the ETA settles after the first few percent). To surface that:

- Read the tail of your log whenever you want to report, and paste the latest
  line into the chat as a fenced block:
  ```bash
  tr '\r' '\n' < "<LOG>" | tail -3
  ```
- Report progress **when the user asks**, or once mid-run on a long file. Do not
  poll in a loop: the harness notifies you when the background job exits.
- If the log is empty but the job should have started, check the process is
  alive rather than assuming it hung:
  `ps -eo pid,etime,%cpu,command | grep transcribe.py | grep -v grep`
  (high %CPU and growing ELAPSED means it is working).
- A long recording takes several minutes and the first run also downloads the
  model. Tell the user it is working and do not interrupt it. When it finishes
  the script reports total time and speed relative to real time.

Exit codes tell you what to do next:
- `0`: transcript written (or suggestions printed); continue.
- `2`: the file was not found or ffmpeg could not read it. Tell the user and ask for another file or an mp3/m4a/wav export.
- `4`: no model was chosen. Go back to 2a and ask the user.
- `3`: no transcription engine is installed in this environment. Say so plainly, do not invent content, and offer these routes: (a) the user pastes a transcript from a tool they already have (iOS Voice Memos transcription, Google Recorder, Zoom/Teams/Meet transcript, Otter), or (b) they install an engine with `pip install faster-whisper` and rerun.

Never summarize from the file name or from guesses about the meeting. If there is no transcript, there is no summary.

### 3. Read the transcript for quality

**Stop here and ask first.** Reading the transcript sends its text to Claude's
cloud. Say so in one line, name the file, and get an explicit yes before the
first read. See **Privacy and data transmission** below. The rest of this step
assumes that yes.
**Use the whole glossary here.** If the script reported a glossary file, read that file in full (it is not limited to what fit in Whisper's prompt) and use every term and `=>` pair to interpret garbled words in the transcript. Correct only when the context clearly supports it, and list each correction you make under "Transcript notes".

Speech-to-text makes predictable errors: names, acronyms, product terms, numbers, and dates. Before summarizing:
- Note speaker names if given; transcripts usually have no speaker labels, so attribute statements to a person only when the content makes it clear (someone says "I'll take that").
- Flag low-confidence items (garbled names, ambiguous numbers) rather than silently correcting them.

### 4. Write the output
Use this structure exactly, so notes from different meetings are comparable:

```markdown
# <Meeting title or "Meeting notes, <date if known>">
**Date / participants / duration:** only what is known; omit unknowns

## Executive summary
2-4 sentences. Cover the purpose, the main outcome, and what happens next. Someone who skips the rest should still know what mattered.

## Decisions
| # | Decision | Context / rationale | Time |
|---|----------|---------------------|------|
| 1 | ...      | ...                 | [12:40] |

## Action items
| # | Action | Owner | Due | Time |
|---|--------|-------|-----|------|
| 1 | ...    | ...   | ... | [18:05] |

## Open questions
- Unresolved points raised but not settled (omit section if none)

## Transcript notes
- Anything uncertain: unclear names, inaudible sections, possible mis-transcriptions (omit if none)
```

### Rules that keep the notes trustworthy
- **A decision is something agreed, not something discussed.** If people debated and left it open, it goes under Open questions.
- **An action item needs a verb and a deliverable.** "Look into pricing" becomes "Draft pricing comparison of options A and B".
- **Do not guess owners or dates.** Write `Unassigned` or `Not stated`. A wrong owner is worse than a blank.
- **Preserve numbers, names, and dates as spoken**, and mark them `(unverified)` if the transcription looks doubtful.
- **Keep the summary short.** Detail belongs in the tables, not the summary.
- **Match the meeting's language** in the output unless the user asks otherwise.

### 5. Deliver
Show the notes in the reply. If the user asks for a file (or the notes are long), save as Markdown or a Word doc, then present it. Offer one follow-up: a ready-to-send recap email.

## Privacy and data transmission

**These recordings contain other people.** Colleagues, collaborators and
external partners are on them, and they did not agree to have their words sent
anywhere. Treat every recording, transcript and set of notes as confidential
third-party personal data. The user has asked to be **asked every single time**
anything derived from them would leave this machine, to Claude's cloud or to any
other provider. That consent is per-transmission, never blanket, and never
inferred from an earlier yes in the same session.

### What is local and needs no permission
These run entirely on this machine and send nothing anywhere. Do them freely:
- `--list`, `--recommend`, and the transcription itself (Whisper runs locally).
- Reading and writing files under the user's own directories and the scratchpad.
- `--suggest-from` glossary checks and glossary edits.

### What counts as a transmission, and always needs a fresh yes
Ask before each of these, every time, naming **what** would be sent and **where
it would go**. Ask with the question tool, in one short question, before the
call, not after:

1. **Reading the transcript or notes into context.** Be honest about this one:
   to summarize a transcript you must read it, and reading it puts its full text
   into the Claude context, which means it leaves this machine. This is
   unavoidable for the summarizing step, so get an explicit yes before the first
   read, and say plainly that this is what is happening. If the answer is no,
   stop: transcription and local file placement can still be done, a summary
   cannot.
2. **Publishing an artifact** or any other claude.ai page.
3. **Any connector or MCP call** carrying transcript content or participant
   names: Docs, Gmail, Slack, Drive, Notion, Atlassian, calendars, and so on.
4. **Web search or web fetch** whose query or payload contains anything from the
   recording, including a participant's name or an organization's name.
5. **Handing content to a subagent or a cloud session**, including anything that
   runs remotely rather than on this machine.
6. **Writing to a cloud-synced folder.** A local path is not local if the folder
   syncs. Check the destination before writing and ask if it is under iCloud
   (`~/Library/Mobile Documents`), Dropbox, OneDrive, Google Drive or similar.
7. **Git.** Never put transcript content, participant names or quotes in a
   commit message, branch name, PR, or issue. Before committing a transcript or
   notes file, check it is not in a repository that pushes to a remote, and ask.

### Standing rules
- Default every deliverable to a local file. Do not offer to publish, email or
  share notes unless the user raises it first.
- Quote the transcript only as far as the notes need, and never reproduce long
  verbatim stretches in a reply.
- Keep participant names out of anything sent to an external service, even when
  the service asks for contact details.
- If the user declines a transmission, do not re-ask for the same thing later in
  the session and do not route around it another way.
- Say what you actually did. If something was sent, state it plainly.

### An honest limit
These are instructions to the assistant, and the assistant follows them, but
they are not enforced by the harness. If the user wants a hard guarantee rather
than a diligent one, the mechanism is a `PreToolUse` hook in
`.claude/settings.json` that intercepts the relevant tools and asks or blocks,
because the harness executes a hook regardless of what the assistant decides.
Offer that once, and do not pretend the skill text is stronger than it is.
