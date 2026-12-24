import { Agent, Runner, RunState, Usage, tool, type Model, type ModelResponse } from '@openai/agents'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { pusharyNeedsApproval, resolvePusharyInterruptions } from './approval'

type Answer = 'yes' | 'no'

interface Phone {
  answer: Answer
  asked: number
  unreachableFor: string | null
}

const CONFIG = { apiKey: 'pk_x.sk_y', externalId: 'user_1', timeoutMs: 0 }

const REQUIRES_HUMAN = {
  verdict: 'requires_human',
  policy: null,
  reason: 'No policy rule names this action, so a person decides.',
  authorizationId: null,
}

const connectPhone = (...firstAnswers: Answer[]): Phone => {
  const phone: Phone = { answer: 'yes', asked: 0, unreachableFor: null }
  const storedAnswers = new Map<string, Answer>()
  const answerFor = (idempotencyKey: string): Answer => {
    const stored = storedAnswers.get(idempotencyKey)
    if (stored) return stored
    phone.asked += 1
    const answer = firstAnswers.shift() ?? phone.answer
    storedAnswers.set(idempotencyKey, answer)
    return answer
  }
  vi.stubGlobal('fetch', async (url: unknown, init: { readonly body: string }) => {
    if (String(url).endsWith('/authorize')) return Response.json(REQUIRES_HUMAN)
    const { question, idempotencyKey } = JSON.parse(init.body)
    if (phone.unreachableFor && question.includes(phone.unreachableFor)) throw new TypeError('fetch failed')
    return Response.json({
      decisionId: 'd1',
      status: 'answered',
      answered: true,
      type: 'confirm',
      value: answerFor(idempotencyKey),
    })
  })
  return phone
}

type Turn = ModelResponse['output']

const callTool = (name: string, callNumber: number, input: object): Turn[number] => ({
  type: 'function_call',
  callId: `functions.${name}:${callNumber}`,
  name,
  arguments: JSON.stringify(input),
})

const refundTurn = (...orderIds: readonly string[]): Turn =>
  orderIds.map((orderId, callNumber) => callTool('refund', callNumber, { orderId }))

const FINAL_TURN: Turn = [
  { type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'Done.' }] },
]

const modelPlaying = (turns: Turn[]): Model => ({
  getResponse: async () => ({ usage: new Usage(), output: turns.shift() ?? FINAL_TURN }),
  getStreamedResponse: () => {
    throw new Error('This conversation does not stream.')
  },
})

const refundAgent = (refunded: string[], turns: Turn[] = [refundTurn('order_1')]) =>
  new Agent({
    name: 'Support',
    model: modelPlaying(turns),
    tools: [
      tool({
        name: 'refund',
        description: 'Refund an order.',
        parameters: z.object({ orderId: z.string() }),
        needsApproval: pusharyNeedsApproval(),
        execute: async ({ orderId }) => {
          refunded.push(orderId)
          return 'refunded'
        },
      }),
    ],
  })

const runner = new Runner({ tracingDisabled: true })

const runAskingAPerson = async (agent: Agent, runId?: string): Promise<void> => {
  let result = await runner.run(agent, 'Refund order_1.')
  while (result.interruptions.length) {
    await resolvePusharyInterruptions({ ...CONFIG, runId }, result)
    result = await runner.run(agent, result.state)
  }
}

const refundTwiceAtOnceInOneSubAgent = async (runId?: string): Promise<readonly string[]> => {
  const refunded: string[] = []
  const billing = refundAgent(refunded, [refundTurn('order_1'), refundTurn('order_1')])
  const handOverTwice = [0, 1].map((callNumber) => callTool('ask_billing', callNumber, { input: 'Refund order_1.' }))
  const frontDesk = new Agent({
    name: 'Front desk',
    model: modelPlaying([handOverTwice]),
    tools: [billing.asTool({ toolName: 'ask_billing', toolDescription: 'Handles a refund.' })],
  })
  await runAskingAPerson(frontDesk, runId)
  return refunded
}

