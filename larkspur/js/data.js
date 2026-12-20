// Everything you can catch, find, buy or carry.
import { range } from './util.js';

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// look: drawing parameters used by art.js
export const FISH = [
  // sea
  { id: 'mackerel', name: 'Mackerel', where: 'sea', months: range(4, 10), price: 90, size: 2, w: 10, look: { shape: 'normal', c: '#3f7d86', c2: '#d9e6e2', pat: 'tiger' }, note: 'Striped like a deckchair. Bram says you eat them the day you catch them, and not a day later.' },
  { id: 'herring', name: 'Herring', where: 'sea', months: range(9, 3), price: 60, size: 2, w: 10, look: { shape: 'slim', c: '#5d7f99', c2: '#e3e9ee', pat: 'plain' }, note: 'They travel in silver crowds. This one wandered off from its crowd.' },
  { id: 'sea_bass', name: 'Sea bass', where: 'sea', months: range(4, 11), price: 220, size: 3, w: 6, look: { shape: 'normal', c: '#7c8b95', c2: '#e2e6e6', pat: 'plain' }, note: 'Marge says every boat in the harbour brings her bass. Every boat is not me.' },
  { id: 'pollock', name: 'Pollock', where: 'sea', months: ALL, price: 120, size: 3, w: 7, look: { shape: 'normal', c: '#6d7b4f', c2: '#d6d8be', pat: 'line' }, note: 'Greenish, plain, and honestly quite pleased with itself.' },
  { id: 'flounder', name: 'Flounder', where: 'sea', months: ALL, price: 140, size: 3, w: 6, look: { shape: 'flat', c: '#8a7558', c2: '#c9b38f', pat: 'spots' }, note: 'Both eyes on one side. It started life the normal way round and one eye moved over.' },
  { id: 'mullet', name: 'Grey mullet', where: 'sea', months: range(5, 10), price: 110, size: 3, w: 6, look: { shape: 'normal', c: '#7e8a91', c2: '#dfe3e2', pat: 'lines' }, note: 'Drifts round the harbour like it owns a boat.' },
  { id: 'garfish', name: 'Garfish', where: 'sea', months: range(5, 9), price: 260, size: 3, w: 3, look: { shape: 'needle', c: '#3e7a7a', c2: '#cfe3dc', pat: 'plain' }, note: 'Its bones are green. Actually green. Fennel did not believe me until she saw.' },
  { id: 'gurnard', name: 'Red gurnard', where: 'sea', months: range(6, 10), price: 320, size: 3, w: 3, look: { shape: 'gurnard', c: '#c4513d', c2: '#f0c3a8', pat: 'plain' }, note: 'Grunts when you land it. A real noise, like Bram before his tea.' },
  { id: 'cod', name: 'Cod', where: 'sea', months: range(11, 3), price: 400, size: 4, w: 4, look: { shape: 'normal', c: '#8f8a62', c2: '#e4dfc6', pat: 'speckle' }, note: "Bram's favourite. He would never say so out loud." },
  { id: 'whiting', name: 'Whiting', where: 'sea', months: range(10, 3), price: 80, size: 2, w: 8, look: { shape: 'slim', c: '#a5a69a', c2: '#eeeee6', pat: 'plain' }, note: 'Pale and polite. Nobody has ever been surprised by a whiting.' },
  { id: 'conger', name: 'Conger eel', where: 'sea', months: ALL, hours: [19, 5], price: 650, size: 5, w: 2, look: { shape: 'eel', c: '#4e5458', c2: '#b9bcb6', pat: 'plain' }, note: 'Long enough that you have to decide which end to hold.' },
  { id: 'john_dory', name: 'John Dory', where: 'sea', months: range(6, 11), price: 1200, size: 3, w: 1, look: { shape: 'tall', c: '#a99c6e', c2: '#e6dcc0', pat: 'thumb' }, note: 'A dark spot on its side, like someone pressed a thumb there. There is an old story about whose.' },
  { id: 'monkfish', name: 'Monkfish', where: 'sea', months: range(11, 4), hours: [18, 6], price: 1500, size: 5, w: 1, look: { shape: 'monk', c: '#7a6450', c2: '#c8b39b', pat: 'speckle' }, note: 'Mostly mouth. Bram laughed out loud when he saw it. Out loud.' },
  { id: 'lumpsucker', name: 'Lumpsucker', where: 'sea', months: range(2, 5), price: 700, size: 3, w: 1, look: { shape: 'round', c: '#6f8a54', c2: '#d2dcae', pat: 'bumps' }, note: 'It sticks itself to rocks with a sucker on its belly. Fair enough, honestly.' },
  // river
  { id: 'minnow', name: 'Minnow', where: 'river', months: ALL, price: 20, size: 1, w: 12, look: { shape: 'slim', c: '#7c8a6a', c2: '#e1e2cf', pat: 'bars' }, note: 'Small, quick, and entirely unbothered by me.' },
  { id: 'stickleback', name: 'Stickleback', where: 'river', months: range(3, 10), price: 35, size: 1, w: 8, look: { shape: 'normal', c: '#6c7d55', c2: '#d9734f', pat: 'spines' }, note: 'Three spines on its back. Fennel says the males build nests. Fish nests.' },
  { id: 'trout', name: 'Brown trout', where: 'river', months: range(3, 10), hours: [5, 21], price: 300, size: 3, w: 5, look: { shape: 'normal', c: '#8e7a4b', c2: '#ead8a8', pat: 'redspots' }, note: 'Spotted red and black, like it was flicked with two brushes.' },
  { id: 'grayling', name: 'Grayling', where: 'river', months: range(6, 2), price: 450, size: 3, w: 3, look: { shape: 'sail', c: '#7d8590', c2: '#dfe1e3', pat: 'speckle' }, note: 'A tall sail of a fin. They say a fresh one smells faintly of thyme. It does.' },
  { id: 'eel', name: 'Eel', where: 'river', months: range(4, 11), hours: [19, 5], price: 500, size: 4, w: 3, look: { shape: 'eel', c: '#5c5a3c', c2: '#c8c29a', pat: 'plain' }, note: 'Crossed an ocean to reach this river. I caught it in about a minute. I feel a bit bad.' },
  { id: 'salmon', name: 'Salmon', where: 'river', months: range(9, 12), price: 900, size: 4, w: 1, look: { shape: 'normal', c: '#7a8590', c2: '#e9e4dc', pat: 'xspots' }, note: 'Came back to the river it was born in. Found it by smell, as far as anyone knows.' },
  // pond
  { id: 'roach', name: 'Roach', where: 'pond', months: ALL, price: 40, size: 2, w: 10, look: { shape: 'normal', c: '#8c9399', c2: '#e2e2dd', pat: 'redfin' }, note: 'Silver, red-finned, and the reason most people think they can fish.' },
  { id: 'rudd', name: 'Rudd', where: 'pond', months: range(4, 10), price: 60, size: 2, w: 8, look: { shape: 'normal', c: '#a68f4d', c2: '#efe0b0', pat: 'redfin' }, note: 'Red fins and gold eyes. Overdressed for a pond.' },
  { id: 'tench', name: 'Tench', where: 'pond', months: range(4, 10), price: 280, size: 3, w: 4, look: { shape: 'normal', c: '#55693c', c2: '#b9c48b', pat: 'plain' }, note: 'Hollis calls it the doctor fish. Old story says other fish rub against it to get well.' },
  { id: 'perch', name: 'Perch', where: 'pond', months: ALL, price: 120, size: 2, w: 7, look: { shape: 'normal', c: '#7b8a45', c2: '#e3dca0', pat: 'bars' }, note: 'Dark stripes and a spiky fin it raises when it is cross. Which is often.' },
  { id: 'carp', name: 'Carp', where: 'pond', months: range(4, 10), price: 350, size: 4, w: 3, look: { shape: 'round', c: '#a2834a', c2: '#ead6a0', pat: 'scales' }, note: 'Big, slow, and looks at you like it remembers your parents.' },
  { id: 'pike', name: 'Pike', where: 'pond', months: ALL, price: 800, size: 5, w: 1, look: { shape: 'long', c: '#5e6e3c', c2: '#d4d6a0', pat: 'pikespots' }, note: 'All teeth and patience. Mostly patience.' },
];

