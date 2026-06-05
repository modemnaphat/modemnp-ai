import dotenv from "dotenv"
import path from "node:path"
import { fileURLToPath } from "node:url"
import OpenAI from "openai"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let client: OpenAI | undefined

export function getDefaultClient() {
  if (!client) {
    dotenv.config({
      path: path.resolve(__dirname, "../../../.env"),
      quiet: true,
    })

    client = new OpenAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: "https://openrouter.ai/api/v1",
    })
  }

  return client
}
