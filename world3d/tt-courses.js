// The time trial courses: a stretch of a road we have already built, with room before the start to line up and after the
// finish to roll out. go: metres into the ride where the start line is; miles: from there to the finish, measured along the lane.
export const MILE = 1609.344;
const GO = 160;
const tt = (id, miles, name, place, parts, ends, text, note) => ({ id, name, ...(place ? { place } : {}), ends, parts, text, tt: { miles, go: GO, note } });
export const TTS = [
  tt('tt-trent', 5, 'Trent bank 5', 'broughton', [['trent', 1, 12300, 20900]], ['Messingham', 'the finish'], 'Five miles along the foot of the river bank, from below Messingham past East Butterwick towards Burringham. As flat as roads get, with nothing to hide behind.', 'Flat'),
  tt('tt-villages', 10, 'Low villages 10', 'broughton', [['villages', 1, 8660, 25410]], ['Wrawby', 'the finish'], 'Ten miles under the edge of the Wolds: Wrawby, Worlaby, Bonby, Saxby and Horkstow, then down through South Ferriby to finish beside the Humber. It rolls all the way, so there is always a rise to pace.', 'Rolling'),
  tt('tt-bay', 10, 'Bay of Alcúdia 10', null, [['bay', 1, 2196, 18900]], ['Port de Pollença', 'the finish'], 'Ten miles round the bay: the sea front out of Port de Pollença, past the old walls of Alcúdia and the port, and the long straight by the S’Albufera marshes. Flat and very fast, with roundabouts to take well.', 'Flat and fast'),
  tt('tt-petra', 15, 'Bay to Petra 15', null, [['bay', 1, 15640, 21754], ['pla', 1, 0, 18700]], ['S’Albufera', 'the finish'], 'Fifteen miles away from the sea: Can Picafort, up to Santa Margalida and over the plain to the edge of Petra. The hard one, uphill more often than down.', 'Hilly'),
];
