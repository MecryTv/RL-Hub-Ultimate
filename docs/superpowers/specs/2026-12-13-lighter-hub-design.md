# A lighter hub (0.2.0)

As of 2026-12-13, task W-0003. Requested by the user: RL Hub Ultimate should make the hub faster and save memory, with the Rust program, also when it is installed as an extension. The hub itself stays an Electron app and is not changed.

## How it was measured

A test app with the hub's own Electron version, its real engine, its real page and a copy of a real career, 1920x1080. Values are the working set of all processes in MB, the part of the RAM they occupy. "Used" is twelve seconds after opening every tab and playing 20 days. The real hub has a few more parts, so its numbers are higher, the differences should be similar.

| Start options | Used | One day |
|---|---|---|
| as before | 610 to 670 | 410 ms |
| network in the main process | 615 | 385 ms |
| JavaScript optimized for size | 475 | 540 ms, slower |
| V8 lite mode | 440 | 1,030 ms, much slower |
| graphics in the main process | 600 | 380 ms, but a graphics crash would take the hub down |
| without graphics card | 680 | 405 ms |
| low-end device mode | 450 | 555 ms, slower |
| low-end device mode and tidying up | 400 | 590 ms, slower |
| network in the main process, normal garbage collection in quiet moments | 490 | 410 ms |
| **network in the main process, thorough garbage collection in quiet moments** | **430** | **400 ms** |
| **the same in the background, wound down** | **17, later 60** | first click after returning: 15 ms |

## What is built in

1. **Start options** in `src/anhaengen.rs`, for full installation and extension alike: network service in the main process, and a function to free memory.
2. **Tidying up in quiet moments** (`addon/sparsam.js`): four seconds after the last click the main process and the window free their memory.
3. **Winding down in the background**: 15 seconds after the hub has lost the focus, for example because Rocket League is running, the EXE is called once (`--sparen an`), empties the working sets, lowers the memory priority and lets Windows run the window and graphics processes in efficiency mode. It is done after a few milliseconds, nothing keeps running. As soon as the hub is back in front, everything is reset. Repeated every ten minutes.
4. **Keeping values that have not changed**: on every click the hub works out what each player is worth to sponsors, about 1,450 calls, and searches the whole list of players each time. The values only depend on the followers of the squad, so these are the key and nothing can get out of date. The data for a click takes about 115 ms instead of 170 to 235 ms and is identical. A whole season played with the same random numbers ends in exactly the same save with and without it. Only active in the tested hub version, because another one might use more than the followers.

The main process keeps its normal priority, because it counts the results and starts the bots, which would inherit a lower one. Rocket League, BakkesMod and the bots are never touched.

## What must not happen

- A match result is missed or the next game of a series starts late.
- The hub feels slower in the foreground.
- If one of these parts fails, the hub starts and runs as before. Each part is independent and only writes to the log.

## Rejected

Everything in the table that makes the hub slower or less stable. A permanently running helper program, because it would cost memory itself.
