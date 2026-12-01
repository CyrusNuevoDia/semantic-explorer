import { describe, expect, test } from "bun:test"

import { createInProcessLock } from "@open-semantic-zoom/chatgpt/platform"
import type { CompactParagraph, Movement } from "@open-semantic-zoom/outline/movement"

import { createMemoryArea } from "../storage/memory-area"
import { createPageCache, pageStorageKey, pageURL, touchRecent } from "./page-cache"
import type { PageKey } from "./page-cache"

const KEY: PageKey = {
  accountId: "one",
  fingerprint: "a-123",
  model: "model-a",
  promptVersion: "v1",
  url: "https://example.com/essay",
}

const MOVEMENTS: Movement[] = [
  { gist: "It begins.", heading: "One", id: 1, range: { end: 4, start: 1 } },
  { gist: "It ends.", heading: "Two", id: 2, range: { end: 9, start: 5 } },
]

const page = (name: string): PageKey => ({ ...KEY, url: `https://example.com/${name}` })

const PARAGRAPHS: CompactParagraph[] = [{ range: { end: 2, start: 1 }, text: "Retold." }]

describe("pageStorageKey", () => {
  test("differs when the URL, the content, the model or the prompts differ", () => {
    const keys = new Set([
      pageStorageKey(KEY),
      pageStorageKey({ ...KEY, accountId: "two" }),
      pageStorageKey({ ...KEY, url: "https://example.com/other" }),
      pageStorageKey({ ...KEY, fingerprint: "b-456" }),
      pageStorageKey({ ...KEY, model: "model-b" }),
      pageStorageKey({ ...KEY, promptVersion: "v2" }),
    ])
    expect(keys.size).toBe(6)
  })

  test("ignores the fragment, which names a place in the same page", () => {
    expect(pageStorageKey({ ...KEY, url: `${KEY.url}#section-2` })).toBe(pageStorageKey(KEY))
    expect(pageURL("https://example.com/a?b=1#c")).toBe("https://example.com/a?b=1")
  })
})

describe("touchRecent", () => {
  test("moves a key to the front and drops what no longer fits", () => {
    expect(touchRecent(["a", "b", "c"], "c", 3)).toEqual({ evicted: [], recent: ["c", "a", "b"] })
    expect(touchRecent(["a", "b", "c"], "d", 3)).toEqual({
      evicted: ["c"],
      recent: ["d", "a", "b"],
    })
  })
})

