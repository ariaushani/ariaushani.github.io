node same.mjs 3 1200 > same.txt 2>&1
for k in 4 5; do node fuzz.mjs $k 4000 > fuzz_$k.txt 2>&1; done
for k in 6 7; do node fuzz.mjs $k 3000 minds > fuzzm_$k.txt 2>&1; done
echo finished > all.txt
