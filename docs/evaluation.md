# Synthetic evaluation · 27 December 2026

Run `.api/bin/python -m evaluation.run` from the repository root. This regenerates [50 labeled cases](../evaluation/synthetic.json), [200 outcomes](../evaluation/results/records.json), [CSV](../evaluation/results/records.csv), [summary](../evaluation/results/summary.csv) and a [chart](../evaluation/results/accuracy.svg). The first tokenizer setup requires internet. No model API calls were used.

Ten project scenarios cover motors, batteries, load prediction, solar forecasting, agent memory and software architecture. Each has five questions, one per group. Each arm sees identical prefixes of user statements, identical queries and at most three source messages totaling at most 256 UTF-8 bytes. Retrieval receives no target value, expected reason, group or evidence label. A shared deterministic reader reprocesses the returned raw messages chronologically. It uses Cortex rules in every arm. No answer is read from the dataset by the reader.

| Retrieval variant | Reader accuracy | Source precision | Source recall | Mean context tokens |
|---|---:|---:|---:|---:|
| A · most recent messages | 60% | 0.267 | 0.750 | 22.36 |
| B · flat TF-IDF cosine | 100% | 0.600 | 1.000 | 17.40 |
| C · hierarchy accepting proposals | 80% | 0.792 | 0.875 | 11.08 |
| D · confirmation and intent | 100% | 0.792 | 1.000 | 12.62 |

![Measured rule reader accuracy](../evaluation/results/accuracy.svg)

Recall, update and unknown-answer accuracy were 10/10 per arm. Tentative cases scored 0/10 for A and C and 10/10 for B and D. Historical cases scored 0/10 for A and 10/10 for B, C and D. Historical scoring requires the current value, the reason and a previous version. It does not grade natural-language explanations.

Precision is the mean relevant fraction over nonempty returns. Recall averages the covered fraction over questions with gold sources. Empty returns have undefined precision. Questions without gold sources have undefined recall. Tentative cases count the proposal as relevant evidence alongside the original choice. False updates count wrong nonempty reader answers in the tentative group. Missed updates count incorrect update answers. Both rates were zero for all four readers. A and C abstained on tentative cases. Those abstentions are errors and demonstrate why a zero false-update rate alone is misleading.

Context tokens count only retrieved text using cl100k_base. No billable token or cost claims follow. Timing records a single local search per case. B builds its TF-IDF matrix at query time while C and D build state beforehand. Do not interpret the timings as comparable end-to-end latency.

**Interpretation.** D matched B's answer accuracy with higher measured source precision and shorter mean context in this test. The ten templates share vocabulary with the parser, the reader uses the same lifecycle, and the sequences are short. This is a software regression benchmark vulnerable to ceiling effects and dependent observations. No dense-vector or live generation result is available. It cannot establish general superiority or statistical significance.
