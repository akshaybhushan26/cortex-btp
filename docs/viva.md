# Viva preparation

1. **What is the hypothesis?** Explicit confirmation and intent-aware retrieval may prevent stale or tentative choices from displacing current decisions.
2. **What persists?** Project snapshots contain sessions, messages, memory versions, provenance and notes.
3. **Does a model learn new weights?** No. Cortex supplies application-managed context.
4. **What is working memory?** The bounded set of selected records and eligible recent dialogue for one request.
5. **What is episodic memory?** Timestamped interactions and their sources.
6. **What is semantic memory?** Confirmed knowledge derived from those interactions.
7. **What does a proposal do?** It creates a reviewable candidate while keeping the confirmed choice intact.
8. **Does confidence grant authority?** No. A high-confidence extraction still needs confirmation.
9. **How do we track a change?** Each confirmed replacement links to the previous version and closes its effective interval.
10. **Where is the reason stored?** On the version created by the selection or replacement. Missing reasons remain empty.
11. **Why keep obsolete values?** They support history and explanations.
12. **Can a deleted record return in recall?** Its status excludes it until restoration. Earlier transcripts are retained.
13. **How are duplicates handled?** Matching values within the same subject and category can share evidence IDs.
14. **How do projects stay separate?** The repository scopes snapshots by owner and ID, then resolves sessions and evidence inside that snapshot.
15. **What if two writers race?** Only the write matching the stored revision can commit. Others must refresh.
16. **What if generation fails?** The new snapshot is not committed. A failed live request is not silently presented as an offline success.
17. **How does routing work?** English cues identify intent and subject. Unknown or ambiguous matches can abstain.
18. **How are results ranked?** A configurable weighted average combines similarity, recency, importance and confidence after validity checks.
19. **Are the weights optimal?** No optimization or external validation was conducted.
20. **How are tokens controlled?** Retrieved lines use a conservative byte budget. The benchmark separately tokenizes retrieved text.
21. **What is the flat baseline?** A lexical TF-IDF cosine index over raw messages. A learned embedding baseline remains pending.
22. **How are labels isolated?** Only text sequences and queries enter retrieval and reading. Labels are used afterward.
23. **Why measure retrieval and reading separately?** A reader may ignore a relevant source or resolve a conflict despite poor retrieval.
24. **Why did the unguarded hierarchy miss tentative cases?** It displaced the confirmed record and the reader declined to treat a proposal alone as confirmation.
25. **Did Cortex win?** It tied the flat baseline on reader accuracy and retrieved a higher fraction of relevant evidence on this synthetic set.
26. **Can the demo run without internet?** Yes after setup, with the Mac API and simulator or local browser running.
27. **What remains unproven?** Generalization to unseen conversations, live model quality, hosted performance, long histories and end-to-end token savings.
