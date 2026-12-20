// What people say. Lines may begin with [expression]: neutral happy laugh sad surprised annoyed think shy.
// Steps: "line" | { c: [[label, steps, fx], ...] } | { fx } | { who, t } | { if, then, else } | (ctx) => line or steps
const R = (a) => a[Math.floor(Math.random() * a.length)];

export const REASON = { quiet: 'the quiet', rent: 'the rent', unsure: "reasons you're still working out" };

export const TALK = {};

// ======================================================================= BRAM
TALK.bram = {
  arrival: [
    "That's you, then. Mind the gap. The dock sits lower than the boat at this tide.",
    "Bram. I run the ferry. Tuesdays and Fridays, and whenever somebody's daft enough to pay for a Wednesday.",
    "You'll be the one taking the Whitlow cottage.",
    { c: [
      ["That's me.", ["[think] Hm. Well. It's a good cottage. Damp in the corner by the stove.", "Everything's damp in a corner here. You get used to it, or you get a dehumidifier and the whole island talks about you."]],
      ['I hope it has a roof.', ["[laugh] It's got most of one.", "[neutral] That was a joke. It's fine. Hollis patched it in the spring."], { pts: 2 }],
    ] },
    "Here.",
    { fx: { tool: 'rod' } },
    "My brother's old rod. He moved inland and took up golf, so he won't be wanting it.",
    "[annoyed] Don't look at me like that. It's not a gift. It's storage.",
    "Juniper's got your key. Hare. Talks quickly. You'll find her in the square, or she'll find you. Probably the second one.",
  ],
  greet(c) {
    if (c.weather === 'rain') return R(["Proper rain. Fish come up for it. Go on, then.", "Wet enough for you? It's not wet enough for me. Never is.", "Rain's coming in sideways off the point. That's the good kind. Means it'll be gone by teatime."]);
    if (c.weather === 'snow') return R(["Snow on the water. Doesn't settle. Never has. Still looks like it might, every time.", "Cold. Wrap up. I'm not your mother, I'm just saying it's cold."]);
    if (c.ferryDay && c.tod === 'morning') return R(["Ferry day. Mainland post's in. Nothing for you. Nothing for anyone. The council sent itself a letter.", "Ferry day. I'll be gone a few hours. If the island sinks, it wasn't my fault."]);
    if (c.tod === 'night') return R(["Should be in bed. Both of us.", "You're up late. So am I. Let's not make a habit of it."]);
    if (c.tier === 0) return R(["Morning.", "Mm. Afternoon.", "You again.", "Wind's from the north. You'll feel it in your knees by Thursday. Or you won't. You're young."].filter((l, i) => i !== 0 || c.tod === 'morning').filter((l) => l !== 'Mm. Afternoon.' || c.tod !== 'morning'));
    if (c.tier === 1) return R(["{name}. Wind's swung round to the west. Means nothing. I just like to say it.", "Morning, {name}. Or whatever it is. I stopped owning a watch.", "There you are. Tide's halfway. Neither here nor there. Like most things."]);
    if (c.tier === 2) return R(["There you are. Thought the sea had taken you.", "{name}. Sit down a minute. I'm not stopping you."]);
    return R(["{name}. Good. I was going to come and find you. Wasn't going to. But I thought about it.", "Ah. It's you. Good."]);
  },
  again: ["Still here?", "We've done talking for today, I think. I mean that kindly.", "Mm.", "If you're waiting for me to say something interesting, I'd sit down."],
  tired: ["I've run out of things to say for today. That's not a complaint. It's an achievement.", "That's my talking done till tomorrow. I ration it."],
  watch(c) {
    if (c.today.fish) return `Saw you pull out a ${c.today.fish}. Not bad. Your wrist's all wrong, mind.`;
    return null;
  },
  topics: [
    { id: 'ferry', tier: 0, steps: ["The mainland wants to cut the Friday run. Says nobody uses it.", "Nobody uses it because they cut the Tuesday one two years ago, and folk got out of the habit.", "[annoyed] Then they put the Tuesday back and wondered why it was empty. Councils. They think a timetable is a suggestion the sea makes."] },
    { id: 'log', tier: 0, steps: ["I keep a weather log. Forty-one years. Every morning, six o'clock.", { c: [
      ["What's it for?", ["[think] For? It's not for anything. It's what happened."]],
      ['Can I read it?', ['No.', '[think] ...Maybe. Not the early years. My handwriting was a disgrace.'], { pts: 2, flag: 'bram_log_asked' }],
    ] }] },
    { id: 'marge', tier: 0, steps: ["If Marge tells you I owe her a rowing boat, I don't.", "[annoyed] It sank. That's different from owing."] },
    { id: 'rod', tier: 0, steps: ["Rod working?", "Tap when it goes under. Not when it wiggles. Wiggling's the fish thinking about it.", "Everybody's allowed to think."] },
    { id: 'brother', tier: 1, steps: ["My brother used to say the island would be empty in ten years.", "Said it every year for fifty years.", "[laugh] He was right once, for about a month. Then the Dunmores came back because they missed the noise of the buoy."] },
    { id: 'leaflet', tier: 1, steps: ["Juniper's paper. The Leaflet.", "I don't read it.", "[think] ...Well. I read the tide tables. She gets those right, which is more than the mainland manages."] },
    { id: 'wes', tier: 1, steps: ["The otter on the houseboat. Wes. Fishes all night, sleeps all day.", "His mother used to work my boat. Best deckhand I ever had.", "[sad] He's got her hands and none of her mornings."] },
    { id: 'why', tier: 1, steps: [(c) => c.flags.cameFor === 'rent' ? "Juniper says you came for the rent." : c.flags.cameFor === 'quiet' ? 'Juniper says you came for the quiet.' : "Juniper says you don't know why you came.",
      (c) => c.flags.cameFor === 'rent' ? "[think] If that's true, it's honest. If it's not, it's a better story than the truth usually is." : c.flags.cameFor === 'quiet' ? "You picked right. Even the gulls keep it down here. Mostly." : "[think] Most people don't know. They just say they do, so the conversation can end.",
      "I came for a woman, if you want to know. Fifty years ago. She left after a year. I stayed.", "[laugh] The island's better company. Doesn't argue. Well. It argues. But it doesn't mean it."], pts: 2 },
    { id: 'ada', tier: 2, steps: ["Has Hollis told you about Ada?", { c: [
      ['A little.', ["[happy] She was the only one who could make me laugh before nine in the morning.", "Then she'd make me carry something. Ada always had something that needed carrying."]],
      ['No.', ["Then it's not mine to tell.", "Go and ask him about the pears. He'll get there."]],
    ] }] },
    { id: 'light', tier: 2, steps: ["That lighthouse hasn't been lit since they automated it, then un-automated it, then forgot about it.", "I used to steer home by it.", "[sad] Now I steer by memory. Memory's got no bulb to change. It's dimmer than you'd think, though."] },
    { id: 'tin', tier: 3, steps: ["Don't tell Juniper.", "I've kept every issue. Two hundred and twelve. In a biscuit tin.", "[annoyed] If she finds out she'll put it in the paper, and then I'll have to keep that issue too."], fx: { flag: 'knowsTin' } },
    { id: 'logread', tier: 3, steps: ["I lied about the log. You can read it.", "Page one is the morning the old lighthouse keeper retired.", "It says: “Fog. Calm. Felt old.”", "[sad] I was twenty-two."] },
    { id: 'stay', tier: 3, when: (c) => c.flags.lanterns, steps: ["Ferry's not going anywhere. I've decided.", "Council can write all the letters it likes. I'll run it till my knees go, and then I'll run it on my elbows."] },
  ],
  gossip: [
    "Fennel caught something in a jar last night and woke half the island telling us about it. It was a moth.",
    "Ines paints the point every day. Every day it's a different colour. The point's the same colour it's always been. Grey.",
    "Hollis left a pear on my bench last week. Didn't say anything. Just put it there and walked off. That's how you know it's a good pear.",
    "Marge is putting her prices up again. She says it's the ferry costs. I run the ferry. My costs haven't moved in a decade.",
  ],
  prefs(id, it) {
    if (['cod', 'monkfish', 'john_dory', 'conger'].includes(id)) return 'love';
    if (it.cat === 'fish') return it.where === 'sea' ? 'love' : 'like';
    if (it.cat === 'bug') return 'dislike';
    if (it.cat === 'relic' || it.cat === 'fruit') return 'like';
    if (it.cat === 'weed') return 'dislike';
    return 'neutral';
  },
  gift: {
    love: ["[surprised] ...That's a good fish. That's a very good fish.", "[think] Where'd you get — no. Don't tell me. I'd only be jealous."],
    like: ["Hm. Thank you. I'll find somewhere for it."],
    neutral: ["Right. Yes. That's a thing. Ta."],
    dislike: ["[annoyed] Take it back. Take it outside.", "We are outside. Take it further outside."],
    again: ["One's plenty. I'm not a museum."],
  },
  request: {
    pick: () => ({ cat: 'fish', where: 'sea', label: 'a sea fish' }),
    ask: ["Wouldn't say no to a fish for supper, if you're going out.", "Sea fish. Nothing from the pond. Pond fish taste of pond."],
    thanks: ["That'll do nicely.", "Here. For the trouble. Don't argue, it's rude."],
  },
  close: ["Hold on. I've got something.", "Barometer. Off the old boat. The needle sticks on “change”.", "[think] Which is honest of it, really.", "Take it. Go on. I'd only stare at it."],
  events: {
    bridge: ["Saw the bridge. Good timber.", "[think] Who paid? ...Hm. Well.", "Don't expect me to use it. I'll use it."],
    lanterns: ["Lanterns. Bit fancy.", "[happy] Walked home by them last night. Didn't trip once. First time in years."],
    lighthouse: ["[sad] I went up there again this morning. Just to look at it.", "Don't make a thing of it."],
  },
  knock: { night: ["It's gone ten. Whatever it is, it'll be the same in the morning."], day: ["He's not in. You can tell, because nobody's complaining."] },
};

