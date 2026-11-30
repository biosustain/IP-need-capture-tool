# Kick-off interview — P9.9 Strain stability screening

**Entirely fictional.** Invented for the workshop so that participants have raw
material to run a skill on without touching client data. No real project,
person, instrument or date.

- **Date:** 2026-11-18
- **Present:** J. Okonkwo (project lead), L. Freitas (postdoc), R. Halvorsen (portfolio manager)
- **Captured as:** [`sample-needs/P9.9-NEED-0001`…`0003`](sample-needs/)

---

**[08:12] R. Halvorsen:** Start with what goes wrong today. Not what you want built.

**[08:20] J. Okonkwo:** The plate reader. The machine gives you a CSV with well IDs and numbers. That's it. The plate map is in whatever spreadsheet the person made that morning, usually called plate_map_final_v2.

**[08:50] R. Halvorsen:** And when you need it again?

**[09:05] J. Okonkwo:** We had two runs in August that we genuinely cannot compare, because nobody can tell me what was in B7. Mads left in September.

**[09:50] R. Halvorsen:** If the export carried the strain and the medium, what would that change?

**[10:05] J. Okonkwo:** Any run becomes re-readable. And we could pool across campaigns, which we have never once done.

**[10:30] R. Halvorsen:** What identifies a strain in that file?

**[10:40] J. Okonkwo:** Our own numbering. Not the registry one. I know, I know.

**[11:05] R. Halvorsen:** How would you know it worked?

**[11:20] J. Okonkwo:** Give me an export from a run I had nothing to do with, and I should be able to tell you the strain and the medium in every well from the file alone. If I have to ask anyone anything, it failed.

**[11:40] R. Halvorsen:** Good. That's a check. Who tests it?

**[11:48] J. Okonkwo:** Me.

**[12:02] R. Halvorsen:** When?

**[12:10] J. Okonkwo:** Before February. The screening campaign starts then.

**[12:25] R. Halvorsen:** And if it slips past February?

**[12:33] J. Okonkwo:** Then that campaign makes another nine hundred plates that somebody reconstructs by hand later, or we bin them.

**[13:10] R. Halvorsen:** Does this cover the HPLC too?

**[13:20] J. Okonkwo:** Let's not. Plate reader only. The HPLC is a different mess, we can talk about it another time.

**[13:28] R. Halvorsen:** Noted as out of scope. — Next thing.

**[19:44] L. Freitas:** Mine is downstream. Right now Mads zips the folder and sends it to me on Teams. I unzip it, I re-run the notebook, and three months later I cannot tell you which zip the figure came from.

**[20:30] R. Halvorsen:** What would you want instead?

**[20:40] L. Freitas:** I ask for a run by name and I get it. I do not care whether that is a web call or a mounted drive. As long as it is the same every time.

**[21:30] R. Halvorsen:** What is a run called, today?

**[21:40] L. Freitas:** "The one from the Tuesday, the second one." That is genuinely how we refer to them.

**[22:00] J. Okonkwo:** There is no name. That is part of the problem.

**[22:40] R. Halvorsen:** Does anything write back?

**[22:48] L. Freitas:** It just needs to read. Nothing writes back.

**[22:55] J. Okonkwo:** Let's not open that today.

**[23:05] R. Halvorsen:** Read-only, then, out of scope to write. How would you know the fetch worked?

**[23:15] L. Freitas:** I'd just know, wouldn't I.

**[23:25] R. Halvorsen:** That's not a check. We'll come back to it.

**[23:40] R. Halvorsen:** When do you need it?

**[23:48] L. Freitas:** Useful before February. Not fatal.

**[24:10] L. Freitas:** One more thing — ideally it runs itself after each campaign. Nobody starts it. Right now it only happens when I remember.

**[31:20] J. Okonkwo:** The real question underneath all of this is drift. Has the strain changed between passage one and passage twenty.

**[31:50] R. Halvorsen:** How is that decided today?

**[32:00] J. Okonkwo:** Honestly it comes down to two people looking at the same curves and disagreeing, and then whoever is more senior wins.

**[32:10] R. Halvorsen:** What goes in, and what comes out?

**[32:25] L. Freitas:** In, the passage series for one strain. Out — a number, or a yes/no. We do not know yet.

**[32:50] R. Halvorsen:** What counts as drifted, numerically?

**[33:00] J. Okonkwo:** That is sort of what we are asking you.

**[33:10] R. Halvorsen:** If you had it, what changes in February?

**[33:20] J. Okonkwo:** We drop the unstable lines early instead of carrying them all the way to the end.

**[33:40] R. Halvorsen:** Are you asking which strains *will* drift?

**[33:50] J. Okonkwo:** No. We are not trying to predict it. We want to know it happened.

**[34:02] R. Halvorsen:** Who would sign off that the method is right?

**[34:10] J. Okonkwo:** …Good question. I'd have to think about that.

**[34:20] R. Halvorsen:** And is this a February thing or an after-February thing?

**[34:28] J. Okonkwo:** I genuinely don't know yet.

**[35:00] R. Halvorsen:** All right. I'll write these up and send them back. Where I've left something blank it's because we didn't settle it, not because I forgot.
