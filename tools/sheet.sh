#!/bin/bash
# hoja de contactos: tools/sheet.sh salida ancho img...
o=$1; w=$2; shift 2; n=$#; a=(); for f in "$@"; do a+=(-i "$f"); done
f=""; for ((i=0;i<n;i++)); do f+="[$i]scale=$w:-2[v$i];"; done; for ((i=0;i<n;i++)); do f+="[v$i]"; done
c=2; [ $w -lt 700 ] && c=3; l=""; for ((i=0;i<n;i++)); do x=$((i%c)); y=$((i/c)); X=0; for ((k=0;k<x;k++)); do X=$([ $k = 0 ] && echo w0 || echo "$X+w0"); done; Y=0; for ((k=0;k<y;k++)); do Y=$([ $k = 0 ] && echo h0 || echo "$Y+h0"); done; l+="${l:+|}${X}_${Y}"; done
[ $n = 1 ] && ffmpeg -loglevel error -y -i $1 -vf scale=$w:-2 $o || ffmpeg -loglevel error -y "${a[@]}" -filter_complex "${f}xstack=inputs=$n:layout=$l:fill=black" $o