// ======================================================================= JUNIPER
TALK.juniper = {
  intro: [
    "[surprised] Oh! Oh — you're here. You're actually here.",
    "Sorry, hi. I'm Juniper. I put the ad in. For the cottage. In the Leaflet, which is me. I'm the Leaflet.",
    "[shy] I mean I write it. I'm not literally a — you know what I mean.",
    { fx: { flag: 'gotKey' } },
    "Here's your key. It sticks a bit. You have to lift the door while you turn it, like it's shy.",
    "Can I ask — sorry, for the paper — what brought you out here? You don't have to say. People will just ask me, and I'd rather get it right.",
    { c: [
      ['I needed somewhere quiet.', ["[think] Quiet. Okay. “Newcomer seeks quiet.”", "No, that sounds like a lonely hearts thing. I'll workshop it."], { flag: ['cameFor', 'quiet'] }],
      ['Honestly? The rent.', ["[laugh] Ha! Okay, that's honest.", "I can't print that. Marge would put her prices up out of spite."], { flag: ['cameFor', 'rent'], pts: 2 }],
      ["I'm still working that out.", ["[happy] That's allowed. Most of us are still working it out.", "Bram's been working it out for sixty years."], { flag: ['cameFor', 'unsure'], pts: 1 }],
    ] },
    "Your cottage is just west of the square. The one with the green door. Well — it was green. It's more a feeling of green now.",
    "Marge's shop is right here, the noticeboard's by the bench, and everyone else is around. Go and say hello! They're nice. Mostly. They're nice in different ways.",
  ],
  greet(c) {
    if (c.weather === 'rain') return R(["Rain! Which means everyone's inside, which means nobody reads the noticeboard, which means — sorry. It's lovely. It's lovely rain.", "Do you think rain is news? I think rain is news. Marge says rain is weather."]);
    if (c.weather === 'snow') return R(["Is it settling? It's settling! I have to write about it. I write about it every year. It shouldn't be news. It's always news.", "My ears are frozen. Both of them. All the way up."]);
    if (c.tod === 'night') return R(["I'm not usually up this late. I'm always up this late. Deadline.", "Oh! Hi. I was just — walking. Thinking. Thinking-walking. It helps with headlines."]);
    if (c.tier === 0) return R(["[surprised] Oh! Hi. Sorry — are you busy? You look busy. I'll be quick. I'm never quick.", "Hi! Sorry, I was rehearsing an interview in my head and you walked into it.", "Morning! Or — is it still morning? I've been up since five. Time's gone strange."]);
    if (c.tier === 1) return R(["{name}! Hi. I was just thinking about you. Not in a strange way. In a “could this be a headline” way.", "Oh, hi! I saved you a copy. Of the Leaflet. I save everyone a copy, but I saved yours first."]);
    if (c.tier === 2) return R(["[happy] Oh good, it's you. I can stop doing my face.", "{name}! Thank goodness. I need a normal person to say a normal sentence to me."]);
    return R(["[happy] There you are. Can I just stand here with you for a second? I don't need to say anything. I'm going to say things. But I don't need to."]);
  },
  again: ["Hi again! Sorry. Hi.", "Oh, you're back. Did I say something weird earlier? I feel like I said something weird.", "[shy] Hello. Again. I'm going to stop saying hello so much."],
  tired: ["I would love to keep talking but I've got four column inches and no column. Tomorrow?", "[shy] I need to go and write all this down before I forget it. Not in a weird way."],
  watch(c) {
    if (c.flags.projectGiver && c.flags.projectGiverToday) return null;
    return null;
  },
  topics: [
    { id: 'leaflet', tier: 0, steps: ["The Leaflet comes out every Thursday. Well, most Thursdays. Some Fridays. Once on a Tuesday, which we don't talk about.", "It's one page. Both sides. I'd do more, but the copier at Marge's eats anything over two sheets.", "Do you — would you read it? You don't have to say yes.", { c: [
      ['Of course.', ["[happy] Okay. Okay! Then I'll have at least — let me count — three readers.", "That's a fifty percent increase."], { pts: 3 }],
      ['Depends what is in it.', ["[think] That's fair. That's actually really fair.", "I'll make it good. Better. I'll make it better."]],
    ] }] },
    { id: 'headline', tier: 0, steps: ["Do you think “Pear Season Begins” is too dramatic for a headline?", "[think] It's not really a beginning. The pears were always there. They just got more... pear."] },
    { id: 'bram', tier: 0, steps: ["Bram won't do an interview. I've asked eleven times. Twelve, if you count the time I just stood near him with a notebook.", "[annoyed] He said “no comment” about the weather. About the weather!"] },
    { id: 'board', tier: 0, steps: ["Have you seen the noticeboard? By the bench?", "The footbridge over the Cut came down in the February storm. We're collecting for new timber.", "If you put anything in, I'll print your name. Unless you'd rather I didn't. Some people would rather I didn't. Bram has asked me in writing."] },
    { id: 'home', tier: 1, steps: ["I grew up here. Left for college. Came back.", "Everyone thinks I came back because I couldn't hack it.", "[sad] I came back because I missed being the person who knows who's ill and brings soup. You can't be that in a city. There are too many people who need soup."] },
    { id: 'mention', tier: 1, steps: [(c) => `I put you in the Leaflet. Small mention, page two. “A New Neighbour.” I said you came for ${REASON[c.flags.cameFor] || 'reasons of your own'}.`, { c: [
      ["That's fine.", ["[happy] Oh good. I'd been worrying about it since Tuesday."]],
      ['You could have asked first.', ["[sad] I — yes. You're right. I should have.", "I'm sorry. That's the thing about a small paper. You forget it's real.", "Next time I'll ask. I'll write it on my hand."], { flag: 'juniperAsks', pts: 1 }],
    ] }] },
    { id: 'marge', tier: 1, steps: ["Marge says the Leaflet is “mostly weather and feelings.”", "[think] Which, to be fair. That's most of life."] },
    { id: 'fennel', tier: 1, steps: ["Fennel sent me a correction last week. Two pages.", "I'd written “bug” when I meant “beetle”. Apparently that's like calling a cat a mammal.", "[think] Which it is? I didn't say that to her."] },
    { id: 'readers', tier: 2, steps: ["Can I tell you something embarrassing? I don't think anyone reads it.", "I leave copies on the bench and in Marge's and on the ferry, and then they're gone. But I don't know if they're read, or just... taken. For fires.", { c: [
      ['I read it.', ['[surprised] You do? Which bit?', { c: [
        ['The tide tables.', ["[laugh] Ha. Everyone says the tide tables."]],
        ['The bit about the pears.', ["[happy] The pears! I knew that was a good one."], { pts: 2 }],
      ] }], { pts: 2 }],
      ["I bet someone's keeping them.", ["[think] You think? That's — I'd like that.", "Even if it's for fires. At least they were warm."], { pts: 1 }],
    ] }] },
    { id: 'mum', tier: 2, steps: ["My mum did the Leaflet before me. It was called The Larkspur Weekly then, but it came out monthly, so.", "She'd have liked you. She liked people who didn't fill silences.", "[shy] I fill all of them. You've probably noticed."] },
    { id: 'tin', tier: 3, when: (c) => c.flags.knowsTin, steps: ["Something strange happened. Bram asked me — Bram, asked me — if I had a spare copy of the issue from last March. Because he's “missing one.”", "Missing one! What does that even mean? Do you know what that means?", { c: [
      ['No idea.', ["[think] Hm. Well. If you find out, it's off the record. Unless it's wonderful. Then it's on the record."], { pts: 1, flagFor: ['bram', 1] }],
      ['He keeps every issue.', ["[surprised] He — every issue? Bram? In a — oh no.", "[sad] Oh, I'm going to — give me a second.", "[happy] Okay. Okay. I'm fine. I'm not putting this in the paper. I'm going to want to so badly."], { pts: 3, flag: 'juniperKnowsTin' }],
    ] }] },
    { id: 'stay', tier: 3, steps: ["Are you staying? Sorry. I ask everyone that.", "Usually it's people who are leaving. I just like to know who to save copies for.", { c: [
      ["I'm staying.", ["[happy] Okay. Good. I'll start a pile."], { pts: 2 }],
      ['I think so.', ["[happy] “I think so” is how everyone here started. Even Bram. Especially Bram."]],
    ] }] },
  ],
  gossip: [
    "Did you know Hollis still sets two cups out at breakfast? I don't think he knows he does it. I'd never write that. I just think about it.",
    "Wes knocked at three in the morning to tell me the moon looked “like it was listening.” I wrote it down. I don't know what for.",
    "Ines asked me not to put her painting in the paper again. She said it was “unfinished.” I said everything's unfinished. She said that was very Leaflet of me. I think it was a compliment.",
    "Marge has started stocking a second kind of biscuit. Nobody knows why. I'm not saying it's a story. I'm saying it's a development.",
  ],
  prefs(id, it) {
    if (it.cat === 'flower') return 'love';
    if (it.cat === 'relic') return 'love';
    if (it.cat === 'fruit' || it.cat === 'shell') return 'like';
    if (it.cat === 'bug' || it.cat === 'weed') return 'dislike';
    return 'neutral';
  },
  gift: {
    love: ["[surprised] Oh — oh, that's — for me?", "[happy] I'm going to describe this in far too much detail later. Sorry in advance."],
    like: ["[happy] That's really kind. I'll put it by the typewriter so it can watch me struggle."],
    neutral: ["Oh! Thank you. I'll find a place for it. I'm good at finding places."],
    dislike: ["[surprised] Oh. It's — moving. It's still moving.", "[shy] That's fine! I'll just hold it. At arm's length. Forever."],
    again: ["You already gave me something today! I'm still recovering from that one."],
  },
  request: {
    pick: () => R([{ cat: 'flower', label: 'some flowers' }, { cat: 'relic', label: 'something old you dug up' }]),
    ask: (w) => [w.cat === 'flower' ? "Can I ask a favour? Could you bring me some flowers? For the desk. The desk is very sad. I'm not saying I'm sad. I'm saying the desk is." : "Can I ask a favour? I'm doing a history column. Could you bring me something old you dig up? Anything. The older the better. The older the column."],
    thanks: ["[happy] Oh, perfect. Perfect! You're perfect. Sorry. That was a lot.", "Here — I can't pay much. But it's something."],
  },
  close: ["I want you to have something. Don't laugh.", "It's the first issue I ever did on my own. Framed.", "[laugh] There's a typo in the headline. It says “Larskpur.”", "[shy] I couldn't throw it out. I want you to have it. Mostly so I don't have to look at the typo."],
  events: {
    bridge: ["THE BRIDGE!", "[shy] Sorry. The bridge.", "I've already written four headlines. “Bridging the Gap” is the worst one and I'm going to use it."],
    lanterns: ["The lanterns! I went out at night just to walk under them.", "Then I wrote about walking under them. Then I walked under them again to check I'd got it right."],
    lighthouse: ["Front page. Whole page. Both sides.", "[happy] Bram said “don't.” He said it smiling. I have a witness. You."],
  },
  knock: { night: ["[surprised] One second! — oh, it's you. I'm in my writing socks.", "Can we do this tomorrow? The socks are a whole situation."], day: ["There's a note on the door: OUT. BACK SOON. PROBABLY."] },
};

