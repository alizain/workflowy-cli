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


## Authentication

It should authenticate using the WORKFLOWY_API_KEY in `./env.ts` and Bearer auth

## Commands

### `wk list`

https://beta.workflowy.com/api-reference/#nodes-list

Should work as described in the API reference, and accept all of the required and optional parameters that the API does

### `wk retrieve`

https://beta.workflowy.com/api-reference/#nodes-retrieve

Should work as described in the API reference, and accept all of the required and optional parameters that the API does