// where: air | flower | ground | tree | rock | water | light
export const BUGS = [
  { id: 'cabbage_white', name: 'Cabbage white', where: 'air', months: range(4, 10), hours: [7, 18], price: 40, w: 10, look: { kind: 'butterfly', c: '#f2f0e6', c2: '#3a3a3a', pat: 'tips' }, note: "Hollis's cabbages have opinions about this one." },
  { id: 'peacock', name: 'Peacock butterfly', where: 'flower', months: range(3, 10), hours: [8, 18], price: 120, w: 7, look: { kind: 'butterfly', c: '#9b2f2a', c2: '#2c3c7a', pat: 'eyes' }, note: 'Flashes its eyespots if you get close, and hisses. Fennel says it rubs its wings together to do it.' },
  { id: 'red_admiral', name: 'Red admiral', where: 'air', months: range(4, 11), hours: [8, 18], price: 150, w: 6, look: { kind: 'butterfly', c: '#262626', c2: '#d9502f', pat: 'band' }, note: 'Black velvet with a red stripe, like it is going somewhere formal.' },
  { id: 'common_blue', name: 'Common blue', where: 'flower', months: range(5, 9), hours: [9, 17], price: 180, w: 5, look: { kind: 'butterfly', c: '#6c8fd6', c2: '#f1f1f1', pat: 'edge', small: true }, note: 'The blue is not pigment. It is the shape of the scales bending the light.' },
  { id: 'swallowtail', name: 'Swallowtail', where: 'flower', months: range(5, 8), hours: [9, 16], price: 900, w: 1, look: { kind: 'butterfly', c: '#ead77a', c2: '#2a2a2a', pat: 'veins', tails: true }, note: 'Pale yellow, black-veined, with little tails. Fennel had to sit down.' },
  { id: 'brimstone', name: 'Brimstone', where: 'air', months: [2, 3, 4, 5, 7, 8, 9], hours: [9, 17], price: 160, w: 4, look: { kind: 'butterfly', c: '#e6e070', c2: '#c9c45a', pat: 'leaf' }, note: 'One of the first awake in spring. It sleeps through winter in the ivy, wings closed like a leaf.' },
  { id: 'honeybee', name: 'Honeybee', where: 'flower', months: range(3, 10), hours: [8, 18], price: 90, w: 7, look: { kind: 'bee', c: '#c58a2e', c2: '#3b2a17' }, note: 'Busy in a way that makes you feel you should be doing something.' },
  { id: 'bumblebee', name: 'Bumblebee', where: 'flower', months: range(2, 10), hours: [7, 19], price: 110, w: 7, look: { kind: 'bee', c: '#e5c04a', c2: '#2a2622', fuzzy: true }, note: 'Fuzzy, heavy, and somehow still airborne. Good for it.' },
  { id: 'hoverfly', name: 'Hoverfly', where: 'flower', months: range(4, 10), hours: [8, 18], price: 70, w: 8, look: { kind: 'fly', c: '#e3b23c', c2: '#2b2b2b' }, note: 'Dressed as a wasp. Is not a wasp. Everyone falls for it.' },
  { id: 'ladybird', name: 'Seven-spot ladybird', where: 'tree', months: ALL, price: 60, w: 6, look: { kind: 'beetle', c: '#c9302c', c2: '#1d1d1d', pat: 'spots' }, note: 'In winter they sleep in little huddles under bark. This one was not pleased to be woken.' },
  { id: 'stag_beetle', name: 'Stag beetle', where: 'tree', months: range(5, 7), hours: [18, 23], price: 1100, w: 1, look: { kind: 'stag', c: '#4a2c1e', c2: '#6e3b22' }, note: 'Spent years as a grub in an old stump to have one summer of this.' },
  { id: 'cockchafer', name: 'Cockchafer', where: 'air', months: range(4, 6), hours: [19, 23], price: 300, w: 3, look: { kind: 'beetle', c: '#8b5a2b', c2: '#3a2a1e', pat: 'plain' }, note: 'Also called a maybug. Flies as though it has never flown before. Every single time.' },
  { id: 'glow_worm', name: 'Glow-worm', where: 'ground', months: range(6, 8), hours: [21, 2], price: 600, w: 2, look: { kind: 'glow', c: '#5a5540', c2: '#d8f07a' }, note: 'Actually a beetle. The one that glows is the female, waiting to be found.' },
  { id: 'cricket', name: 'Field cricket', where: 'ground', months: range(5, 8), hours: [10, 21], price: 250, w: 3, look: { kind: 'cricket', c: '#2d2520', c2: '#a8742e' }, note: 'Hears with its front legs, just below the knee.' },
  { id: 'grasshopper', name: 'Meadow grasshopper', where: 'ground', months: range(6, 10), hours: [9, 18], price: 80, w: 8, look: { kind: 'cricket', c: '#6f9a3c', c2: '#a7c46a' }, note: 'Leaps about twenty times its own length and lands looking surprised about it.' },
  { id: 'demoiselle', name: 'Banded demoiselle', where: 'water', months: range(5, 8), hours: [9, 17], price: 200, w: 5, look: { kind: 'damsel', c: '#2f5ea8', c2: '#1c2f63' }, note: 'Metallic blue, wings with a dark band. Flutters like a moth pretending to be a jewel.' },
  { id: 'emperor', name: 'Emperor dragonfly', where: 'water', months: range(6, 9), hours: [9, 17], price: 400, w: 3, look: { kind: 'dragon', c: '#5aa0d8', c2: '#2f6e3a' }, note: 'Catches most of what it goes after. Fennel says lions should be embarrassed.' },
  { id: 'hawk_moth', name: 'Elephant hawk-moth', where: 'light', months: range(5, 8), hours: [21, 3], price: 500, w: 2, look: { kind: 'moth', c: '#c96b8f', c2: '#7d8a3c', pink: true }, note: 'Pink and olive, like a pudding. Fennel nearly cried.' },
  { id: 'garden_spider', name: 'Garden spider', where: 'tree', months: range(8, 11), price: 100, w: 6, look: { kind: 'spider', c: '#8a6a44', c2: '#efe6d4' }, note: 'Not an insect. Fennel made me write that down. Twice.' },
  { id: 'winter_moth', name: 'Winter moth', where: 'light', months: [11, 12, 1], hours: [16, 24], price: 150, w: 6, look: { kind: 'moth', c: '#9c917c', c2: '#7d7462' }, note: 'Flies in the dead of winter. The females barely have wings at all.' },
  { id: 'springtail', name: 'Snow flea', where: 'ground', months: [12, 1, 2, 3], hours: [9, 16], price: 200, w: 5, look: { kind: 'springtail', c: '#3d4a5a', c2: '#7d8ea3' }, note: 'Called a snow flea. It is not a flea. Strictly it is not even an insect. Fennel was thrilled.' },
  { id: 'woodlouse', name: 'Woodlouse', where: 'rock', months: ALL, price: 30, w: 9, look: { kind: 'louse', c: '#7a7d80', c2: '#5c5f63' }, note: 'Not all of them roll into a ball. This one did, to make a point.' },
  { id: 'stonefly', name: 'Stonefly', where: 'water', months: [11, 12, 1, 2, 3, 4], hours: [9, 16], price: 220, w: 4, look: { kind: 'fly', c: '#5a4c3a', c2: '#a8a294', long: true }, note: 'Only lives where the water is very clean. Fennel says that makes it good news.' },
  { id: 'winter_gnat', name: 'Winter gnat', where: 'air', months: range(10, 3), hours: [10, 16], price: 25, w: 8, look: { kind: 'gnat', c: '#4f4a44', c2: '#a8a29a' }, note: 'Dances in little clouds on cold, bright days. For no reason anyone can find.' },
  { id: 'rose_chafer', name: 'Rose chafer', where: 'flower', months: range(5, 8), hours: [10, 17], price: 350, w: 3, look: { kind: 'beetle', c: '#3f9a54', c2: '#b8a24a', pat: 'shine' }, note: 'Green and gold, like a brooch somebody dropped.' },
  { id: 'tortoiseshell', name: 'Small tortoiseshell', where: 'flower', months: range(3, 10), hours: [9, 17], price: 130, w: 6, look: { kind: 'butterfly', c: '#d9742e', c2: '#2a2a2a', pat: 'tort' }, note: 'Orange and black and blue at the edges. Very busy, very small.' },
];

