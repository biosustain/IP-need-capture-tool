The questionnaire is the single instrument for collecting requirements, for all three streams and both portfolios. Every question has an ID and names the DRS field it fills, so the DRS drafting agent can turn the answers into DRS files directly. The portfolio manager (Ding for missions, Lea for external programmes) owns each questionnaire.

|  |
|----|
| **Collection = questionnaire. Conversion = agent.** Nobody writes a DRS from free-form notes. Whichever way the questionnaire is completed, the result is one questionnaire.yaml, and the DRS drafting agent converts it into DRS files following the Standards Office guideline pack. |

# One way to complete it

| **Mode** | **When to use** | **Who leads** | **Time** |
|----|----|----|----|
| Live interview | New projects and work packages, complex or multi-stream needs, external partners | Portfolio manager, with a stream reviewer when a module is technical | 30–45 min per need |

# Before capture

- [ ] Read the need record and the project's existing needs and requirements in its registry folder.

- [ ] Search the functionality table for a capability that already looks similar.

- [ ] For external programmes: open the grant agreement deliverables and consortium standards linked in the programme file if existing.

- [ ] Invite the requester, the project standards contact and, if known, the person who will test the result.

- [ ] If the need is clearly software or data science, invite a reviewer from RSE or DS for that module.

# Routing question (always asked first)

| **\#** | **Question** | **Fills** | **How to use the answer** |
|----|----|----|----|
| C0 | When this is done, what should exist that does not exist today? (a) data captured or described in a standard way, (b) a tool, service or connection, (c) an answer, analysis or model — or several of these. | Stream (SO, DS, RSE) | \(a\) adds module D, (b) adds module S, (c) adds module A. Several answers mean a requirement bundle with one requirement per stream. |

# Core questions (always asked)

| **\#** | **Question** | **Fills** | **Probe if the answer is vague** |
|----|----|----|----|
| C1 | What decision, experiment or analysis will this support? | rationale | Which step is blocked or slowed today? |
| C2 | What do you do today, and what breaks or takes too long? | Context, Current situation | How much time per week, or how many failed runs? |
| C3 | Why do you need that? (repeat until you reach the underlying need) | need_statement, requirement | If we gave you X tomorrow, what would you do next with it? |
| C4 | Who or what produces this, and who or what uses it? | stakeholders, machine_actionable | Is any producer or consumer an instrument, a script or an agent? |
| C5 | How will you know it works? Describe one concrete check. | acceptance_criteria | What would you look at on screen or in a file? |
| C6 | Who on your side can test it? | Stakeholders, external_tester | Who signs off before you rely on it? |
| C7 | What happens if it arrives in six months instead of two? | priority, needed_by | Is there a milestone, deliverable or campaign date? |
| C8 | Which other projects, partners or groups might need the same thing? | Impact, reuse, source_projects | Have you seen another project solve this already? |
| C9 | Should an agent be able to trigger, read or write this without a person? | Machine *actionable* | What would it need to know to do so safely? |
| C10 | Which DBTL stages and data lifecycle stages does this touch? | dbtl*stage, lifecycle*stage | Show the step on the project's workflow. |
| C11 | What is explicitly out of scope? | Out of scope | What would you be happy to leave for later? |

# Stream modules

Ask the module for every stream selected in C0. A stream reviewer from the owning team may join for that part.

## Module D — Data, standards and LIMS (data stream, Standards Office)

| **\#** | **Question** | **Fills** |
|----|----|----|
| D1 | Which entities are involved (sample, strain, construct, run, measurement…) and how are they identified today? | *entities,* identifiers |
| D2 | What does the data look like: volume, frequency, how fast it must be available, how sensitive? | *data*profile |
| D3 | Which community standards, minimum-information checklists, formats or ontologies do you use or must follow? | requires_standards, standards |
| D4 | Which fields are mandatory for your analysis, and which vocabularies do you use for them? | data_spec.shapes |
| D5 | Where is the data created: instrument, LIMS, ELN, script? What links a sample to its parent and its measurements? | *Lims* objects, instruments |
| D6 | What would make you trust that the data is complete and correct? | acceptance_criteria (data quality) |

## Module S — Software (software stream, RSE)

