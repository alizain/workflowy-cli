#!/usr/bin/env bun
import { text, isCancel, cancel } from "@clack/prompts"
import { Command } from "commander"
import { consola } from "consola"
import { stringify as stringifyCsv } from "csv-stringify/sync"
import ky, { HTTPError } from "ky"
import { env } from "./env"

const OUTPUT_FORMATS = ["json", "csv"] as const
type OutputFormat = (typeof OUTPUT_FORMATS)[number]

type WorkflowyNode = {
	id: string
	name: string
	note: string | null
	priority: number
	data?: Record<string, unknown> | null
	parent_id?: string | null
	completed?: boolean
	createdAt?: number | null
	modifiedAt?: number | null
	completedAt?: number | null
	created_at?: number | null
	modified_at?: number | null
	completed_at?: number | null
}

type ListNodesResponse = {
	nodes: WorkflowyNode[]
}

type RetrieveNodeResponse = {
	node: WorkflowyNode
}

type NormalizedNode = {
	id: string
	name: string
	note: string | null
	parentId: string | null
	priority: number | null
	createdAt: number | null
	modifiedAt: number | null
	completed: boolean
}

type TreeOptions = {
	maxDepth: number
	pauseOnRateLimit: boolean
}

type CsvRow = {
	group_index: number
	row_type: "parent" | "child"
	depth: number
	id: string
	name: string
	note: string | null
	parent_id: string | null
	created_at: number | null
	modified_at: number | null
}

const api = ky.create({
	prefixUrl: "https://workflowy.com/api/v1",
	headers: {
		Authorization: `Bearer ${env.WORKFLOWY_API_KEY}`,
	},
})

const writeJson = (value: unknown) => {
	process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)
}

class RateLimitError extends Error {
	retryAfterSeconds: number | null

	constructor(retryAfterSeconds: number | null) {
		super("Rate limit exceeded.")
		this.retryAfterSeconds = retryAfterSeconds
	}
}

const normalizeNode = (node: WorkflowyNode): NormalizedNode => {
	const createdAt = node.createdAt ?? node.created_at ?? null
	const modifiedAt = node.modifiedAt ?? node.modified_at ?? null
	const completedAt = node.completedAt ?? node.completed_at ?? null

	return {
		id: node.id,
		name: node.name,
		note: node.note ?? null,
		parentId: node.parent_id ?? null,
		priority: Number.isFinite(node.priority) ? node.priority : null,
		createdAt,
		modifiedAt,
		completed: node.completed === true || completedAt !== null,
	}
}

const sortByPriorityAsc = <T extends { priority: number | null }>(
	nodes: T[],
) =>
	nodes
		.slice()
		.sort((a, b) => {
			const aPriority = a.priority ?? Number.POSITIVE_INFINITY
			const bPriority = b.priority ?? Number.POSITIVE_INFINITY
			if (aPriority !== bPriority) {
				return aPriority - bPriority
			}
			return 0
		})

const filterIncomplete = <T extends { completed: boolean }>(nodes: T[]) =>
	nodes.filter((node) => !node.completed)


const writeCsvRows = (rows: CsvRow[]) => {
	const output = stringifyCsv(rows, {
		header: true,
		columns: [
			"group_index",
			"row_type",
			"depth",
			"id",
			"name",
			"note",
			"parent_id",
			"created_at",
			"modified_at",
		],
	})
	process.stdout.write(output)

	if (rows.length === 0) {
		process.stdout.write("(0) rows\n")
	}
}

const listNodes = async (parentId?: string): Promise<ListNodesResponse> => {
	const searchParams = parentId ? { parent_id: parentId } : undefined
	return api.get("nodes", { searchParams }).json<ListNodesResponse>()
}

const retrieveNode = async (id: string): Promise<RetrieveNodeResponse> => {
	const safeId = encodeURIComponent(id)
	return api.get(`nodes/${safeId}`).json<RetrieveNodeResponse>()
}

const toCsvRow = (
	node: NormalizedNode,
	depth: number,
	groupIndex: number,
): CsvRow => ({
	group_index: groupIndex,
	row_type: depth === 0 ? "parent" : "child",
	depth,
	id: node.id,
	name: node.name,
	note: node.note,
	parent_id: node.parentId,
	created_at: node.createdAt,
	modified_at: node.modifiedAt,
})

