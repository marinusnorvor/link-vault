import { describe, expect, it, vi } from "vitest"
import { lookupDoi } from "./crossref"

const work = {
  message: {
    type: "journal-article",
    title: ["Trust calibration in <i>AI-assisted</i> writing tools"],
    author: [{ given: "Ngozi A.", family: "Okafor" }, { given: "Erik", family: "Lindqvist" }, { name: "The Writing Lab" }],
    issued: { "date-parts": [[2024, 3, 7]] },
    "container-title": ["Journal of Human-Computer Studies"],
    publisher: "Elsevier BV",
  },
}

const respond = (body: unknown, status = 200) => vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }))

describe("lookupDoi", () => {
  it("maps a Crossref work to citation fields", async () => {
    const fetchImpl = respond(work)
    const result = await lookupDoi("https://doi.org/10.1016/j.ijhcs.2024.103201", fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({
      title: "Trust calibration in AI-assisted writing tools",
      authors: ["Okafor, Ngozi A.", "Lindqvist, Erik", "The Writing Lab"],
      publishedOn: "2024-03-07",
      publisher: "Journal of Human-Computer Studies",
      type: "paper",
    })
    expect(fetchImpl).toHaveBeenCalledWith("https://api.crossref.org/works/10.1016/j.ijhcs.2024.103201", expect.objectContaining({ redirect: "error" }))
  })

  it("recognises books and partial dates", async () => {
    const result = await lookupDoi("10.5555/book.1", respond({ message: { type: "book", title: ["A Book"], issued: { "date-parts": [[2019]] }, publisher: "Northfield Press" } }) as unknown as typeof fetch)
    expect(result).toMatchObject({ type: "book", publishedOn: "2019", publisher: "Northfield Press", authors: [] })
  })

  it("returns null for invalid DOIs without calling Crossref", async () => {
    const fetchImpl = respond(work)
    expect(await lookupDoi("not-a-doi", fetchImpl as unknown as typeof fetch)).toBeNull()
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it("is non-fatal on errors, bad JSON and network failures", async () => {
    expect(await lookupDoi("10.1000/x", respond({}, 404) as unknown as typeof fetch)).toBeNull()
    expect(await lookupDoi("10.1000/x", respond("{not json") as unknown as typeof fetch)).toBeNull()
    expect(await lookupDoi("10.1000/x", vi.fn(async () => { throw new Error("offline") }) as unknown as typeof fetch)).toBeNull()
  })
})