const refundConversation = async (runId?: string): Promise<readonly string[]> => {
  const refunded: string[] = []
  const agent = refundAgent(refunded)
  const paused = await runner.run(agent, 'Refund order_1.')
  await resolvePusharyInterruptions({ ...CONFIG, runId }, { interruptions: paused.interruptions, state: paused.state })
  await runner.run(agent, paused.state)
  return refunded
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resolvePusharyInterruptions when a model repeats its tool call ids', () => {
  it('does not run the tool in a second conversation where the person says no', async () => {
    const phone = connectPhone()
    expect(await refundConversation()).toEqual(['order_1'])
    phone.answer = 'no'
    expect(await refundConversation()).toEqual([])
    expect(phone.asked).toBe(2)
  })

  it('treats a blank run id as no run id', async () => {
    const phone = connectPhone()
    await refundConversation(' ')
    phone.answer = 'no'
    expect(await refundConversation(' ')).toEqual([])
    expect(phone.asked).toBe(2)
  })

  it('reuses the answer when the same run id is replayed', async () => {
    const phone = connectPhone()
    await refundConversation('run_1')
    phone.answer = 'no'
    expect(await refundConversation('run_1')).toEqual(['order_1'])
    expect(phone.asked).toBe(1)
  })

  it('accepts a run id that is a number', async () => {
    const phone = connectPhone()
    const numericRunId = JSON.parse('42')
    await refundConversation(numericRunId)
    phone.answer = 'no'
    expect(await refundConversation(numericRunId)).toEqual(['order_1'])
    expect(phone.asked).toBe(1)
  })

  it('tells two runs apart whose ids are objects', async () => {
    const phone = connectPhone()
    await refundConversation(JSON.parse('{"chat":1}'))
    phone.answer = 'no'
    expect(await refundConversation(JSON.parse('{"chat":2}'))).toEqual([])
    expect(phone.asked).toBe(2)
  })

  it('asks once when one paused run is resolved twice', async () => {
    const phone = connectPhone()
    const paused = await runner.run(refundAgent([]), 'Refund order_1.')
    await resolvePusharyInterruptions(CONFIG, paused)
    await resolvePusharyInterruptions(CONFIG, paused)
    expect(phone.asked).toBe(1)
  })

  it('asks about each order once when the connection drops between two questions', async () => {
    const phone = connectPhone()
    const refunded: string[] = []
    const agent = refundAgent(refunded, [refundTurn('order_1', 'order_2')])
    const paused = await runner.run(agent, 'Refund order_1 and order_2.')
    phone.unreachableFor = 'order_2'
    await expect(resolvePusharyInterruptions(CONFIG, paused)).rejects.toThrow('fetch failed')
    phone.unreachableFor = null
    await resolvePusharyInterruptions(CONFIG, paused)
    await runner.run(agent, paused.state)
    expect(refunded).toEqual(['order_1', 'order_2'])
    expect(phone.asked).toBe(2)
  })

  it('asks again when a second sub-agent repeats the call of the first', async () => {
    const phone = connectPhone('yes', 'no')
    const refunded: string[] = []
    const [first, second] = ['ask_billing', 'ask_support'].map((toolName) =>
      refundAgent(refunded).asTool({ toolName, toolDescription: 'Handles a refund.' }),
    )
    const handOver = (toolName: string): Turn => [callTool(toolName, 0, { input: 'Refund order_1.' })]
    await runAskingAPerson(
      new Agent({
        name: 'Front desk',
        model: modelPlaying([handOver('ask_billing'), handOver('ask_support')]),
        tools: [first, second],
      }),
    )
    expect(refunded).toEqual(['order_1'])
    expect(phone.asked).toBe(2)
  })

  it('runs the approved call beside a refused one with another id', async () => {
    connectPhone('no', 'yes')
    const refunded: string[] = []
    await runAskingAPerson(refundAgent(refunded, [refundTurn('order_1', 'order_2')]))
    expect(refunded).toEqual(['order_2'])
  })

  it('runs the approved call beside a refused one that another sub-agent makes under the same id', async () => {
    connectPhone('no', 'yes')
    const refunded: string[] = []
    const refundBySubAgent = { ask_billing: 'order_1', ask_support: 'order_2' }
    const handOverToBoth = Object.keys(refundBySubAgent).map((toolName, callNumber) =>
      callTool(toolName, callNumber, { input: 'Refund the order.' }),
    )
    await runAskingAPerson(
      new Agent({
        name: 'Front desk',
        model: modelPlaying([handOverToBoth]),
        tools: Object.entries(refundBySubAgent).map(([toolName, orderId]) =>
          refundAgent(refunded, [refundTurn(orderId)]).asTool({ toolName, toolDescription: 'Handles a refund.' }),
        ),
      }),
    )
    expect(refunded).toEqual(['order_2'])
  })

  it.each<[Answer, Answer, readonly string[]]>([
    ['yes', 'yes', ['order_1', 'order_1']],
    ['yes', 'no', []],
    ['no', 'yes', []],
  ])('asks twice when one sub-agent makes a call twice at once, answered %s and %s', async (one, other, ran) => {
    const phone = connectPhone(one, other)
    expect(await refundTwiceAtOnceInOneSubAgent()).toEqual(ran)
    expect(phone.asked).toBe(2)
  })

  it('asks twice about two calls made at once when a run id is given', async () => {
    const phone = connectPhone('yes', 'no')
    expect(await refundTwiceAtOnceInOneSubAgent('run_1')).toEqual([])
    expect(phone.asked).toBe(2)
  })

  it('needs a run id to reuse an answer after the run state was saved and restored', async () => {
    const phone = connectPhone()
    const agent = refundAgent([])
    const saved = (await runner.run(agent, 'Refund order_1.')).state.toString()
    const resolveRestored = async (runId?: string) => {
      const state = await RunState.fromString(agent, saved)
      await resolvePusharyInterruptions({ ...CONFIG, runId }, { interruptions: state.getInterruptions(), state })
    }
    await resolveRestored('run_1')
    await resolveRestored('run_1')
    expect(phone.asked).toBe(1)
    await resolveRestored()
    await resolveRestored()
    expect(phone.asked).toBe(3)
  })
})
