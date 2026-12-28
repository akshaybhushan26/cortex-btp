# Memory lifecycle

Working memory assembles the active query's selected facts and up to eight recent turns for general live chat. CONTEXT_BUDGET defaults to 3000. UTF-8 bytes provide a conservative upper bound on the token count of retrieved lines. Instructions, query and generated text are separate. Offline templates use the selected records directly.

Episodic memory stores user messages, immutable response text, evidence IDs, timestamps and session IDs. Semantic memory uses confirmed records with provenance. Each single-valued change ends the previous effective interval and links to the parent ID. The subject within one project identifies the chain. Observations, tasks, findings, hypotheses and open questions can coexist.

```text
load the owner's project and validate the session and revision
if explicit decision or user confirmation
    merge equivalent current evidence or supersede the prior value
    link the new version to its evidence and parent
else if qualified alternative, uncertain conflict or extracted candidate
    preserve it for review without removing the current decision
else
    route the question, filter by validity, rank and budget evidence
    render a labeled template or request a live response
persist messages and changed records together, conditioned on revision
```

Supported offline examples include “Decision: classifier = k-NN”, “Proposal: classifier = SVM”, “Correction: classifier = SVM because we want a margin-based classifier” and “Observation: speed varied”. Explicit English patterns cover the two scripted demonstrations. An unrecognized phrase can abstain. A high model confidence cannot confirm a candidate. Accept, edit, reject, soft delete and restore create user evidence. Restore confirms the selected value again. Deletion excludes it from retrieval but keeps the transcript. Project deletion removes the aggregate.

History and reasoning include prior effective versions in reverse time order. The explorer shows the timeline in creation order. Current questions can show pending alternatives separately after confirmed evidence. Document questions abstain. Synthesis lists confirmed records. Planning can retrieve tasks. Semantic fallback requires a single matching topic above cosine 0.82. Date cues display timestamps without resolving arbitrary as-of questions.

For eligible nonhistorical records the score is

```text
similarity = max(query word overlap fraction, clipped cosine)
recency = 1 / (1 + number of later nondeleted records)
score = (w1 similarity + w2 recency + w3 importance + w4 confidence) / sum(w)
```

The initial weights 0.55, 0.15, 0.20, 0.10 are heuristics. The CORTEX_WEIGHTS setting changes them. This experiment does not optimize those weights. SQL search and embedding columns are available, while application ranking currently runs over the loaded snapshot. Duplicate consolidation is incremental. There is no unattended semantic rewrite.
