/* ─────────────────────────────────────────────────────────────────────
   Everything personal lives in this file. Edit it, save, and reload.
   Words inside {curly brackets} are filled in for you: {name}, {from}.

   PICTURES: each memory uses ONE of these three.

     scene:   "assets/memories/beach.webp"
              A full-screen picture (or .mp4 video). Make it 16:9,
              1920 × 1080. On phones the note covers the top of it, so
              keep people and the important part in the middle or lower
              half. Add  focus: "40% 70%"  and point it at the people
              (left-to-right %, top-to-bottom %). That part stays in view
              on phones, and the flying girl keeps clear of it.

     cutouts: ["assets/cutouts/me.png", "assets/cutouts/them.png"]
              Cartoon characters with transparent backgrounds (PNG or
              WebP), about 1200 px tall and trimmed close to the edges.
              They stand in the clouds: the bottom quarter sinks out of
              sight, so head-and-shoulders or waist-up characters work
              best. To make one bigger or smaller:
              { src: "assets/cutouts/me.png", size: 0.9 }

     clip:    "assets/clips/dance.mp4"
              A looping clip shown in a photo frame: .mp4, .webm, .gif,
              or a Lottie .json. Videos play silently on a loop.

   Also allowed on any memory:
     note: "left" or "right"   which side the text sits on
     alt:  "Us at the beach"   a short description of the picture
     fly:  "30% 50%"           where the flying girl rests on a wide
                               screen (left-to-right %, top-to-bottom %).
                               She still keeps off the words and people.

   SEVERAL SCREENS FOR ONE MEMORY: give it  panels  in place of a
   picture. Each panel is one screen, like a comic strip, with its own
   picture, words, focus, note and alt. Only the first shows the title.
       panels: [
         { text: "...", scene: "assets/memories/one.svg", focus: "40% 70%" },
         { text: "...", scene: "assets/memories/two.svg" }
       ]

   A RIDE: a memory can also be a road with a list of places along it,
   in place of a picture. See the last memory below for how.

   Stories read best at one to three sentences. Longer ones still fit:
   on small screens their type gets a little smaller.
   ───────────────────────────────────────────────────────────────────── */

