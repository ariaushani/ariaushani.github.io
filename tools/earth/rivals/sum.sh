cat $@ | grep '^seed' | grep -o 'tension.*' | grep -o '[A-Z][A-Z][A-Z]>[A-Z][A-Z][A-Z]' | sort | uniq -c | sort -rn | head -40 | awk '{printf "%s %s, ", $2, $1}'; echo
