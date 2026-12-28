const pick = (a) => a[(Math.random() * a.length) | 0];
/** n(t,id) -> last name; T teams; f frame */
export function line(e, n, T, f) {
  const N = e.p ? n(e.t, e.p) : ''; switch (e.type) {
    case 'pull': return pick([`${N} sends the pull downfield.`, `${N} with the pull. Here we go.`, e.pw > .85 ? `${N} absolutely crushes that pull.` : `Pull is up from ${N}.`]);
    case 'throw': return e.huck ? pick([`${N} takes a shot deep!`, `${N} lets it fly!`, `Huck goes up from ${N}!`]) : e.k === 'ham' ? pick([`Hammer from ${N}!`, `${N} goes over the top.`]) : e.d > 24 ? pick([`${N} looks upfield.`, `${N} stretches the field.`]) : null;
    case 'catch': if (e.goal) return null; return e.lay ? pick([`${N} lays out and holds on!`, `Full extension from ${N}!`]) : e.high && e.cont ? pick([`${N} goes up over everybody!`, `${N} wins it in the air!`]) : e.dist > 40 ? `${N} runs under it. ${Math.round(e.dist)} yards.` : e.yds > 22 ? pick([`${N} brings it in for ${Math.round(e.yds)}.`, `Big gainer to ${N}.`]) : null;
    case 'goal': { const s = `${e.score[0]} to ${e.score[1]}`; const a = e.a ? n(e.t, e.a) : ''; if (e.call) return `Callahan! ${N} catches it in the end zone on defense!`; return pick([`${a} to ${N} for the score! ${s}.`, `Goal, ${T[e.t].name}! ${N} from ${a}.`, `${N} is in! ${e.brk ? 'That is a break.' : 'They hold.'} ${s}.`]); }
    case 'block': return e.lay ? pick([`Layout block by ${N}! Unreal!`, `${N} gets horizontal and knocks it away!`]) : e.sky ? pick([`${N} skies for the block!`, `${N} swats it out of the air!`]) : pick([`${N} gets a hand on it!`, `Blocked by ${N}!`]);
    case 'intercept': return pick([`Picked off by ${N}!`, `${N} reads it and takes it away!`]); case 'handblock': return pick([`Hand block! ${N} was all over the mark!`, `${N} stuffs the throw!`]); case 'drop': return pick([`Oh, ${N} had it and lost it.`, `Drop by ${N}.`]);
    case 'stall': return `Stall! ${N} held it too long.`; case 'ob': return e.pull ? 'The pull sails out. They will take it at the brick mark.' : `${N} could not stay in bounds.`; case 'incomplete': return pick(['Nobody home on that one.', 'That one gets away.', `${N} will want that back.`]); case 'penalty': return `${e.why}. Ten yards.`; case 'bite': return null;
    case 'period': return e.q === 2 ? 'That is halftime.' : e.q < 4 ? `End of the ${['first', 'second', 'third'][e.q - 1]} quarter.` : null; case 'ot': return e.sudden ? 'Next goal wins it.' : 'We are going to overtime.'; case 'final': return `Final score, ${T[0].name} ${f.score[0]}, ${T[1].name} ${f.score[1]}.`; default: return null;
  }
}
