# i001 — one directory read per success

## .statement

for each cache: the `directory` input is read at most once per successful read, and the local directory is created at most once per successful create.

a failed read is read again on the next op; a failed create is created again on the next op, with no second read of the input.

## .cases

| case | what is true |
|---|---|
| baseline | many ops over a cache's life: one read of the input |
| boundary | concurrent first ops: one read, shared |
| boundary | a read fails, then succeeds: two reads, then none |
| boundary | the read succeeds and the create fails, then succeeds: one read, two creates |
| boundary | a cloud directory: one read, no create |

## .why

the input is often a getter that reads remote config (an ssm param). a read per op multiplies that cost and its failure rate by the op count; a create fault that re-ran the read would do the same while the host's permissions stay broken.

## .governs

- `DirectoryToPersistTo`
- `SimpleOnDiskCache`

## .backs

- `g001-built-cache-does-no-io` — the read waits for the first op, and happens once there
