# Research rationale

The question for Group 37 is whether separating discussion from acceptance protects current recall while preserving historical reasoning. A system can retrieve the right message alongside a stale one and still choose the wrong value. The causal claim requires separate retrieval and reading measurements. This project uses the following papers as design references. Abstracts and relevant passages were reviewed, without replicating the papers' experiments.

| Reference | Adopted, adapted or deferred |
|---|---|
| [MemGPT](https://arxiv.org/abs/2310.08560) | Adopted a limited active context backed by persistent records. Deterministic routing replaces autonomous paging. |
| [Mem0](https://arxiv.org/abs/2504.19413) | Separated extraction from updates. Added a user confirmation check before inferred choices become current. |
| [Zep](https://arxiv.org/abs/2501.13956) | Adapted temporal invalidation into effective and ended timestamps with parent links. Deferred a general temporal graph. |
| [LongMemEval](https://arxiv.org/abs/2410.10813) | Separated update, multi-session and abstention tasks. The small local dataset is independently authored and much narrower. |
| [H-Mem](https://arxiv.org/abs/2605.15701) | Adopted the design concern of evolution alongside retrieval. The local design uses version chains and a current projection. |
| [When Retrieval Is Not Enough](https://arxiv.org/abs/2610.36308) | Separated source coverage from downstream answer scoring and filtered stale evidence on current queries. |
| [MemoProAgent](https://arxiv.org/abs/2610.22671) | Deferred proactive triggers. This study is user initiated. |
| [Beyond Recall](https://arxiv.org/abs/2612.18117) | Separated retrieval, reasoning and memory management tests. Multimodal evidence is outside this experiment. |

The local comparison tests a narrow implementation hypothesis. It does not establish research novelty. A stronger study needs independently written paraphrases, longer distractor sequences, mixed timestamps, ambiguous corrections, blinded labels, a dense baseline and a shared generator with repeated trials. Test confirmation and routing independently. Include situations where a system should abstain even though an obsolete value has a high similarity score.
