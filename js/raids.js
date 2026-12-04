// The three raids, their bosses and when they open: one list for the home page (Raid Progression) and the Hall of Fame (Raid Firsts).
// Bosses are checked off automatically from the guild's boss kill statistics; a boss is a name, or [name, ...other words the kill statistic might use].
window.DS_RAIDS={
  open:new Date("2026-12-09T18:00:00-05:00"), // raids unlock for level 60 characters: 6:00 PM Eastern (EST), the same moment for everyone, whatever their time zone
  raids:[ // bosses: a name, or [name, ...other words the kill statistic might use]
    {name:"The Barrow Deeps",size:10,bosses:["Deepscar Matriarch","Elder Tangleclaw","Khalith the Dreadspinner",["Well of Sorrow","Well of Sorrows"],"Amethrax","Del’lynar Songwood",["Ravus and Darlissa","Ravus","Darlissa"],"Sonya Darkhallow"]},
    {name:"Hyjal Summit",size:20,bosses:["Bandalar","Ancient of Decay","Time-Lost Battalion","Sylvestris Dusksong","Old Gloomlurker","Gharalis the Abyssal","Kathris the Haunted","Anara Chillwind","Elder Minderel","Tracker Stillwind","Council of Thorns","Nythus the Dreambound","The Wild King"]},
    {name:"Onyxia’s Lair",size:40,bosses:["Onyxia"],note:"Requires the Drakefire Amulet to enter"}
  ]
};