// ======================================================================= WES
TALK.wes = {
  intro: [
    "Hey. You're new. You walk like someone who hasn't learned where the loose boards are yet.",
    "Wes. I live on the boat. Well. It's a boat with a house on it. Or a house that floats. Depends how I'm feeling.",
    "You fish?",
    { c: [
      ['A bit.', ["[happy] A bit's the right amount. More than a bit and it starts fishing you."]],
      ['Not really.', ["Good. Then you'll learn it properly. By being bad at it for ages."], { pts: 1 }],
    ] },
    "Come and find me after dark. That's when the sea says the interesting things.",
  ],
  greet(c) {
    if (c.weather === 'rain') return R(["Rain's good. The surface gets noisy and the fish stop worrying.", "I like it when the rain hits the water. Sounds like the sea's being applauded."]);
    if (c.weather === 'snow') return R(["Snow on the sea. It just disappears. Must be nice, landing somewhere that big.", "[think] It's so quiet when it snows. Like the island's holding its breath."]);
    if (c.tod === 'evening') return R(["Evening. Light's going. Good. I see better when there's less of it.", "Hey. The tide's turning. You can hear it if you stop talking. Not you. Me. I'll stop."]);
    if (c.tier === 0) return R(["Hey.", "Shh — no, sorry, you're fine. Thought I had something. I didn't.", "Oh. Hey."]);
    if (c.tier === 1) return R(["{name}. Sit if you want. The pier doesn't mind.", "Hey. Nothing's biting. That's fine. I'm not here for that, mostly."]);
    if (c.tier === 2) return R(["[happy] Hey, it's you. I was hoping it'd be you. Or a fish. You're better company than most fish.", "{name}. Come here. Look at the water. No, really look at it."]);
    return R(["[happy] There you are. I saved you the good spot. It's the same as all the other spots. But I saved it."]);
  },
  again: ["Still up?", "We don't have to talk. That's allowed out here.", "Mm. Hey."],
  tired: ["I'm going to go quiet for a bit. It's not you. It's the hour.", "Let's just listen for a while. You can stay."],
  watch(c) { return c.today.fish && Math.random() < 0.5 ? `Was that a ${c.today.fish} you had earlier? I heard the splash from here. Good splash.` : null; },
  topics: [
    { id: 'weather', tier: 0, steps: ["Do you think the fish think we're the weather?", "Like — something comes down from above, takes one of them away. Must look like a storm. A very specific storm.", { c: [
      ["That's dark.", ["[laugh] Yeah. Sorry. It's late. Things get dark when it's late. That's sort of the point of late."]],
      ['Probably.', ["[think] Yeah. I try to be a polite storm."], { pts: 1 }],
    ] }] },
    { id: 'bram', tier: 0, steps: ["Bram says I'm wasting my life fishing at night.", "He says it at three in the afternoon, when I'm asleep. So he's saying it to a door.", "[laugh] The door tells me later."] },
    { id: 'planet', tier: 0, steps: ["See that one, low over the water? That's not a star. It's a planet.", "[think] I can never remember which. I like not knowing. It gives me something to do."] },
    { id: 'mum', tier: 1, steps: ["My mum worked Bram's boat, back when he did more than two runs a week.", "She taught me knots before I could read. I still read slow.", "[happy] I can tie a bowline in the dark, though. Priorities."] },
    { id: 'fennel', tier: 1, steps: ["Fennel comes down some nights with a jar and a lamp. We don't talk much.", "She catches moths, I catch fish, and at the end we compare.", "[laugh] She always wins. Moths are dumber than fish. Don't tell her I said that. She'll explain why I'm wrong for an hour."] },
    { id: 'nights', tier: 1, steps: ["People ask, why nights.", "In the day everything's asking you for something. At night it's just you and the water, and the water doesn't need you at all.", "[think] It's restful. Not being needed."] },
    { id: 'leave', tier: 2, steps: ["I almost left once. Got as far as the station on the mainland. Sat there four hours.", "Then I got the ferry back.", "[sad] Bram didn't say anything. He just didn't charge me."] },
    { id: 'miss', tier: 2, steps: ["Can I ask you something?", "Do you ever miss things that haven't happened yet?", { c: [
      ['All the time.', ["[surprised] Yeah? Okay. Good.", "[happy] I thought it was just me."], { pts: 3 }],
      ['What do you mean?', ["[think] Like... knowing tonight's going to be a good one, and missing it before it's over.", "Never mind. It's a night thing."]],
    ] }] },
    { id: 'eye', tier: 3, steps: [(c) => c.flags.lighthouse ? "It's on. I keep looking up to check, like it might change its mind." : "My mum used to say the lighthouse was the island keeping one eye open.", (c) => c.flags.lighthouse ? "[happy] It won't. I know it won't. I just like checking." : "[sad] I'd like to see it lit again. Not for the boats. Just to know something's looking."] },
    { id: 'glad', tier: 3, steps: ["I'm glad you came.", "[shy] I don't — I don't say that. To people.", "But you came, and it's been better. That's all. That's the whole thing."] },
  ],
  gossip: [
    "Marge leaves the back light on in the shop all night. Says it's to put off burglars. There's never been a burglar. I think it's so I can see the path home.",
    "Ines came down at dawn once to paint the water. Stood there an hour. Didn't paint anything. Said she was “listening to it first.” I liked her a lot after that.",
    "Hollis talks to his plants. I talk to fish. Juniper talks to everyone. Bram talks to the weather. Fennel talks to bugs. Nobody here really talks to people. It works out.",
  ],
  prefs(id, it) {
    if (it.cat === 'relic' || id === 'glass_blue' || id === 'glass_green' || id === 'whelk' || id === 'mermaids_purse') return 'love';
    if (it.cat === 'fruit' || it.cat === 'shell') return 'like';
    if (it.cat === 'flower' || it.cat === 'weed') return 'dislike';
    return 'neutral';
  },
  gift: {
    love: ["[surprised] Oh. Oh, that's — where did this come from?", "[think] Do you think it remembers? Sorry. Thank you. I'm going to look at this for a long time."],
    like: ["Nice. That's nice. Thanks."],
    neutral: [(c) => c.giftCat === 'fish' ? "[laugh] I've got a lot of fish. But it's nice that you thought of me. Really." : "Thanks. I'll... yeah. Thanks."],
    dislike: ["Thanks.", "[sad] They'll be gone in a couple of days, you know. Flowers. Sorry. That's a thing I think about."],
    again: ["You already gave me something. I'm still holding it, in my head."],
  },
  request: {
    pick: () => ({ cat: 'fruit', label: 'some fruit' }),
    ask: ["Could you bring me some fruit sometime? Any kind.", "[shy] I keep forgetting to eat things that aren't fish."],
    thanks: ["[happy] You remembered. People don't usually.", "Here. It's not much. I don't really keep money in the house. It's mostly in jars."],
  },
  close: ["Hang on. Wait there.", "Glass float. Washed up the night I came back from the mainland.", "It's been on my windowsill ever since. I think it should be on yours now.", "[shy] Don't say anything. Just take it."],
  events: {
    bridge: ["Walked over the new bridge at four this morning. Just stood in the middle.", "[think] Water sounds different from up there. Like it's talking about you instead of to you."],
    lanterns: ["The lanterns are nice.", "[shy] I'll miss the dark a bit. Don't tell anyone. They'll think I'm against light."],
    lighthouse: ["I didn't sleep. I sat on the pier and counted the sweeps.", "[happy] Four thousand and something. I lost count. That's how you know it's good."],
  },
  knock: { day: ["[think] ...Mm. It's day. Come back when it's dark. Not in a spooky way. I'm just asleep.", "Who's — oh. Hey. I'm asleep. I'm talking, but I'm asleep."] },
};

