// Every place on the island, in the order it happened.
// One source of truth: the 3D world, the field-note cards and the reading page all render from this.

export type Kind = 'start' | 'camp' | 'tower' | 'shed' | 'library' | 'peak' | 'lab' | 'relay' | 'hq' | 'harbour' | 'commons' | 'mast';

export interface Link { label: string; href: string }
export interface Shot { src: string; alt: string; caption?: string; fit?: 'cover' | 'contain' }
export interface Work {
  name: string;
  what: string;
  where?: string;
  href?: string;
  shot?: string;
  year: number;
  kind: string; // what was made, in two or three words
  tint: string; // container colour in the harbour
}

export interface Stop {
  id: string;
  kind: Kind;
  place: string; // name printed on the map
  title: string; // headline of the field note
  when: string;
  year: string; // short label on the route rail
  role?: string;
  blurb: string; // two lines, shown when the rover pulls up
  body: string[];
  facts?: [string, string][];
  links?: Link[];
  shots?: Shot[];
  works?: Work[];
  scribble?: string; // handwritten margin note
  pos: [number, number]; // x (west→east), z (north→south)
  prize?: number; // rupees — sets the height of a peak
  placing?: string;
}

export const PERSON = {
  name: 'Jagadeesh Potupureddy',
  short: 'Jagadeesh',
  role: 'Product builder. Founder, AVNI Studio.',
  city: 'Visakhapatnam, India',
  email: 'contact@theavni.studio',
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/jagadeesh-potupureddy/' },
    { label: 'GitHub', href: 'https://github.com/deadhearth01' },
    { label: 'AVNI Studio', href: 'https://www.theavni.studio/' },
  ] as Link[],
};

