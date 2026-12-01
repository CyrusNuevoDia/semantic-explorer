import { expect, test } from "bun:test"

import {
  PROTOCOL_VERSION,
  extractRequest,
  inlineOffRequest,
  isContentRequestType,
  isReplyTo,
  pingRequest,
  scrollToRequest,
} from "./messages"

test("an extraction reply without its blocks is not a reply", () => {
  const reply = {
    blocks: [{ index: 1, kind: "text", level: 0, text: "One" }],
    durationMs: 1,
    fingerprint: "a",
    lang: "",
    title: "T",
    url: "https://a.b/",
  }
  expect(isReplyTo(extractRequest(), reply)).toBe(true)
  const { blocks: _dropped, ...withoutBlocks } = reply
  expect(isReplyTo(extractRequest(), withoutBlocks)).toBe(false)
  expect(isReplyTo(extractRequest(), { ...reply, blocks: [{ index: 0, text: "x" }] })).toBe(false)
})

test("a ping answered by an older content script is not a reply, so the script is injected again", () => {
  expect(isReplyTo(pingRequest(), { installId: "x", protocol: PROTOCOL_VERSION })).toBe(true)
  expect(isReplyTo(pingRequest(), { installId: "x" })).toBe(false)
  expect(isReplyTo(pingRequest(), { installId: "x", protocol: PROTOCOL_VERSION - 1 })).toBe(false)
})

test("replies are checked against the request they answer", () => {
  expect(isReplyTo(scrollToRequest(1, 1, "a"), { enabled: true })).toBe(false)
  expect(isReplyTo(scrollToRequest(1, 1, "a"), { ok: false, reason: "stale" })).toBe(true)
  expect(isReplyTo(scrollToRequest(1, 1, "a"), { ok: false, reason: "gone" })).toBe(false)
  expect(isReplyTo(inlineOffRequest(), { durationMs: 1, wasOn: true })).toBe(true)
  expect(isReplyTo(inlineOffRequest(), null)).toBe(false)
})

test("a request of ours is recognised by its type, however malformed", () => {
  expect(isContentRequestType({ snapshot: {}, type: "content/inline" })).toBe(true)
  expect(isContentRequestType({ type: "something/else" })).toBe(false)
})