// ======================================================================= MARGE
TALK.marge = {
  intro: [
    "You're the new one. The Whitlow place.",
    "Marge. This is my shop. I buy, I sell, I don't do credit, and I don't do “just looking” for longer than ten minutes.",
    "I'll buy fish. I'll buy insects, but I want them in a jar and I want the jar shut. Shells, fruit, anything you dig up that isn't somebody's cat.",
    "Shovel's on the wall if you need one. Three hundred. It's a good shovel. It'll outlive both of us.",
    { c: [
      ['Nice to meet you.', ["[think] Hm. We'll see. It's usually nice for the first month."]],
      ['Do you do discounts?', ['[annoyed] I do not.', "...For neighbours. Sometimes. After a year. If I like you. Don't count on any of those."], { pts: 1 }],
    ] },
  ],
  greet(c) {
    if (c.tier === 0) return R(["Buying or selling?", "Shop's open. Mind the step.", "Yes?"]);
    if (c.tier === 1) return R(["Morning, {name}. You've got that look. Selling, then.", "{name}. Wipe your feet. Thank you."]);
    if (c.tier === 2) return R(["There you are. I put something aside for — no, I didn't. Forget I said that.", "[happy] {name}. Good. A customer with manners."]);
    return R(["{name}. Sit down a minute, my feet are killing me and I want someone to complain to."]);
  },
  again: ["Back again? I'll start charging rent.", "Forgot something?"],
  tired: ["I've got stock to count. Out you go. Nicely.", "That's enough chat. The till won't count itself, and if it did I wouldn't trust it."],
  watch(c) { return null; },
  topics: [
    { id: 'boat', tier: 0, steps: ["Bram owes me a rowing boat. Thirty-one years now.", "[annoyed] Says it sank. Boats don't sink on their own. They sink because somebody took them out in a squall to prove a point."] },
    { id: 'prices', tier: 0, steps: ["People think island prices are high.", "Island prices are fair. Mainland prices are low because the mainland doesn't have to row everything over."] },
    { id: 'leaflet', tier: 0, steps: ["Juniper's paper. I stock it by the till. Free.", "I don't read it. I skim it.", "[think] Skimming's different. Skimming is professional."] },
    { id: 'ines', tier: 1, steps: ["The painter. Ines. Two years she's been here and she still says “the island” like it's a hotel.", "[think] Nice girl. Pays on time. Buys too much blue paint."] },
    { id: 'reason', tier: 1, steps: [(c) => c.flags.cameFor === 'rent' ? 'Juniper tells me you came for the rent.' : c.flags.cameFor === 'quiet' ? 'Juniper says you came for the quiet.' : "Juniper says you don't know why you came.",
      (c) => c.flags.cameFor === 'rent' ? "[think] Smart. Don't tell anyone else. They'll all want to come and then it'll be expensive." : c.flags.cameFor === 'quiet' ? "[laugh] Good luck with that. Juniper lives here." : "[think] That's the most honest thing anyone's ever put in that paper."] },
    { id: 'husband', tier: 1, steps: ["My husband ran this shop with me. Till he didn't.", "Ran off with a woman who sold lighthouse keyrings on the mainland.", "[annoyed] Lighthouse keyrings. I've never been so insulted by an object."] },
    { id: 'wes', tier: 2, steps: ["That otter doesn't eat properly.", "I leave a light on at the back, nights. So he can see the path.", "[annoyed] Don't tell him. He'll get ideas about being looked after."], fx: { flag: 'margeLight' } },
    { id: 'hard', tier: 2, steps: ["I know what people say. That I'm hard.", "I'm not hard. I'm the last shop. If I'm soft, I'm shut. Then you're all rowing to the mainland for matches."] },
    { id: 'truth', tier: 3, steps: ["I'll tell you something, since you've stuck around.", "I was in the boat. When it sank. Bram and me, thirty-one years ago. We'd been at the harvest dance.", "He was trying to prove the squall wasn't a squall.", "[sad] He swam me back. Whole way. Then told everyone it sank on its own, so nobody would ask why we were out together.", "[think] So he doesn't owe me a boat. I just like to say it. It's the only way I can bring it up."] },
    { id: 'glad', tier: 3, steps: ["You've been good for this place.", "[annoyed] Don't make a thing of it. I'm saying it once."] },
  ],
  gossip: [
    "Hollis bought six packets of sweet pea seed last week. In December. I didn't ask. You don't ask Hollis about sweet peas.",
    "Fennel brought a beetle in here in a matchbox to show me. I said, Fennel, this is a food shop. She said, so is a leaf. I couldn't argue.",
    "Bram came in for tea and left with tea and a tin of biscuits he says are for the ferry. There's no one on the ferry. He eats them.",
  ],
  prefs(id, it, price) {
    if (it.cat === 'bug') return 'dislike';
    if (it.cat === 'weed') return 'dislike';
    if (it.cat === 'flower') return 'like';
    if (price >= 700) return 'love';
    if (price >= 200) return 'like';
    return 'neutral';
  },
  gift: {
    love: ["[surprised] Well, now.", "[think] That's worth something. You know it's worth something? Then you mean it. Thank you."],
    like: ["Hm. That's thoughtful. I'll put it somewhere I'll see it."],
    neutral: ["Thank you. I'd have charged you for that, but thank you."],
    dislike: ["[annoyed] Not in my shop. Not on my counter. Not in my hands."],
    again: ["One a day. I'm not a charity, and neither are you."],
  },
  request: {
    pick: () => ({ cat: 'shell', label: 'a nice shell' }),
    ask: ["The window needs something. Bring me a nice shell for it, would you? Something with a bit of colour."],
    thanks: ["That'll do. That'll do very well.", "Here. And no, it's not a discount. It's a payment. There's a difference."],
  },
  close: ["Hold on, before you go.", "The brass bell off the old counter. I rang it forty years. I've a new one now. It's worse.", "[think] Your door needs announcing. Everyone's should."],
  events: {
    bridge: ["New bridge. Fine.", "Means people can get to the east side and back to my shop faster. I approve of anything that brings people to my shop."],
    lanterns: ["Lanterns. Now people can find my shop in the dark.", "[annoyed] Not that I'm open in the dark."],
    lighthouse: ["[sad] I watched it come on from the upstairs window.", "I didn't cry. I had something in my eye. Thirty-one years of something."],
  },
  knock: { night: ["The sign says closed. Closed means closed.", "[think] ...Unless it's an emergency. Is it an emergency?", "Then it's closed. Goodnight."] },
};

