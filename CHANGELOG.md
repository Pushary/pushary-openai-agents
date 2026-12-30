# Changelog

## 0.6.3

TypeScript projects that compile to CommonJS now get this package's CommonJS types. Before, `tsc` with `moduleResolution` `node16` or `nodenext` stopped with error TS1479. Use it with `@pushary/server` 2.30.2 or later. No code changes.

## 0.6.2

Security: an earlier yes can no longer approve a new tool call that arrives with the same id. Some models repeat tool call ids. Kimi names a call `functions.refund:0` or `refund:0`, so a second conversation can bring back the same id for the same action. Pushary then returned the stored answer: nobody was asked, and after a yes the tool ran. If your agent uses such a model, upgrade now.

- Affected: `resolvePusharyInterruptions` without a `runId`, from 0.2.0 to 0.6.1. The person, the tool and the arguments had to match. Before 0.4.0 the arguments did not have to. A stored answer lasts as long as the decision is kept on Partner Launch, Growth and Scale, and 24 hours on other plans.
- Also affected, with any model: hosted MCP approvals from 0.2.0 to 0.3.0. One answer covered every later call of that tool for the same person, whatever the arguments. Since 0.4.0 the adapter refuses these approvals with an error.
- Not affected otherwise: agents that only use OpenAI, Anthropic or Google models. Those give every call a unique id.
- Every interruption now gets its own question unless you pass a `runId`. Resolving one paused run twice still asks once.
- If you restore a run from its saved state and resolve it again, the person is now asked again. Pass `runId` to reuse the answers that run already got. Use an id that belongs to that one run, not to the chat or the customer.
- The run state now gets the decisions after the last question is answered. When one sub-agent makes the same call twice at once, the SDK keeps one decision for both, so a no to either call stops both.
- Use `@openai/agents` 0.15.0 or later. Within one run, older versions reuse a yes when the model repeats an id, even for other arguments. Newer versions do that only when a sub-agent makes the identical call again.

## 0.6.1

README: if your customer misses the push, Pushary can call them and take a spoken yes or no, with the call minutes each Partner tier includes. The package description says so too. No code changes.

## 0.6.0

`fallback` option: also ask a backup person (one end user or a team role or member) if the end user has not answered after `afterSeconds`. Whoever answers first decides. Off unless set; a rule's fallback still applies without it. Requires @pushary/server 2.19.0.

## 0.5.1

Callbacks are verified once. `resolveTimestampedPusharyCallback` now comes from `@pushary/server/adapters` instead of a copy here, and it parses the body after the `Pushary-Signature` check instead of checking the signature a second time, so a callback signed close to the 300 second limit is no longer refused. Same name, same result. Requires `@pushary/server` 2.12.

## 0.5.0

Callbacks can be verified with replay protection. `resolveTimestampedPusharyCallback(rawBody, signature, secret)` reads the `Pushary-Signature` header (`TIMESTAMPED_SIGNATURE_HEADER`) and refuses a body-only signature or a timestamp more than 300 seconds from now, so a captured callback cannot be replayed. `verifyTimestampedWebhookSignature` and `TIMESTAMPED_SIGNATURE_HEADER` are re-exported. `resolvePusharyCallback` is unchanged: switch your callback route to the new function and header. Requires `@pushary/server` 2.10.

## 0.4.6

The delayed review example refuses to save a review when the agent was stopped in Pushary. No change to the package code.

## 0.4.5

README: what you get after you sign in, plans, and links to the integration's pages. No code changes.

## 0.4.4

A denied tool call now reaches the model. The approval loop in the README example broke out before resuming the run, so a rejection was recorded on the run state but the model never saw the reason, and any call approved in the same batch never ran. The example now resumes once and then stops if anything was denied. No behavior changes.

## 0.4.3

Ship the checked hosted Agents API review example and its test in the npm artifact. Saved, streaming and Responses review examples include the current restart, recovery, identity binding and replay checks. The checks use local service simulations; no live phone delivery or money movement is claimed.

## 0.4.2

The README and the package description now lead with what the package does: your agent asks, your user taps Approve or Deny on their phone. No code changes.

## 0.4.1

Ship the streaming Agents SDK and Responses API MCP review examples in the npm artifact, with the [phone approval tutorial](https://github.com/Pushary/pushary-openai-agents/blob/main/examples/PHONE-APPROVALS.md). The checks use real SDKs with simulated services; no adapter API changes.

## 0.4.0

**Customer reviews for OpenAI Agents.**

Keep optional questions separate from enforced tool approval interruptions. Bind each review to the authenticated customer and complete proposed action.

The TypeScript saved-state recipe uses native RunState, application-owned SQLite and execution receipts to demonstrate delayed answers and duplicate-worker handling. A timed-out request-time helper does not resume itself later.

Requires the shared Pushary SDK 2.1. Finish existing pending operations on their original SDK version before upgrading. The adapter is MIT-licensed; real phone delivery uses the hosted Partner service.

[Run or adapt the example](https://github.com/Pushary/pushary-openai-agents/blob/main/examples/DELAYED-REVIEWS.md).
