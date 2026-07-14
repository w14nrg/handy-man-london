/**
 * Optional secure AI classifier for a Cloudflare Worker.
 * Keep OPENAI_API_KEY as a Worker secret. Never place it in the GitHub Pages JavaScript.
 * The static site works without this file using its local rule-based predictor.
 */
export default {
  async fetch(request, env) {
    const headers = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "https://handy-man.london",
      "Access-Control-Allow-Headers": "content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Content-Type": "application/json"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, headers);

    try {
      const body = await request.json();
      const description = String(body.description || "").trim().slice(0, 2000);
      const allowedJobIds = Array.isArray(body.allowedJobIds) ? body.allowedJobIds.slice(0, 100) : [];
      if (!description) return json({ error: "Description required" }, 400, headers);

      const schema = {
        type: "object",
        additionalProperties: false,
        properties: {
          job_id: { type: ["string", "null"], enum: [...allowedJobIds, null] },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
          summary: { type: "string" },
          extracted: {
            type: "object",
            additionalProperties: false,
            properties: {
              quantity: { type: ["integer", "null"] },
              access: { type: ["string", "null"] },
              supplied_by_customer: { type: ["boolean", "null"] },
              urgency: { type: ["string", "null"] }
            },
            required: ["quantity", "access", "supplied_by_customer", "urgency"]
          },
          follow_up_questions: { type: "array", items: { type: "string" }, maxItems: 4 }
        },
        required: ["job_id", "confidence", "summary", "extracted", "follow_up_questions"]
      };

      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || "gpt-5-mini",
          input: [
            { role: "system", content: "Classify a UK domestic handyman job. Do not quote a price. Select only an allowed job_id and ask only questions needed by a controlled pricing engine." },
            { role: "user", content: `Allowed job IDs: ${allowedJobIds.join(", ")}\n\nCustomer description: ${description}` }
          ],
          text: {
            format: {
              type: "json_schema",
              name: "handyman_job_classification",
              strict: true,
              schema
            }
          }
        })
      });

      if (!response.ok) {
        const detail = await response.text();
        return json({ error: "AI service failed", detail: detail.slice(0, 500) }, 502, headers);
      }

      const data = await response.json();
      const outputText = data.output_text || data.output?.flatMap(x => x.content || []).find(x => x.type === "output_text")?.text;
      if (!outputText) return json({ error: "No structured response" }, 502, headers);
      return json(JSON.parse(outputText), 200, headers);
    } catch (error) {
      return json({ error: "Unexpected error", detail: String(error.message || error) }, 500, headers);
    }
  }
};

function json(payload, status, headers) {
  return new Response(JSON.stringify(payload), { status, headers });
}