// ======================================================================= FENNEL
TALK.fennel = {
  intro: [
    "Don't move.",
    "[think] ...Okay. You can move. It was a lacewing. It's gone. You didn't know it was there. That's fine. Most people don't.",
    "I'm Fennel. I study insects. Not officially. Officially I study by post, which is the same, but with stamps.",
    "[surprised] You don't have a net.",
    "You should have a net. You can have my old one. I don't need it. I have a better one.",
    "[shy] That sounded rude. It's just true.",
    { fx: { tool: 'net' } },
    "Go slowly near them. If you rush, they leave. That's true of most things, actually. I read that somewhere. Or I thought it. I can't tell any more.",
    { c: [
      ['Thanks, Fennel.', ["Yes.", "[shy] You're welcome. I forget that part."]],
      ['Why insects?', ["Because there are more of them than anything else, and almost nobody's paying attention.", "Someone should be paying attention."], { pts: 2 }],
    ] },
  ],
  greet(c) {
    if (c.tod === 'night') return R(["Shh. Moth trap's on. They're coming. Don't stand in the light. You're bigger than the moon.", "Hi. Keep your voice down. Not for me. For the moths. Actually it doesn't matter to the moths. Habit."]);
    if (c.weather === 'rain') return R(["Rain's good for worms and bad for butterflies. Everyone has a different day.", "My notebook's wet. Everything I wrote this morning is now a watercolour."]);
    if (c.weather === 'snow' || c.season === 'winter') return R(["Most insects are asleep right now. Diapause. It's like sleep, but more serious. I'm in a sort of diapause too. Out of respect.", "There are springtails on the snow. Tiny. Black. Jumping. Come and look. No — slower."]);
    if (c.tier === 0) return R(["Hi. You're standing on a beetle's route. It's fine. It'll go round.", "Hi. I'm busy. I can talk while busy."]);
    if (c.tier === 1) return R(["{name}. Did you know crickets hear with their front legs? Just below the knee. I'm going to keep telling people until it's common knowledge.", "Hi. I counted forty-one ants on the path this morning. That's not interesting. I'm just telling you."]);
    if (c.tier === 2) return R(["[happy] Oh, good. It's you. You don't do the face when I talk about larvae.", "{name}. Hi. I saved a fact for you."]);
    return R(["[happy] {name}! I found something. Not for you. Well. A bit for you. Come and look."]);
  },
  again: ["Yes?", "We talked already. Not complaining. Just noting.", "Hi again. That's a pattern."],
  tired: ["I need to write things down now. All of them. Before they leave my head. Bye.", "[think] I think that's all my words for today. I used a lot on the beetle."],
  watch(c) { return c.today.bug ? `You caught a ${c.today.bug} today. I saw. Did you let it see the sky before you put it away? That's my rule. You don't have to have my rule.` : null; },
  topics: [
    { id: 'ladybird', tier: 0, steps: ["Ladybirds bleed from their knees when they're frightened. It's called reflex bleeding. It tastes awful, so birds leave them alone.", "I didn't taste it. I read about it.", "[shy] ...Once. Not on purpose."] },
    { id: 'moths', tier: 0, steps: ["Moths don't actually love lamps. The best idea right now is that they keep their backs to the brightest thing, because for millions of years that was the sky.", "Then we invented lamps. So they tilt the wrong way and circle them.", "[think] I think about that a lot. Doing the right thing in the wrong world."] },
    { id: 'why', tier: 0, steps: ["Why did you move here? People don't move here. They leave.", (c) => c.flags.cameFor ? `Juniper said it was ${REASON[c.flags.cameFor]}. I don't trust anything I haven't observed myself.` : "I'm asking for data.", { c: [
      ["I'm still deciding.", ["[happy] Good. That's the scientific attitude."], { pts: 1 }],
      ['You stayed.', ["I was born here. That doesn't count. That's just where the egg was."]],
    ] }] },
    { id: 'post', tier: 1, steps: ["I do my course by post. Every month they send a booklet and I send back an essay.", "My last one was about woodlice. Not all woodlice roll into balls, by the way. Only some.", "[annoyed] People get really upset when I tell them that."] },
    { id: 'wes', tier: 1, steps: ["Wes tells me where the moths are. He's good at noticing things.", "[think] He pretends he isn't. That's also a kind of noticing."] },
    { id: 'juniper', tier: 1, steps: ["Juniper wrote “bug” when she meant “beetle”. I sent a correction. She printed it.", "[happy] She's a good journalist. Her spelling of Coleoptera needs work."] },
    { id: 'dragonfly', tier: 1, steps: ["Dragonflies catch something like nine out of every ten things they go after. Lions manage about one in four.", "[think] I'd rather be a dragonfly than a lion. That's not a joke. I've thought about it."] },
    { id: 'friends', tier: 2, steps: ["I don't have many friends. I'm not sad about it. I'm just telling you because it's data.", "[shy] Since you came, it's one more. That's also data.", { c: [
      ["I'm glad.", ['Okay. Good. Noted.'], { pts: 2 }],
      ['Only one?', ["[think] Hollis counts. And Wes, at night. So three. Three is a lot. For me."]],
    ] }] },
    { id: 'mum', tier: 2, steps: ["My mum thinks I should go to the mainland and do it properly. University.", "I would. But who'd count the moths here? Nobody. And then nobody would know.", { c: [
      ['You could do both.', ["[think] ...That's a reasonable hypothesis."], { pts: 2, flag: 'fennelBoth' }],
      ['The moths need you.', ["[happy] Thank you. That's what I keep saying and everyone laughs."], { pts: 1 }],
    ] }] },
    { id: 'name', tier: 3, steps: ["I'm going to name something after you, if I ever discover a species. Unlikely. Not impossible. There are millions nobody's described yet.", "Most of them are beetles. So it'll probably be a beetle. Is that okay?", { c: [
      ["I'd be honoured.", ["[happy] Good. I'll make it a nice beetle."], { pts: 2 }],
      ['Make it a big one.', ["[laugh] I can't choose the size. That's not how it works. But I'll look for a big one."], { pts: 2 }],
    ] }] },
    { id: 'applied', tier: 3, when: (c) => c.flags.fennelBoth, steps: ["I applied. To the university. The distance course. A proper one.", "[shy] Don't tell Juniper yet. She'll make it a headline, and then if I don't get in it'll be a headline."] },
  ],
  gossip: [
    "Hollis lets me take the aphids off his roses. He says it's a favour to him. It's a favour to me. The aphids disagree.",
    "Marge says insects aren't allowed in the shop. Insects are already in the shop. There are spiders behind the flour. I didn't tell her. They're doing good work.",
    "Ines asked me what colour a butterfly's wing is. I said it depends on the angle. She had to go and lie down.",
  ],
  prefs(id, it) {
    if (it.cat === 'bug') return 'love';
    if (it.cat === 'relic') return 'like';
    if (it.cat === 'flower') return 'neutral';
    if (it.cat === 'weed') return 'like';
    return 'neutral';
  },
  gift: {
    love: ["[surprised] Oh. Oh. Do you know what this is?", "[happy] Of course you do. You caught it. But do you know? Sit down. No — stand. I'll tell you anyway."],
    like: [(c) => c.giftCat === 'weed' ? "Nettles! Peacock caterpillars eat these. You've brought me a restaurant." : "[think] Not an insect. But I'll allow it."],
    neutral: [(c) => c.giftCat === 'flower' ? "Flowers are just insect restaurants. Thank you for the restaurant." : "Thank you. I don't know what to do with it, but thank you."],
    dislike: ["Thank you. I'm going to give this to someone who wants it. That's not rude. It's efficient."],
    again: ["You've already given me something today. I'm still processing it."],
  },
  request: {
    pick: (c) => ({ cat: 'bug', label: 'an insect' }),
    ask: ["Could you catch me an insect? Any kind. I need one for an essay.", "[think] I'll let it go after. Probably. Definitely. Probably."],
    thanks: ["[happy] Good specimen. Good legs. All six.", "Here. That's what the course pays per specimen. Well. It's what I'm paying. The course pays nothing."],
  },
  close: ["Wait. I made you something.", "It's a specimen case. Everything in it I found on the island, so it's sort of a map.", "The labels are in Latin. And in English underneath, for you.", "[shy] You don't have to put it up. You can put it up."],
  events: {
    bridge: ["The meadow past the bridge has seven kinds of grasshopper I couldn't reach before. Eight, maybe.", "[happy] Thank you. Genuinely. That's not an insect fact. That's just thank you."],
    lanterns: ["The lanterns are a disaster for my moth trap.", "[think] They're also the best thing that's happened to the moths in years. I have very mixed data."],
    lighthouse: ["The moths lost their minds. I got eleven new records in one night.", "[happy] Best night of my life. Also everyone was there. That was nice too. Second best thing."],
  },
  knock: { night: ["[think] ...I'm asleep. This is me asleep. Come back in daylight, please."] },
};

