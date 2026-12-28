# Three-minute panel demonstration

Before the panel, start FastAPI and the Expo simulator as described in the README. Confirm the API health page responds. Keep Settings in offline mode. If needed use the exported Expo web preview on port 8090 with the same backend. The earlier port 8765 prototype is a separate system.

**0:00–0:30 · Establish the question.** Say “We test whether discussing an alternative changes what the assistant considers confirmed.” Tap Load synthetic demo. Identify the workspace as synthetic and the responses as deterministic. This replays eight user turns through the same memory engine used for new messages.

**0:30–1:05 · Inspect the proposal.** In Chat open History and choose session 4. The saved answer shows k-NN as current then and SVM as unconfirmed. Its evidence status may have changed since. Open the usage indicator to inspect the original messages. Session 2 discussed vibration sensing.

**1:05–1:45 · Inspect the change.** Session 5 explicitly switches to SVM to evaluate a margin-based classifier. Session 6 contains unrelated documentation work. In sessions 7 and 8 show SVM and the original k-NN decision. Open Memory → Evidence and history. Show the earlier source, new confirmation and time of replacement.

**1:45–2:35 · Make a fresh decision.** Select New conversation and send each line separately.

```text
Decision: split = 80/20
Proposal: split = 70/30
Which split is confirmed?
Correction: split = 70/30 because we need more validation data
```

Open another conversation. Ask “Which split is current and why did we change?” Expect 70/30, the supplied reason and 80/20 as the previous value. Ask “Which amplifier did we buy?” to show abstention. If the panel supplies a different example, keep the same subject across the decision, proposal and correction.

**2:35–3:00 · Interpret the experiment.** Open Home → Evaluation. Explain that the flat lexical baseline tied Cortex on synthetic answer accuracy. Show the difference in precision. State that live assistant quality remains unmeasured.

For another run, Home → Manage → Reset demo → Confirm removes changes only in the selected synthetic project. To preserve the panel's changes use Load synthetic demo to create another copy. If a write fails, refresh the project before retrying.
