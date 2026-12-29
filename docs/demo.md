# Three-minute panel demonstration

Before the panel, run `npm run phone` at the repository root. Open [the pairing page](http://127.0.0.1:8091/) on your Mac. On the same trusted Wi-Fi, scan the QR code with the iPhone Camera and enter the eight digits in Expo Go. Check Home → Settings for “Connected to Mac” and “Offline mode”. Keep the Mac awake. For a fallback, follow the [separate browser setup](../README.md#optional-simulator-and-browser-workflow) with the local API on port 8000 and preview on port 8090. The earlier port 8765 prototype is a separate system.

**0:00–0:30 · Establish the question.** Say “We test whether discussing an alternative changes what the assistant considers confirmed.” Tap Load synthetic demo. Identify the workspace as synthetic and the responses as deterministic. This replays eight user turns through the same memory engine used for new messages.

**0:30–1:05 · Inspect the proposal.** In Chat open History and choose session 4. The saved answer shows k-NN as current then and SVM as unconfirmed. Its evidence status may have changed since. Open the usage indicator to inspect the original messages. Session 2 discussed vibration sensing.

**1:05–1:45 · Inspect the change.** Session 5 explicitly switches to SVM to evaluate a margin-based classifier. Session 6 contains unrelated documentation work. In sessions 7 and 8 show SVM and the original k-NN decision. Open Memory → Decisions → the confirmed SVM row. Scroll to Decision timeline and expand either source count. Show the earlier source, new confirmation and time of replacement.

**1:45–2:35 · Make a fresh decision.** Select New conversation and send each line separately.

```text
Decision: split = 80/20
Proposal: split = 70/30
Which split is confirmed?
Correction: split = 70/30 because we need more validation data
```

Alternatively, instead of typing the correction, tap Memory → the proposed split → Accept change. Enter the reason, then tap Apply confirm. Open another conversation. Ask “Which split is current and why did we change?” Expect 70/30, the supplied reason and 80/20 as the previous value. Ask “Which amplifier did we buy?” to show abstention. If the panel supplies a different example, keep the same subject across the decision, proposal and correction.

**2:35–3:00 · Interpret the experiment.** Open Home → Memory evaluation or tap the bar chart at the top. Expand Methodology and select a strategy to inspect individual outcomes. Explain that the flat lexical baseline tied Cortex on synthetic answer accuracy. Show the difference in precision. State that live assistant quality remains unmeasured.

For another run, Home → Settings → Reset demo → Confirm removes changes only in the selected synthetic project. To preserve the panel's changes use Load synthetic demo to create another copy. If a write fails, refresh the project before retrying.

## Two-minute live demonstration

Before presenting, follow the [live setup](../README.md#optional-live-phone-demonstration), create a fresh synthetic project and enable live AI. Have these lines ready to paste one at a time.

**0:00–0:20** Send “Explain the difference between an induction motor and a synchronous motor in three sentences.” Show the stream and the model name.

**0:20–0:55** Send “Our experimental setup uses an accelerometer mounted on the motor housing to measure vibrations.” Open Memory, select the proposal and show its original source, importance and confidence. Tap Confirm → Apply confirm. The receipt is a template following model extraction.

**0:55–1:15** Start a new conversation. Ask “Which sensor are we using in our experimental setup?” Open the evidence to show the original message.

**1:15–1:40** Send “We could also explore using a microphone for acoustic fault detection.” Leave it pending. Ask “Which sensor have we currently confirmed?” Check that the accelerometer remains current.

**1:40–2:00** Ask “What rotor diameter did we record for our project?” Show the missing evidence. If time permits, load the synthetic demo and open the SVM timeline to explain the previous k-NN decision.

If live requests fail, stop any pending request, choose Chat → … → Use offline templates, refresh and switch to the scripted offline demonstration above. Keep the Mac API running.
