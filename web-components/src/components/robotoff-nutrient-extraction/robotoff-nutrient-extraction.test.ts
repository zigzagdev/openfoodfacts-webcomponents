import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { EventState, EventType } from "../../constants"
import type { BasicStateEventDetail } from "../../types"
import type { InsightAnnotationAnswer } from "../../types/robotoff"
import type { RobotoffNutrientExtraction } from "./robotoff-nutrient-extraction"
import "./robotoff-nutrient-extraction"

const { annotateNutrientsWithData, annotateNutrientWithoutData } = vi.hoisted(() => ({
  annotateNutrientsWithData: vi.fn(),
  annotateNutrientWithoutData: vi.fn(),
}))

vi.mock("../../signals/nutrient-extraction", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../signals/nutrient-extraction")>()),
  annotateNutrientsWithData,
  annotateNutrientWithoutData,
}))

const answers: [string, (el: RobotoffNutrientExtraction) => Promise<void>][] = [
  [
    "submit",
    (el) => el.onSubmit(new CustomEvent("submit", { detail: {} as InsightAnnotationAnswer })),
  ],
  ["refuse", (el) => el.onRefuse()],
  ["skip", (el) => el.onSkip()],
]

describe("robotoff-nutrient-extraction annotation", () => {
  let el: RobotoffNutrientExtraction
  let states: EventState[]

  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, "error").mockImplementation(() => {})
    annotateNutrientsWithData.mockReset()
    annotateNutrientWithoutData.mockReset()
    // Not connected, so the insights task does not run.
    el = document.createElement("robotoff-nutrient-extraction")
    // A single insight, so a successful answer finishes without loading another product.
    el.insightsIds = ["insight-1"]
    states = []
    el.addEventListener(EventType.NUTRIENT_STATE, (event) => {
      states.push((event as CustomEvent<BasicStateEventDetail>).detail.state)
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const answer = async (send: (el: RobotoffNutrientExtraction) => Promise<void>) => {
    const done = send(el)
    await vi.runAllTimersAsync()
    await done
  }

  it.each(answers)("stops loading and emits an error when %s fails", async (_name, send) => {
    annotateNutrientsWithData.mockRejectedValue(new Error("Network error"))
    annotateNutrientWithoutData.mockRejectedValue(new Error("Network error"))

    await answer(send)

    expect(el.loading).toBeUndefined()
    expect(states).toEqual([EventState.ERROR])
    expect(el.currentInsightIndex).toBe(0)
  })

  it.each(answers)("moves on when %s succeeds", async (_name, send) => {
    annotateNutrientsWithData.mockResolvedValue(undefined)
    annotateNutrientWithoutData.mockResolvedValue(undefined)

    await answer(send)

    expect(el.loading).toBeUndefined()
    expect(states).toEqual([EventState.ANNOTATED, EventState.FINISHED])
  })
})
