/* 10-state.js: the data the loader produces and the settings it reads.
   S    stations with a Market ID and coordinates
   NM   located stations with no Market ID
   pend stations still waiting for coordinates from a systems file
   need/sys  join keys wanted by pending stations, and the system rows found for them */
/* Shown set and display state shared by every view */
let F = [];          // stations with a Market ID and coordinates that pass the current filters
let M = 1e4, N = 4;  // FSP ID modulus and digit count
let NV = [];         // located stations without a Market ID that pass the filters
const S = [], NM = [], pend = [], need = new Set(), sys = new Map();
let LA = '';   // load-time allegiance filter (lower case); blank keeps everything
let SRC = '';  // name of the file being loaded, stamped on each record as m.source
/** Field names that may hold a Market ID / system name in different sources. */
const MK = ['marketId', 'market_id', 'marketid'];
const SN = ['systemName', 'system_name', 'systemname'];
