import { normalizeAnswer, type Category } from '@/lib/game-logic'

interface SeedQuestion {
  category: Category
  prompt: string
  answer: string
  sourceNote: string
  titles?: string[]
  clue?: string
  original?: string
}

// Only copied into new rooms. Existing host edits and lineups stay private to their rooms.
export const SEED_QUESTIONS: SeedQuestion[] = [
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas Bird Count?',
    answer: 'An annual citizen-science survey of wild birds',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_Bird_Count · Easy',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'The Gingerdead Man (2005)',
    answer: 'A dead criminal returns as a killer gingerbread man',
    sourceNote: 'https://en.wikipedia.org/wiki/The_Gingerdead_Man · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Santa Jaws (2018)',
    answer: 'A boy draws a shark in a Santa hat and it comes to life.',
    sourceNote: 'https://en.wikipedia.org/wiki/Santa_Jaws · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who was Louis Prang?',
    answer: 'A printer credited with popularizing commercial Christmas cards in America',
    sourceNote: 'https://en.wikipedia.org/wiki/Louis_Prang · Medium',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas Island flying fox?',
    answer: 'A fruit bat native to Christmas Island',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_Island_flying_fox · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Santa Claus Conquers the Martians (1964)',
    answer: 'Martians abduct Santa to bring Christmas to the children of Mars.',
    sourceNote: 'https://en.wikipedia.org/wiki/Santa_Claus_Conquers_the_Martians · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'In a 1927 photo, what document does a US Commerce official hand Santa?',
    answer: 'An airplane pilot’s license.',
    sourceNote:
      'https://www.loc.gov/pictures/item/2016888549/ · Medium · Also accept: pilot license or flying licence',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas beetle?',
    answer: 'An Australian scarab beetle commonly seen around Christmas',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_beetle · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'In Greek Christmas folklore, what are Kallikantzaroi?',
    answer: 'Mischievous goblins.',
    sourceNote: 'https://en.wikipedia.org/wiki/Kallikantzaros · Hard',
  },
  {
    category: 'Ridiculous History',
    prompt: 'The Great Santa Claus Bank Robbery (1927)',
    answer: 'A robber dressed as Santa held up a bank in Cisco, Texas',
    sourceNote: 'https://en.wikipedia.org/wiki/Santa_Claus_Bank_Robbery · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'What did Edward H. Johnson display at home in December 1882?',
    answer: 'A Christmas tree lit with electric bulbs.',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_lights · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who is Père Fouettard?',
    answer:
      'A French folklore character who accompanies Saint Nicholas and punishes misbehaving children',
    sourceNote: 'https://en.wikipedia.org/wiki/Père_Fouettard · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'What unusual aircraft did Dr. William Whitney Christmas help design?',
    answer: 'The Christmas Bullet, an experimental airplane.',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_Bullet · Hard',
  },
  {
    category: 'Mystery Movie Posters',
    prompt: 'The Great Rupert (1950)',
    titles: ['The Great Rupert', 'A Christmas Wish'],
    answer:
      'The Great Rupert — A squirrel tosses hidden money down into a struggling family’s apartment.',
    sourceNote:
      'https://en.wikipedia.org/wiki/The_Great_Rupert · Medium · Also accept: A Christmas Wish · Require both the title and the plot.',
    clue: '/posters/33ff62e9413a226f.webp',
    original: '/posters/bcee4d056b69f242.jpg',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who was James Lord Pierpont?',
    answer: 'The composer of Jingle Bells',
    sourceNote: 'https://en.wikipedia.org/wiki/James_Lord_Pierpont · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What status did a Canadian minister ceremonially award Santa in 2008?',
    answer: 'Canadian citizenship.',
    sourceNote: 'https://en.wikipedia.org/wiki/Santa_Claus · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is the Gävle Goat?',
    answer: 'A giant Swedish straw goat that has repeatedly been burned down by vandals',
    sourceNote: 'https://en.wikipedia.org/wiki/Gävle_goat · Easy',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas tree worm?',
    answer: 'A marine worm with two colorful spiral-shaped feeding structures',
    sourceNote: 'https://en.wikipedia.org/wiki/Spirobranchus_giganteus · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What caused the Christmas Flood of 1717 in the Netherlands?',
    answer: 'A northwesterly storm flooded the North Sea coast.',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_Flood_of_1717 · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What do children do with a Tió de Nadal in Catalonia?',
    answer: 'Feed a log and hit it with sticks so it delivers presents.',
    sourceNote:
      'https://en.wikipedia.org/wiki/Tió_de_Nadal · Hard · Caga Tió refers to the same tradition. Require the gift-giving ritual.',
  },
  {
    category: 'Peculiar People',
    prompt: 'Joel Roberts Poinsett',
    answer: 'The poinsettia is named after him',
    sourceNote: 'https://en.wikipedia.org/wiki/Poinsettia · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Jack Frost (1997)',
    answer: 'A serial killer is transformed into a murderous snowman',
    sourceNote: 'https://en.wikipedia.org/wiki/Jack_Frost_(1997_film) · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What voyage began on December 27, 1831, with Charles Darwin aboard?',
    answer: 'The second survey voyage of HMS Beagle.',
    sourceNote:
      'https://en.wikipedia.org/wiki/Second_voyage_of_HMS_Beagle · Medium · Also accept: Darwin’s Beagle voyage',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who was Francis Pharcellus Church?',
    answer: 'The writer of the famous "Yes, Virginia, there is a Santa Claus" editorial',
    sourceNote: 'https://en.wikipedia.org/wiki/Francis_Pharcellus_Church · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is Jólakötturinn?',
    answer: 'A giant Icelandic Christmas cat said to eat people who receive no new clothes',
    sourceNote: 'https://en.wikipedia.org/wiki/Icelandic_Christmas_folklore · Hard',
  },
  {
    category: 'Strange Initials',
    prompt: 'In the US artificial Christmas tree industry, what does ACTA stand for?',
    answer: 'American Christmas Tree Association',
    sourceNote: 'https://en.wikipedia.org/wiki/American_Christmas_Tree_Association · Hard',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas cactus?',
    answer: 'A Brazilian cactus that commonly flowers around the holidays',
    sourceNote: 'https://en.wikipedia.org/wiki/Schlumbergera · Easy',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'Why is the Christmas fern named for Christmas?',
    answer: 'Its fronds are often still green at Christmas.',
    sourceNote: 'https://en.wikipedia.org/wiki/Polystichum_acrostichoides · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What do Irish Wren Boys do on St Stephen’s Day?',
    answer: 'Dress up and parade with a wren or a symbolic one.',
    sourceNote: 'https://en.wikipedia.org/wiki/Wren_Day · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who was Robert Peary Jr., born in 1903?',
    answer: 'The son of Arctic explorer Robert Peary.',
    sourceNote: 'https://en.wikipedia.org/wiki/Robert_Peary · Medium',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas Island red crab migration?',
    answer: 'Millions of crabs traveling toward the ocean to reproduce',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_Island_red_crab · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who is James Edgar?',
    answer:
      "A department store owner credited with becoming one of America's earliest department store Santas",
    sourceNote: 'https://en.wikipedia.org/wiki/James_Edgar_(entrepreneur) · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'The Mean One (2022)',
    answer: 'A murderous green creature terrorizes a town during Christmas',
    sourceNote: 'https://en.wikipedia.org/wiki/The_Mean_One · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'Robert L. May',
    answer: 'He created Rudolph the Red-Nosed Reindeer',
    sourceNote: 'https://en.wikipedia.org/wiki/Robert_L._May · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: "Santa's Slay (2005)",
    answer: 'A demonic Santa resumes his evil ways after serving out a bet he lost to an angel.',
    sourceNote: "https://en.wikipedia.org/wiki/Santa's_Slay · Medium",
  },
  {
    category: 'Weird Words',
    prompt: 'What is Jólabókaflóð in Iceland?',
    answer: 'The flood of new books released before Christmas.',
    sourceNote: 'https://en.wikipedia.org/wiki/Jólabókaflóð · Hard',
  },
  {
    category: 'Peculiar People',
    prompt:
      'Which British official commissioned the Christmas card designed by John Callcott Horsley in 1843?',
    answer: 'Sir Henry Cole.',
    sourceNote: 'https://www.vam.ac.uk/articles/the-first-christmas-card · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What did Gemini 6A astronauts do in December 1965?',
    answer: 'Played Jingle Bells in space using a harmonica and bells',
    sourceNote: 'https://en.wikipedia.org/wiki/Gemini_6A · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What were early German artificial Christmas trees made from?',
    answer: 'Dyed goose feathers',
    sourceNote: 'https://en.wikipedia.org/wiki/Artificial_Christmas_tree · Medium',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What kind of animal is a Christmas wrasse?',
    answer: 'A fish.',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_wrasse · Easy',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas box in botany?',
    answer: 'An evergreen shrub belonging to the genus Sarcococca',
    sourceNote: 'https://en.wikipedia.org/wiki/Sarcococca · Medium',
  },
  {
    category: 'Strange Initials',
    prompt: 'What did NOMA stand for among early US Christmas light makers?',
    answer: 'National Outfit Manufacturers Association.',
    sourceNote:
      'https://en.wikipedia.org/wiki/NOMA_(company) · Hard · Also accept: National Outfit Manufacturer’s Association',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas cracker snap?',
    answer: 'A chemically treated strip that makes a popping sound when pulled apart',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_cracker · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is a Belsnickel?',
    answer: 'A fur-clad Christmas visitor who rewards good children and punishes naughty ones',
    sourceNote: 'https://en.wikipedia.org/wiki/Belsnickel · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'The Magic Christmas Tree (1964)',
    answer: 'A boy receives a magical Christmas tree that grants him three wishes',
    sourceNote: 'https://en.wikipedia.org/wiki/The_Magic_Christmas_Tree · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is a Danish julehjerte?',
    answer: 'A woven or pleated Christmas heart used as an ornament.',
    sourceNote: 'https://en.wikipedia.org/wiki/Pleated_Christmas_hearts · Hard',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who is Grýla?',
    answer: 'An Icelandic giantess said to cook and eat naughty children',
    sourceNote: 'https://en.wikipedia.org/wiki/Icelandic_Christmas_folklore · Hard',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'A Christmas Horror Story (2015)',
    answer: 'Interconnected Christmas horror stories include Santa fighting zombie elves',
    sourceNote: 'https://en.wikipedia.org/wiki/A_Christmas_Horror_Story · Medium',
  },
  {
    category: 'Strange Initials',
    prompt: 'In the Santa tracker’s name, what does NORAD stand for?',
    answer: 'North American Aerospace Defense Command',
    sourceNote:
      'https://en.wikipedia.org/wiki/NORAD · Hard · Also accept: US spelling Defense or Canadian Defence',
  },
  {
    category: 'Weird Words',
    prompt: 'Caganer',
    answer: 'A pooping figurine hidden in Nativity scenes',
    sourceNote: 'https://en.wikipedia.org/wiki/Caganer · Hard',
  },
  {
    category: 'Mystery Movie Posters',
    prompt: 'Christmas Evil (1980)',
    titles: ['Christmas Evil', 'You Better Watch Out', 'Terror in Toyland'],
    answer:
      'Christmas Evil — A toy factory worker obsessed with Santa dresses as him and goes on a killing spree.',
    sourceNote:
      'https://en.wikipedia.org/wiki/Christmas_Evil · Medium · Also accept: You Better Watch Out or Terror in Toyland · Require both the title and the plot.',
    clue: '/posters/80bf862a29cf898c.webp',
    original: '/posters/26ee460f92c2cc46.jpg',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is Christmas disease, and who gave it its name?',
    answer: 'Hemophilia B, named after patient Stephen Christmas.',
    sourceNote:
      'https://en.wikipedia.org/wiki/Haemophilia_B · Hard · Also accept: haemophilia B plus Stephen Christmas',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who is Olentzero?',
    answer: 'A Basque Christmas gift-bringer traditionally depicted as a charcoal burner',
    sourceNote: 'https://en.wikipedia.org/wiki/Olentzero · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What is the Night of the Radishes?',
    answer: 'A Mexican festival featuring elaborate sculptures carved from radishes',
    sourceNote: 'https://en.wikipedia.org/wiki/Night_of_the_Radishes · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt:
      'What penalty could someone face for celebrating Christmas in Boston under the 1659 ban?',
    answer: 'A fine of five shillings.',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_in_Puritan_New_England · Hard',
  },
  {
    category: 'Ridiculous History',
    prompt: 'The Eggnog Riot (1826)',
    answer: 'West Point cadets smuggled liquor for eggnog and rioted',
    sourceNote: 'https://en.wikipedia.org/wiki/Eggnog_Riot · Medium',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas rose?',
    answer: 'A winter-flowering plant known as Helleborus niger',
    sourceNote: 'https://en.wikipedia.org/wiki/Helleborus_niger · Medium',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What decoration does the Legend of the Christmas Spider explain?',
    answer: 'Christmas tree tinsel.',
    sourceNote: 'https://en.wikipedia.org/wiki/Legend_of_the_Christmas_Spider · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'The Christmas Martian (1971)',
    answer: 'Children befriend an alien in Quebec',
    sourceNote: 'https://en.wikipedia.org/wiki/The_Christmas_Martian · Hard',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who was Tom Smith?',
    answer: 'A confectioner credited with inventing Christmas crackers',
    sourceNote: 'https://en.wikipedia.org/wiki/Tom_Smith_(confectioner) · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What happened on December 24, 1968, aboard Apollo 8?',
    answer: 'Astronauts read from Genesis during a broadcast from lunar orbit',
    sourceNote: 'https://en.wikipedia.org/wiki/Apollo_8_Genesis_reading · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is a Christingle?',
    answer: 'An orange decorated with a candle, ribbon and sweets as a Christian symbol',
    sourceNote: 'https://en.wikipedia.org/wiki/Christingle · Easy',
  },
  {
    category: 'Weird Words',
    prompt: 'What do people do when they go julebukking?',
    answer: 'Visit homes in disguise while neighbors guess their identities.',
    sourceNote: 'https://en.wikipedia.org/wiki/Julebukking · Hard',
  },
  {
    category: 'Strange Initials',
    prompt: 'What does NCTA stand for among US Christmas tree growers?',
    answer: 'National Christmas Tree Association',
    sourceNote: 'https://en.wikipedia.org/wiki/National_Christmas_Tree_Association · Hard',
  },
  {
    category: 'Weird Words',
    prompt: 'What is a Mari Lwyd?',
    answer:
      'A Welsh winter custom involving a decorated horse skull carried door to door, often with a contest in song.',
    sourceNote: 'https://en.wikipedia.org/wiki/Mari_Lwyd · Hard',
  },
  {
    category: 'Ridiculous History',
    prompt: 'What happened at the White House on Christmas Eve 1929?',
    answer: 'A fire badly damaged the West Wing.',
    sourceNote: 'https://en.wikipedia.org/wiki/West_Wing · Medium',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'Which 1843 Dickens novella features Ebenezer Scrooge?',
    answer: 'A Christmas Carol.',
    sourceNote: 'https://en.wikipedia.org/wiki/A_Christmas_Carol · Easy',
  },
  {
    category: 'Ridiculous History',
    prompt: 'Which two pieces of Web software had Tim Berners-Lee’s team built by the end of 1990?',
    answer: 'The first web browser and web server.',
    sourceNote: 'https://en.wikipedia.org/wiki/History_of_the_World_Wide_Web · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Santa Claus (1959)',
    answer: 'Santa receives help from Merlin while battling a devil named Pitch',
    sourceNote: 'https://en.wikipedia.org/wiki/Santa_Claus_(1959_film) · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who was Thomas Nast?',
    answer: 'A cartoonist who helped shape the modern image of Santa Claus',
    sourceNote: 'https://en.wikipedia.org/wiki/Thomas_Nast · Medium',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who is Kertasníkir?',
    answer: 'An Icelandic Yule Lad who steals candles',
    sourceNote:
      'https://en.wikipedia.org/wiki/Icelandic_Christmas_folklore · Hard · Also accept: Candle Beggar or Candle Stealer',
  },
  {
    category: 'Weird Words',
    prompt: 'What is kiviak, a traditional celebration food in Greenland?',
    answer: 'Small seabirds fermented inside a sealskin',
    sourceNote: 'https://en.wikipedia.org/wiki/Kiviak · Hard',
  },
  {
    category: 'Mystery Movie Posters',
    prompt: "The Christmas That Almost Wasn't (1966)",
    titles: ["The Christmas That Almost Wasn't", 'Il Natale che quasi non fu'],
    answer:
      "The Christmas That Almost Wasn't — A lawyer helps Santa when his landlord threatens eviction over unpaid rent.",
    sourceNote:
      "https://en.wikipedia.org/wiki/The_Christmas_That_Almost_Wasn't · Medium · Also accept: Il Natale che quasi non fu · Require both the title and the plot.",
    clue: '/posters/1b54504436fbb331.webp',
    original: '/posters/fdd7f50daea8775e.jpg',
  },
  {
    category: 'Peculiar People',
    prompt: 'Which military command did Harry Shoup serve with when Santa tracking began in 1955?',
    answer: 'Continental Air Defense Command (CONAD).',
    sourceNote: 'https://en.wikipedia.org/wiki/NORAD_Tracks_Santa · Hard · Also accept: CONAD',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Santa with Muscles (1996)',
    answer: 'A man loses his memory and is convinced he is Santa Claus.',
    sourceNote: 'https://en.wikipedia.org/wiki/Santa_with_Muscles · Medium',
  },
  {
    category: 'Strange Initials',
    prompt: 'Which holiday rock group is known as TSO?',
    answer: 'Trans-Siberian Orchestra',
    sourceNote: 'https://en.wikipedia.org/wiki/Trans-Siberian_Orchestra · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Elves (1989)',
    answer: 'A former police officer battles a murderous elf connected to a Nazi conspiracy',
    sourceNote: 'https://en.wikipedia.org/wiki/Elves_(film) · Hard',
  },
  {
    category: 'Ridiculous History',
    prompt:
      'In a Central European Christmas tradition, which fish was kept in the bathtub before dinner?',
    answer: 'A live carp.',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_carp · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is a Christmas Mummer?',
    answer: 'A disguised person who visits homes, challenging residents to guess their identity',
    sourceNote: 'https://en.wikipedia.org/wiki/Mummering · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What is a Kletzenbrot?',
    answer: 'A traditional Christmas bread made with dried pears and other fruits',
    sourceNote: 'https://en.wikipedia.org/wiki/Kletzenbrot · Hard',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is the Christmas pickle?',
    answer: 'A pickle-shaped ornament hidden on a Christmas tree',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_pickle · Easy',
  },
  {
    category: 'Weird Words',
    prompt: 'In some Perchta stories, what does she do to people who break a fast?',
    answer: 'Cuts open their bellies and fills them with straw.',
    sourceNote: 'https://en.wikipedia.org/wiki/Perchta · Hard',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What turns red on the New South Wales Christmas bush around Christmas?',
    answer: 'The sepals surrounding its flowers.',
    sourceNote:
      'https://en.wikipedia.org/wiki/Ceratopetalum_gummiferum · Hard · Also accept: sepals or calyx',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What is a Christmas pyramid?',
    answer: 'A German wooden decoration that rotates using heat from candles',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_pyramid · Medium',
  },
  {
    category: 'Weird Words',
    prompt: 'What might Iceland’s Yule Lads leave in a naughty child’s shoe?',
    answer: 'A potato',
    sourceNote:
      'https://en.wikipedia.org/wiki/Icelandic_Christmas_folklore · Easy · Also accept: potato',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Santa and the Ice Cream Bunny (1972)',
    answer:
      'Santa’s sleigh gets stuck on a Florida beach and a rabbit comes to help in a fire engine.',
    sourceNote: 'https://en.wikipedia.org/wiki/Santa_and_the_Ice_Cream_Bunny · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'Christmas Icetastrophe (2014)',
    answer: 'A meteorite causes a town to rapidly freeze during Christmas',
    sourceNote: 'https://en.wikipedia.org/wiki/Christmas_Icetastrophe · Medium',
  },
  {
    category: 'Bizarre Movies',
    prompt: 'The Christmas Dragon (2014)',
    answer:
      'An orphan receives a magic crystal and sets out with other children to find Father Christmas.',
    sourceNote: 'https://en.wikipedia.org/wiki/The_Christmas_Dragon · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'Which silent film star died in Switzerland on Christmas Day 1977?',
    answer: 'Charlie Chaplin',
    sourceNote: 'https://en.wikipedia.org/wiki/Charlie_Chaplin · Easy',
  },
  {
    category: 'Strange Initials',
    prompt: 'What does GOCC stand for in the name of a Polish healthcare charity?',
    answer: 'Great Orchestra of Christmas Charity',
    sourceNote: 'https://en.wikipedia.org/wiki/Great_Orchestra_of_Christmas_Charity · Hard',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who is Þvörusleikir?',
    answer: 'Spoon Licker, the Icelandic Yule Lad who steals cooking spoons.',
    sourceNote: 'https://en.wikipedia.org/wiki/Icelandic_Christmas_folklore · Hard',
  },
  {
    category: 'Peculiar People',
    prompt: 'Who is La Befana?',
    answer: 'An Italian gift-bringer who visits on Epiphany Eve.',
    sourceNote: 'https://en.wikipedia.org/wiki/Befana · Medium',
  },
  {
    category: 'Christmas Oddities',
    prompt: 'What metal was used in early Christmas tinsel?',
    answer: 'Silver.',
    sourceNote: 'https://en.wikipedia.org/wiki/Tinsel · Medium',
  },
  {
    category: 'Ridiculous History',
    prompt: 'How tall was Seattle’s record cut Christmas tree in 1950?',
    answer: '212 feet',
    sourceNote:
      'https://www.guinnessworldrecords.com/world-records/77271-tallest-christmas-tree · Hard · Also accept: 64.6 meters',
  },
]