export const SHELLS = [
  { id: 'cockle', name: 'Cockle', price: 25, w: 10, look: { kind: 'cockle', c: '#e4d2b2' }, note: 'Ridged like a fan. The beach is half these.' },
  { id: 'limpet', name: 'Limpet', price: 20, w: 9, look: { kind: 'limpet', c: '#c9b9a0' }, note: 'A little tent. It holds onto the rock harder than anything I have ever held onto.' },
  { id: 'whelk', name: 'Whelk shell', price: 40, w: 8, look: { kind: 'whelk', c: '#d8c4a4' }, note: 'A spiral that keeps going in. Wes held it up to his ear and said nothing for a while.' },
  { id: 'razor', name: 'Razor shell', price: 50, w: 6, look: { kind: 'razor', c: '#c7b49a' }, note: 'Long and straight like an old cut-throat razor. Hence, I suppose, the name.' },
  { id: 'scallop', name: 'Scallop shell', price: 300, w: 2, look: { kind: 'scallop', c: '#e8a87a' }, note: 'Coral pink and perfectly fanned. Ines asked to borrow it and gave it back looking guilty.' },
  { id: 'cowrie', name: 'Cowrie', price: 450, w: 1, look: { kind: 'cowrie', c: '#e8cfc0' }, note: 'Tiny, ribbed, and the colour of the inside of an ear. People used to keep them for luck.' },
  { id: 'glass_green', name: 'Sea glass (green)', price: 120, w: 4, look: { kind: 'glass', c: '#8fc7a2' }, note: 'A bottle once. Years of sand have made it soft and cloudy.' },
  { id: 'glass_blue', name: 'Sea glass (blue)', price: 380, w: 1, look: { kind: 'glass', c: '#6d9dd1' }, note: 'Blue is the rare one. Probably an old medicine bottle.' },
  { id: 'mermaids_purse', name: "Mermaid's purse", price: 150, w: 3, look: { kind: 'purse', c: '#3a3428' }, note: 'A skate egg case. Juniper called it a mermaid\u2019s purse and then apologised for being whimsical.' },
];