const parseRetryAfterSeconds = async (
	error: HTTPError,
): Promise<number | null> => {
	const header = error.response.headers.get("Retry-After")
	if (header) {
		const value = Number.parseInt(header, 10)
		if (Number.isFinite(value) && value > 0) {
			return value
		}
	}

	try {
		const bodyText = await error.response.text()
		const parsed = JSON.parse(bodyText) as { retry_after?: number }
		if (typeof parsed?.retry_after === "number" && parsed.retry_after > 0) {
			return parsed.retry_after
		}
	} catch {
		return null
	}

	return null
}

const listNodesWithRateLimit = async (
	parentId: string | undefined,
	options: TreeOptions,
): Promise<WorkflowyNode[]> => {
	while (true) {
		try {
			const response = await listNodes(parentId)
			return response.nodes
		} catch (error) {
			if (error instanceof HTTPError && error.response.status === 429) {
				const retryAfter = await parseRetryAfterSeconds(error)
				if (options.pauseOnRateLimit) {
					const waitSeconds = retryAfter ?? 60
					consola.warn(
						`Rate limited. Waiting ${waitSeconds} seconds before retrying...`,
					)
					await Bun.sleep(waitSeconds * 1000)
					continue
				}
				throw new RateLimitError(retryAfter)
			}
			throw error
		}
	}
}

const collectCsvRowsForNode = async (
	node: WorkflowyNode,
	depth: number,
	groupIndex: number,
	rows: CsvRow[],
	options: TreeOptions,
): Promise<void> => {
	const normalized = normalizeNode(node)
	if (normalized.completed) {
		return
	}

	rows.push(toCsvRow(normalized, depth, groupIndex))

	if (depth >= options.maxDepth) {
		return
	}

	const childNodes = await listNodesWithRateLimit(normalized.id, options)
	const normalizedChildren = childNodes.map(normalizeNode)
	const children = sortByPriorityAsc(filterIncomplete(normalizedChildren))
	for (const child of children) {
		await collectCsvRowsForNode(child, depth + 1, groupIndex, rows, options)
	}
}

const collectCsvRowsFromParent = async (
	parentId: string | undefined,
	options: TreeOptions,
	rows: CsvRow[],
): Promise<void> => {
	const nodes = await listNodesWithRateLimit(parentId, options)
	const normalized = nodes.map(normalizeNode)
	const roots = sortByPriorityAsc(filterIncomplete(normalized))
	let groupIndex = 0

	for (const root of roots) {
		groupIndex += 1
		await collectCsvRowsForNode(root, 0, groupIndex, rows, options)
	}
}

const collectCsvRowsFromNode = async (
	node: WorkflowyNode,
	options: TreeOptions,
	rows: CsvRow[],
): Promise<void> => {
	await collectCsvRowsForNode(node, 0, 1, rows, options)
}

const resolveNodeId = async (id?: string): Promise<string> => {
	const normalized = id?.trim()
	if (normalized) {
		return normalized
	}

	if (!process.stdin.isTTY) {
		throw new Error("Node id is required.")
	}

	const response = await text({
		message: "Node id",
		placeholder: "6ed4b9ca-256c-bf2e-bd70-d8754237b505",
	})

	if (isCancel(response)) {
		cancel("Cancelled.")
		process.exit(1)
	}

	const value = String(response ?? "").trim()
	if (!value) {
		cancel("Node id is required.")
		process.exit(1)
	}

	return value
}

const parseParentId = (value?: string) => {
	const normalized = value?.trim()
	if (!normalized) {
		return undefined
	}
	const lowered = normalized.toLowerCase()
	if (lowered === "none" || lowered === "null") {
		return undefined
	}
	return normalized
}

const handleError = async (error: unknown) => {
	if (error instanceof HTTPError) {
		let body = ""
		try {
			body = await error.response.text()
		} catch {
			body = ""
		}
		const message = body
			? `${error.response.status} ${error.response.statusText}: ${body}`
			: `${error.response.status} ${error.response.statusText}`
		consola.error(message)
		process.exitCode = 1
		return
	}

	if (error instanceof Error) {
		consola.error(error.message)
	} else {
		consola.error(String(error))
	}
	process.exitCode = 1
}

const validateOutput = (output?: string): OutputFormat => {
	const normalized = (output ?? "csv") as OutputFormat
	if (!OUTPUT_FORMATS.includes(normalized)) {
		throw new Error(
			`Invalid output format. Use one of: ${OUTPUT_FORMATS.join(", ")}.`,
		)
	}
	return normalized
}

