// The three raids, their bosses and when they open: one list for the home page (Raid Progression) and the Hall of Fame (Raid Firsts).
// Bosses are checked off automatically from the guild's boss kill statistics; a boss is a name, or [name, ...other words the kill statistic might use].
window.DS_RAIDS={
  // Bosses killed that Blizzard's kill statistics have not reported yet (they send nothing for the new raids so far): first boss name -> day of the kill.
  // The home page ticks them off with "Cleared <date>" and the Hall of Fame counts them for the raid's first kill. A kill Blizzard reports itself always wins.
  byHand:{
    "Chillhowl":Date.parse("2026-12-12T12:00:00-05:00"), // The Barrow Deeps, first kill
    "Khalith the Dreadspinner":Date.parse("2026-12-12T12:00:00-05:00"),
    "Elder Tangleclaw":Date.parse("2026-12-15T12:00:00-05:00"),
    "Bandalar":Date.parse("2026-12-16T12:00:00-05:00"), // Hyjal Summit, first kill
    "Ancient of Decay":Date.parse("2026-12-16T12:00:00-05:00"),
    "Time-Lost Battalion":Date.parse("2026-12-16T12:00:00-05:00"),
    "Kathris the Haunted":Date.parse("2026-12-16T12:00:00-05:00"),
    "Well of Sorrow":Date.parse("2026-12-22T12:00:00-05:00"),
    "Amethrax":Date.parse("2026-12-22T12:00:00-05:00"),
    "Ravus and Darlissa":Date.parse("2026-12-22T12:00:00-05:00"),
    "Del’lynar Songwood":Date.parse("2026-12-29T12:00:00-05:00"),
    "Sonya Darkhallow":Date.parse("2026-12-29T12:00:00-05:00")
  },
  open:new Date("2026-12-09T18:00:00-05:00"), // raids unlock for level 60 characters: 6:00 PM Eastern (EST), the same moment for everyone, whatever their time zone
  raids:[ // bosses: a name, or [name, ...other words the kill statistic might use]
    {name:"The Barrow Deeps",img:"images/raid-barrow-deeps.webp",size:10,bosses:[["Chillhowl","Deepscar Matriarch"],"Elder Tangleclaw","Khalith the Dreadspinner",["Well of Sorrow","Well of Sorrows"],"Amethrax","Del’lynar Songwood",["Ravus and Darlissa","Ravus","Darlissa"],"Sonya Darkhallow","Umbrinoth"]},
    {name:"Hyjal Summit",img:"images/raid-hyjal-summit.webp",size:20,bosses:["Bandalar","Ancient of Decay","Time-Lost Battalion","Sylvestris Dusksong","Old Gloomlurker","Gharalis the Abyssal","Kathris the Haunted","Anara Chillwind","Elder Minderel","Tracker Stillwind","Council of Thorns","Nythus the Dreambound","The Wild King"]},
    {name:"Onyxia’s Lair",img:"images/raid-onyxias-lair.webp",size:40,bosses:["Onyxia"],note:"Requires the Drakefire Amulet to enter"}
  ]
};
