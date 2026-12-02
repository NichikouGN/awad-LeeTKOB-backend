import { expect, it, spyOn } from "bun:test";
import {
  GEMINI_MODEL,
  GeminiModel,
} from "../src/modules/constraint-review/gemini-model";

it("sends source lines with stable one-based numbers, including blank lines", async () => {
  let requestBody: Record<string, unknown> | undefined;
  const fetchImplementation = Object.assign(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          responseId: "test-response",
          modelVersion: `${GEMINI_MODEL}-test`,
          usageMetadata: {
            promptTokenCount: 1,
            candidatesTokenCount: 1,
            totalTokenCount: 2,
          },
          candidates: [
            {
              finishReason: "STOP",
              content: {
                parts: [
                  {
                    text: JSON.stringify({ verdict: "pass", evidence: [] }),
                  },
                ],
              },
            },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    },
  );
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(fetchImplementation, {
      preconnect: globalThis.fetch.preconnect,
    }),
  );

  try {
    await new GeminiModel({ apiKey: "test-key" }).invoke({
      statement: "Test statement",
      constraint: { id: "C1", text: "Test constraint" },
      sourceCode: "first\r\n\r\nthird\n",
      signal: new AbortController().signal,
    });

    const request = requestBody as
      { contents?: { parts?: { text?: string }[] }[] } | undefined;
    const requestText = request?.contents?.[0]?.parts?.[0]?.text;
    expect(JSON.parse(requestText ?? "{}")).toMatchObject({
      sourceLines: [
        { line: 1, code: "first" },
        { line: 2, code: "" },
        { line: 3, code: "third" },
        { line: 4, code: "" },
      ],
    });
  } finally {
    fetchSpy.mockRestore();
  }
});
