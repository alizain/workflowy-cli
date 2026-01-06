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

Should work as described in the API reference, and accept all of the required and optional parameters that the API does.

Notes:
- `parent_id` is optional. Omitting it is the common use case and returns top-level nodes.
- The CLI should also accept `parent_id` values of `null` or `None` (case-insensitive) to explicitly target top-level nodes.
- The output formats and traversal flags described below apply to this command.

### `wk retrieve`

https://beta.workflowy.com/api-reference/#nodes-retrieve

Should work as described in the API reference, and accept all of the required and optional parameters that the API does.

Notes:
- The output formats and traversal flags described below apply to this command as well.

### Output

Since we're building this tool mainly for AI consumption, we need to do a few things to make it more context efficient.

For all Web API-based commands, there should be two options:
    - output raw json `--output=json`
    - output csv format `--output=csv`

The default output should `--output=csv`.

**Output: `json`**

No changes or filtering of any kind, just output the response as-is from the API.

**Output: `csv`**

This is the canonical, tree-aware CSV output that all commands share.

- We should sort by priority asc (lowest first) within each sibling group.
- We should automatically filter completed todos at every depth.
- We should rely on `csv` and `csv-stringify` to quote values for us.
- We should include headers.
- We should include the following fields (in order):
    - group_index (1-based integer, increments per root group in the output)
    - row_type ("parent" for depth 0 rows, "child" for depth >= 1)
    - depth (0 for root rows, increasing as we traverse children)
    - id
    - name
    - note
    - parent_id
    - created_at
    - modified_at
- If there are no rows, it should print the headers and then print: `(0) rows`.

The default behaviour of the `https://beta.workflowy.com/api-reference/#nodes-list` endpoint when passing in no `parent_id` is to only return top-level nodes. When CSV output is asked to traverse children (via `--max-depth`), it will recursively call the API, which can hit rate-limits.

So, the default behaviour for CSV traversal is that when it hits a rate-limit, it catches the error, prints whatever it has compiled (so that it doesn't lose work), exits with a warning, and a non-zero exit code.

We should be to tune this with two additional flags:
- `--pause-on-rate-limit` - with this flag, the CLI will wait for however long the API told it to wait and then continue working from there. it should print a warning on the console to say that it has been rate-limited and is waiting for X seconds.
- `--max-depth` - maximum depth to traverse for CSV output, defaults to 0, where the root is depth=0.

## Utiliy Commands

These are one-off commands with their own specific use-case and their own output rules

### `wk home`

The way I organize my workflowy is that at the top-level, I have parent sections that are unnamed, and then sub-sections that are the actual lists. So if someone runs `wk list` without any `--parent-id`, they get a list of 8 nodes where each node has the name `---`.

The goal of `wk home` is to make the first command immediately more actionable.

`wk home` is a dedicated alias for:

- `wk list --parent-id=null --max-depth=1 --pause-on-rate-limit --output=csv`

It should use the same CSV format and traversal rules as `wk list`, including priority sorting, completed filtering, and rate-limit handling. Do not shell out to the `wk` binary; call the internal list function directly.

## Dropbox Backup Commands

My workflowy, and perhaps the workflowy for others, is configured to output backup txt files to Dropbox. This doens't as rich information as the API does, but it works totally offline!

So we're going to create some commands to help us _view_ this file.

NOTE! This file is very important. So we MUST NEVER write to it, or do anything that even has the slightest chance of corrupting it, or any of its parent folders.

### `wk dropbox-backup view`

TO BE SPECCED

`/Users/alizain/Library/CloudStorage/Dropbox/Apps/WorkFlowy/WorkFlowy (alizain.feerasta@gmail.com).txt`