const parseMaxDepth = (value: string | number | undefined) => {
	if (value === undefined) {
		return 0
	}
	const parsed =
		typeof value === "number" ? value : Number.parseInt(value, 10)
	if (!Number.isFinite(parsed) || parsed < 0) {
		throw new Error("--max-depth must be a non-negative integer.")
	}
	return Math.floor(parsed)
}

const main = async () => {
	const program = new Command()
	program
		.name("wk")
		.description("WorkFlowy CLI")
		.showHelpAfterError()
		.showSuggestionAfterError()

	program
		.command("list")
		.description("List child nodes for a given parent")
		.option(
			"--output <format>",
			"Output format (json, csv)",
			"csv",
		)
		.option(
			"--max-depth <depth>",
			"Maximum depth to traverse for csv output (default: 0)",
			"0",
		)
		.option(
			"--pause-on-rate-limit",
			"Pause and retry when rate-limited (csv output only)",
		)
		.option(
			"--parent-id <parentId>",
			'Parent node id, target key (e.g. "home", "inbox"), or "None"/"null" for top-level nodes',
		)
		.action(
			async (options: {
				parentId?: string
				output?: OutputFormat
				maxDepth?: string
				pauseOnRateLimit?: boolean
			}) => {
				const output = validateOutput(options.output)
				const parentId = parseParentId(options.parentId)

				if (output === "json") {
					const response = await listNodes(parentId)
					writeJson(response)
					return
				}

				const treeOptions: TreeOptions = {
					maxDepth: parseMaxDepth(options.maxDepth),
					pauseOnRateLimit: options.pauseOnRateLimit ?? false,
				}
				const rows: CsvRow[] = []

				try {
					await collectCsvRowsFromParent(parentId, treeOptions, rows)
					writeCsvRows(rows)
				} catch (error) {
					if (error instanceof RateLimitError) {
						writeCsvRows(rows)
						const retryAfter = error.retryAfterSeconds
						const suffix =
							retryAfter !== null ? ` Retry after ${retryAfter}s.` : ""
						consola.warn(
							`Rate limit hit while building CSV output.${suffix} Output is partial.`,
						)
						process.exitCode = 1
						return
					}
					throw error
				}
			},
		)

	program
		.command("retrieve")
		.description("Retrieve a node by id")
		.argument("[id]", "Node id")
		.option(
			"--output <format>",
			"Output format (json, csv)",
			"csv",
		)
		.option(
			"--max-depth <depth>",
			"Maximum depth to traverse for csv output (default: 0)",
			"0",
		)
		.option(
			"--pause-on-rate-limit",
			"Pause and retry when rate-limited (csv output only)",
		)
		.action(
			async (
				id?: string,
				options?: {
					output?: OutputFormat
					maxDepth?: string
					pauseOnRateLimit?: boolean
				},
			) => {
				const output = validateOutput(options?.output)
				const nodeId = await resolveNodeId(id)
				const response = await retrieveNode(nodeId)

				if (output === "json") {
					writeJson(response)
					return
				}

				const treeOptions: TreeOptions = {
					maxDepth: parseMaxDepth(options?.maxDepth),
					pauseOnRateLimit: options?.pauseOnRateLimit ?? false,
				}
				const rows: CsvRow[] = []

				try {
					await collectCsvRowsFromNode(response.node, treeOptions, rows)
					writeCsvRows(rows)
				} catch (error) {
					if (error instanceof RateLimitError) {
						writeCsvRows(rows)
						const retryAfter = error.retryAfterSeconds
						const suffix =
							retryAfter !== null ? ` Retry after ${retryAfter}s.` : ""
						consola.warn(
							`Rate limit hit while building CSV output.${suffix} Output is partial.`,
						)
						process.exitCode = 1
						return
					}
					throw error
				}
				},
			)

	program
		.command("home")
		.description("List top-level nodes and their direct children")
		.action(async () => {
			const rows: CsvRow[] = []
			const options: TreeOptions = {
				maxDepth: 1,
				pauseOnRateLimit: true,
			}

			try {
				await collectCsvRowsFromParent(undefined, options, rows)
				writeCsvRows(rows)
			} catch (error) {
				if (error instanceof RateLimitError) {
					writeCsvRows(rows)
					const retryAfter = error.retryAfterSeconds
					const suffix =
						retryAfter !== null ? ` Retry after ${retryAfter}s.` : ""
					consola.warn(
						`Rate limit hit while building CSV output.${suffix} Output is partial.`,
					)
					process.exitCode = 1
					return
				}
				throw error
			}
		})

	await program.parseAsync(process.argv)
}

main().catch(handleError)