// ======================================================================= INES
TALK.ines = {
  intro: [
    "[surprised] Oh — sorry, don't look at it. It's not finished. It's never finished. That's my whole technique.",
    "Ines. I paint. Badly, mostly, but in a very committed way.",
    "You're the new one. How are you finding it? Be honest. I found it unbearable for the first three months.",
    { c: [
      ["It's beautiful here.", ["[think] It is. That's the problem. You can't paint beautiful. It just comes out like a postcard."]],
      ["It's very quiet.", ["[laugh] Isn't it? I kept waiting for something to happen.", "Then I realised the thing that happens is the tide. Twice a day. That's the news."], { pts: 1 }],
      ['Ask me in three months.', ["[happy] Ha. Deal. I'll write it down. Juniper's rubbing off on me."], { pts: 2 }],
    ] },
  ],
  greet(c) {
    if (c.weather === 'rain') return R(["Rain. Everything goes grey and suddenly I have all the right colours.", "I'm hiding under the easel. It doesn't work. I'm doing it anyway."]);
    if (c.weather === 'snow') return R(["Snow's impossible to paint. It isn't white. It's every colour pretending to be white.", "My water jar froze. I'm painting with tea. It's going surprisingly well."]);
    if (c.tod === 'night') return R(["Can't sleep. I was lying there redesigning my whole life. Thought I'd walk instead.", "Hello, night person. I didn't know you were one of us."]);
    if (c.tier === 0) return R(["Hi. Careful — wet paint. On me, mostly.", "Oh, hello. I'm pretending to work, so you're not interrupting anything."]);
    if (c.tier === 1) return R(["{name}. Come and tell me if this looks like a rock.", "Hi. Stand there. No, there. You're blocking the light in a useful way."]);
    if (c.tier === 2) return R(["[happy] Thank God, a person. I've been talking to a seagull for an hour. It had opinions.", "{name}! Good. I need a second pair of eyes and mine are tired."]);
    return R(["[happy] {name}! Come here, look at this. No, don't — okay, look. Is it terrible? You can say."]);
  },
  again: ["Back again? You're going to start turning up in the paintings.", "Hello again. The rock still looks like a rock's cousin."],
  tired: ["I have to get this down before the light goes. Talk tomorrow?", "[think] I'm going to go quiet and stare at the sea now. It's not personal. It's process."],
  watch(c) { return null; },
  topics: [
    { id: 'rock', tier: 0, steps: ["I've painted that same rock forty times.", "[annoyed] It still doesn't look like a rock. It looks like a rock's cousin who's heard about rocks."] },
    { id: 'eaten', tier: 0, steps: ["In the city, people ask what you do. Here they ask if you've eaten.", "[laugh] I'm still not used to it. I keep answering “I'm a painter” and Hollis just hands me a pear."] },
    { id: 'marge', tier: 0, steps: ["Marge thinks I'm “still city.” I've been here two years. I own wellies. I've learned to gut a mackerel.", "[shy] Badly. But I've learned."] },
    { id: 'reason', tier: 1, steps: ["Do you want the real reason I came here?", { c: [
      ['Only if you want to tell me.', ["[think] That's a good answer. Most people say yes too quickly."], { pts: 2 }],
      ['Go on.', []],
    ] }, "I did packaging design. Eight years. Yoghurt, mostly.", "One morning I couldn't choose a shade of blue for a lid, and I sat in the stairwell until it got dark.", "[sad] So. Here. Choosing blues on purpose now."] },
    { id: 'hollis', tier: 1, steps: ["Hollis brings me pears and stands behind me while I paint. He never says anything about it. Then he leaves.", "[happy] It's the best review I've ever had."] },
    { id: 'wes', tier: 1, steps: ["Wes told me the sea's never the same twice. I said that's a cliché.", "He said clichés are just things that kept being true.", "[annoyed] I've been annoyed about it for a week."] },
    { id: 'finish', tier: 2, steps: ["I've never finished a painting here. Not one.", "I get close, and then I think — if I finish it, it's done, and then it's just a painting. It's not the sea any more.", { c: [
      ['Finish one anyway.', ["[think] ...Bully.", "[shy] Okay. Maybe."], { pts: 2, flag: 'inesPush' }],
      ["Then don't.", ["[laugh] Easy for you to say. You don't have eighty almost-paintings stacked in your kitchen."]],
    ] }] },
    { id: 'lonely', tier: 2, steps: ["Can I be honest? Sometimes I'm very lonely here.", "And sometimes I'm the least lonely I've ever been.", "[think] Usually on the same day."] },
    { id: 'staying', tier: 3, steps: ["I was going to give it a year. That was two years ago. I keep forgetting to leave.", "[happy] I think that's what staying is. Forgetting to leave, one day at a time."] },
  ],
  gossip: [
    "Juniper put my painting in the Leaflet. In black and white. It looked better in black and white. I hate that.",
    "Fennel told me the blue on some butterflies isn't pigment at all. It's the shape of the scales bending the light. There's no blue there. I had to go and lie down.",
    "Bram nodded at one of my paintings once. Just nodded. I've been chasing that nod for a year.",
  ],
  prefs(id, it) {
    if (it.cat === 'shell' || it.cat === 'relic') return 'love';
    if (it.cat === 'flower' || it.cat === 'fruit') return 'like';
    if (it.cat === 'bug' || it.cat === 'weed') return 'dislike';
    return 'neutral';
  },
  gift: {
    love: ["[surprised] Oh, look at the colour of it.", "[happy] I'm going to try to paint this and fail beautifully. Thank you."],
    like: ["[happy] That's lovely. Really. I'll put it in a jar on the sill."],
    neutral: [(c) => c.giftCat === 'fish' ? "A fish! Thank you. I'll... draw it, and then Hollis can eat it." : "Thank you. That's kind."],
    dislike: ["[surprised] It's — it's looking at me.", "[shy] Can you take it to Fennel? She'll love it more than I can. Sorry."],
    again: ["You've already given me something today. I'm still deciding where it goes. That takes me a week."],
  },
  request: {
    pick: () => ({ id: 'glass_green', label: 'green sea glass' }),
    ask: ["Could you find me some green sea glass? I want that green.", "[think] The one you can't mix. I've tried. I've made a lot of mud."],
    thanks: ["[happy] That's it. That's the green.", "Here. Take this. Don't argue. Artists are terrible with money, so let me be terrible with it at you."],
  },
  close: ["I finished one.", "The point, at dusk. It's done. It's not perfect. It's done.", "[shy] I'd like you to have it. You told me to finish one. Well. You didn't tell me. But you did."],
  events: {
    bridge: ["I walked across and painted the lighthouse from the other side.", "[think] It looked lonely. I mean that technically. Compositionally."],
    lanterns: ["The light from those lanterns is a sort of honey colour.", "[annoyed] I've been trying to mix it for two nights. I've made a great deal of brown."],
    lighthouse: ["I painted it that night. In the dark. It's mostly black with a stripe of yellow.", "[happy] It's the best thing I've ever done. Don't tell the yoghurt people."],
  },
  knock: { night: ["[think] I'm up. I'm not decent. I'm covered in cobalt. Tomorrow?"] },
};

