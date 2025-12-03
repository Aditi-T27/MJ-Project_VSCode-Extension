import { geminiModel } from "../utils/geminiClient.js";
import { Endpoint } from "../utils/types.js";
import { log } from "../utils/logger.js";

export async function analyzeCode(code: string): Promise<Endpoint[]> {
  const prompt = `
   Analyze the following backend JavaScript/TypeScript code.
    Extract all REST API endpoints with detailed metadata.
    
    For each endpoint, strictly extract the following fields:
    1. "method": HTTP method (GET, POST, etc.)
    2. "endpoint": The route path (e.g., "/users/:id")
    3. "body": Realistic JSON example for the request body (if POST/PUT/PATCH).
    4. "description": A short, clear summary of what the endpoint does (infer from code or comments).
    5. "parameters": An array of path parameters (:id) or query parameters (?limit=10).
       - Structure each parameter as: { "name": "...", "type": "string/number", "location": "path/query", "description": "..." }
    6. "responses": A list of HTTP status codes visible in the code (e.g., 200, 201, 400, 404).
    7. "permissions": Infer auth requirements (e.g., "Requires Auth", "Admin Only", or "Public").

    Return ONLY a valid JSON array (no explanations or text) matching the structure required for each endpoint. Do not add fields not requested.

    Example Output Structure (Must be strictly followed):
    [
      {
        "method": "POST",
        "endpoint": "/users",
        "body": { "name": "Aditi", "age": 19 },
        "description": "Creates a new user.",
        "parameters": [],
        "responses": [201, 400],
        "permissions": "Public"
      }
    ]

    Backend Code:
    ${code}
  `;

  const resp = await geminiModel.generateContent(prompt);
  const text = resp.response.text();

  log("\n===  Extracted Endpoints with Realistic Data ===\n");
  log(text);

  // Remove code fences if present
  let cleanText = text.trim();
  cleanText = cleanText.replace(/```(?:json)?\n([\s\S]*?)```/, "$1").trim();

  try {
    const endpoints = JSON.parse(cleanText);
    log("Endpoints: once again" + JSON.stringify(endpoints, null, 2));

    if (!Array.isArray(endpoints)) throw new Error("Parsed JSON is not an array");

    return endpoints;
  } catch (err: any) {
    log("Failed to parse JSON from Gemini response:\n" + cleanText);
    log("Error: " + err.message);
    return [];
  }
}
