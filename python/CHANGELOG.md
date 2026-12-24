# Changelog

## 0.6.2

Security: an earlier yes can no longer approve a new tool call that arrives with the same id. Some models repeat tool call ids. Kimi names a call `functions.refund:0` or `refund:0`, so a second conversation can bring back the same id for the same action. Pushary then returned the stored answer: nobody was asked, and after a yes the tool ran. If your agent uses such a model, upgrade now.

- Affected: `resolve_pushary_interruptions` without a `run_id`, from 0.2.0 to 0.6.1. The person, the tool and the arguments had to match. Before 0.4.0 the arguments did not have to. A stored answer lasts as long as the decision is kept on Partner Launch, Growth and Scale, and 24 hours on other plans.
- Also affected, with any model: hosted MCP approvals from 0.2.0 to 0.3.0. One answer covered every later call of that tool for the same person, whatever the arguments. Since 0.4.0 the adapter refuses these approvals with an error.
- Not affected otherwise: agents that only use OpenAI, Anthropic or Google models. Those give every call a unique id.
- Every interruption now gets its own question unless you pass a `run_id`. Resolving one paused run twice still asks once.
- If you restore a run from its saved state and resolve it again, the person is now asked again. Pass `run_id` to reuse the answers that run already got. Use an id that belongs to that one run, not to the chat or the customer.
- The run state now gets the decisions after the last question is answered, refusals last. `openai-agents` 0.18 and 0.19 keep one decision for calls that share an id, so a no to one of them now stops them all.
- Use `openai-agents` 0.20 or later. Within one run, 0.18 and 0.19 reuse a yes when the model repeats an id, even for other arguments.

## 0.6.1

README: if your customer misses the push, Pushary can call them and take a spoken yes or no, with the call minutes each Partner tier includes. The package description says so too. No code changes.

## 0.6.0

``fallback`` option: also ask a backup person (one end user or a team role or member) if the end user has not answered after ``afterSeconds``. Whoever answers first decides. Off unless set; a rule's fallback still applies without it. Requires pushary 2.17.0.

## 0.5.1

Callbacks are verified once. `resolve_timestamped_pushary_callback` now comes from `pushary.adapters` instead of a copy here, and it parses the body after the `Pushary-Signature` check instead of checking the signature a second time, so a callback signed close to the 300 second limit is no longer refused. `raw_body` is typed `Union[str, bytes]`. Same name, same result. Requires `pushary` 2.10.

## 0.5.0

Callbacks can be verified with replay protection. `resolve_timestamped_pushary_callback(raw_body, signature, secret)` reads the `Pushary-Signature` header (`TIMESTAMPED_SIGNATURE_HEADER`) and refuses a body-only signature or a timestamp more than 300 seconds from now, so a captured callback cannot be replayed. `resolve_pushary_callback` is unchanged: switch your callback route to the new function and header. Requires `pushary` 2.8.

## 0.4.3

README: what you get after you sign in, plans, and links to the integration's pages. No code changes.

## 0.4.2

A denied tool call now reaches the model. The approval loop in the README example broke out before resuming the run, so a rejection was recorded on the run state but the model never saw the reason, and any call approved in the same batch never ran. The example now resumes once and then stops if anything was denied. No behavior changes.

## 0.4.1

The README and the package description now lead with what the package does: your agent asks, your user taps Approve or Deny on their phone. No code changes.

## 0.4.0

**Customer reviews for Python OpenAI Agents.**

Ask customers in the native Pushary app and resolve enforced approval interruptions against the authenticated customer and complete tool arguments. Exact retries reuse reviews; changed actions need new ones.

This Python resolver is a bounded request-time helper. Applications own saved run state and delayed resumption; the TypeScript SQLite recipe is not a Python durable runtime.

Requires the shared Pushary SDK 2.1. Finish existing pending operations on their original SDK version before upgrading. The adapter is MIT-licensed; real phone delivery uses the hosted Partner service.

[Run or adapt the example](https://github.com/Pushary/pushary-openai-agents/blob/main/python/README.md).
