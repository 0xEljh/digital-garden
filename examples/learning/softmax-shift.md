---
slug: softmax-shift
topic: Softmax
date: 2026-03-09
---

# What if we add 2 to every logit?

A model scores three words: A gets 1, B gets 2 and C gets 3. Softmax turns
these raw scores, or logits, into probabilities.

```garden
kind: softmax
```

## Only the gaps matter

Softmax gives A a weight of e¹ and divides it by the sum of all three
weights. Adding *c* to every score multiplies every weight by the same
factor. It cancels from the fraction. A still gets about 9%.

Add 2 to A alone and there’s no common factor to cancel. A catches up to
C and they each get about 42%.

## Choose a safer zero

Try computing softmax on 1001, 1002 and 1003. Even the smallest exponential
is too large for a standard 64-bit float. Subtract the maximum first and
the scores become −2, −1 and 0. Now the biggest weight is e⁰ = 1.
No overflow, same probabilities.
