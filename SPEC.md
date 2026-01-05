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
    - output concise text format `--output=text`
    - output tree format `--output=tree`

The default output should `--output=tree`.

**Output: `raw-json`**

No changes or filtering of any kind, just output the response as-is

**Output: `text`**

- We should sort by created_at desc (newest first)
- We should automatically filter completed todos
- We should format the nodes to include only the most useful information
    - id
    - name
    - note
    - parent_id
    - created_at
    - modified_at
- This data should be outputted in a token-efficient manner

**Output: `tree`**

The `tree` output is very similar to the `text` output, except as the name implies, we're going nest children within parents and use tab characters to show the hierarchy!

- We should sort by created_at desc (newest first)
- We should automatically filter completed todos
- We should include
    - id
    - name
    - note
    - created_at
    - modified_at
- This data should be outputted in a token-efficient manner

## Commands

### `wk list`

https://beta.workflowy.com/api-reference/#nodes-list

Should work as described in the API reference, and accept all of the required and optional parameters that the API does

### `wk retrieve`

https://beta.workflowy.com/api-reference/#nodes-retrieve

Should work as described in the API reference, and accept all of the required and optional parameters that the API does