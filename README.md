# @pushary/openai-agents

Phone approvals for OpenAI Agents SDK agents. Your agent asks, your user taps Approve or Deny.

Let your users approve your OpenAI Agents SDK agent's tool calls from their phone. They tap Approve or Deny on a push titled with your product name, and the tool runs only after a yes.

Works with the OpenAI Agents SDK in TypeScript (`@pushary/openai-agents`) and Python (`pushary-openai-agents`, in [`python/`](python/)).

<p align="center">
  <img src="https://pushary.com/press/readme/builder-approval-light.png" alt="An AI finance agent asks its user on their phone to approve sending $300 to a vendor, with Approve, Deny and Deny with note" width="720" />
</p>

[Try an approval in your browser, no account needed](https://pushary.com/try?utm_source=github&utm_medium=readme&utm_campaign=readme_aeo_dec3&utm_content=pushary-openai-agents) · [OpenAI Agents SDK docs](https://pushary.com/docs/agents/build/openai-agents?utm_source=github&utm_medium=readme&utm_campaign=readme_aeo_dec3&utm_content=pushary-openai-agents)

## Questions this answers

- **How do I add human approval to an OpenAI Agents SDK tool?** Give the tool `needsApproval` and follow [Gating a tool the model cannot skip](#gating-a-tool-the-model-cannot-skip). The run stops until your user answers.
- **Do my users need a Pushary account?** No. They install the free Pushary app and open your connect link once. They never sign up or pay.
- **What happens if the user doesn't answer?** A decline, an expired question or no answer at all rejects the call, and the model is told why.
- **Can Pushary call my user if they miss the push?** Yes, with a full-access key, once you turn on calls and they opt in. Pushary phones them, reads the approval and records their spoken yes or no. See [What your customer gets](#what-your-customer-gets).
- **Can I try it before signing up?** Yes. The [browser demo](https://pushary.com/try?utm_source=github&utm_medium=readme&utm_campaign=readme_aeo_dec3&utm_content=pushary-openai-agents) needs no account, and [Try a review before signing up](#try-a-review-before-signing-up) runs locally. Real phone delivery needs a Pushary Partner plan, from $99 a month.

[Integration guide](https://pushary.com/human-in-the-loop-openai-agents-sdk?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=guide) · [Connect your customer’s phone](https://pushary.com/sign-up?from=agent&plan=partner&utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=partner-start) · [Report a problem](https://github.com/Pushary/pushary-openai-agents/issues)

[![CI](https://github.com/Pushary/pushary-openai-agents/actions/workflows/ci.yml/badge.svg)](https://github.com/Pushary/pushary-openai-agents/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@pushary/openai-agents)](https://www.npmjs.com/package/@pushary/openai-agents)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## What you need

- A Pushary Partner plan, from $99 a month. [Start the trial](https://pushary.com/sign-up?from=agent&plan=partner&utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=partner-start).
- An API key from [Partner onboarding](https://pushary.com/onboarding/partner?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=partner-start), set as `PUSHARY_API_KEY`.
- Your users install the free Pushary app ([iPhone](https://apps.apple.com/us/app/pushary/id6785677563), [Android](https://play.google.com/store/apps/details?id=com.pushary.app)). They never sign up or pay.
- No phone at hand? Test with a [sandbox key](https://pushary.com/docs/agents/embed-testing?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=guide#api-sandbox) in place of the live one. Any plan or trial can make one. A simulator answers right away, with yes or the first option, and nobody gets a notification. Leave out the `connect` call: a sandbox key can't connect a customer. Signed callbacks need a live key.

## What your customer gets

1. They open your connect link once. It shows your product's name and logo and connects their phone.
2. When a tool with `needsApproval` stops the run, or the model calls the ask tool, a push notification titled with your product name arrives, such as **Acme needs your approval**.
3. They approve or decline, pick an option or type an answer. A decline, an expired question or no answer at all rejects the call, and the model is told why.

**Miss the push and Pushary calls them.** With a full-access key, turn on calls and confirm your brand name in your Pushary dashboard under **Calls**. A yes-or-no approval your customer leaves unanswered then rings their phone: "Hi Sam, this is Pushary calling for Acme." They answer out loud, and your code gets the answer as if they had tapped it. They opt in first: they turn calls on in the Pushary app and confirm their number on a free test call. A key bound to one customer never places a call. The call rings 2 minutes after the decision opens unless you set another delay. Outside the customer's calling hours (8 to 21 by default) it waits for the next window if the decision is still open then, and past their daily call limit it does not ring. With about 20 seconds of ringing and up to 3 minutes of talk, the decision must stay open, and your code must still take the answer, for at least 6 minutes after it opens. Use [durable approvals](#durable-approvals) rather than a short blocking wait. Partner Launch, Growth and Scale include 30, 300 and 1,000 call minutes a month, metered past that up to a monthly spend cap you set. Calls start once your Partner plan is paid. [How calls work](https://github.com/Pushary/pushary-server#ring-the-end-user-when-nobody-answers)

Pushary hosts the phone delivery, the decision record and the [audit log](https://pushary.com/docs/agents/audit-log?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=readme). Your app keeps its own sign-in, the saved `RunState` and the tool's execution.

## Quick start

```bash
npm i @pushary/openai-agents @openai/agents zod
```

```ts
import { Agent, run } from '@openai/agents'
import { connect, pusharyTool } from '@pushary/openai-agents'

const { universalLink } = await connect({ apiKey: process.env.PUSHARY_API_KEY! }, user.id)
// Once per user: show universalLink as a button or QR code.

const agent = new Agent({
  name: 'Support',
  instructions: 'Ask the customer which order they need help with.',
  tools: [pusharyTool({ apiKey: process.env.PUSHARY_API_KEY! }, { externalId: user.id })],
})

const result = await run(agent, 'Which order needs help?')
```

When the model calls the tool, Pushary delivers the question to that user's phone and
the call waits until they answer. A no, or no answer, tells the model not to proceed
("The human declined. Do not proceed."). `externalId` is bound in code, never taken
from model input, so a prompt-injected model cannot ask the wrong person.

Keep the ask tool for information and the SDK's enforced approval interruptions (below) for permission to execute. On iPhone, confirmations can be answered from the lock screen. Choices and typed answers open the app. Web remains a compatibility option.

The OpenAI Agents SDK's own approval docs: [Human in the loop](https://openai.github.io/openai-agents-js/guides/human-in-the-loop/).

## Try a review before signing up

Use Node.js 22.18+ within 22.x, or Node.js 24:

```bash
git clone https://github.com/Pushary/pushary-openai-agents.git
cd pushary-openai-agents
npm install
npm run build
npm run test:restart
npm run test:stream
npm run test:responses
npm run test:hosted
```

No account, API key or model provider is needed. The example uses the real OpenAI Agents SDK and fresh processes to check approvals, denials, expired answers and duplicate workers. Model responses, delivery and refunds are simulated.

[Hosted Agents API approval recipe](https://pushary.com/docs/agents/build/hosted-openai-agents?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=readme): saves one pending function call and rechecks its identity before submitting the exact tool result. The hosted API is separate from the Agents SDK.

[Tutorial: phone approval for streaming agents and Responses MCP](examples/PHONE-APPROVALS.md).

[Adapt the saved-state example to your customer](examples/DELAYED-REVIEWS.md). The adapter is MIT-licensed; real phone delivery uses the hosted Pushary service and requires developer Partner access.

## Gating a tool the model cannot skip

`pusharyTool` is a tool the model chooses to call. That is right for "go ask someone
about this", and wrong for "this must not happen without a yes", because a model that
does not want to be interrupted can decline to call it.

The SDK's own gate splits in two: `needsApproval` decides *whether* a human is needed,
and the run then stops with `result.interruptions`. Nothing asks anyone. Resolving
those interruptions is the caller's job, and `resolvePusharyInterruptions` is that job
done:

```ts
import { Agent, run, tool } from '@openai/agents'
import { z } from 'zod'
import { pusharyNeedsApproval, resolvePusharyInterruptions } from '@pushary/openai-agents'

const issueRefund = tool({
  name: 'issue_refund',
  description: 'Refund an order',
  parameters: z.object({ amount: z.number() }),
  needsApproval: pusharyNeedsApproval(),
  execute: async ({ amount }) => chargeBack(amount),
})

const refundAgent = new Agent({
  name: 'Refunds',
  instructions: 'Refund orders when asked.',
  tools: [issueRefund],
})

let result = await run(refundAgent, 'Refund order 1234')
while (result.interruptions?.length) {
  const outcome = await resolvePusharyInterruptions(
    { externalId: user.id },
    { interruptions: result.interruptions, state: result.state },
  )
  result = await run(refundAgent, result.state)
  if (!outcome.allApproved) break
}
```

Each interruption becomes one decision on the phone, resolved in order so the person
sees one question at a time. A denial is handed back to the model as the rejection
message, so it knows why it was stopped rather than retrying blindly.

Fail-closed: a denial, an expiry, or nobody answering all reject. For a multi-tenant
product, resolve the end-user per interruption:

```ts
resolvePusharyInterruptions(
  { externalId: (item) => ownerOf(item.rawItem.callId) },
  { interruptions: result.interruptions, state: result.state },
)
```

Every interruption gets its own question, even when the model repeats a tool call id
from an earlier conversation, as Kimi does with ids like `functions.refund:0`. Resolving
one paused run again asks nobody twice. If you restore a run from its saved state and
resolve it again, the person is asked again. Pass `runId` to reuse the answers that run
already got. Use an id that belongs to that one run, not to the chat or the customer. An
identical call that repeats its id later in that run gets the same answer.

Use `@openai/agents` 0.15.0 or later. Within one run, older versions reuse a yes when the
model repeats an id, even for other arguments. Newer versions do that only when a
sub-agent makes the identical call again.

## Approval boundaries

Set `policy: false` when a person must always approve. Bind the recipient to your authenticated customer's identity. The resolver passes complete tool arguments to the shared gate and refuses interruptions without a stable tool-call ID. Resolving one paused run again shares its reviews; changed customer or action arguments require a new one.

The resolver is a bounded request-time helper. For delayed answers, persist the framework's run state with the decision ID, customer and exact call arguments, verify the authoritative answer, then resume only that call. Your application owns the atomic resume claim and recovery from uncertain execution. A typed answer is not authorization. Finish old pending operations with their original SDK version before upgrading the approval-key scheme to server SDK 2.1.

## Runtime requirements

Version `0.4.0` requires server SDK 2.1 and Node.js 22 or later, matching the [OpenAI Agents supported runtimes](https://github.com/openai/openai-agents-js/tree/v0.13.0#supported-environments). The delayed SQLite recipe needs Node.js 22.13 or later. Validation used Node.js 24.3 and `@openai/agents@0.16.1`; the `>=0.13.0` peer range is not a claim that every version was tested.

## Durable approvals

Use the [saved RunState and SQLite reference](examples/DELAYED-REVIEWS.md). It saves native state before delivery, reconciles the authoritative answer, verifies the exact customer/call/arguments, and atomically claims the continuation. Duplicate workers return the saved output; crashed or uncertain execution requires recovery rather than replay.

Run `npm run test:restart` with Node.js 22.13 or later (tested on 24.3). The simulation starts fresh processes and checks delayed approval, denial, expiry, changed state, concurrent workers, subsequent interruptions and persistence failures. It contacts no live API. Examples also ship in the npm artifact.

Your existing job system performs reconciliation; an optional signed callback can wake it after durable receipt. The original agent graph and framework version must remain available to restore `RunState`. The reference covers one protected function-tool interruption per operation, not a general scheduler or deferred text-question runtime.

## Python

A Python port of the blocking tool ships in [`python/`](python) and on PyPI:

```bash
pip install pushary-openai-agents
```

See [python/README.md](python/README.md) for the Python API.

## API

- `connect(config, externalId)`: enroll an end-user's phone.
- `pusharyTool(config, { externalId })`: an OpenAI Agents function tool that blocks on a human.
- `pusharyNeedsApproval()`: a `needsApproval` predicate that routes every call to a human.
- `resolvePusharyInterruptions(config, { interruptions, state })`: ask about each interruption, then approve or reject it on the run state.
- `createDurableDecision(config, input)`: open a decision with a callbackUrl for the durable path.
- `resolveTimestampedPusharyCallback(raw, signature, secret)`: verify the `Pushary-Signature` header (`TIMESTAMPED_SIGNATURE_HEADER`) and parse a callback into `{ correlationId, answer, approved, ... }`. Refuses a body-only signature and a timestamp more than 300 seconds from now.
- `resolvePusharyCallback(raw, signature, secret)`: the same without replay protection, kept for existing routes.
- `createPusharyGate(config)`: the raw fail-closed gate, for anything the helpers above do not cover.
- `verifyTimestampedWebhookSignature(raw, signature, secret)`: the replay-protected signature check on its own, for a route that parses the body itself.
- `askExternalUser`, `describeAnswer`, `isAffirmative`, `deterministicKey`, `TIMESTAMPED_SIGNATURE_HEADER`, `SIGNATURE_HEADER`.

## Example

A runnable example is in [`examples/`](examples).

## Links

- [Human in the loop for the OpenAI Agents SDK](https://pushary.com/human-in-the-loop-openai-agents-sdk?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=readme): what your customer sees, with the full example.
- [OpenAI Agents SDK guide](https://pushary.com/docs/agents/build/openai-agents?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=readme) in the Pushary docs.
- [Partner plan](https://pushary.com/partners?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=readme), from $99 a month. All plans are on the [pricing page](https://pushary.com/pricing?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=readme).
- [Browser demo](https://pushary.com/try?utm_source=github&utm_medium=oss-adapter&utm_campaign=pushary-openai-agents&utm_content=readme) of one approval.
- Other adapters: [Vercel AI SDK](https://github.com/Pushary/pushary-ai-sdk), [LangGraph](https://github.com/Pushary/pushary-langgraph), [Claude Agent SDK](https://github.com/Pushary/pushary-claude-agent-sdk).

## License

MIT

## Operation identity

Independent blocking asks create separate decisions. For a retry of one operation, pass `idempotencyKey` to `askExternalUser`. `createDurableDecision` requires that key before it can send: derive it from your unique run ID, step and user, never question text alone.

## Check the saved approval path

Run `npm run build` then `node examples/saved-review.mjs`. The real OpenAI Agents runner pauses a protected tool, serializes its state, restores that state, and applies a simulated Pushary answer. Yes executes once; no and unanswered execute zero times. This uses no model API, phone, or payment provider and does not claim physical-device delivery or process-crash recovery.