window.BIRTHDAY = {
  name: "Shabna",   // your friend's name
  from: "🌝🌝",       // your name, signed at the end of the letter

  // Shows a small "sample" line on the first screen.
  // Change to false once the memories below are your own.
  sample: false,

  // Someone who flies through the page as you scroll, resting beside each memory.
  // Any picture or animation works (SVG, GIF, WebP, PNG, or a Lottie .json).
  // Delete this line to leave her out.
  flyer: "assets/characters/birthday-girl.svg",

  // While the page loads, a balloon fills up with this line under it. Every picture, video and font is
  // fetched first, so nothing pops in later. On a slow connection a "Start now" link shows after 15 seconds.
  loading: "Blowing up the balloons…",

  intro: {
    hello: "Hey {name},",
    line: "I saved a few of our days for you. Come and see."
  },

  // The second screen: a little winding road through the years.
  // Each stop is a place on the road; tapping it jumps to that memory.
  //   memory: which memory it opens (1 is the first memory below)
  //   icon:   the little picture on the stop: "cube", "scooter" or "burger"
  // years counts up when the screen appears. Change it by hand each year.
  // Delete this whole block to leave the screen out.
  road: {
    title: "The road so far",
    line: "Plus Two, college, the office: seven years of us. Here are a few stops along the way.",
    years: 7,
    counter: "years of friendship and counting",
    stops: [
      { label: "", icon: "cube", memory: 1 },
      { label: "", icon: "scooter", memory: 2 },
      { label: "", icon: "burger", memory: 4 }
    ],
    next: "Next stop: ?"
  },

  memories: [
    {
      title: "The cube",
      text: "It worked every single time until one day he hid behind the door and caught us red-handed 😂 You just laughed it off, and somehow, that’s how we became friends.",
      scene: "assets/memories/cube-trick.svg",
      focus: "63% 60%",
      alt: "Our classroom: I'm solving the Rubik's cube, you're laughing beside me, and our friend is peeking out from behind the door"
    },
    {
      title: "The backup bus",
      panels: [
        {
          text: "In college, whenever you missed your morning bus, my phone would ring.",
          scene: "assets/memories/missed-bus.svg",
          focus: "49% 60%",
          note: "right",
          alt: "You at the bus stop with your phone to your ear as the bus drives off without you. From the phone, my voice: Bus miss aakumbo vilikkaan njaane ollu"
        },
        {
          text: "So I'd come and pick you up, and ride so fast that the wind brought tears to your eyes all the way to college.",
          scene: "assets/memories/scooter-ride.svg",
          focus: "67% 66%",
          note: "left",
          alt: "Me riding the black-and-white scooter fast, with you behind me and tears streaming back from your eyes in the wind"
        }
      ]
    },
    {
      title: "The backup ATM",
      panels: [
        {
          text: "It was the same with money. You'd GPay me in the morning, then call.",
          scene: "assets/memories/atm-call.svg",
          focus: "54% 52%",
          note: "right",
          alt: "Me at home in the morning by my scooter, phone to my ear, as your GPay money pings in. My speech bubble: ATM il pokan vilikkan njaan maathre ollu"
        },
        {
          text: "I'd stop at the ATM on my way and take it out for you.",
          scene: "assets/memories/atm-booth.svg",
          focus: "58% 60%",
          note: "left",
          alt: "Me inside the ATM booth, taking the cash out with a wink and a thumbs up, my scooter parked outside"
        },
        {
          text: "And by class, the cash was in your hand.",
          scene: "assets/memories/atm-class.svg",
          focus: "51% 60%",
          note: "right",
          alt: "Our classroom: I'm handing you the cash over your desk, and you're smiling"
        }
      ]
    },
    {
      title: "Overtime at Burger King ",
      text: "Our order took five minutes. Our table took the whole night. 😁😁😁😁😁😁😁 ",
      scene: "assets/memories/burger-night.svg",
      focus: "60% 63%",
      note: "left",
      alt: "One night after work at Burger King: the two of us at a table with our office ID cards on and our burgers going cold. I'm talking, with a tower of scribbled speech bubbles above me, and you're resting your chin on your hand, asking: Ennittu?"
    },
    {
      title: "Wraps and a nap",
      panels: [
        {
          text: "After the techfest, with 50 km still to ride to your hostel, we stopped at Flamin' Hot for wraps. You didn't last till the food came.",
          scene: "assets/memories/wraps-asleep.svg",
          focus: "59% 68%",
          note: "left",
          fly: "29% 52%",
          alt: "Inside Flamin' Hot café at night: you're fast asleep with your head on your arms on the table, and I'm just sitting there"
        },
        {
          text: "The wraps arrived. You didn't.",
          scene: "assets/memories/wraps-arrive.svg",
          focus: "76% 60%",
          note: "left",
          fly: "62% 40%",
          alt: "The café girl brings our wraps on a tray, and you're still fast asleep on the table"
        },
        {
          text: "And you ate your wrap half asleep.",
          scene: "assets/memories/wraps-awake.svg",
          focus: "59% 62%",
          note: "left",
          fly: "29% 52%",
          alt: "I'm tapping your shoulder, and you're eating your wrap with your eyes half closed"
        }
      ]
    },

    // A RIDE: one long night road down the page. The scooter rides down it as
    // you scroll and stops at each place in this list, from first to last.
    // The places take turns on the right and the left of the road.
    // To add a place, copy one of the lines and change it:
    //   name:    what the little board under the picture says
    //   picture: its picture. Use any drawing in assets/ride/ (the same one
    //            can be used twice), or your own PNG or SVG, about 480 × 400
    //            with a see-through background. Leave picture out and the
    //            place shows only its name.
    // end is the signpost where the road runs on, after the last place.
    {
      title: "The long way home",
      text: "Office ended at night. Our day didn't: tea, talks, and laughing all the way home.",
      ride: [
        { name: "Office", picture: "assets/ride/office.svg" },
        { name: "Tea Leaf", picture: "assets/ride/tea-leaf.svg" },
        { name: "College (techfest)", picture: "assets/ride/college.svg" },
        { name: "Flamin' Hot café", picture: "assets/ride/flamin-hot.svg" },
        { name: "Burger King", picture: "assets/ride/burger-king.svg" },
        { name: "Chai Machans", picture: "assets/ride/chai-machans.svg" },
        { name: "Jugos Cafe", picture: "assets/ride/jugos.svg" },
        
      ],
      end: "More rides to go…",
      scooter: "assets/ride/scooter-front.svg",
      alt: "The two of us on my black-and-white scooter at night, me riding and you behind me laughing, on a long road that passes each of these places in turn"
    }
  ],

  // OUR PHOTOS, after the last memory: two to a screen, pegged on strings of fairy lights between little
  // floating islands, while the night turns into sunrise. They come up in a new random order on every visit.
  // Put the files in assets/photos/ and list them here, one per line. Upright 9:16 photos fit the frames
  // exactly (others get their edges trimmed); a tap shows the whole photo. A short video (.mp4) works too:
  // it plays silently on a loop. A listed file that isn't there yet shows as an empty frame, so delete
  // the lines you don't use. To describe a photo for screen readers, write it like this instead:
  //   { src: "assets/photos/1.jpg", alt: "Us at the beach" },
  photos: [
    "assets/photos/1.jpeg",
    "assets/photos/2.jpeg",
    "assets/photos/3.jpeg",
    "assets/photos/4.jpeg",
    "assets/photos/5.jpeg",
    "assets/photos/6.jpeg",
    "assets/photos/7.jpeg",
    "assets/photos/8.jpeg",
    "assets/photos/9.jpeg",
    "assets/photos/10.jpeg",
    "assets/photos/11.jpeg",
    "assets/photos/12.jpeg",
    "assets/photos/13.jpeg",
    "assets/photos/14.jpeg",
    "assets/photos/15.jpg",
    "assets/photos/16.jpeg",
    "assets/photos/17.mp4",
    "assets/photos/18.jpg",
    "assets/photos/19.jpeg",
    "assets/photos/20.mp4",
    "assets/photos/21.mp4",
    "assets/photos/22.mp4",
    "assets/photos/23.jpeg",
    "assets/photos/24.jpeg",
    "assets/photos/25.mp4",
    "assets/photos/26.jpeg",
    "assets/photos/27.mp4"
  ],

  // The letter at the bottom of the page. Each line in quotes is a paragraph.
  letter: [
  "Hey {name},",
  "It's funny how you can read my face even when I keep saying there's nothing. And the funny part is, you're almost always right about what's going on in my head.",
  "You've been there for me on days when things weren't going great, and I don't think I say enough how much I appreciate that.",
  "I hope you know I'll be there for you too, whenever you need me. No need to explain everything or think twice before calling.",
  "Hope you have an amazing year ahead.",
  "",
  "Cringe aahn.. OK Bieee..."
],
  wish: "Happy Birthday..!",
  // signoff: "With all my love,"
};