// ======================================================================= HOLLIS
TALK.hollis = {
  intro: [
    "Ah. You'll be the new neighbour. Hollis. I do the gardens, more or less. Mine, and anyone's that'll let me.",
    "Patched your roof in the spring. It's not pretty, but it'll keep the weather on the outside, where it belongs.",
    "[sad] Ada — my wife — she'd have had a pie waiting for you. I'm not much for pies.",
    "[happy] I can offer you a pear.",
    { fx: { give: 'pear' } },
    { c: [
      ['Thank you.', ["Mm. Eat it standing up, outside. That's how they taste best. Don't ask me why."]],
      ['Your wife?', ["Gone four winters now.", "[happy] It's all right. You can say her name. People here stop saying it, and that's worse."], { pts: 2 }],
    ] },
  ],
  greet(c) {
    if (c.weather === 'rain') return R(["Rain. Lovely. Saves me a job. Saves everyone a job, if you're a plant.", "Don't mind me. I like standing in it. Ada used to say I was part fern."]);
    if (c.weather === 'snow' || c.season === 'winter') return R(["Everything's asleep under there. Bulbs and all. Waiting. They're better at it than people.", "Cold one. The ground's like iron. Nothing to do but plan. I like planning."]);
    if (c.tod === 'evening') return R(["Evening. I like this light. Ada called it the forgiving hour. Everything looks like it tried its best."]);
    if (c.tier === 0) return R(["Morning. Mind the borders, they're tender this week.", "Afternoon. Good day for it. Whatever it is."]);
    if (c.tier === 1) return R(["Ah, {name}. Come and stand here. Best view of the beans.", "Hello, {name}. You look like you've been busy. Good."]);
    if (c.tier === 2) return R(["[happy] There you are. I was just telling the roses about you. They're not great listeners."]);
    return R(["[happy] {name}. Sit a minute. No hurry. There's never any hurry here."]);
  },
  again: ["Still about? Good.", "We'll wear the words out, at this rate."],
  tired: ["I'll let you get on. I've got a hedge that thinks it's in charge.", "That's enough of me for one day. Go on. Enjoy the light."],
  watch(c) { return null; },
  topics: [
    { id: 'pears', tier: 0, steps: ["Ada planted those pears, forty years ago. They still lean east, toward the water.", "[happy] Stubborn. Like her. I've staked them and talked to them and they lean east regardless."] },
    { id: 'patience', tier: 0, steps: ["You can't hurry a garden. I've tried.", "[laugh] You end up with a lot of very anxious lettuce."] },
    { id: 'fennel', tier: 0, steps: ["Fennel takes the aphids off my roses. I tell her it's a favour to me. She thinks it's a favour to her.", "We're both right, which is how you know it's a good arrangement."] },
    { id: 'cups', tier: 1, steps: ["I still put two cups out in the morning. I know I do it. People think I don't know. I know.", "[sad] It's just nice to have the cup there. It's not sad. Or it's a bit sad.", "[happy] Most good things are a bit sad."] },
    { id: 'ines', tier: 1, steps: ["The painter. Ines. She's hard on herself.", "You can't say much to a person like that. But you can bring them pears."] },
    { id: 'bram', tier: 1, steps: ["Bram and I were at school together. He was a menace.", "[laugh] Still is. Quieter."] },
    { id: 'walk', tier: 2, steps: ["Ada used to walk out to the lighthouse every evening when it was lit. Said she was checking it hadn't blown out.", "It was electric. It couldn't blow out.", "[think] I think she just liked going somewhere and coming back."] },
    { id: 'ask', tier: 2, steps: ["Can I ask you something? Not now. Just — if you ever see the light come on again, out at the point.", "Come and tell me. Even if it's late."], fx: { flag: 'hollisAsked' } },
    { id: 'seeds', tier: 3, steps: ["I've been saving seed from Ada's sweet peas. Forty years. Same line.", "I'd like you to have some, when the spring comes.", "[happy] Plant them by your door. They'll climb anything. Like her."] },
    { id: 'told', tier: 3, when: (c) => c.flags.lighthouse && c.flags.hollisAsked, steps: ["You came and told me. About the light.", "I'd been watching from the window anyway. But you came.", "[happy] That's the thing about people here. They come and tell you. Even when you know."] },
  ],
  gossip: [
    "Marge pretends she doesn't like anyone. She knows everyone's birthday. Writes them on the calendar by the till. I've seen it.",
    "Wes came by at dawn once and helped me dig the potato bed. Didn't say a word. Then went to bed. Good lad.",
    "Juniper wrote about my beans last month. I've never been in the news before. The beans were very pleased.",
  ],
  prefs(id, it) {
    if (it.cat === 'fruit' || it.cat === 'flower') return 'love';
    if (it.cat === 'relic') return 'like';
    if (it.cat === 'weed') return 'like';
    return 'neutral';
  },
  gift: {
    love: ["[happy] Oh, now. That's a kindness.", "I'll put it on the table by the window. Where the morning gets to it."],
    like: [(c) => c.giftCat === 'weed' ? "[laugh] Nettles. Good for soup, if you're brave. Thank you, I mean it." : "[happy] Thank you. I'll think of you when I look at it."],
    neutral: [(c) => c.giftCat === 'bug' ? "Put it back in the garden on your way out, would you? It was probably working." : "Thank you. That's good of you."],
    dislike: ["Thank you. That's good of you."],
    again: ["You've given me plenty already. Keep some of your kindness for tomorrow."],
  },
  request: {
    pick: () => ({ cat: 'flower', label: 'some wildflowers' }),
    ask: ["Would you bring me some wildflowers when you're out? I want to see what's coming up on the far side of the island.", "My knees don't go that far any more. They send their regards."],
    thanks: ["[happy] Ah, look at that. They're early. Or I'm late.", "Here. For your trouble. Don't spend it all on Marge."],
  },
  close: ["I've something for you. Mind, it's heavy.", "A seedling off Ada's first pear. Potted it up in the autumn.", "[happy] It leans east already. Can't help it."],
  events: {
    bridge: ["Bridge'll want oiling every autumn. I'll do it.", "[happy] Don't argue. I like a job that comes round again."],
    lanterns: ["[happy] Ada would've liked the lanterns. She was always coming home in the dark and walking into my bean poles."],
    lighthouse: ["[sad] Forty years she walked out to it.", "[happy] I walked out to it last night. Didn't check whether it had blown out. I knew it hadn't."],
  },
  knock: { night: ["Bit late for visitors. Not too late for you. But I'm in my slippers, so let's say tomorrow."] },
};

