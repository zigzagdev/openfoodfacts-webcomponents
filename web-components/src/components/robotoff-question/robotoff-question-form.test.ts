import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { type Question } from "../../types/robotoff"
import { EventType } from "../../constants"
import type { RobotoffQuestionForm } from "./robotoff-question-form"
import "./robotoff-question-form"

const { answerQuestion } = vi.hoisted(() => ({ answerQuestion: vi.fn() }))

vi.mock("../../signals/questions", () => ({ answerQuestion }))

const question = {
  insight_id: "insight-1",
  question: "Does the product contain gluten?",
  value: "gluten",
  source_image_url: "",
} as Question

const getButtons = (el: RobotoffQuestionForm) =>
  [...el.shadowRoot!.querySelectorAll("loading-button")].map(
    (loadingButton) => loadingButton.shadowRoot!.querySelector("button") as HTMLButtonElement
  )

describe("robotoff-question-form when the answer fails", () => {
  let el: RobotoffQuestionForm
  let submitted: number

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.spyOn(console, "error").mockImplementation(() => {})
    answerQuestion.mockReset()
    el = document.createElement("robotoff-question-form")
    el.question = question
    submitted = 0
    el.addEventListener(EventType.SUBMIT, () => submitted++)
    document.body.appendChild(el)
    await el.updateComplete
  })

  afterEach(() => {
    el.remove()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const clickYes = async () => {
    answerQuestion.mockRejectedValue(new Error("Network error"))
    getButtons(el)[0].click()
    await vi.runAllTimersAsync()
    await el.updateComplete
  }

  it("stops loading and enables the buttons again", async () => {
    await clickYes()

    expect(el.loading).toBeUndefined()
    expect(getButtons(el).map((button) => button.disabled)).toEqual([false, false, false])
  })

  it("does not move to the next question", async () => {
    await clickYes()

    expect(submitted).toBe(0)
  })

  it("lets the user answer again", async () => {
    await clickYes()
    answerQuestion.mockResolvedValue(undefined)

    getButtons(el)[0].click()
    await vi.runAllTimersAsync()

    expect(answerQuestion).toHaveBeenCalledTimes(2)
    expect(submitted).toBe(1)
  })
})