export const POSTERS = SEED_QUESTIONS.filter((q) => q.clue && q.original)

// Compare the title and plot separately. The host reviews paraphrases before voting.
export function matchesMovie(prompt: string, title: string, story: string) {
  const movie = POSTERS.find((q) => q.prompt === prompt)
  if (!movie?.titles) return false
  const plot = movie.answer.split(' — ')[1]
  const year = prompt.slice(-5, -1)
  const withoutYear = title.replace(new RegExp('\\s*\\(?' + year + '\\)?$'), '')
  return (
    movie.titles.some((t) => normalizeAnswer(t) === normalizeAnswer(withoutYear)) &&
    normalizeAnswer(story) === normalizeAnswer(plot)
  )
}

export const MOVIE_BLUFFS = [
  'December Detour — A stranded magician has one night to save the town parade.',
  'The Last Carol — Two rival choirs compete to wake a sleeping village.',
  'One Wish Left — A lost letter sends a family on a midnight treasure hunt.',
]

/** Canned bluffs for clearly-labeled demo bots. */
export const DEMO_BLUFFS = [
  'A Norwegian sweater made of reindeer fur',
  'A fruitcake used as a doorstop',
  'The elf in charge of tangled lights',
  'A Victorian law against snowball fights',
  'A musical group of singing ferrets',
  'A tinsel-eating holiday moth',
  'Grandma’s secret gravy recipe society',
  'A sleigh-racing league in Ohio',
  'A haunted gingerbread house',
  'Santa’s backup reindeer union',
]