export const STOPS: Stop[] = [
  {
    id: 'landing',
    kind: 'start',
    place: 'Landing',
    title: 'Ground covered',
    when: '2023 to now',
    year: 'Start',
    blurb: 'Three years, laid out as an island. Drive east and it happens in order.',
    body: [
      'I am Jagadeesh. I design and build products, and I run AVNI Studio, the small studio in Visakhapatnam that ships them for clients in India, the United States and Singapore.',
      'This island is a model of the last three years. The route runs west to east in the order things happened. Every building is a job or a project. Every peak is a hackathon podium, and its height is the prize money.',
      'The rover is not decoration. I spent two years in the GITAM Rover Club, so that is how you get around.',
    ],
    facts: [
      ['Based in', 'Visakhapatnam, India'],
      ['Now', 'Founder and product development head, AVNI Studio'],
      ['Also', 'Technical lead at CHITTI'],
    ],
    pos: [-112, 6],
  },
  {
    id: 'rover-club',
    kind: 'camp',
    place: 'Base Camp',
    title: 'It started with a rover',
    when: 'Oct 2023 to Dec 2025',
    year: '2023',
    role: 'Core member, then technical lead. GITAM Rover Club',
    blurb: 'First year at GITAM. I joined the Rover Club and stayed two years, the last eighteen months as technical lead.',
    body: [
      'I joined the GITAM Rover Club in October 2023 as a core member. A rover is a good first teacher. Nothing on it works in isolation, so you learn quickly that a clever part is worth nothing until it survives the parts around it.',
      'In June 2024 I became technical lead and held the role until December 2025. That was my first experience of the job I do now: deciding what gets built, in what order, and by whom.',
    ],
    facts: [
      ['Core member', 'Oct 2023 to Jun 2024'],
      ['Technical lead', 'Jun 2024 to Dec 2025'],
      ['Where', 'GITAM, Visakhapatnam'],
    ],
    scribble: 'everything after this is the same job with different wheels',
    pos: [-92, -10],
  },
  {
    id: 'security',
    kind: 'tower',
    place: 'The Watchtower',
    title: 'Learning how things break',
    when: 'Mar to May 2024',
    year: '2024',
    role: 'Cybersecurity intern, Intrainz',
    blurb: 'Networks and security are where my curiosity started. Before I build something, I ask how it fails.',
    body: [
      'Networking and security are the part of computing I am most drawn to. I like knowing what actually travels down the wire, and what happens when someone sends something the designer did not expect.',
      'Three months as a cybersecurity intern at Intrainz gave that curiosity some discipline: proxy servers, network security basics, and the habit of reading a feature spec the way an attacker would. I still do.',
      'I learn this best with hardware in my hands. I have built a Wi-Fi jammer, and small Wi-Fi-controlled robots on ESP boards and Arduino. One build put augmented reality on top of IoT: point an Android phone at a book cover, a 3D Arduino appears on it, and tapping it switches real LEDs through an ESP8266.',
      'In October 2026 I spent three days in the KPMG capture-the-flag, on reverse engineering, forensics and web exploitation.',
    ],
    facts: [
      ['Internship', 'Intrainz, remote'],
      ['Hardware', 'Wi-Fi jammer, Wi-Fi robots, AR × IoT'],
      ['Boards', 'ESP8266, ESP32, Arduino'],
      ['Later', 'KPMG CTF, Oct 2026'],
    ],
    pos: [-72, 14],
  },
  {
    id: 'clients',
    kind: 'shed',
    place: 'The Drawing Shed',
    title: 'The first fifteen clients',
    when: 'Apr 2024 to May 2026',
    year: '2024',
    role: 'Web designer, then client relationship executive. SUG Creative',
    blurb: 'Where I learned the part nobody teaches: a real person, a real deadline, and a brief that changes on Tuesday.',
    body: [
      'I started at SUG Creative as a project intern in April 2024, moved to web designer that June, and by September I was the person talking to clients. I stayed two years.',
      'Alongside it I designed and built for Young Compete, and took freelance work wherever it came from. After more than fifteen clients in India and the United States, Wix gave me its Partner Creator badge.',
      'Design tools were the easy part. The real lesson was listening. Most briefs describe a solution, and the work is finding the problem underneath it.',
      'In December 2024 I also took first place at CodeX, the Young Compete coding contest.',
    ],
    facts: [
      ['SUG Creative', 'Intern → designer → client relations'],
      ['Young Compete', 'Web designer and developer, May 2024 to Mar 2025'],
      ['Wix', 'Partner Creator badge, 15+ clients'],
    ],
    links: [{ label: 'sugcreative.com', href: 'https://www.sugcreative.com/' }],
    shots: [{ src: '/shots/sug.webp', alt: 'SUG Creative home page with the headline “Turn your ambition into a career”', caption: 'I later rebuilt the SUG Creative site end to end, with its management dashboard.' }],
    pos: [-52, -8],
  },
  {
    id: 'chitti',
    kind: 'library',
    place: 'The Library',
    title: 'CHITTI, the exam companion',
    when: 'Sep 2024 to now',
    year: '2024',
    role: 'Technical lead, CHITTI',
    blurb: 'A student startup that turns toppers’ notes into exam prep for GITAM. I lead the tech, across web, desktop and Android.',
    body: [
      'CHITTI gives GITAM students what they actually open the night before an exam: notes, important questions, short videos, subject roadmaps and past papers, all written by student subject experts.',
      'I have led the technical side since September 2024. That covers the website, the Windows and macOS apps, the Android app, the studio where subject experts write and review content, and a companion for the student portal that shows attendance and the calendar.',
      'We showed it at GITAM’s Homecoming, rebuilt it as CHITTI 2.0 in April 2025, and grew the team with interns across seven roles.',
    ],
    facts: [
      ['Active users', '6,200+'],
      ['App downloads', '1.2k+'],
      ['Platforms', 'Web, Windows, macOS, Android'],
      ['Subject experts', '13'],
    ],
    shots: [{ src: '/shots/chitti.webp', alt: 'CHITTI brand cover', fit: 'contain' }],
    scribble: 'numbers are the ones on the CHITTI landing page',
    pos: [-32, 14],
  },
  {
    id: 'technovate',
    kind: 'peak',
    place: 'Mt. Technovate',
    title: 'One night, one pitch, second place',
    when: '4 Dec 2024',
    year: '2024',
    role: '1st runner-up. Technovate for India, The Times of India × Talrop',
    blurb: 'We heard about it the day before. We stayed up, built E-Upaadh overnight, and pitched it to a full hall at the Novotel.',
    body: [
      'Technovate for India was an ideathon run by The Times of India with Talrop. My teammate Girish Kumar Sirasapalli and I found out about it one day before, registered, and did not sleep.',
      'By morning we had E-Upaadh, an AI-assisted way to connect freelancers in rural areas with small businesses that need them. Girish shaped the business case and I built the technical side.',
      'We made the top three in the first round, then pitched to the whole audience and the judges in the final. We came back with first runner-up and a ₹40,000 cheque. More useful than the cheque: I stopped being nervous about pitching.',
    ],
    facts: [
      ['Result', '1st runner-up'],
      ['Prize', '₹40,000'],
      ['Team', 'With Girish Kumar Sirasapalli, for GITAM'],
    ],
    shots: [
      { src: '/photos/technovate-stage.webp', alt: 'Jagadeesh and Girish on stage holding the first runner-up cheque at Technovate for India', caption: 'On stage at the Novotel, Visakhapatnam.' },
      { src: '/photos/technovate-group.webp', alt: 'All the Technovate for India finalists on stage with their cheques' },
    ],
    scribble: 'registered with a day to spare',
    prize: 40000,
    placing: '1st runner-up',
    pos: [-14, -18],
  },
  {
    id: 'lab',
    kind: 'lab',
    place: 'Side Quest Valley',
    title: 'Things nobody asked me to build',
    when: '2025 to now',
    year: '2025',
    blurb: 'Agents that take work off my plate, a cloud on my desk, and an essay about the day I could not write a palindrome.',
    body: [
      'Agents. The question I ask about every job is which parts of it could run without me. So I build agents: small ones that take a repeated task and finish it, and the plumbing that lets them do that safely. It is why parda exists, and why my studio work keeps getting faster.',
      'A cloud on my desk. One Raspberry Pi 4 running Umbrel: my files, an ad blocker for the whole house, a Bitcoin node, media streaming, and small language models that answer with the internet unplugged. No monthly bill and nobody watching.',
      'A search engine that sees. Give it a picture and it finds similar ones, using VGG16 features behind a small Flask app. It runs without a GPU.',
      'And an essay. I had been learning to code on my own, and one day I realised I could not write a palindrome check without asking ChatGPT. I wrote about it, and changed how I use these tools: they are there to go faster, not to do the thinking.',
    ],
    facts: [
      ['Agents', 'Built to remove repeated work'],
      ['Home cloud', 'Raspberry Pi 4, Umbrel, Tailscale, Pi-hole'],
      ['Image search', 'Keras VGG16 + Flask'],
      ['Essay', '“Did ChatGPT make us dumb and lazy?”'],
    ],
    scribble: 'the palindrome thing still stings',
    pos: [6, 12],
  },
  {
    id: 'evan-rios',
    kind: 'relay',
    place: 'The Relay',
    title: 'Working for Delaware from Vizag',
    when: 'Jun 2025 to Apr 2026',
    year: '2025',
    role: 'Full-stack developer, Evan Rios Projects (remote)',
    blurb: 'Eleven months inside a US venture studio, twelve time zones away. Websites, a restaurant app on both stores, and a classroom.',
    body: [
      'Evan Rios Projects is a venture studio in Delaware. I joined remotely as a full-stack developer and worked across its ventures: the studio’s own site, Rioney Entertainment, and La Prom Connect.',
      'La Prom Connect is the one I am proudest of. It runs a restaurant with two branches in Tenafly and Nyack: team messaging, inventory with low-stock alerts, deliveries, transfers between branches, and role-based access, in English and Spanish. It is live on Google Play and the App Store.',
      'The work was not only screens. Evan Rios Projects started a non-profit programme that takes AI and computer basics into Andhra Pradesh government schools, and I helped run the first workshop. Eenadu covered it.',
    ],
    facts: [
      ['Studio', 'Evan Rios Projects, Delaware, USA'],
      ['Shipped', 'Web, Android and iOS'],
      ['Also', 'AI workshops in AP government schools'],
    ],
    links: [
      { label: 'La Prom Connect on Google Play', href: 'https://play.google.com/store/apps/details?id=com.laprom.connect' },
      { label: 'La Prom Connect on the App Store', href: 'https://apps.apple.com/us/app/la-prom-connect/id6760212733' },
      { label: 'rioneyentertainment.in', href: 'https://www.rioneyentertainment.in/' },
      { label: 'evanriosprojects.com', href: 'https://www.evanriosprojects.com/' },
    ],
    shots: [
      { src: '/shots/rioney.webp', alt: 'Rioney Entertainment home page: “Launch. Grow. Scale.”' },
      { src: '/shots/evanrios.webp', alt: 'Evan Rios Projects home page: “Where vision becomes venture”' },
    ],
    pos: [24, -12],
  },
  {
    id: 'avni',
    kind: 'hq',
    place: 'AVNI Studio',
    title: 'Then I started a studio',
    when: 'Dec 2025 to now',
    year: '2025',
    role: 'Founder and product development head',
    blurb: 'AVNI means earth. A product studio in Visakhapatnam that takes an idea from first sketch to live and maintained.',
    body: [
      'In December 2025 I registered AVNI Studio. We take a product from idea to launch and stay for what comes after: design, web, mobile, the dashboards behind them, and the upkeep.',
      'I lead product development. In practice I sit between what a client asks for and what gets built, and I own the result.',
      'We also build our own software. AvniX is a suite for small businesses: restaurant menus and billing, a gym system that sends GST invoices and WhatsApp reminders in English and Telugu, and hospital and clinic management.',
      'One rule from day one: 11% of every client payment goes to feeding people who need a meal.',
    ],
    facts: [
      ['Founded', 'Dec 2025, Visakhapatnam'],
      ['Clients in', 'India, United States, Singapore'],
      ['Own products', 'AvniX Restaurants, GymOS, AvniX Health'],
      ['Giving', '11% of every payment funds meals'],
    ],
    links: [{ label: 'theavni.studio', href: 'https://www.theavni.studio/' }],
    shots: [
      { src: '/shots/avni.webp', alt: 'AVNI Studio home page: “We craft digital products that matter.”' },
      { src: '/shots/avnix.webp', alt: 'AvniX Restaurants marketing page: “Menus your guests remember.”', caption: 'AvniX Restaurants runs the menus at The Beer Cartel and The Bun Wigi.' },
    ],
    scribble: 'avni = earth. hence the island.',
    pos: [44, 8],
  },
  {
    id: 'harbour',
    kind: 'harbour',
    place: 'Shipping Harbour',
    title: 'Shipped',
    when: '2025 to 2026',
    year: '2026',
    blurb: 'Every container is a product that went live for a real business. Twelve of them are on the quay.',
    body: [
      'Vizag is a port city, so finished work ends up at the harbour. Each container below is a product that is live and in use, most with an admin panel the owner runs alone.',
    ],
    works: [
      { name: 'Glowbiz Displays', where: 'Los Angeles', what: 'Advertising on screens inside neighbourhood shops. Marketing site with a WebGL intro, a campaign builder with live pricing, QR scan tracking, and the advertiser dashboard.', href: 'https://www.glowbizdisplays.com/', shot: '/shots/glowbiz.webp', year: 2026, kind: 'Site and dashboard', tint: '#F5B31B' },
      { name: 'Vijaya Dairy', where: 'Vijayawada', what: 'The public site for a farmer-owned milk co-operative founded in 1965: products, news, careers, gallery and an admin to run them.', href: 'https://vijayamilk.com/', shot: '/shots/vijaya.webp', year: 2026, kind: 'Website and admin', tint: '#F0502E' },
      { name: 'Greedy Adventures', where: 'Travel', what: 'A catalogue for skydiving, paragliding, diving and snowboarding trips, with booking over WhatsApp. Layouts checked on 39 routes at four screen sizes.', href: 'https://greedy-adventures.vercel.app/', shot: '/shots/greedy.webp', year: 2026, kind: 'Booking catalogue', tint: '#2B51E0' },
      { name: 'IcePass', where: 'Los Angeles', what: 'Sauna and cold-plunge memberships across four venues. A WordPress site rebuilt in Astro on Cloudflare, plus the lead pipeline behind it.', shot: '/shots/icepass.webp', year: 2026, kind: 'Site rebuild and pipeline', tint: '#1F9E8F' },
      { name: 'CHAMS Construction', where: 'Singapore', what: 'Corporate site for a BCA-registered builder. Its sister company, CHAMS Offshore Engineering, followed with a written spec first.', href: 'https://www.chamsconstruction.com/', shot: '/shots/chams.webp', year: 2026, kind: 'Corporate site', tint: '#F5B31B' },
      { name: 'The Beer Cartel', where: 'Hyderabad', what: 'A live digital menu for a taproom, with automatic weekend pricing, a private menu for corporate packages, and an owner’s admin panel.', href: 'https://www.thebeercartel.in/', shot: '/shots/beercartel.webp', year: 2026, kind: 'Live menu system', tint: '#F0502E' },
      { name: 'The Bun Wigi', where: 'Hyderabad', what: 'The same menu system, re-skinned for a Banjara Hills bistro. Building it twice is what turned it into AvniX Restaurants.', href: 'https://www.thebunwigi.com/', shot: '/shots/bunwigi.webp', year: 2026, kind: 'Live menu system', tint: '#1F9E8F' },
      { name: 'Murams Living', where: 'Visakhapatnam', what: 'A student hostel in Rushikonda: rooms, pricing, gallery and online booking, with an admin panel for the owner.', href: 'https://www.muramsliving.com/', shot: '/shots/murams.webp', year: 2026, kind: 'Booking site and admin', tint: '#2B51E0' },
      { name: 'La Prom Connect', where: 'New Jersey and New York', what: 'Restaurant operations for two branches: messaging, inventory, deliveries and transfers. Android and iOS, English and Spanish.', href: 'https://play.google.com/store/apps/details?id=com.laprom.connect', year: 2026, kind: 'Android and iOS app', tint: '#F5B31B' },
      { name: 'G-ni', where: 'United States', what: 'An arrival app for international students. A full redesign: twelve brand boards, a mascot, 15 web frames and 54 mobile screens.', shot: '/shots/gni.webp', year: 2026, kind: 'Brand and app design', tint: '#2B51E0' },
      { name: 'Rioney Entertainment', where: 'India', what: 'Studio site for a branding, app and web company inside the Evan Rios group.', href: 'https://www.rioneyentertainment.in/', shot: '/shots/rioney.webp', year: 2025, kind: 'Studio site', tint: '#F0502E' },
      { name: 'SUG Creative', where: 'Visakhapatnam', what: 'The whole website for a career training company, and the management dashboard that runs behind it.', href: 'https://www.sugcreative.com/', shot: '/shots/sug.webp', year: 2025, kind: 'Site and dashboard', tint: '#1F9E8F' },
    ],
    pos: [60, 43],
  },
  {
    id: 'biomed',
    kind: 'peak',
    place: 'Mt. Poshan',
    title: 'Screening a child with a mid-range phone',
    when: 'Autumn 2026',
    year: '2026',
    role: 'Runner-up. BioMed Bharat 2026, Team Poshan',
    blurb: 'A biotech student had the idea. I built the Android app: child health screening that works with no network at all.',
    body: [
      'BioMed Bharat is a biomedical device hackathon held at GITAM. Vivek Vemulapalli, a biotechnology student, had the idea and the lab work. Abhitej and I joined him as Team Poshan.',
      'The app is for Anganwadi and ASHA workers, who screen children under five in places with poor signal. It runs fully offline on an ordinary Android phone and takes about fifteen minutes per child.',
      'It has three parts: 123 milestone questions with WHO growth scores, gaze tracking on the phone’s own camera to study attention, and a vitamin D risk estimate. Records live on the device and sync when a network appears. No image of a child is ever stored, and the app screens. It does not diagnose.',
    ],
    facts: [
      ['Result', 'Runner-up'],
      ['Prize', '₹50,000'],
      ['My part', 'The Android app: Kotlin, MediaPipe, Appwrite'],
    ],
    links: [{ label: 'poshan-biomed on GitHub', href: 'https://github.com/deadhearth01/poshan-biomed' }],
    shots: [{ src: '/photos/biomed-bharat.webp', alt: 'Team Poshan receiving the ₹50,000 runner-up cheque at BioMed Bharat 2026', caption: 'Team Poshan at GITAM.' }],
    prize: 50000,
    placing: 'Runner-up',
    pos: [76, -18],
  },
  {
    id: 'commons',
    kind: 'commons',
    place: 'The Commons',
    title: 'Open source, built in the open',
    when: 'Oct 2026',
    year: '2026',
    blurb: 'Two tools I wanted for myself and gave away: a Mac app that splits apps in two, and a curtain for private data.',
    body: [
      'Mitosis runs separate copies of the same Mac app side by side, so work Slack and personal Slack can both stay open. Each copy gets its own login, data and Dock icon. It uses APFS cloning, so a copy costs a couple of megabytes instead of a full duplicate. Swift 6, installs with Homebrew.',
      'parda is the Hindi word for curtain. It sits between you and an AI model and swaps names, IDs and secrets for tags like [NAME_1] before anything leaves your machine, then puts the real values back in the answer. It is written in Rust, runs entirely on your computer, and knows Indian identifiers such as Aadhaar, PAN and UPI.',
      'I publish parda’s limits next to its scores. On my benchmark, about one test case in a hundred still leaks a value. A privacy tool that hides its misses is not one.',
    ],
    facts: [
      ['Mitosis', 'Swift 6, macOS 15+, v0.2.3'],
      ['parda', 'Rust, 14 crates, on-device model'],
      ['parda, Indian names', '0.968 recall, 1.000 precision'],
    ],
    links: [
      { label: 'Mitosis on GitHub', href: 'https://github.com/deadhearth01/Mitosis' },
      { label: 'mitosis.theavni.studio', href: 'https://mitosis.theavni.studio/' },
      { label: 'parda on GitHub', href: 'https://github.com/deadhearth01/parda' },
    ],
    shots: [
      { src: '/shots/mitosis.webp', alt: 'Mitosis app window showing a cloned copy of Signal using 1.3 MB of extra disk', caption: 'A second Signal, costing 1.3 MB.' },
      { src: '/shots/mitosis-site.webp', alt: 'Mitosis website: “Run separate copies of your Mac apps, side by side.”' },
    ],
    scribble: 'brew install --cask deadhearth01/tap/mitosis',
    pos: [90, 9],
  },
  {
    id: 'mega',
    kind: 'peak',
    place: 'Mt. Mega',
    title: 'Team AVNI wins',
    when: '30 to 31 Oct 2026',
    year: '2026',
    role: 'Winner. AP Talent Mega Hackathon 2026',
    blurb: 'The studio’s first trophy. We took parda’s engine, pointed it at a bank’s database, and won.',
    body: [
      'TalentAP ran the Mega Hackathon at ANITS. Koushik Vulli and I entered as Team AVNI and picked the banking problem: staff in different roles query the same customer tables, and every one of them can read every card number.',
      'We built PardaDB. It scans a database and tags the sensitive columns by itself, then masks results at query time by role. An admin sees everything, support sees partial values, an analyst sees tokens. It also blocks the quiet attack, where someone filters or sorts on a column they are not allowed to read.',
      'On the organisers’ data it tagged 120 columns in under a second. In a ten-minute soak test it answered 375,636 queries with zero errors. It ships with 416 tests, and the stored data is never changed.',
      'We won, with a ₹30,000 cheque.',
    ],
    facts: [
      ['Result', 'Winner'],
      ['Prize', '₹30,000'],
      ['Soak test', '375,636 queries, 0 errors'],
      ['Team', 'With Koushik Vulli'],
    ],
    links: [{ label: 'pardadb on GitHub', href: 'https://github.com/deadhearth01/pardadb' }],
    shots: [
      { src: '/photos/mega-hackathon-cheque.webp', alt: 'Team AVNI receiving the winner’s cheque for ₹30,000 at the AP Talent Mega Hackathon', caption: 'Team AVNI, winner.' },
      { src: '/shots/pardadb.webp', alt: 'PardaDB terminal scan tagging database columns as PII_HIGH, PII_MEDIUM and FINANCIAL_CONFIDENTIAL', caption: 'PardaDB tagging a bank’s columns by itself.' },
      { src: '/photos/mega-hackathon-team.webp', alt: 'Jagadeesh and Koushik with mentors after the Mega Hackathon' },
    ],
    scribble: 'shortest peak, best view',
    prize: 30000,
    placing: 'Winner',
    pos: [104, -12],
  },
  {
    id: 'signal',
    kind: 'mast',
    place: 'Signal Mast',
    title: 'The map ends here. Yours can start.',
    when: 'Next',
    year: 'Next',
    blurb: 'East of this point is open water. If you have something that needs building, send a signal.',
    body: [
      'That is the ground covered so far. Avishkaar Season 4 starts on 27 November 2026, and AVNI Studio is taking on new products.',
      'If you have something that needs designing, building and looking after, or you want me on your team, write to me. I reply to everything.',
    ],
    links: [
      { label: 'contact@theavni.studio', href: 'mailto:contact@theavni.studio' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/jagadeesh-potupureddy/' },
      { label: 'GitHub', href: 'https://github.com/deadhearth01' },
      { label: 'theavni.studio', href: 'https://www.theavni.studio/' },
    ],
    pos: [121, 5],
  },
];

// ---- extra views of the same facts, for the page that reads top to bottom -------------

export const WORKS: Work[] = STOPS.find((s) => s.kind === 'harbour')!.works!;

export interface Role { when: string; role: string; org: string; where?: string; now?: boolean }
export const PATH: Role[] = [
  { when: 'Dec 2025', role: 'Founder and product development head', org: 'AVNI Studio', where: 'Visakhapatnam', now: true },
  { when: 'Sep 2024', role: 'Technical lead', org: 'CHITTI', where: 'GITAM', now: true },
  { when: 'Jun 2025 to Apr 2026', role: 'Full-stack developer', org: 'Evan Rios Projects', where: 'Remote, Delaware' },
  { when: 'Apr 2024 to May 2026', role: 'Intern, then web designer, then client relations', org: 'SUG Creative', where: 'Visakhapatnam' },
  { when: 'Oct 2023 to Dec 2025', role: 'Core member, then technical lead', org: 'GITAM Rover Club', where: 'Visakhapatnam' },
  { when: 'May 2024 to Mar 2025', role: 'Web designer and developer', org: 'Young Compete' },
  { when: 'Mar to May 2024', role: 'Cybersecurity intern', org: 'Intrainz', where: 'Remote' },
];

export interface Tool { name: string; line: string; body: string; stack: string; command?: string; href: string; site?: string; shot?: string; facts: [string, string][] }
export const TOOLS: Tool[] = [
  {
    name: 'Mitosis',
    line: 'Run two copies of the same Mac app, side by side.',
    body: 'Work Slack and personal Slack, both open. Each copy gets its own login, data and Dock icon. Copies share files on disk through APFS cloning, so a second app costs a couple of megabytes.',
    stack: 'Swift 6, SwiftUI, Homebrew',
    command: 'brew install --cask deadhearth01/tap/mitosis',
    href: 'https://github.com/deadhearth01/Mitosis',
    site: 'https://mitosis.theavni.studio/',
    shot: '/shots/mitosis.webp',
    facts: [['Extra disk per copy', '~1.3 MB'], ['Idle memory', '~45 MB'], ['Release', 'v0.2.3']],
  },
  {
    name: 'parda',
    line: 'A curtain between your private data and the cloud model.',
    body: 'It swaps names, IDs and secrets for tags like [NAME_1] before a prompt leaves your machine, and puts the real values back in the answer. Runs locally, and knows Indian identifiers such as Aadhaar, PAN and UPI. About one test case in a hundred still leaks a value, and the README says so.',
    stack: 'Rust, 14 crates, on-device GLiNER model',
    command: 'git clone https://github.com/deadhearth01/parda && cd parda && cargo build --release -p parda',
    href: 'https://github.com/deadhearth01/parda',
    facts: [['Indian-name recall', '0.968'], ['Precision', '1.000'], ['Proxy p50', '50 ms']],
  },
  {
    name: 'PardaDB',
    line: 'Role-based masking for a bank’s SQL, at query time.',
    body: 'It scans a database, tags the sensitive columns by itself, and masks every result by the role of whoever asked. It also blocks filtering or sorting on a column you are not allowed to read. It won the AP Talent Mega Hackathon.',
    stack: 'Python, sqlglot, SQLite, MySQL, PostgreSQL',
    href: 'https://github.com/deadhearth01/pardadb',
    shot: '/shots/pardadb.webp',
    facts: [['Soak test', '375,636 queries, 0 errors'], ['Throughput', '626 queries/s'], ['Tests', '416']],
  },
];

export const PODIUMS = STOPS.filter((s) => s.prize);

// What I keep coming back to, whatever the job is.
export const PULLS: [string, string][] = [
  ['Networks and security', 'This is where my curiosity started. I like knowing what actually travels down the wire, and I read every feature spec the way an attacker would.'],
  ['Agents', 'I keep asking which parts of a job could run without me. So I build agents that take repeated work and finish it, and the tools that let them do it safely.'],
  ['Hardware', 'Software is better when you can hold the other end of it. I have built a Wi-Fi jammer, and small Wi-Fi-controlled robots on ESP boards and Arduino.'],
];

// Logos drawn in white, which need a dark chip behind them. Filled in from the collected files.
export const LOGO_ON_DARK: string[] = ['gitam', 'trigent'];