export const RELICS = [
  { id: 'clay_pipe', name: 'Clay pipe bowl', price: 400, w: 5, look: { kind: 'pipe' }, note: 'Someone sat on this island and smoked, two hundred years ago, and then dropped it.' },
  { id: 'brass_button', name: 'Brass button', price: 250, w: 6, look: { kind: 'button' }, note: 'An anchor stamped on it. Off a coat, off a sailor, off somewhere.' },
  { id: 'old_penny', name: 'Worn penny', price: 300, w: 6, look: { kind: 'coin' }, note: 'The face on it has been rubbed away. Somebody was very rich, once, for a day.' },
  { id: 'willow_shard', name: 'Blue-and-white shard', price: 200, w: 7, look: { kind: 'shard' }, note: 'Part of a plate. A little bridge and half a bird.' },
  { id: 'arrowhead', name: 'Flint arrowhead', price: 900, w: 2, look: { kind: 'arrow' }, note: 'Chipped into shape by a person who has been gone for thousands of years. Still sharp.' },
  { id: 'ammonite', name: 'Ammonite', price: 1200, w: 1, look: { kind: 'ammonite' }, note: 'A coiled shell turned to stone. Older than the island\u2019s name. Older than names.' },
  { id: 'belemnite', name: 'Belemnite', price: 600, w: 3, look: { kind: 'belemnite' }, note: 'Looks like a stone bullet. It was part of a squid-ish thing, a very long time ago.' },
  { id: 'iron_key', name: 'Iron key', price: 500, w: 3, look: { kind: 'key' }, note: 'Fits nothing on the island. Probably.' },
  { id: 'bottle', name: 'Old green bottle', price: 350, w: 4, look: { kind: 'bottle' }, note: 'Empty. No message. I checked twice.' },
];

