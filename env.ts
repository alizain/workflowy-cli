import { z } from "zod"

const str = () => z.string().trim().min(1)

export const schema = z.object({
	WORKFLOWY_API_KEY: str(),
})

// Bun automatically loads .env into process.env, so we only need to parse it here.
export const env = schema.parse(process.env)
