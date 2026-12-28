#!/bin/bash
# two stills (overview + from a fighter's eye) of each stage: tools/stages.sh terminal pier ...
cd "$(dirname "$0")/.."
one() { node tools/sim.mjs "quick&stage=$1&autoplay&skipintro&time=120" "st_$1" "step 26;; eval document.body.insertAdjacentHTML('beforeend','<style>#hud,#toast{display:none}</style>'),__chroma.post.resetGrade();; shot eye;; eval (()=>{const m=__chroma.mode,b=m.stage.bounds,k=Math.max(b.maxZ,40);m.camera.position.set(b.maxX*1.05,k*0.42,-k*0.95);m.camera.fov=52;m.camera.updateProjectionMatrix();m.camera.lookAt(-2,0,k*0.05)})();; shot over" --w 1120 --h 630 2>&1 | grep -v "^saved\|eval\|step" | sed "s/^/$1: /"; }
export -f one; printf '%s\n' "$@" | xargs -P 5 -I{} bash -c 'one {}'
