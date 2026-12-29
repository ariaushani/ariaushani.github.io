// How strong the rivals of the n-th galaxy are: how much they earn beside you, how quickly they think and how well they choose. Several rivals share the strength of one.
export const rivals = (n, many = 1) => ({ rate: Math.min(1, .42 + n * .05) / (1 + (many - 1) * .35), mind: { pace: Math.max(1.4, 5 - n * .38), wit: Math.min(1, .1 + n * .09), brave: Math.max(1.3, 2.7 - n * .15) } });
