#!/usr/bin/env bun
import { text, isCancel, cancel } from "@clack/prompts"
import { Command } from "commander"
import { consola } from "consola"
import ky, { HTTPError } from "ky"
import { env } from "./env"

type WorkflowyNode = {
	id: string
	name: string
	note: string | null
	priority: number
	data: Record<string, unknown> | null
	createdAt: number
	modifiedAt: number
	completedAt: number | null
}

type ListNodesResponse = {
	nodes: WorkflowyNode[]
}

type RetrieveNodeResponse = {
	node: WorkflowyNode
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

const listNodes = async (parentId?: string): Promise<ListNodesResponse> => {
	const searchParams = parentId ? { parent_id: parentId } : undefined
	return api.get("nodes", { searchParams }).json<ListNodesResponse>()
}

const retrieveNode = async (id: string): Promise<RetrieveNodeResponse> => {
	const safeId = encodeURIComponent(id)
	return api.get(`nodes/${safeId}`).json<RetrieveNodeResponse>()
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
			"--parent-id <parentId>",
			'Parent node id, target key (e.g. "home", "inbox"), or "None" for top-level nodes',
		)
		.action(async (options: { parentId?: string }) => {
			const response = await listNodes(options.parentId)
			writeJson(response)
		})

	program
		.command("retrieve")
		.description("Retrieve a node by id")
		.argument("[id]", "Node id")
		.action(async (id?: string) => {
			const nodeId = await resolveNodeId(id)
			const response = await retrieveNode(nodeId)
			writeJson(response)
		})

	await program.parseAsync(process.argv)
}

main().catch(handleError)