// ======================================================================= cutscene: the lighthouse
export const FINALE = [
  { who: 'juniper', t: "Okay. Okay okay okay. Is everyone here? Bram, you're doing the switch, you said you'd —" },
  { who: 'bram', t: '[annoyed] I know what I said.' },
  { fx: { lightOn: true } },
  { who: 'hollis', t: '[happy] ...There she is.' },
  { who: 'wes', t: "[happy] Island's got its eye open again." },
  { who: 'marge', t: "[think] Well. It's bright. I'll say that for it. It's very bright." },
  { who: 'fennel', t: '[surprised] The moths are going to lose their minds.' },
  { who: 'ines', t: "Nobody move. I want to remember exactly how this looks." },
  { who: 'ines', t: '[happy] ...Okay. You can move.' },
  { who: 'bram', t: '{name}.' },
  { who: 'bram', t: "Thank you. I won't say it twice." },
  { who: 'juniper', t: "[happy] I'm putting that in the paper." },
  { who: 'bram', t: "[annoyed] Don't." },
  { who: 'juniper', t: '[laugh] Front page.' },
];

// ======================================================================= signs and things
export const SIGNS = {
  sign: ["“Larkspur. Population: fewer than you'd think. Mind the gulls.”", 'Someone has added, in pencil: “and the gap.”'],
  lighthouseLocked: ['The door is locked. A note pinned to it, faded: “Keeper\u2019s key returned to the council. Ask them.”', 'Under it, newer, in a hand you recognise as Bram\u2019s: “Don\u2019t.”'],
  lighthouseOn: ['The lamp turns slowly above you. You can hear it, faintly. A sort of patient hum.'],
  mothtrap: ["A white sheet stretched on poles, with a lamp at the top. A label in very small writing: “PLEASE DO NOT TURN OFF. THIS IS SCIENCE.”"],
  well: ['An old well. Someone has dropped a coin in it recently. You can just see it, a long way down.'],
  easel: ["Ines's easel. A half-finished sea, and a note tucked in the corner: “Not yet.”"],
  nets: ['Nets drying on a frame. They smell of salt and rope and something older.'],
  crates: ['Crates stamped MAINLAND, FRAGILE and, on one, THIS WAY UP, which is upside down.'],
  ferry: ['The ferry. The name on the side is Marigold, freshly painted, though nothing else on her is.'],
  houseboatDay: ['A sign hangs on the door: ASLEEP. COME BACK AFTER DARK. Under it, smaller: OR DON\u2019T. BOTH FINE.'],
  bench: ['A bench with a small brass plate: “For Ada, who always had somewhere to be, and came back.”'],
  garden: ["Hollis's garden. Everything in rows, everything labelled, everything forgiven."],
};