export const MISC = [
  { id: 'pear', name: 'Larkspur pear', cat: 'fruit', price: 60, look: { kind: 'pear' }, note: 'Ada planted the first of these. They still lean east.' },
  { id: 'apple', name: 'Russet apple', cat: 'fruit', price: 50, look: { kind: 'apple' }, note: 'Rough-skinned and better than it looks.' },
  { id: 'pinecone', name: 'Pinecone', cat: 'fruit', price: 15, look: { kind: 'pinecone' }, note: 'Good kindling, Hollis says.' },
  { id: 'thrift', name: 'Sea thrift', cat: 'flower', price: 30, look: { kind: 'posy', c: '#e98fb0' }, note: 'Pink pom-poms that grow out of nothing on the cliffs.' },
  { id: 'buttercups', name: 'Buttercups', cat: 'flower', price: 20, look: { kind: 'posy', c: '#f2cf3a' }, note: 'Hold one under your chin. Apparently I like butter.' },
  { id: 'cornflowers', name: 'Cornflowers', cat: 'flower', price: 40, look: { kind: 'posy', c: '#5a7fd6' }, note: 'A blue you cannot argue with.' },
  { id: 'heather', name: 'Heather', cat: 'flower', price: 35, look: { kind: 'posy', c: '#a07ac4' }, note: 'Tough little purple thing. Smells of honey if you get close.' },
  { id: 'snowdrops', name: 'Snowdrops', cat: 'flower', price: 45, look: { kind: 'posy', c: '#f4f6f2', drop: true }, note: 'The first things up, while it is still too cold for anything to be up.' },
  { id: 'nettles', name: 'Nettles', cat: 'weed', price: 5, look: { kind: 'weed' }, note: 'Stung me. Fair.' },
];

