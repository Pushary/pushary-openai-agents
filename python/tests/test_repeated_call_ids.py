import asyncio
import importlib.util
import json
import unittest

import pushary_openai_agents as poa

from test_approval import (
    ANSWERED_NO,
    ANSWERED_YES,
    FakeClient,
    FakeInterruption,
    FakeRawItem,
    FakeResult,
    WithFakeClient,
)

REPEATED_CALL_ID = "functions.refund:0"


class RememberingDecisions:
    def __init__(self):
        self.first_answers = []
        self.answer = ANSWERED_YES
        self.stored = {}

    def ask(self, question, **kwargs):
        key = kwargs["idempotency_key"]
        if key not in self.stored:
            self.stored[key] = self.first_answers.pop(0) if self.first_answers else self.answer
        return self.stored[key]

    @property
    def times_asked(self):
        return len(self.stored)


class RunStateWithOneDecisionPerCallId:
    def __init__(self):
        self.approved_by_call_id = {}

    def approve(self, interruption):
        self.approved_by_call_id[interruption.raw_item.call_id] = True

    def reject(self, interruption, *, rejection_message):
        self.approved_by_call_id[interruption.raw_item.call_id] = False


def refund_interruption():
    return FakeInterruption(FakeRawItem(call_id=REPEATED_CALL_ID, name="refund", arguments='{"order_id":"1"}'))


def resolve(result, **options):
    return poa.resolve_pushary_interruptions(result, external_id="user_1", **options)


class PhoneTestCase(unittest.TestCase):
    def setUp(self):
        self.phone = RememberingDecisions()
        client = WithFakeClient(FakeClient(self.phone))
        client.__enter__()
        self.addCleanup(client.__exit__)


class RepeatedCallIdTests(PhoneTestCase):
    def test_a_no_in_a_second_conversation_rejects_the_call(self):
        self.assertTrue(resolve(FakeResult([refund_interruption()])).all_approved)
        self.phone.answer = ANSWERED_NO
        second = FakeResult([refund_interruption()])
        self.assertFalse(resolve(second).all_approved)
        self.assertEqual(second.state.approved, [])
        self.assertEqual(self.phone.times_asked, 2)

    def test_a_blank_run_id_counts_as_none(self):
        resolve(FakeResult([refund_interruption()]), run_id=" ")
        self.phone.answer = ANSWERED_NO
        self.assertFalse(resolve(FakeResult([refund_interruption()]), run_id=" ").all_approved)

    def test_a_run_id_can_be_a_number(self):
        resolve(FakeResult([refund_interruption()]), run_id=42)
        self.phone.answer = ANSWERED_NO
        self.assertTrue(resolve(FakeResult([refund_interruption()]), run_id=42).all_approved)
        self.assertEqual(self.phone.times_asked, 1)

    def test_a_run_id_the_app_forgot_to_await_approves_nothing(self):
        async def run_id_of_chat():
            return "run_1"

        forgotten = run_id_of_chat()
        self.addCleanup(forgotten.close)
        result = FakeResult([refund_interruption()])
        with self.assertRaises(ValueError):
            resolve(result, run_id=forgotten)
        self.assertEqual(result.state.approved, [])

    def test_resolving_one_result_twice_asks_once(self):
        result = FakeResult([refund_interruption()])
        resolve(result)
        resolve(result)
        self.assertEqual(self.phone.times_asked, 1)

    def test_two_waiting_calls_that_share_an_id_are_two_questions(self):
        for run_id in ("", "run_1"):
            with self.subTest(run_id=run_id):
                self.phone.stored.clear()
                result = FakeResult([refund_interruption(), refund_interruption()])
                resolve(result, run_id=run_id)
                resolve(result, run_id=run_id)
                self.assertEqual(self.phone.times_asked, 2)

    def test_a_no_stands_when_the_sdk_keeps_one_decision_for_two_calls(self):
        self.phone.first_answers = [ANSWERED_NO, ANSWERED_YES]
        state = RunStateWithOneDecisionPerCallId()
        resolve(FakeResult([refund_interruption(), refund_interruption()]), state=state)
        self.assertEqual(state.approved_by_call_id, {REPEATED_CALL_ID: False})

    def test_an_interruption_that_cannot_be_tracked_is_asked_about_each_time(self):
        class ComparedByValue(FakeInterruption):
            def __eq__(self, other):
                return isinstance(other, ComparedByValue)

        result = FakeResult([ComparedByValue(refund_interruption().raw_item)])
        self.assertTrue(resolve(result).all_approved)
        self.phone.answer = ANSWERED_NO
        self.assertFalse(resolve(result).all_approved)


@unittest.skipUnless(importlib.util.find_spec("agents"), "openai-agents is not installed")
class RepeatedCallIdInRealRunsTests(PhoneTestCase):
    def setUp(self):
        super().setUp()
        self.refunded = []

    def call(self, name, number, **arguments):
        from openai.types.responses import ResponseFunctionToolCall

        return ResponseFunctionToolCall(
            type="function_call", call_id=f"functions.{name}:{number}", name=name, arguments=json.dumps(arguments),
        )

    def agent_playing(self, name, turns, tools):
        from agents import Agent, Model, ModelResponse, Usage
        from openai.types.responses import ResponseOutputMessage, ResponseOutputText

        final_turn = [
            ResponseOutputMessage(
                id="msg_1", type="message", role="assistant", status="completed",
                content=[ResponseOutputText(type="output_text", text="Finished.", annotations=[])],
            ),
        ]

        class ScriptedModel(Model):
            async def get_response(self, *args, **kwargs):
                return ModelResponse(output=turns.pop(0) if turns else final_turn, usage=Usage(), response_id=None)

            def stream_response(self, *args, **kwargs):
                raise NotImplementedError

        return Agent(name=name, model=ScriptedModel(), tools=tools)

    def refund_agent(self, order_id):
        from agents import function_tool

        @function_tool(needs_approval=poa.pushary_needs_approval())
        def refund(order_id: str) -> str:
            self.refunded.append(order_id)
            return "refunded"

        return self.agent_playing("Support", [[self.call("refund", 0, order_id=order_id)]], [refund])

    def converse(self, agent):
        from agents import RunConfig, Runner

        async def run_until_finished():
            untraced = RunConfig(tracing_disabled=True)
            result = await Runner.run(agent, "Refund the order", run_config=untraced)
            while result.interruptions:
                result = await Runner.run(agent, resolve(result).state, run_config=untraced)

        asyncio.run(run_until_finished())

    def test_a_no_in_a_second_conversation_rejects_the_call(self):
        self.converse(self.refund_agent("order_1"))
        self.phone.answer = ANSWERED_NO
        self.converse(self.refund_agent("order_1"))
        self.assertEqual(self.refunded, ["order_1"])
        self.assertEqual(self.phone.times_asked, 2)

    def test_a_refused_call_does_not_run_beside_an_approved_one_that_shares_its_id(self):
        self.phone.first_answers = [ANSWERED_NO, ANSWERED_YES]
        sub_agents = {"ask_billing": self.refund_agent("order_1"), "ask_support": self.refund_agent("order_2")}
        both_at_once = [self.call(name, number, input="Refund it") for number, name in enumerate(sub_agents)]
        tools = [
            agent.as_tool(tool_name=name, tool_description="Handles a refund.") for name, agent in sub_agents.items()
        ]
        self.converse(self.agent_playing("Front desk", [both_at_once], tools))
        self.assertNotIn("order_1", self.refunded)
        self.assertEqual(self.phone.times_asked, 2)
