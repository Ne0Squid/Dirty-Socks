// Written by scripts/raid-kills.mjs from the guild's Warcraft Logs reports. Do not edit by hand: it is rewritten every hour.
// First kill of each raid boss (ms since 1970). A logged kill replaces the date ticked by hand in js/raids.js.
// Generated not yet (waiting for the Warcraft Logs API client)
(function () {
  var kills = {

  };
  window.DS_RAID_KILLS = kills;
  if (window.DS_RAIDS) { var h = window.DS_RAIDS.byHand = window.DS_RAIDS.byHand || {}; for (var n in kills) h[n] = kills[n]; }
})();
