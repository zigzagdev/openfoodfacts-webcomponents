import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { EventState, EventType } from "../../constants"
import { AnnotationAnswer } from "../../types/robotoff"
import type { RobotoffIngredientsStateEventDetail } from "../../types/ingredient-spellcheck"
import type { RobotoffIngredientDetection } from "./robotoff-ingredient-detection"
import "./robotoff-ingredient-detection"

const { annotateIngredientDetection } = vi.hoisted(() => ({
  annotateIngredientDetection: vi.fn(),
}))

vi.mock("../../api/robotoff", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../api/robotoff")>()
  return { default: { ...original.default, annotateIngredientDetection } }
})

const submitEvent = new CustomEvent("submit", {
  detail: { insightId: "insight-1", value: AnnotationAnswer.ACCEPT, data: undefined },
})

describe("robotoff-ingredient-detection annotation", () => {
  let el: RobotoffIngredientDetection
  let states: EventState[]
  let details: RobotoffIngredientsStateEventDetail[]

  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, "error").mockImplementation(() => {})
    annotateIngredientDetection.mockReset()
    // Not connected, so the insights task does not run.
    el = document.createElement("robotoff-ingredient-detection")
    el.insightIds = ["insight-1", "insight-2"]
    details = []
    el.addEventListener(EventType.INGREDIENT_DETECTION_STATE, (event) => {
      details.push((event as CustomEvent<RobotoffIngredientsStateEventDetail>).detail)
    })
    states = []
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const submit = async () => {
    const done = el.onFormSubmit(submitEvent)
    await vi.runAllTimersAsync()
    await done
    states = details.map((detail) => detail.state)
  }

  it("stops loading and emits an error when the annotation fails", async () => {
    annotateIngredientDetection.mockRejectedValue(new Error("Network error"))

    await submit()

    expect(el.loading).toBeUndefined()
    expect(states).toEqual([EventState.ERROR])
    expect(details[0]).toMatchObject({ insightId: "insight-1" })
  })

  it("stays on the current insight when the annotation fails", async () => {
    annotateIngredientDetection.mockRejectedValue(new Error("Network error"))

    await submit()

    expect(el.index).toBe(0)
  })

  it("moves to the next insight when the annotation succeeds", async () => {
    annotateIngredientDetection.mockResolvedValue(undefined)

    await submit()

    expect(el.loading).toBeUndefined()
    expect(states).toEqual([EventState.ANNOTATED])
    expect(el.index).toBe(1)
  })
})
