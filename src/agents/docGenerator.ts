
import * as vscode from "vscode";
import OpenAI from "openai";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";
import { Endpoint } from "../utils/types.js"; // Import the type

dotenv.config();

const HF_TOKEN = process.env.HF_TOKEN;
if (!HF_TOKEN) {
  vscode.window.showErrorMessage("HF_TOKEN missing. Add it in your .env file.");
  throw new Error("HF_TOKEN is missing. Please set it in your .env file");
}

// Create Hugging Face client compatible with OpenAI format
const client = new OpenAI({
  baseURL: "https://router.huggingface.co/v1",
  apiKey: HF_TOKEN,
});

/**
 * Builds the LLM prompt using the STRUCTURED data from Gemini.
 */
function buildPrompt(endpoints: Endpoint[]): string {
  // Convert the structured data to a string for the LLM to read
  const dataString = JSON.stringify(endpoints, null, 2);

  return `
You are an expert technical writer creating API documentation. Your tone is clear, concise, and professional.

I will provide you with a JSON list of API endpoints that have been extracted and analyzed from a backend service.
Your job is to convert this structured data into a single, complete, beautiful markdown document.

**Your Task:**
Generate the documentation by strictly following the markdown structure below for EACH endpoint in the input JSON data. You must use the fields provided in the JSON (method, endpoint, body, description, parameters, responses, permissions) to populate the template.

---

### \`{ENDPOINT.METHOD}\` {ENDPOINT.PATH}

{ENDPOINT.DESCRIPTION}

**Parameters**

[Use the ENDPOINT.PARAMETERS array to generate a markdown table with columns: | Name | Type | Location | Description |. If the array is empty, state: "None".]

**Request Body**

[If ENDPOINT.BODY is present, describe the schema and provide the JSON example from ENDPOINT.BODY in a code block. If not present, omit this section entirely.]

**Responses**

[Use the ENDPOINT.RESPONSES array to detail the possible responses using <details> blocks for each status code. Infer the necessary status text (OK, Not Found, Bad Request) and provide a JSON example for each. If the response array is empty, infer a standard success (200) and client error (400) response.]

**Example <details> block structure:**
<details>
<summary><code>[Status Code] [Status Text]</code> - [Brief description of this response]</summary>

\`\`\`json
{
  "key": "value"
}
\`\`\`

</details>

**Permissions**

[Use the ENDPOINT.PERMISSIONS field to list the requirements. Format as a bullet point. If the field is "Public" or missing, state: "- Public endpoint.".]

---

Adhere to this structure precisely. Do not add any extra headers, conversational text, or explanations outside of the generated documentation.

**Input Data:**
${dataString}
`;
}

/**
 * Generate API documentation from the list of endpoints.
 */
export async function generateApiDocsFromEndpoints(endpoints: Endpoint[]): Promise<string> {
  if (!endpoints || endpoints.length === 0) {
    console.warn("No endpoints provided to generateApiDocsFromEndpoints");
    return "# API Documentation\n\n_No valid endpoints found._";
  }

  const prompt = buildPrompt(endpoints);
  const model = "meta-llama/Llama-3.1-8B-Instruct"; 

  try {
    console.log("🔹 Sending structured endpoints to Hugging Face model:", model);

    const response = await client.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content: "You are a professional API documentation generator.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 1500,
    });

    const markdown = response.choices?.[0]?.message?.content?.trim();
    if (!markdown) throw new Error("Empty response from the model.");

    console.log("✅ Documentation generated successfully");
    return markdown;
  } catch (error: any) {
    const errMsg = error?.response?.data?.error?.message || error?.message || "Unknown error";
    console.error("❌ Hugging Face LLM error:", errMsg);
    vscode.window.showErrorMessage(`Failed to generate docs: ${errMsg}`);
    return "# API Documentation\n\n_Failed to generate documentation due to API error._";
  }
}

/**
 * Save generated documentation to a Markdown file.
 */
export async function saveDocumentationToFile(
  content: string,
  fileName = "API_Documentation.md"
) {
  if (!vscode.workspace.workspaceFolders) {
    vscode.window.showErrorMessage("No workspace folder open to save documentation.");
    return;
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const workspacePath = vscode.workspace.workspaceFolders[0].uri.fsPath;
  const outputPath = path.join(workspacePath, `${fileName}_${timestamp}.md`);

  try {
    fs.writeFileSync(outputPath, content, "utf-8");
    vscode.window.showInformationMessage(`📘 Documentation saved: ${path.basename(outputPath)}`);
    return outputPath;
  } catch (err: any) {
    vscode.window.showErrorMessage(`Failed to save documentation: ${err.message}`);
  }
}
