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


## Web API-based Commands

### `wk list`

https://beta.workflowy.com/api-reference/#nodes-list

Should work as described in the API reference, and accept all of the required and optional parameters that the API does

### `wk retrieve`

https://beta.workflowy.com/api-reference/#nodes-retrieve

Should work as described in the API reference, and accept all of the required and optional parameters that the API does

### Output

Since we're building this tool mainly for AI consumption, we need to do a few things to make it more context efficient.

For all Web API-based commands, there should be two options:
    - output raw json `--output=raw-json`
    - output csv format `--output=csv`
    - output tree format `--output=tree`

The default output should `--output=csv`.

**Output: `raw-json`**

No changes or filtering of any kind, just output the response as-is

**Output: `csv`**

- We should sort by created_at desc (newest first)
- We should automatically filter completed todos
- We should rely on `csv` and `csv-stringify` to quote values for us
- We should include headers
- We should only include the following fields
    - id
    - name
    - note
    - parent_id
    - created_at
    - modified_at
- If there are no rows, it should print the headers and then print: `(0) rows`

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
- Within a line, the node should have comma-separated values (naturally, without headers)
- We should rely on `csv` and `csv-stringifier` to quote values for us

The default behaviour of the `https://beta.workflowy.com/api-reference/#nodes-list` endpoint when passing in no `parent_id` is to only return top-level nodes. Because the `tree` function will go through all nodes recursively, it's likely that it will hit rate-limits.

So, the default behaviour of the `tree` output format should be is that when it hits a rate-limit, it catches the error, prints whatever it has compiled (so that it doesn't loose work), exits with a warning, and a non-zero exit code.

We should be to tune this with two additional flags:
- `--pause-on-rate-limit` - with this flag, the CLI will wait for however long the API told it to wait and then continue working from there. it should print a warning on the console to say that it has been rate-limited and is waiting for X seconds.
- `--max-depth` - pretty self-explanatory, defaults to 2, where the root is depth=0

## Utiliy Commands

These are one-off commands with their own specific use-case and their own output rules

### `wk home`

The way I organize my workflowy is that at the top-level, I have parent sections that are unnamed, and then sub-sections that are the actual lists. So if someone runs `wk list`, they get a list of 8 nodes where each node has the name `---`.

The goal of `wk home` is to make the first command immediately more actionable.

It should bsaically run `wk list` with no parent_id to get top-level nodes, then run `wk list` for each top-level node to get its direct children. Do not shell out to the `wk` binary; call the internal list function directly.

The output should be CSV only, with a single header row, and rows grouped by parent: print the parent row, then its children, then the next parent group.

Filter completed items (both parents and children). No sorting is applied in this command.

Columns (in order):
- group_index (1-based integer, increments per top-level parent group)
- row_type ("parent" | "child")
- depth (0 for parent, 1 for child)
- id
- name
- note
- parent_id
- created_at
- modified_at

If there are no rows, print the headers and then print: `(0) rows`.

## Dropbox Backup Commands

My workflowy, and perhaps the workflowy for others, is configured to output backup txt files to Dropbox. This doens't as rich information as the API does, but it works totally offline!

So we're going to create some commands to help us _view_ this file.

NOTE! This file is very important. So we MUST NEVER write to it, or do anything that even has the slightest chance of corrupting it, or any of its parent folders.

### `wk dropbox-backup view`

TO BE SPECCED

