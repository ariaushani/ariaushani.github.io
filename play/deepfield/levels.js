// How strong the rivals of the n-th galaxy are: how much they earn beside you, how quickly they think and how well they choose.
export const rivals = n => ({ rate: Math.min(1.15, .5 + n * .09), mind: { pace: Math.max(.9, 3.4 - n * .4), wit: Math.min(1, .25 + n * .13), brave: Math.max(1.25, 2.1 - n * .15) } });
