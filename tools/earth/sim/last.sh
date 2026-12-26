node bench.mjs > last.txt; EVERY=200 SHOW=USA,DEU,IND,NGA node long.mjs 6000 7 NZL >> last.txt 2>&1; node bench.mjs >> last.txt; echo finished >> last.txt