// Furniture: drawn by art.js drawFurniture(kind)
export const FURNITURE = [
  { id: 'f_chair', name: 'Pine chair', price: 300, kind: 'chair' },
  { id: 'f_table', name: 'Kitchen table', price: 600, kind: 'table' },
  { id: 'f_bed', name: 'Iron bed', price: 1200, kind: 'bed' },
  { id: 'f_lamp', name: 'Standing lamp', price: 800, kind: 'lamp', light: true },
  { id: 'f_books', name: 'Bookcase', price: 1400, kind: 'books' },
  { id: 'f_rug', name: 'Rag rug', price: 500, kind: 'rug', flat: true },
  { id: 'f_fern', name: 'Potted fern', price: 350, kind: 'fern' },
  { id: 'f_armchair', name: 'Armchair', price: 1100, kind: 'armchair' },
  { id: 'f_desk', name: 'Writing desk', price: 1500, kind: 'desk' },
  { id: 'f_radio', name: 'Valve radio', price: 900, kind: 'radio' },
  { id: 'f_chest', name: 'Sea chest', price: 700, kind: 'chest' },
  { id: 'f_lantern', name: 'Oil lantern', price: 400, kind: 'lantern', light: true },
  { id: 'f_rocker', name: 'Rocking chair', price: 950, kind: 'rocker' },
  { id: 'f_clock', name: 'Long-case clock', price: 1300, kind: 'clock' },
  { id: 'f_ship', name: 'Ship in a bottle', price: 600, kind: 'ship' },
  { id: 'f_stool', name: 'Milking stool', price: 200, kind: 'stool' },
  // given by neighbours, never sold
  { id: 'g_barometer', name: "Bram's barometer", price: 0, kind: 'barometer', gift: 'bram' },
  { id: 'g_leaflet', name: 'The first Leaflet, framed', price: 0, kind: 'leaflet', gift: 'juniper' },
  { id: 'g_float', name: 'Glass fishing float', price: 0, kind: 'float', gift: 'wes' },
  { id: 'g_bell', name: 'Brass shop bell', price: 0, kind: 'bell', gift: 'marge' },
  { id: 'g_case', name: 'Specimen case', price: 0, kind: 'case', gift: 'fennel' },
  { id: 'g_painting', name: 'Painting of the point', price: 0, kind: 'painting', gift: 'ines' },
  { id: 'g_seedling', name: "Ada's pear seedling", price: 0, kind: 'seedling', gift: 'hollis' },
];

export const ITEMS = {};
for (const f of FISH) ITEMS[f.id] = { ...f, cat: 'fish' };
for (const b of BUGS) ITEMS[b.id] = { ...b, cat: 'bug' };
for (const s of SHELLS) ITEMS[s.id] = { ...s, cat: 'shell' };
for (const r of RELICS) ITEMS[r.id] = { ...r, cat: 'relic' };
for (const m of MISC) ITEMS[m.id] = { ...m };
for (const f of FURNITURE) ITEMS[f.id] = { ...f, cat: 'furniture', sell: Math.round(f.price / 4) };

export const sellPrice = (id) => {
  const it = ITEMS[id];
  if (!it) return 0;
  if (it.cat === 'furniture') return it.gift ? 0 : it.sell;
  return it.price;
};

export const CAT_NAMES = { fish: 'fish', bug: 'insect', shell: 'shell', relic: 'find', fruit: 'fruit', flower: 'flowers', weed: 'weed', furniture: 'furniture' };

export const PROJECTS = [
  { id: 'bridge', name: 'Mend the east footbridge', cost: 1500, by: 'Juniper', text: 'The footbridge over the Cut has been out since the February storm. Timber is ordered. Timber is not free. Anything helps, and I will print your name. Unless you would rather I did not. Tell me either way.' },
  { id: 'lanterns', name: 'Lanterns for the paths', cost: 4000, by: 'Hollis', text: 'Twelve lanterns, square to the dock and up to the houses. Folk keep walking into my bean poles after dark. One of them is me.' },
  { id: 'lighthouse', name: 'Relight the lighthouse', cost: 10000, by: 'Bram', text: 'New lamp. New wiring. The council says it is not their lighthouse. It is not mine either. It is the island\u2019s. Put in what you can.' },
];

export const ALMANAC_CATS = [
  { id: 'fish', name: 'Fish', list: FISH },
  { id: 'bug', name: 'Insects', list: BUGS },
  { id: 'shell', name: 'Shore', list: SHELLS },
  { id: 'relic', name: 'Finds', list: RELICS },
];
