# Workflowy CLI

## Outcomes

- This is a CLI that enabled programmatic access to my personal Workflowy account
- It will be laregly used by automated agents to help me plan my day and my life

## Tools

It should use:
- `commander` for building the cli
- `consola` for logging strings
- `@clack/prompts` for asking the user questions
- `ky` for making HTTP requests
- `csv` and `csv-stringify` for outputting csv
- It should use `./env.ts` for environment variables

## Environment variables

- `./env.ts` should be the type-safe way to access environment variables for the whole app.
- `./env.ts` should load environment vairables from the `./.env` file and from `process.env`
- Any code outside of `./env.ts` should NOT interact with `./.env` or `process.env` unless for the following exceptions:
    - NO EXCEPTIONS CAPTURED YET. If you come across something that should be an exception, ask the user first.

## Error handling

- Fail fast
- Keep it simple stupid

## Authentication

It should authenticate using the WORKFLOWY_API_KEY in `./env.ts` and Bearer auth

## Output

Since we're building this tool mainly for AI consumption, we need to do a few things to make it more context efficient.

For all commands, there should be two options:
    - output raw json `--output=raw-json`
    - output csv format `--output=csv`
    - output tree format `--output=tree`

The default output should `--output=tree`.

**Output: `raw-json`**

No changes or filtering of any kind, just output the response as-is

**Output: `csv`**

- We should sort by created_at desc (newest first)
- We should automatically filter completed todos
- We should rely on `csv` and `csv-stringifier` to quote values for us
- We should include headers
- We should only include the following fields
    - id
    - name
    - note
    - parent_id
    - created_at
    - modified_at

**Output: `tree`**

The `tree` output is very similar to how workflowy actually renders in the app. As the name implies, we're going nest children within parents to show hierarchy

- We should sort by created_at desc (newest first)
- We should automatically filter completed todos
- We should only include the following fields
    - id
    - name
    - note
    - created_at
    - modified_at
- Within a line, the node should have comma-separated valus
- We should rely on `csv` and `csv-stringifier` to quote values for us

## Commands

### `wk list`

https://beta.workflowy.com/api-reference/#nodes-list

Should work as described in the API reference, and accept all of the required and optional parameters that the API does

### `wk retrieve`

https://beta.workflowy.com/api-reference/#nodes-retrieve

Should work as described in the API reference, and accept all of the required and optional parameters that the API does