| **\#** | **Question** | **Fills** |
|----|----|----|
| S1 | Who will use it: which people, roles or agents, and how many? | users |
| S2 | How should they reach it: web interface, command line, API, MCP tool for agents? | interface |
| S3 | Which systems must it connect to (LIMS, ELN, data lake, instruments, HPC, Seqera)? | integrations |
| S4 | Where should it run, and what availability do you expect? | *deployment,* availability |
| S5 | Are there performance or security limits that matter (response time, data size, access restrictions)? | *non*functional |
| S6 | Who will own and maintain it after delivery? | maintainer |
| S7 | Expected storage growth and compute needs (for infrastructure requests)? | *non*functional |

## Module A — Analysis and models (data-science stream, DS)

| **\#** | **Question** | **Fills** |
|----|----|----|
| A1 | What is the scientific question, stated as something that can be answered with data? | *scientific*question |
| A2 | Which data will it use? Is that data already in the catalog, and is it standardised? | *input*data, bundle (data dependency) |
| A3 | What should come out: a figure, a table, a model, a pipeline, a report? | outputs |
| A4 | How will we judge success: which metric, against which baseline, and what threshold is good enough? | *evaluation, acceptance* criteria |
| A5 | Are there methods you must use or avoid, or results it must reproduce? | *Method*c onstraints |
| A6 | Will others run this again on new data? How often? | subtype (analysis vs analytical-pipeline), impact, reuse |
| A7 | Which versions of data, code and models must be tracked to reproduce the result? | Reproducibility |

# Conditional modules

| **Module** | **Trigger** | **Questions** |
|----|----|----|
| Instruments | C4 or D5 names an instrument or robot | Which instrument and software version? Native file format? API or disk export only? Who maintains the method? |
| Sharing and IP | External partners, publication or company data | Who outside the group needs access, and when? Embargo or licence? Must data go to a public repository? |
| Personal and clinical data | Human samples or participant data | Personal or pseudonymised? Which approvals cover it? Where may it be stored and processed? Which models may see it? |
| Automation and agents | C9 is yes | Which actions may an agent take alone, and which need a human check? What must be logged for audit? What should happen on failure? |
| External programme | Need comes from a programme in Lea's portfolio | Which deliverable or milestone does it serve? Which consortium or infrastructure standards apply? Which partners produce or consume the data? What must be reported to the funder, and when? |

# Closing the capture

- [ ] Read back the normalised answer(s) and acceptance criteria; agree on wording.

- [ ] If C0 selected several streams, confirm the bundle: one requirement per stream and the order of dependencies.

- [ ] Confirm testers, priority and needed-by date.

- [ ] Tell the requester when to expect the DRS draft for confirmation and the next triage date.

- [ ] Save the answers as questionnaire.yaml in the need folder, with the raw notes; the drafting agent and later reviewers read both.

# Output format

All three modes save the same file. Answers are keyed by question ID; quotes are kept verbatim.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<tbody>
<tr>
<td><p>need_id: NEED-0042</p>
<p>project: M2-P2.1-S1</p>
<p>portfolio_manager: "@ding"</p>
<p>mode: interview # interview | agent | self-service</p>
<p>date: 2026-11-04</p>
<p>participants: ["@requester", "@ding", "@mia"]</p>
<p>answers:</p>
<p>C0: [a, b, c]</p>
<p>C1: "Decide which design changes to carry into round 4."</p>
<p>C3: "We lose track of which strain came from which design round."</p>
<p>C5: "Open a construct in the LIMS and see its parent and its round."</p>
<p>D1: "construct, strain, design cycle; LIMS IDs for constructs"</p>
<p>A1: "Which design change explains the titre change between rounds?"</p>
<p># ...</p>
<p>raw_notes: |</p>
<p>Free text from the session.</p></td>
</tr>
</tbody>
</table>

# Interviewing tips

- Users often arrive with a solution (“we need a spreadsheet template”). Record it under Context, then use C3 to find the need behind it.

- Ask for one real example (a file, a run, a screenshot) rather than a general description.

- Split into several requirements when parts have different streams, testers or acceptance criteria.

- For external programmes, start from the deliverable text: it usually already contains the acceptance criterion.
