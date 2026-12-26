#!/bin/bash
# go.sh names views : build, export and photograph
cd "$(dirname "$0")"; ../bl/bin/python export.py "$1" 2>&1 | grep -v "^$" | cut -c1-200; [ -n "$2" ] && node real.mjs "$1" "$2" 2>&1 | grep -v PCFSoft
