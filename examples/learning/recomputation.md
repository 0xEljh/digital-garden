---
slug: recomputation
topic: Training
date: 2026-02-18
---

# Why does recomputing save memory?

Imagine training a network of twelve layers. Each needs its output again on
the backward pass. Instead of storing all twelve, we can save a few checkpoints
and rebuild the gaps.

```garden
kind: checkpoints
layers: 12
segment: 3
```

## Leave a few stepping stones

With segments of three, keep outputs 3, 6, 9 and 12. To work back through
the last segment, start at 9 and run layers 10 and 11 again. That’s four
saved outputs plus two temporary ones. Free the last segment as you go,
then repeat from 6.

Why not save only 12? With this strategy we’d have to rebuild the other
eleven together, right back at our original peak. A useful checkpoint is
one that shortens the next replay.

> This model counts equal-sized layer outputs only. Inputs, gradients and
> working memory are outside the count.