describe("createPageCache", () => {
  test("a page that was never outlined is a miss", async () => {
    const cache = createPageCache(createMemoryArea())
    expect(await cache.entry(KEY).read()).toBeNull()
  })

  test("returns a written outline, and only for the same page, content, model and prompts", async () => {
    const cache = createPageCache(createMemoryArea())
    await cache.entry(KEY).writeOutline(MOVEMENTS)

    expect(await cache.entry(KEY).read()).toEqual({
      compact: {},
      explore: {},
      movements: MOVEMENTS,
      related: null,
    })
    expect(await cache.entry({ ...KEY, fingerprint: "changed" }).read()).toBeNull()
    expect(await cache.entry({ ...KEY, model: "model-b" }).read()).toBeNull()
    expect(await cache.entry({ ...KEY, promptVersion: "v2" }).read()).toBeNull()
  })

  test("keeps every compact rendition when they are written at the same moment", async () => {
    const cache = createPageCache(createMemoryArea())
    const entry = cache.entry(KEY)
    await entry.writeOutline(MOVEMENTS)

    await Promise.all([
      entry.writeCompact({ end: 4, start: 1 }, PARAGRAPHS),
      entry.writeCompact({ end: 9, start: 5 }, PARAGRAPHS),
    ])

    expect(await entry.read()).toEqual({
      compact: { "1..4": PARAGRAPHS, "5..9": PARAGRAPHS },
      explore: {},
      movements: MOVEMENTS,
      related: null,
    })
  })

  test("two panels preserve both compact writes in the shared page record", async () => {
    const area = createMemoryArea()
    const lock = createInProcessLock()
    const first = createPageCache(area, 2, lock).entry(KEY)
    const second = createPageCache(area, 2, lock).entry(KEY)
    await first.writeOutline(MOVEMENTS)
    await Promise.all([
      first.writeCompact({ end: 4, start: 1 }, PARAGRAPHS),
      second.writeCompact({ end: 9, start: 5 }, PARAGRAPHS),
    ])
    const cached = await second.read()
    expect(cached?.compact).toEqual({ "1..4": PARAGRAPHS, "5..9": PARAGRAPHS })
  })

  test("evicts before a replacement needs its storage space", async () => {
    const area = createMemoryArea()
    const cache = createPageCache(
      {
        ...area,
        set: async (key, value) => {
          if (
            key === pageStorageKey(page("b")) &&
            area.keys().includes(pageStorageKey(page("a")))
          ) {
            throw new Error("Storage quota exceeded")
          }
          await area.set(key, value)
        },
      },
      1
    )
    await cache.entry(page("a")).writeOutline(MOVEMENTS)
    await cache.entry(page("b")).writeOutline(MOVEMENTS)
    expect(await cache.entry(page("b")).read()).not.toBeNull()
    expect(await cache.entry(page("a")).read()).toBeNull()
  })

  test("a read overtaken by eviction cannot evict the replacement page", async () => {
    const area = createMemoryArea()
    const reading = Promise.withResolvers<null>()
    const resume = Promise.withResolvers<null>()
    const cache = createPageCache(
      {
        ...area,
        get: async (key) => {
          const text = await area.get(key)
          if (key === pageStorageKey(page("a")) && text !== null) {
            reading.resolve(null)
            await resume.promise
          }
          return text
        },
      },
      1
    )
    await cache.entry(page("a")).writeOutline(MOVEMENTS)
    const oldRead = cache.entry(page("a")).read()
    await reading.promise
    await cache.entry(page("b")).writeOutline(MOVEMENTS)
    resume.resolve(null)
    await oldRead
    // This write takes its turn after the delayed recency update.
    await cache.entry(page("b")).writeCompact({ end: 4, start: 1 }, PARAGRAPHS)
    const cached = await cache.entry(page("b")).read()
    expect(cached?.compact).toEqual({ "1..4": PARAGRAPHS })
  })

  test("sign-out removes every cache record, including previously unindexed pages", async () => {
    const area = createMemoryArea()
    const cache = createPageCache(area)
    await cache.entry(KEY).writeOutline(MOVEMENTS)
    await area.set(pageStorageKey(page("orphan")), "unindexed")
    await area.set("settings", "keep")
    await cache.clear(() => Promise.resolve(area.keys()))
    expect(area.keys()).toEqual(["settings"])
  })

  test("a stale panel cannot recreate account data after the worker clears it", async () => {
    const area = createMemoryArea()
    let accountId: string | null = KEY.accountId
    const lock = createInProcessLock()
    const panel = createPageCache(area, 2, lock, () => Promise.resolve(accountId))
    const worker = createPageCache(area, 2, lock)
    const entry = panel.entry(KEY)
    await entry.writeOutline(MOVEMENTS)
    accountId = null
    await worker.clear(() => Promise.resolve(area.keys()))
    await entry.writeOutline(MOVEMENTS)
    expect(area.keys()).toEqual([])
  })

  test("explore results are added to the cached page, a bullet without a link included", async () => {
    const entry = createPageCache(createMemoryArea()).entry(KEY)
    await entry.writeExplore("1/0.0", [{ link: undefined, text: "Not cached yet." }])
    expect(await entry.read()).toBeNull()

    await entry.writeOutline(MOVEMENTS)
    const bullets = [
      { link: { title: "A", url: "https://example.org/a" }, text: "Linked." },
      { link: undefined, text: "From the page alone." },
    ]
    await Promise.all([entry.writeExplore("1/0.0", bullets), entry.writeExplore("1/0.1", bullets)])
    const cached = await entry.read()
    expect(cached?.explore).toEqual({ "1/0.0": bullets, "1/0.1": bullets })
  })

  test("a page cached before explore existed reads as explored nowhere", async () => {
    const area = createMemoryArea()
    await area.set(pageStorageKey(KEY), JSON.stringify({ compact: {}, movements: MOVEMENTS }))
    expect(await createPageCache(area).entry(KEY).read()).toEqual({
      compact: {},
      explore: {},
      movements: MOVEMENTS,
      related: null,
    })
  })

  test("a compact rendition for a page that is not cached is not stored", async () => {
    const area = createMemoryArea()
    await createPageCache(area).entry(KEY).writeCompact({ end: 4, start: 1 }, PARAGRAPHS)
    expect(area.keys()).toEqual([])
  })

  test("drops the least recently used page past the cap", async () => {
    const area = createMemoryArea()
    const cache = createPageCache(area, 2)
    await cache.entry(page("a")).writeOutline(MOVEMENTS)
    await cache.entry(page("b")).writeOutline(MOVEMENTS)
    // Reading a makes b the least recently used. The read's bookkeeping is not awaited by the
    // reader, and the next write queues behind it.
    expect(await cache.entry(page("a")).read()).not.toBeNull()
    await cache.entry(page("c")).writeOutline(MOVEMENTS)

    expect(await cache.entry(page("a")).read()).not.toBeNull()
    expect(await cache.entry(page("b")).read()).toBeNull()
    expect(await cache.entry(page("c")).read()).not.toBeNull()
    expect(area.keys()).not.toContain(pageStorageKey(page("b")))
  })

  test("a record that no longer matches the format reads as a miss", async () => {
    const area = createMemoryArea()
    await area.set(pageStorageKey(KEY), JSON.stringify({ movements: "not an outline" }))
    expect(await createPageCache(area).entry(KEY).read()).toBeNull()
  })
})
