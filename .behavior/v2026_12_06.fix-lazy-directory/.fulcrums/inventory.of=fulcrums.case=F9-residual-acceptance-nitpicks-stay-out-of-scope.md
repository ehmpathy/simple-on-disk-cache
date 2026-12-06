# F9: acceptance nitpicks that ask for a product or tool change stay out of this route

## .the fork

- **A — take every l3 nitpick**: change the create-failure message, the failure class, the scratch cleanup, and the dist coverage in this route
- **B — fix the test gaps, dispute the rest**: snap what the tests left unsnapped; leave a change to a message, a class, or a tool where its own decision stands

## .taken

B. repaired in this round: the failed-read messages of `[i001][o4]`, `[i001][o5]`, and `version` / `keys` on a rejected getter are snapped; the invalid-key snap names each op.

disputed, each for its own reason:

- **path repeated in the create failure**: the second mention is the os error's own words, which the message copies so the cause reads whole (`F5`); a copy that trims the cause hides the errno
- **ENOTDIR fix text leads with write access**: the message names both causes in its second line and tells the caller to "clear any file in the path"; a split of the text by errno is the class split `F5` declined
- **`[#22]` carries the malfunction header**: `F4` decided a failed directory read is a `MalfunctionError` that carries the cause and a hint, so the caller sees the system fault and the fix at once
- **consumer vocabulary in a fixture**: `getCacheDirectory()` and "ssm param" are the test caller's own words in a getter the test writes; the product message names none of them
- **`[#22]` label**: the catalog names the case `#22`; a rename of the label is a catalog change, not a snapshot change
- **scratch dirs never removed**: `src/__tmp_acceptance__` is gitignored and each run uses a fresh name; a cleanup hook adds a failure mode for no shipped harm
- **reserved key and bad shape from a value or a promise**: the reserved-key check lives in the key transformer and its unit suite; the value and promise retry text is snapped at unit level; the wish asks for none of them at acceptance
- **dist versus source**: the bare-process journey runs `dist/index.js`, the one place a build or export defect shows at load; the other journeys run source for speed and snap the same behavior

## .rework

clean — each is a message, a label, or a test line.

## .confidence

75%.

## .where

peer round i004 on `5.3.verification`: r010 nitpicks 2-4, r011 nitpicks 1, 2, 5, 6, 7, 8.

## .verdict

open — for the wisher at the end.
