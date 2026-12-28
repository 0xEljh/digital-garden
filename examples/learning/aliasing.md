---
slug: aliasing
topic: Sampling a spinning wheel
date: 2026-03-17
---

# Can seven waves look like three?

A wheel spins seven times a second. Film it at ten frames a second.
Each dot marks the height of a spot on the rim in one frame.

```garden
kind: waves
frequency: 7
samples: 10
```

## A missing turn

Between frames the spot moves **7/10 of a turn forward**. It lands exactly
where **3/10 of a turn backward** would put it. Seven turns a second one
way or three the other, every frame matches. The slower wave is an *alias*.

Try seven frames a second. The wheel seems to stand still.
