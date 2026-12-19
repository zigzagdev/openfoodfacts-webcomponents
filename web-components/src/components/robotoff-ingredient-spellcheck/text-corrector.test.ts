import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { AnnotationAnswer } from "../../types/robotoff"
import { EventType } from "../../constants"
import type { TextCorrector } from "./text-corrector"
import "./text-corrector"

describe("text-corrector keyboard shortcuts", () => {
  let el: TextCorrector
  let onSave: ReturnType<typeof vi.fn>

  const press = async (key: string, modifiers: KeyboardEventInit = {}) => {
    const form = el.shadowRoot!.querySelector("form")!
    form.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, composed: true, ...modifiers })
    )
    await el.updateComplete
  }

  beforeEach(async () => {
    el = document.createElement("text-corrector")
    // original and correction are read from the attributes to compute the suggestions.
    el.setAttribute("original", "sugar, wheat flor")
    el.setAttribute("correction", "sugar, wheat flour")
    el.setAttribute("enable-keyboard-mode", "")
    onSave = vi.fn()
    el.addEventListener(EventType.SAVE, (event) => onSave((event as CustomEvent).detail))
    document.body.appendChild(el)
    await el.updateComplete
  })

  afterEach(() => {
    el.remove()
  })

  it("answers the current suggestion with F and saves with S", async () => {
    await press("f")
    expect(el.filteredNotAnsweredChanges).toHaveLength(0)

    await press("s")
    expect(onSave).toHaveBeenCalledWith({ annotation: AnnotationAnswer.ACCEPT })
  })

  it("skips with K", async () => {
    await press("k")

    expect(onSave).toHaveBeenCalledWith({ annotation: AnnotationAnswer.SKIP })
  })

  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Cmd", { metaKey: true }],
    ["Alt", { altKey: true }],
  ])("ignores %s+F, so the browser search does not answer a suggestion", async (_, modifiers) => {
    await press("f", modifiers)

    expect(el.filteredNotAnsweredChanges).toHaveLength(1)
  })

  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Cmd", { metaKey: true }],
  ])("ignores %s with S or K, so nothing is sent", async (_, modifiers) => {
    await press("f")
    await press("s", modifiers)
    await press("k", modifiers)

    expect(onSave).not.toHaveBeenCalled()
  })

  it.each([
    ["accept", AnnotationAnswer.ACCEPT],
    ["refuse", AnnotationAnswer.REFUSE],
    ["skip", AnnotationAnswer.SKIP],
  ])("does not send a second answer while a %s is being sent", async (_, answer) => {
    await press("f")
    el.loading = answer
    await el.updateComplete

    await press("s")
    await press("k")

    expect(onSave).not.toHaveBeenCalled()
  })

  it("accepts shortcuts again once loading ends", async () => {
    el.setAttribute("loading", String(AnnotationAnswer.REFUSE))
    await el.updateComplete
    // The parent removes the attribute when loading ends, which sets loading to null.
    el.removeAttribute("loading")
    await el.updateComplete

    await press("k")

    expect(onSave).toHaveBeenCalledWith({ annotation: AnnotationAnswer.SKIP })
  })
})
