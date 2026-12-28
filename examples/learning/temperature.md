---
slug: temperature
topic: Sampling
date: 2026-03-03
---

# What does temperature change?

The kettle began to … boil, whistle or sing? Give those three words scores of
3, 2 and 1. Change the temperature and watch how often each word gets picked.

```garden
kind: temperature
words: [boil, whistle, sing]
scores: [3, 2, 1]
initial: 0.7
```

## Stretch the gaps, keep the order

Before converting scores to probabilities with softmax, divide them by the
temperature. At 1, the gap between “boil” and “whistle” is one point. That
makes the first word *e* times as likely, about 2.72 to 1.

At 0.5 the gap doubles. The odds jump to *e* squared, about 7.39 to 1. Turn
the temperature up instead and the odds drift toward a tie. No positive
temperature can put “sing” in first place, but it can make a singing kettle
much less surprising.
