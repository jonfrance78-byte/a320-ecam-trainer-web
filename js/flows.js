/* A320 Normal Procedures: flows and normal checklists.
 *
 * Built from the Airbus A320 family standard operating procedures (FCOM PRO-NOR-SOP)
 * and the Airbus standard normal checklist, simplified for training. Operator
 * procedures (Jet2 OM-B / SOP) can differ in order, wording and task sharing:
 * items marked ◆ are operator-dependent and should be checked against them.
 *
 * Step kinds:
 *   S(ref, to, say, why)   set or check one control on the panel (see js/np-core.js for 'to')
 *   C(say, why)            a check or action with no panel control; o.panel shows a panel
 *   L(name, items)         a normal checklist, read and responded at this point
 * o.who: CM1 / CM2 / PF / PM, where the task sharing is standard.
 * o.after: side effects on other controls, e.g. FAULT lights going out after engine start.
 */
(function () {
  'use strict';

  function S(ref, to, say, why, o) { return Object.assign({ k: 'set', ref: ref, to: to, say: say, why: why || '' }, o || {}); }
  function C(say, why, o) { return Object.assign({ k: 'check', say: say, why: why || '' }, o || {}); }
  function L(name, items, o) { return Object.assign({ k: 'list', name: name, items: items }, o || {}); }
  /* Landing figures (FCTM N4), drawn here from the FCTM data; not to scale. Function declarations: the flows below use them. */
  function n4Svg(label, body) {
    return '<svg viewBox="0 0 640 260" role="img" aria-label="' + label + '" font-family="Arial,Helvetica,sans-serif" font-size="15">' +
      '<rect width="640" height="260" rx="12" fill="#0b1018"/>' + body + '</svg>';
  }
  // Flare and touchdown: FCTM PR-NP-SOP-250 P 1/10 to 2/10 (flare law, flare height about 30 ft, RETARD at 20 ft, pitch about 4 deg, idle at the latest at touchdown).
  function n4Flare() {
    return n4Svg('Flare: about 30 ft, RETARD call at 20 ft, thrust levers at IDLE at the latest at touchdown', [
      '<line x1="20" y1="210" x2="620" y2="210" stroke="#8a94a3" stroke-width="3"/>',
      '<line x1="20" y1="120" x2="300" y2="120" stroke="#4dd0e1" stroke-dasharray="5 5"/><text x="24" y="112" fill="#4dd0e1">about 30 ft</text>',
      '<line x1="20" y1="150" x2="369" y2="150" stroke="#ffb300" stroke-dasharray="5 5"/><text x="24" y="170" fill="#ffb300">20 ft</text>',
      '<path d="M40 30 L300 120 C380 148 430 196 500 210" fill="none" stroke="#00e676" stroke-width="4"/>',
      '<circle cx="300" cy="120" r="6" fill="#4dd0e1"/><circle cx="369" cy="151" r="6" fill="#ffb300"/><circle cx="500" cy="210" r="6" fill="#fff"/>',
      '<text x="312" y="58" fill="#4dd0e1">FLARE: positive back-pressure</text>',
      '<text x="312" y="78" fill="#4dd0e1">pitch increment about 4°</text>',
      '<text x="384" y="144" fill="#ffb300">"RETARD"</text>',
      '<text x="516" y="196" fill="#fff">Touchdown</text>',
      '<text x="20" y="242" fill="#e6edf3">Thrust levers at IDLE detent at the latest at touchdown</text>'
    ].join(''));
  }
  // Reverse thrust on the roll-out: FCTM PR-NP-SOP-250 P 4/10 to 5/10 (REV MAX standard, REV IDLE at 70 kt, below 60 kt stall with REV MAX, stow at taxi speed).
  function n4Reverse() {
    return n4Svg('Reverse thrust on the roll-out: REV MAX at touchdown, REV IDLE at 70 knots, stow at taxi speed', [
      '<text x="20" y="34" fill="#8a94a3">Ground speed decreasing</text>',
      '<line x1="20" y1="46" x2="620" y2="46" stroke="#8a94a3" stroke-width="2"/><path d="M620 46 l-10 -5 v10 z" fill="#8a94a3"/>',
      '<rect x="40" y="70" width="290" height="34" fill="#00e676"/><text x="52" y="93" fill="#0b1018" font-weight="bold">REV MAX (standard)</text>',
      '<rect x="330" y="70" width="250" height="34" fill="#4dd0e1"/><text x="342" y="93" fill="#0b1018" font-weight="bold">REV IDLE until taxi speed</text>',
      '<line x1="40" y1="60" x2="40" y2="150" stroke="#fff" stroke-width="2"/><text x="46" y="124" fill="#fff">Touchdown: select reverse immediately</text>',
      '<line x1="330" y1="60" x2="330" y2="150" stroke="#fff" stroke-width="2"/><text x="338" y="144" fill="#fff">70 kt</text>',
      '<line x1="580" y1="60" x2="580" y2="150" stroke="#fff" stroke-width="2"/><text x="446" y="124" fill="#fff">Taxi speed: stow</text>',
      '<rect x="330" y="166" width="30" height="10" fill="#ffb300"/><text x="368" y="176" fill="#ffb300">below 70 kt: efficiency falls</text>',
      '<text x="330" y="202" fill="#ffb300">below 60 kt, REV MAX: stall risk</text>',
      '<text x="40" y="238" fill="#e6edf3">In an emergency keep REV MAX until full stop</text>'
    ].join(''));
  }
  function T(ref, to) { return { ref: ref, to: to }; }

  // Lights that come and go with the systems.
  var GEN1 = 'ELEC/GEN 1', GEN2 = 'ELEC/GEN 2', P1 = 'HYD/ENG 1\nPUMP', P2 = 'HYD/ENG 2\nPUMP', EXT = 'ELEC/EXT\nPWR', START = 'LOWER/START';
  var ENG_STOPPED_1 = [[GEN1, { up: true }], [P1, { up: true }]], ENG_STOPPED_2 = [[GEN2, { up: true }], [P2, { up: true }]];
  var ENG_RUN_1 = [[GEN1, { up: false }], [P1, { up: false }]], ENG_RUN_2 = [[GEN2, { up: false }], [P2, { up: false }]];
  var FUEL = [['FUEL/1#1', 'L TK PUMP 1'], ['FUEL/2#1', 'L TK PUMP 2'], ['FUEL/CTR TK\nL XFR', 'CTR TK L XFR'], ['FUEL/CTR TK\nR XFR', 'CTR TK R XFR'], ['FUEL/1#2', 'R TK PUMP 1'], ['FUEL/2#2', 'R TK PUMP 2']];

  // The secured aircraft: where the previous crew left it after the securing checklist.
  var INITIAL = [
    T('ELEC/BAT 1', true), T('ELEC/BAT 2', true),
    T('ADIRS/IR 1 MODE', 'OFF'), T('ADIRS/IR 3 MODE', 'OFF'), T('ADIRS/IR 2 MODE', 'OFF'),
    T('OXY/CREW\nSUPPLY', true),
    T('LOWER/STROBE', 'OFF'), T('LOWER/BEACON', 'OFF'), T('LOWER/WING', 'OFF'), T('LOWER/NAV & LOGO', 'OFF'), T('LOWER/RWY TURN OFF', 'OFF'),
    T('LOWER/L', 'RETRACT'), T('LOWER/R', 'RETRACT'), T('LOWER/NOSE', 'OFF'),
    T('LOWER/SEAT BELTS', 'OFF'), T('LOWER/NO SMOKING', 'OFF'), T('LOWER/EMER EXIT LT', 'OFF'),
    T('ENGPED/ENG MASTER 1', 'OFF'), T('ENGPED/ENG MASTER 2', 'OFF'), T('ENGPED/MODE', 'NORM'),
    T('THR/Thrust lever 1', 'IDLE'), T('THR/Thrust lever 2', 'IDLE'),
    T('PARKBRK/PARKING BRK', 'ON'), T('LGLEVER/Landing gear lever', 'DOWN'),
    T('ATC/ATC mode', 'STBY'), T('ATC/TCAS mode', 'STBY'), T('WXR/WXR/PWS', 'OFF'),
    T('FCU/AP1', false), T('FCU/AP2', false), T('FCU/A/THR', false)
  ].concat(FUEL.map(function (f) { return T(f[0], true); }));

  // Diagrams drawn from the FCTM text and figures, in our own style (not Airbus artwork).
  function svgBox(h, label, body) {
    return '<svg viewBox="0 0 640 ' + h + '" role="img" aria-label="' + label + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial,Helvetica,sans-serif">' +
      '<rect width="640" height="' + h + '" fill="#0b1118"/>' + body + '</svg>';
  }
  function svgBlk(x, y, w, h, t, col, dash) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6" fill="none" stroke="' + col + '" stroke-width="2"' + (dash ? ' stroke-dasharray="6 4"' : '') + '/>' +
      '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 6) + '" text-anchor="middle" font-size="15" font-weight="700" fill="' + col + '">' + t + '</text>';
  }
  function svgArr(x1, x2, y) {
    return '<path d="M' + x1 + ' ' + y + 'H' + (x2 - 5) + '" stroke="#9aa7b4" stroke-width="2"/><path d="M' + (x2 - 9) + ' ' + (y - 5) + 'L' + x2 + ' ' + y + 'L' + (x2 - 9) + ' ' + (y + 5) + 'Z" fill="#9aa7b4"/>';
  }
  function svgTxt(x, y, t, col, sz, anchor) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + (sz || 14) + '" fill="' + (col || '#c9d3dc') + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + t + '</text>';
  }
  // FCTM PR-NP-SOP-60 P 1/6 (ADIRS OPERATIONS, alignment step).
  var FIG_IRS = svgBox(224, 'IRS alignment: complete alignment is OFF for more than 5 seconds then NAV; fast alignment is OFF then back to NAV within 5 seconds',
    svgTxt(20, 28, 'COMPLETE IRS ALIGNMENT', '#6fd3ff', 15) +
    svgBlk(20, 40, 250, 44, 'OFF: more than 5 s', '#ffb347') + svgArr(272, 332, 62) + svgBlk(336, 40, 110, 44, 'NAV', '#5fe38a') +
    svgTxt(20, 106, 'ON BAT light on for 5 s', '#c9d3dc', 14) +
    svgTxt(20, 134, 'FAST IRS ALIGNMENT', '#6fd3ff', 15) +
    svgBlk(20, 146, 110, 44, 'OFF', '#ffb347') + svgArr(132, 192, 168) + svgBlk(196, 146, 250, 44, 'NAV: within 5 s', '#5fe38a') +
    svgTxt(20, 212, 'Ground speed reset; position not estimated', '#c9d3dc', 14));
  // FCTM PR-NP-SOP-60 P 2/6 (FMGS PREPARATION, order of entry). Brackets as in the FCTM: SEC F-PLN is optional.
  var FIG_FMGS = svgBox(204, 'FMGS preparation order: navigation, STATUS, INIT A, F-PLN, optional SEC F-PLN, RAD NAV; then performance, INIT B, PERF',
    svgTxt(20, 28, 'NAVIGATION', '#6fd3ff', 15) +
    svgBlk(11, 40, 106, 44, '1 STATUS', '#5fe38a') + svgArr(119, 137, 62) +
    svgBlk(139, 40, 106, 44, '2 INIT A', '#5fe38a') + svgArr(247, 265, 62) +
    svgBlk(267, 40, 106, 44, '3 F-PLN', '#5fe38a') + svgArr(375, 393, 62) +
    svgBlk(395, 40, 106, 44, '(4 SEC F-PLN)', '#9aa7b4', true) + svgArr(503, 521, 62) +
    svgBlk(523, 40, 106, 44, '5 RAD NAV', '#5fe38a') +
    svgTxt(20, 130, 'PERFORMANCE', '#6fd3ff', 15) +
    svgBlk(20, 142, 104, 44, '1 INIT B', '#5fe38a') + svgArr(126, 150, 164) +
    svgBlk(152, 142, 104, 44, '2 PERF', '#5fe38a'));

  var FLOWS = [
    /* ------------------------------------------------------------ preparation */
    {
      id: 'power', group: 'Preparation', title: 'Power-up', phase: 'Preliminary cockpit preparation',
      intro: 'Secured aircraft at the stand, external power available. Safety checks before any electrical power, then batteries, external power and the APU.',
      steps: [
        S('ENGPED/ENG MASTER 1', 'OFF', 'OFF — check', 'Safety check before power: both ENG MASTER levers OFF, so no engine can start.'),
        S('ENGPED/ENG MASTER 2', 'OFF', 'OFF — check'),
        S('ENGPED/MODE', 'NORM', 'NORM — check', 'Engine mode selector at NORM.'),
        S('WXR/WXR/PWS', 'OFF', 'OFF — check', 'Weather radar off near people on the ground.'),
        S('LGLEVER/Landing gear lever', 'DOWN', 'DOWN — check', 'Gear lever down before hydraulic power reaches the gear.'),
        S('WIPERL/WIPER', 'OFF', 'OFF — check', 'Both wipers off: they can damage a dry windshield.'),
        S('WIPERR/WIPER', 'OFF', 'OFF — check'),
        C('BAT 1 and BAT 2 voltage: above 25.5 V', 'Check with both batteries OFF. Below 25.5 V the batteries need a charging cycle (BAT AUTO with external power, about 20 minutes) ◆.', { panel: 'ELEC' }),
        S('ELEC/BAT 1', false, 'AUTO', 'OFF light out. The battery connects to the DC BAT bus.'),
        S('ELEC/BAT 2', false, 'AUTO', 'Lights come on: GEN 1 and GEN 2 FAULT (engines stopped), the HYD engine pump FAULT lights and EXT PWR AVAIL.',
          { after: ENG_STOPPED_1.concat(ENG_STOPPED_2, [[EXT, { up: true }]]) }),
        S(EXT, true, 'ON', 'Blue ON: external power supplies the aircraft. AVAIL goes out.', { after: [[EXT, { up: false }]] }),
        S('FIRE/TEST#2', 'press', 'TEST', 'APU fire test: APU FIRE pushbutton red, SQUIB and DISCH lights, MASTER WARN and the CRC.'),
        S('LOWER/MASTER SW', true, 'ON', 'APU MASTER SW ON: the APU air intake flap opens and the ECU runs its power-up test.'),
        S(START, true, 'ON', 'Push START (about 3 s after MASTER SW). ON goes out and AVAIL comes on when the APU is up to speed.',
          { after: [[START, { up: false, lo: true }]] }),
        S('AIR/APU\nBLEED', true, 'ON', 'APU BLEED ON once AVAIL is lit, for air conditioning. With EXT PWR on, external power keeps priority over the APU generator.')
      ]
    },
    {
      id: 'ovhd', group: 'Preparation', title: 'Overhead panel scan', phase: 'Cockpit preparation',
      intro: 'The overhead scan: left column top to bottom, centre column top to bottom, then the right column. Aim: all white lights out except those expected.',
      steps: [
        S('ADIRS/IR 1 MODE', 'NAV', 'NAV', 'Starts IR 1 alignment. ON BAT lights for a few seconds. Full alignment takes about 10 minutes (longer at high latitude); do not move the aircraft.', { fig: FIG_IRS }),
        S('ADIRS/IR 3 MODE', 'NAV', 'NAV'),
        S('ADIRS/IR 2 MODE', 'NAV', 'NAV'),
        S('FLTCTL1/ELAC 1', false, 'ON — check', 'ELAC 1, SEC 1 and FAC 1: no OFF or FAULT lights.'),
        S('EVAC/CAPT & PURS', ['CAPT & PURS', 'CAPT'], 'As required ◆', 'CAPT & PURS: the evacuation can be commanded from the cabin as well as the cockpit. Operator policy.'),
        S('EMERELEC/GEN 1\nLINE', false, 'ON — check', 'GEN 1 LINE: OFF light out.'),
        S('GPWS/SYS', false, 'ON — check', 'GPWS: all OFF lights out.'),
        S('RCDR/GND CTL', true, 'ON ◆', 'Powers the CVR and DFDR on the ground before engine start. Operator policy.'),
        S('OXY/CREW\nSUPPLY', false, 'ON', 'OFF light out: crew oxygen supply valve open. Check the crew oxygen pressure on the DOOR/OXY page.'),
        S('FIRE/TEST#1', 'press', 'ENG 1 TEST', 'ENG 1 FIRE pushbutton red, SQUIB and DISCH on both agents, MASTER WARN, CRC, ENG 1 FIRE on the ECAM and the FIRE light on the ENG panel.'),
        S('FIRE/TEST#3', 'press', 'ENG 2 TEST', 'Same check for engine 2.'),
        S(P1, false, 'ON — check', 'Engine pumps ON (FAULT is normal with the engines stopped), blue ELEC PUMP AUTO, PTU AUTO, yellow ELEC PUMP OFF.'),
        S(FUEL[0][0], false, 'ON', 'Fuel pumps ON. OFF light out.'),
        S(FUEL[1][0], false, 'ON'),
        S(FUEL[2][0], false, 'ON', 'Centre tank transfer ON.'),
        S(FUEL[3][0], false, 'ON'),
        S(FUEL[4][0], false, 'ON'),
        S(FUEL[5][0], false, 'ON'),
        S('FUEL/MODE SEL', false, 'AUTO — check', 'MODE SEL AUTO, X FEED off.'),
        C('ELEC panel: no FAULT lights except GEN 1 and 2', 'BAT AUTO, AC ESS FEED NORM, IDGs not disconnected, BUS TIE AUTO, GALY & CAB AUTO, COMMERCIAL ON.', { panel: 'ELEC' }),
        S('AIR/X BLEED', 'AUTO', 'AUTO — check', 'AIR panel: PACK FLOW as required, ENG BLEEDS ON, PACKS ON, HOT AIR ON, RAM AIR OFF, X BLEED AUTO.'),
        S('ANTIICE/PROBE/\nWINDOW HEAT', false, 'AUTO — check', 'Probe and window heat run automatically with an engine running; ON is not needed on the ground.'),
        S('CABPRESS/MODE SEL', false, 'AUTO — check', 'Cabin pressure: MODE SEL AUTO, LDG ELEV AUTO, DITCHING OFF.'),
        S('LOWER/STROBE', 'AUTO', 'AUTO', 'Strobes come on automatically when the main gear leaves the ground.'),
        S('LOWER/NAV & LOGO', ['2', '1'], 'ON (1 or 2)', 'NAV & LOGO lights on for the whole time the aircraft is powered on the stand ◆.'),
        S('LOWER/SEAT BELTS', 'ON', 'ON', 'Item on the cockpit preparation checklist.'),
        S('LOWER/NO SMOKING', 'AUTO', 'AUTO', 'AUTO: the signs follow the landing gear position.'),
        S('LOWER/EMER EXIT LT', 'ARM', 'ARM', 'Emergency lights come on automatically if normal aircraft power is lost.'),
        S('FLTCTL2/ELAC 2', false, 'ON — check', 'ELAC 2, SEC 2 and 3, FAC 2: no lights.'),
        S('CARGO/TEST', 'press', 'TEST', 'Cargo smoke test: SMOKE and DISCH lights, CARGO SMOKE on the ECAM, MASTER WARN and the CRC (two cycles).'),
        S('MANSTART/ENG 1', false, 'OFF — check', 'ENG MAN START: both ON lights out.')
      ]
    },
    {
      id: 'centre', group: 'Preparation', title: 'Glareshield, panel and pedestal', phase: 'Cockpit preparation',
      intro: 'After the overhead: the glareshield, the main instrument panel, the FMGS preparation on the MCDU, then the pedestal. The cockpit preparation checklist follows.',
      steps: [
        S('EFISL/BARO', 'press', 'QNH — set', 'Set the departure QNH on both EFIS panels; crosscheck with the ISIS and the airfield elevation.'),
        S('EFISL/FD', true, 'FD — on', 'Both flight directors on. LS pushbutton as required.'),
        S('FCU/ALT knob', 'press', 'Initial altitude — set', 'Set the initial cleared altitude in the FCU ALT window. SPD and HDG windows dashed (managed).'),
        S('EFISR/BARO', 'press', 'QNH — set', 'The F/O sets QNH and the FD on the right EFIS.'),
        S('AUTOBRK/A/SKID & N/W STRG', 'ON', 'ON — check', 'Anti-skid and nose wheel steering on.'),
        S('MCDU1/DATA', 'press', 'DATA', 'FMGS preparation, part 1: aircraft status (database validity, PERF factor).', { fig: FIG_FMGS }),
        S('MCDU1/INIT', 'press', 'INIT A', 'INIT A: company route or FROM/TO, flight number, cost index, cruise flight level, and the IRS alignment position.'),
        S('MCDU1/F-PLN', 'press', 'F-PLN', 'Departure runway and SID, airways and the flight plan; check constraints and the total distance against the OFP.'),
        S('MCDU1/RAD\nNAV', 'press', 'RAD NAV', 'Navaids as required for the departure (for example the ILS of the departure runway for a return).'),
        S('MCDU1/INIT', 'press', 'INIT B', 'INIT B (next page): ZFW, ZFWCG and block fuel. Later checked against the loadsheet.'),
        S('MCDU1/PERF', 'press', 'PERF TO', 'Take-off speeds, flap setting, FLEX temperature, THR RED and ACC altitudes, and the engine-out acceleration altitude.'),
        S('ECP/RCL', 'press', 'RCL', 'Recall: shows the cautions and warnings cleared or inhibited, to see what the previous crew had.'),
        S('ECP/DOOR', 'press', 'DOOR / OXY', 'Crew oxygen pressure check on the DOOR/OXY page.'),
        S('THR/Thrust lever 1', 'IDLE', 'IDLE — check', 'Both thrust levers at idle.'),
        S('PARKBRK/PARKING BRK', 'ON', 'ON — check', 'Check the brake pressure on the triple indicator, and the brake accumulator pressure.'),
        S('SPDBRK/SPEED BRAKE', 'RET', 'RET — check', 'Speed brake lever retracted and not armed.'),
        S('FLAPS/FLAPS', '0', '0 — check', 'Flap lever position agrees with the slats and flaps on the E/WD.'),
        S('ATC/ATC mode', 'STBY', 'STBY — check', 'Transponder in standby; set the code from the clearance.'),
        L('COCKPIT PREPARATION', [['GEAR PINS & COVERS', 'REMOVED'], ['FUEL QUANTITY', '___ KG'], ['SEAT BELTS', 'ON'], ['ADIRS', 'NAV'], ['BARO REF', '___ (BOTH)']])
      ]
    },
    /* ------------------------------------------------------------ departure */
    {
      id: 'start', group: 'Departure', title: 'Before start', phase: 'Before pushback or start',
      intro: 'Loadsheet in, doors closing, start clearance received.',
      steps: [
        C('Loadsheet: final ZFW and ZFWCG entered; T.O data rechecked', 'INIT B, PERF TO and the trim setting confirmed against the final loadsheet.', { panel: 'MCDU1' }),
        S('ECP/DOOR', 'press', 'DOOR page — check', 'All doors and slides closed and armed (no amber door on the DOOR page).'),
        S('LOWER/BEACON', 'ON', 'ON', 'Beacon ON before pushback or engine start: the signal to ground staff that engines are about to start.'),
        S('THR/Thrust lever 1', 'IDLE', 'IDLE — check'),
        S('ATC/ATC mode', 'AUTO', 'AUTO ◆', 'AUTO: the transponder replies once airborne. Some airports require ON for ground surveillance.'),
        L('BEFORE START', [['PARKING BRAKE', '___'], ['T.O SPEEDS & THRUST', '___ (BOTH)'], ['WINDOWS / DOORS', 'CLOSED (BOTH)'], ['BEACON', 'ON']])
      ]
    },
    {
      id: 'eng', group: 'Departure', title: 'Engine start and after start', phase: 'Engine start',
      intro: 'Automatic start, engine 2 first ◆. Then the after start flow: APU, anti-ice, ground spoilers, flaps and trims.',
      steps: [
        S('ENGPED/MODE', 'IGN', 'IGN/START', 'The FADEC starts the start sequence when ENG MASTER goes ON. The ENG page shows on the SD.'),
        S('ENGPED/ENG MASTER 2', 'ON', 'ENG 2 — ON', 'Watch the start: start valve, N2 rising, IGN A or B, fuel flow, light-up (EGT). LEAP-1A engines may dry crank first to cool a bowed rotor, so the start takes longer.',
          { after: ENG_RUN_2 }),
        C('ENG 2 stabilised: AVAIL, parameters normal', 'GEN 2 FAULT and the yellow ENG 2 PUMP FAULT go out when the engine is running.', { panel: 'HYD' }),
        S('ENGPED/ENG MASTER 1', 'ON', 'ENG 1 — ON', 'Start engine 1 the same way.', { after: ENG_RUN_1 }),
        S('ENGPED/MODE', 'NORM', 'NORM', 'Back to NORM once both engines show AVAIL.'),
        S('AIR/APU\nBLEED', false, 'OFF', 'APU BLEED OFF; the engine bleeds now supply the packs.'),
        C('ENG ANTI ICE and WING ANTI ICE: as required', 'Engine anti-ice ON in icing conditions on the ground (OAT ≤ 10 °C with visible moisture).', { panel: 'ANTIICE' }),
        S('LOWER/MASTER SW', false, 'APU MASTER — OFF ◆', 'APU off unless needed (performance, hot day, single engine taxi).', { after: [[START, { lo: false }]] }),
        C('GND SPLRS: ARM', 'Pull the speed brake lever up in the RET position.', { panel: 'SPDBRK', who: 'PF' }),
        S('RUDTRIM/RUD TRIM', '', 'RUD TRIM — zero', 'Rudder trim neutral.'),
        S('FLAPS/FLAPS', '1', 'FLAPS — T.O', 'Set the take-off configuration from PERF TO (here CONF 1+F). Check the slats and flaps on the E/WD.', { who: 'PM' }),
        C('PITCH TRIM: set for the T.O CG', 'Set the trim wheel to the value from the loadsheet or the MCDU.', { panel: 'THR' }),
        S('ECP/STS', 'press', 'ECAM STATUS — check', 'No STATUS (or only items accepted under the MEL).'),
        L('AFTER START', [['ANTI ICE', '___'], ['ECAM STATUS', 'CHECKED'], ['PITCH TRIM', '___ %'], ['RUDDER TRIM', 'NEUTRAL']])
      ]
    },
    {
      id: 'taxi', group: 'Departure', title: 'Taxi', phase: 'Taxi',
      intro: 'Taxi clearance received. Lights, brakes, flight control check, take-off configuration test and the take-off briefing.',
      steps: [
        S('LOWER/NOSE', 'TAXI', 'TAXI', 'Nose taxi light on.'),
        S('LOWER/RWY TURN OFF', 'ON', 'ON', 'Runway turn-off lights as required.'),
        S('PARKBRK/PARKING BRK', 'OFF', 'OFF', 'Check the brake pressure on the triple indicator is zero.', { who: 'PF' }),
        C('Brakes: check', 'Press the brake pedals once moving, to check the normal (green) brakes.', { who: 'PF' }),
        S('AUTOBRK/MAX', true, 'MAX', 'MAX for take-off: maximum braking in a rejected take-off above 72 kt.'),
        S('ECP/F/CTL', 'press', 'F/CTL page', 'Flight control check: full sidestick and rudder travel. PF moves the controls, PM watches the F/CTL page.', { who: 'BOTH' }),
        S('ECP/T.O\nCONFIG', 'press', 'T.O CONFIG — test', 'Simulates take-off thrust: the ECAM shows T.O CONFIG NORMAL, or a warning (flaps, pitch trim, speed brake, brakes, doors).'),
        C('Take-off briefing: confirmed', 'FMA and PFD as briefed, take-off data, initial climb, engine failure procedure.', { who: 'PF' }),
        S('WXR/WXR/PWS', '1', 'ON', 'Weather radar on and the predictive windshear function AUTO before entering the runway.'),
        L('TAXI', [['FLIGHT CONTROLS', 'CHECKED (BOTH)'], ['FLT INST', 'CHECKED (BOTH)'], ['BRIEFING', 'CONFIRMED'], ['FLAP SETTING', 'CONF ___ (BOTH)'], ['RADAR & PRED W/S', 'ON & AUTO'], ['ENG MODE SEL', '___'], ['ECAM MEMO', 'T.O NO BLUE'], ['— AUTO BRK MAX · SIGNS ON · CABIN READY · SPLRS ARM · FLAPS T.O · T.O CONFIG NORM', '']])
      ]
    },
    {
      id: 'to', group: 'Departure', title: 'Line-up and take-off', phase: 'Take-off',
      intro: 'Cleared to line up and take off. Exterior lights, TCAS, thrust, and the after take-off sequence to clean configuration.',
      steps: [
        S('ATC/TCAS mode', 'TA/RA', 'TA/RA', 'TCAS on. TA only when required (for example parallel operations or an engine failure).'),
        S('LOWER/NOSE', 'T.O', 'T.O', 'Nose light to take-off.'),
        S('LOWER/STROBE', 'ON', 'ON'),
        S('LOWER/L', 'ON', 'LAND L — ON'),
        S('LOWER/R', 'ON', 'LAND R — ON'),
        L('LINE-UP', [['T.O RWY', '___ (BOTH)'], ['TCAS', 'TA OR TA/RA'], ['PACKS 1 & 2', '___']]),
        C('Thrust levers: about 50% N1, stabilise', 'Both engines stabilised and symmetrical before setting take-off thrust.', { panel: 'THR', who: 'PF' }),
        S('THR/Thrust lever 1', 'FLX MCT', 'FLX/MCT (or TOGA)', 'FMA: MAN FLX +xx, SRS, RWY, A/THR blue. PF calls "Take-off". (Both levers move together in the aircraft.)',
          { who: 'PF', after: [['THR/Thrust lever 2', { cur: 1 }], ['FCU/A/THR', { lo: true }]] }),
        C('"100 knots" — "V1" — "Rotate"', 'PM calls 100 kt (crosscheck the speeds), and V1. Rotate at VR to the SRS pitch.', { who: 'PM' }),
        S('LGLEVER/Landing gear lever', 'UP', 'GEAR UP', 'PM: "Positive climb". PF: "Gear up". PM selects the gear up.', { who: 'PM' }),
        S('FCU/AP1', true, 'AP1 — ON', 'Autopilot from 100 ft AGL after take-off ◆.', { who: 'PF' }),
        S('THR/Thrust lever 1', 'CL', 'CL detent', 'At THR RED ALT, LVR CLB flashes on the FMA: thrust levers to CL. A/THR becomes active.',
          { who: 'PF', after: [['THR/Thrust lever 2', { cur: 2 }]] }),
        C('ACC ALT: speed target increases', 'At the acceleration altitude the FMA target moves to the climb speed. Retract the flaps on schedule.', { who: 'PF' }),
        S('FLAPS/FLAPS', '0', 'FLAPS 0', 'PF: "Flaps zero" at S speed (from CONF 1+F, after F speed: CONF 1 then 0). PM selects.', { who: 'PM' }),
        C('GND SPLRS: disarm', 'Push the speed brake lever down. Disarming the ground spoilers also disarms the autobrake: MAX goes out.',
          { panel: 'SPDBRK', who: 'PM', after: [['AUTOBRK/MAX', { lo: false }]] })
      ]
    },
    {
      id: 'climb', group: 'Departure', title: 'Climb', phase: 'Climb',
      intro: 'Transition altitude and FL100: standard setting, lights, and the after take-off / climb checklist.',
      steps: [
        S('EFISL/BARO', 'press', 'STD', 'At the transition altitude: pull the BARO knob for STD on both sides. Crosscheck the altimeters.'),
        S('EFISR/BARO', 'press', 'STD'),
        L('AFTER T.O / CLIMB', [['LDG GEAR', 'UP'], ['FLAPS', 'RETRACTED'], ['PACKS', 'ON'], ['BARO REF', 'STD (BOTH)']]),
        S('LOWER/L', 'RETRACT', 'LAND L — RETRACT', 'Passing FL100: landing lights retracted.'),
        S('LOWER/R', 'RETRACT', 'LAND R — RETRACT'),
        S('LOWER/NOSE', 'OFF', 'NOSE — OFF'),
        S('LOWER/RWY TURN OFF', 'OFF', 'RWY TURN OFF — OFF'),
        C('SEAT BELTS: as required', 'Off when the climb is smooth, on in turbulence ◆.', { panel: 'LOWER' })
      ]
    },
    /* ------------------------------------------------------------ arrival */
    {
      id: 'desc', group: 'Arrival', title: 'Descent preparation', phase: 'Cruise, before top of descent',
      intro: 'About 80 NM before top of descent: weather, landing performance, FMS set-up for the arrival and the approach briefing.',
      // Own drawings from FCTM PR-NP-SOP-170 (Descent), pages 1 and 3 of 6; labels as in the FCTM.
      steps: [
        C('Weather, NOTAMs and landing performance', 'Expected runway and approach, landing distance with the forecast conditions, autobrake setting.'),
        S('MCDU1/F-PLN', 'press', 'F-PLN — arrival', 'STAR, approach and missed approach. Check the waypoints, constraints and FPA against the chart.',
          { fig: '<svg viewBox="0 0 640 260" role="img" aria-label="Descent path: top of descent, idle segment to the first altitude constraint, then geometric segments with altitude constraints, 250 kt, DECEL and the final approach fix, ending at VAPP 1000 ft above the runway" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif"><rect width="640" height="260" fill="#1b2733"/><text x="320" y="24" fill="#fff" font-size="18" text-anchor="middle">Descent path</text><polyline points="30,70 120,70 230,130 330,160 420,172 480,175 600,205" fill="none" stroke="#38d86b" stroke-width="4"/><text x="112" y="58" fill="#fff" font-size="16" text-anchor="end">TOD</text><circle cx="120" cy="70" r="5" fill="#fff"/><circle cx="230" cy="130" r="6" fill="none" stroke="#e040e0" stroke-width="2"/><text x="214" y="112" fill="#ffd23c" font-size="13" text-anchor="middle">ALT CSTR</text><circle cx="330" cy="160" r="6" fill="none" stroke="#e040e0" stroke-width="2"/><text x="330" y="142" fill="#ffd23c" font-size="13" text-anchor="middle">ALT CSTR</text><circle cx="380" cy="167" r="3" fill="#e040e0"/><text x="380" y="188" fill="#fff" font-size="13" text-anchor="middle">250 KT</text><circle cx="430" cy="173" r="8" fill="none" stroke="#e040e0" stroke-width="2"/><text x="430" y="158" fill="#fff" font-size="13" text-anchor="middle">DECEL</text><text x="490" y="162" fill="#ffd23c" font-size="16" text-anchor="middle">FAF</text><text x="570" y="185" fill="#fff" font-size="15" text-anchor="middle">VAPP</text><text x="600" y="232" fill="#ffd23c" font-size="15" text-anchor="middle">1000 ft</text><line x1="600" y1="205" x2="600" y2="238" stroke="#ffd23c" stroke-width="1.5"/><line x1="540" y1="240" x2="620" y2="240" stroke="#9aa7b3" stroke-width="3"/><line x1="120" y1="215" x2="230" y2="215" stroke="#ffd23c" stroke-width="2"/><text x="175" y="238" fill="#ffd23c" font-size="16" text-anchor="middle">Idle segment</text><line x1="230" y1="215" x2="480" y2="215" stroke="#ffd23c" stroke-width="2"/><text x="355" y="238" fill="#ffd23c" font-size="16" text-anchor="middle">Geometric segments</text></svg>' }),
        S('MCDU1/RAD\nNAV', 'press', 'RAD NAV', 'ILS or navaids for the approach, identified.'),
        S('MCDU1/PERF', 'press', 'PERF APPR', 'Destination QNH, temperature and wind, minimum (BARO or RADIO), landing configuration, VAPP check.'),
        S('MCDU1/FUEL\nPRED', 'press', 'FUEL PRED', 'Landing fuel and extra fuel against the plan and the diversion requirement.'),
        S('AUTOBRK/LO', true, 'LO (or MED)', 'Autobrake for landing from the landing performance ◆.'),
        S('ECP/STS', 'press', 'ECAM STATUS', 'Any STATUS item that affects the approach or landing.'),
        C('Approach briefing', 'Threats, arrival, approach and minima, missed approach, landing and taxi. Briefed by the PF.', { who: 'PF' }),
        S('FCU/ALT knob', 'press', 'Cleared altitude — set', 'Set the descent clearance altitude and push for managed descent (DES) at top of descent.', { who: 'PF',
          fig: '<svg viewBox="0 0 640 220" role="img" aria-label="Managed descent speed target range: the green descent path inside a band from MANAGED SPD minus 20 kt up to VMO minus 5 kt" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif"><rect width="640" height="220" fill="#1b2733"/><text x="320" y="24" fill="#fff" font-size="18" text-anchor="middle">Managed descent: speed target range</text><polygon points="30,60 150,60 600,170 600,210 150,100 30,100" fill="#3bd0ff" opacity="0.35"/><polyline points="30,80 150,80 600,190" fill="none" stroke="#38d86b" stroke-width="4"/><circle cx="150" cy="80" r="5" fill="#3b7bff"/><text x="150" y="50" fill="#3b7bff" font-size="16" text-anchor="middle">TOD</text><text x="330" y="84" fill="#ffd23c" font-size="15" text-anchor="middle">upper limit: VMO - 5 kt</text><text x="400" y="178" fill="#ffd23c" font-size="15" text-anchor="middle">lower limit: MANAGED SPD - 20 kt (limited by VLS)</text></svg>' })
      ]
    },
    {
      id: 'appr', group: 'Arrival', title: 'Approach and landing', phase: 'Approach',
      intro: 'A standard ILS approach with a manual landing: transition level, FL100, approach phase and the configuration sequence. For other approach types, see Approaches.',
      steps: [
        S('EFISL/BARO', 'press', 'QNH', 'At the transition level: push the BARO knob and set QNH on both sides.'),
        S('EFISR/BARO', 'press', 'QNH'),
        L('APPROACH', [['BRIEFING', 'CONFIRMED'], ['ECAM STATUS', 'CHECKED'], ['SEAT BELTS', 'ON'], ['BARO REF', '___ (BOTH)'], ['MINIMUM', '___ (BOTH)'], ['ENG MODE SEL', '___']]),
        S('LOWER/L', 'ON', 'LAND L — ON', 'Passing FL100: landing lights on.'),
        S('LOWER/R', 'ON', 'LAND R — ON'),
        S('EFISL/LS', true, 'LS — ON', 'ILS deviation scales on the Captain\'s PFD.'),
        S('EFISR/LS', true, 'LS — ON'),
        S('MCDU1/PERF', 'press', 'ACTIVATE APPR PHASE', 'If not already active from the DECEL point: the speed target drops to green dot, then S and F as flaps extend.', { who: 'PM' }),
        S('FCU/APPR', true, 'APPR', 'Cleared for the approach, on an intercept heading: G/S and LOC armed (blue). Check CAT 1 or better on the FMA.', { who: 'PF' }),
        S('FLAPS/FLAPS', '1', 'FLAPS 1', 'At green dot or as needed for the deceleration.', { who: 'PM' }),
        S('FLAPS/FLAPS', '2', 'FLAPS 2', 'At or below VFE CONF 2; managed speed S.', { who: 'PM' }),
        S('LGLEVER/Landing gear lever', 'DOWN', 'GEAR DOWN', 'PF: "Gear down". Usually with CONF 2, and early enough to be stabilised at 1000 ft ◆.', { who: 'PM' }),
        C('GND SPLRS: ARM', 'With the gear down: arm the ground spoilers. Check the autobrake (LO or MED) and the NOSE light as required.', { panel: 'SPDBRK', who: 'PM' }),
        S('FLAPS/FLAPS', '3', 'FLAPS 3', 'At or below VFE CONF 3; managed speed F.', { who: 'PM' }),
        S('FLAPS/FLAPS', 'FULL', 'FLAPS FULL', 'Managed speed goes to VAPP.', { who: 'PM' }),
        L('LANDING', [['ECAM MEMO', 'LDG NO BLUE'], ['— LDG GEAR DN · SIGNS ON · CABIN READY · SPLRS ARM · FLAPS SET', '']]),
        C('1000 ft: "Stabilised"', 'On VAPP, on the LOC and G/S, landing configuration, thrust stable, checklist complete. If not stabilised: go around ◆.', { who: 'PM' }),
        C('"Minimum" — "Continue"', 'At DA with the required visual reference: PF calls "Continue" (or "Go around – flaps").', { who: 'PF' }),
        S('CONSL/Takeover pushbutton', 'press', 'AP — OFF', 'For a manual landing: disconnect with the takeover pushbutton on the sidestick at or above the minimum use height ◆.', { who: 'PF', after: [['FCU/AP1', { lo: false }], ['FCU/AP2', { lo: false }]] }),
        S('THR/Thrust lever 1', 'IDLE', 'RETARD — IDLE', '"RETARD" auto callout at 20 ft RA for a manual landing: thrust levers to idle. A/THR disconnects.',
          { who: 'PF', fig: n4Flare(), after: [['THR/Thrust lever 2', { cur: 3 }], ['FCU/A/THR', { lo: false }]] }),
        C('Touchdown: "Spoilers" — "Reverse green" — "Decel" — "70 knots"', 'Reverse thrust as required; idle reverse by 70 kt. Hold the autobrake or brake manually.', { who: 'PM', fig: n4Reverse() })
      ]
    },
    {
      id: 'land', group: 'Arrival', title: 'After landing', phase: 'Runway vacated',
      intro: 'Off the runway: clean up the aircraft, lights and radar, and start the APU.',
      steps: [
        C('GND SPLRS: disarm', 'Spoiler retraction also disarms the autobrake: LO goes out.', { panel: 'SPDBRK', after: [['AUTOBRK/LO', { lo: false }], ['FCU/APPR', { lo: false }]] }),
        S('FLAPS/FLAPS', '0', 'FLAPS 0', 'Flaps up once clear of the runway.'),
        S('LOWER/L', 'RETRACT', 'LAND L — RETRACT'),
        S('LOWER/R', 'RETRACT', 'LAND R — RETRACT'),
        S('LOWER/NOSE', 'TAXI', 'NOSE — TAXI'),
        S('LOWER/RWY TURN OFF', 'ON', 'RWY TURN OFF — as required'),
        S('LOWER/STROBE', 'AUTO', 'STROBE — AUTO'),
        S('ATC/TCAS mode', 'STBY', 'TCAS — STBY', 'Transponder as required by the airport ◆.'),
        S('WXR/WXR/PWS', 'OFF', 'RADAR — OFF', 'Weather radar and predictive windshear off.'),
        C('ENG ANTI ICE: as required', '', { panel: 'ANTIICE' }),
        S('LOWER/MASTER SW', true, 'APU MASTER — ON', 'Start the APU for the stand ◆.'),
        S(START, true, 'APU START', 'AVAIL comes on when the APU is ready.', { after: [[START, { up: false, lo: true }]] }),
        L('AFTER LANDING', [['RADAR & PRED W/S', 'OFF']])
      ]
    },
    /* ------------------------------------------------------------ turnaround */
    {
      id: 'park', group: 'At the stand', title: 'Parking', phase: 'Stand',
      intro: 'On the stand: brakes, engines off, lights and fuel pumps.',
      steps: [
        S('PARKBRK/PARKING BRK', 'ON', 'ON', 'Check the brake pressure on the triple indicator.', { who: 'CM1' }),
        S('AIR/APU\nBLEED', true, 'APU BLEED — ON', 'Air conditioning from the APU before the engines stop.'),
        S('ENGPED/ENG MASTER 1', 'OFF', 'ENG 1 — OFF', 'GEN 1 and green ENG 1 PUMP FAULT lights come on as the engine runs down.', { after: ENG_STOPPED_1 }),
        S('ENGPED/ENG MASTER 2', 'OFF', 'ENG 2 — OFF', '', { after: ENG_STOPPED_2 }),
        S('LOWER/BEACON', 'OFF', 'BEACON — OFF', 'When the engines have spooled down: the signal to ground staff that it is safe to approach.'),
        S('LOWER/NOSE', 'OFF', 'NOSE — OFF'),
        S('LOWER/RWY TURN OFF', 'OFF', 'RWY TURN OFF — OFF'),
        S('LOWER/SEAT BELTS', 'OFF', 'SEAT BELTS — OFF'),
        S(FUEL[0][0], true, 'OFF', 'Fuel pumps OFF.'),
        S(FUEL[1][0], true, 'OFF'),
        S(FUEL[2][0], true, 'OFF'),
        S(FUEL[3][0], true, 'OFF'),
        S(FUEL[4][0], true, 'OFF'),
        S(FUEL[5][0], true, 'OFF'),
        L('PARKING', [['APU BLEED', 'ON'], ['ENGINES', 'OFF'], ['SEAT BELTS', 'OFF'], ['EXT LT', '___'], ['FUEL PUMPS', 'OFF'], ['PARK BRK & CHOCKS', '___']])
      ]
    },
    {
      id: 'secure', group: 'At the stand', title: 'Securing the aircraft', phase: 'Leaving the aircraft',
      intro: 'Last crew off the aircraft: back to the secured state where Power-up starts.',
      steps: [
        S('ADIRS/IR 1 MODE', 'OFF', 'OFF', 'All three IRs OFF.'),
        S('ADIRS/IR 3 MODE', 'OFF', 'OFF'),
        S('ADIRS/IR 2 MODE', 'OFF', 'OFF'),
        S('OXY/CREW\nSUPPLY', true, 'OFF', 'Crew oxygen supply OFF.'),
        S('AIR/APU\nBLEED', false, 'APU BLEED — OFF'),
        S('LOWER/STROBE', 'OFF', 'STROBE — OFF'),
        S('LOWER/NAV & LOGO', 'OFF', 'NAV & LOGO — OFF'),
        S('LOWER/MASTER SW', false, 'APU MASTER — OFF', 'Wait for the APU flap to close (about 2 minutes) before the batteries go off.', { after: [[START, { lo: false }]] }),
        S('LOWER/EMER EXIT LT', 'OFF', 'EMER EXIT LT — OFF'),
        S('LOWER/NO SMOKING', 'OFF', 'NO SMOKING — OFF'),
        S('ATC/ATC mode', 'STBY', 'ATC — STBY'),
        S(EXT, false, 'EXT PWR — OFF ◆', 'If the aircraft is to be left unpowered. AVAIL comes back on while the ground power unit stays connected.', { after: [[EXT, { up: true }]] }),
        S('ELEC/BAT 1', true, 'BAT 1 — OFF'),
        S('ELEC/BAT 2', true, 'BAT 2 — OFF', 'The aircraft is dark.', { after: [[GEN1, { up: false }], [GEN2, { up: false }], [P1, { up: false }], [P2, { up: false }], [EXT, { up: false }]] }),
        L('SECURING THE AIRCRAFT', [['OXYGEN', 'OFF'], ['EMER EXIT LT', 'OFF'], ['EFBs', 'OFF ◆'], ['BATTERIES', 'OFF']])
      ]
    }
  ];

  /* Practice flows for the approach guides. They start from the end of the
   * descent preparation, below FL100 with the landing lights on. */
  var IN_APPR = [T('LOWER/L', 'ON'), T('LOWER/R', 'ON')];
  // Approach diagrams (FCTM PR-NP-SOP-190-GUI, Nov 2021), drawn here from its text and numbers; used by the practice steps below and by js/approaches.js (window.NP_FIGS).
  var FIG = (function () {
    var W = '#e6edf5', G = '#2fe04c', C = '#33d6f2', A = '#ffa21a', B = '#44b4ff', R = '#ff3b30', D = '#8a9bb0';
    function svg(h, label, body) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 ' + h + '" role="img" aria-label="' + label + '" font-family="Arial, Helvetica, sans-serif" font-size="13">' +
        '<rect width="640" height="' + h + '" fill="#0b1118"/>' + body + '</svg>';
    }
    function t(x, y, s, col, o) { return '<text x="' + x + '" y="' + y + '" fill="' + (col || W) + '"' + (o || '') + '>' + s + '</text>'; }
    function sp(s, col) { return '<tspan fill="' + col + '">' + s + '</tspan>'; }
    function ln(x1, y1, x2, y2, col, w, o) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + col + '" stroke-width="' + (w || 1.5) + '"' + (o || '') + '/>'; }
    function dot(x, y, col, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 4.5) + '" fill="' + col + '"/>'; }
    function tri(x, y) { return '<polygon points="' + x + ',' + (y - 7) + ' ' + (x - 6) + ',' + (y + 5) + ' ' + (x + 6) + ',' + (y + 5) + '" fill="' + W + '"/>'; }
    return {
      // FCTM p1/26: ILS RWY34 via HAZEL. Courses 343, 210 and 028 degrees; the aircraft is not on the LOC intercept trajectory.
      hazel: svg(275, 'Plan view: ILS runway 34 via HAZEL. Cleared for the procedure at HAZEL the aircraft is not on the intercept trajectory for the LOC: delay the APPR pushbutton.',
        ln(245, 54, 235, 20, W, 7) + ln(245, 54, 270, 135, W, 1.5) + ln(270, 135, 292, 215, D, 1.2, ' stroke-dasharray="5 4"') +
        ln(420, 65, 360, 100, W, 1.5, ' stroke-dasharray="5 4"') +
        '<path d="M360,100 L285,230 A30,30 0 0 1 233,200 L270,135" fill="none" stroke="' + W + '" stroke-width="1.8"/>' +
        tri(270, 135) + tri(360, 100) +
        t(225, 30, 'VMMC', W, ' text-anchor="end"') + t(225, 46, 'RWY 34', W, ' text-anchor="end"') +
        t(252, 92, '343°', W, ' text-anchor="end"') + t(255, 132, '(IF)', W, ' text-anchor="end"') + t(255, 148, 'PAPA', W, ' text-anchor="end"') +
        t(372, 112, '(IAF) HAZEL', W) + t(332, 178, '210°', W) + t(222, 190, '028°', W, ' text-anchor="end"') +
        t(400, 150, 'Cleared for the procedure at HAZEL:', A) + t(400, 168, 'not on the LOC intercept trajectory,', A) + t(400, 186, 'delay the APPR pb', A) +
        t(400, 224, 'On the intercept trajectory: APPR pb', W) + t(400, 242, sp('LOC', B) + ' and ' + sp('G/S', B) + ' blue on the FMA', W) + t(400, 260, 'LOC capture only: LOC pb-sw', W)),
      // FCTM p2/26: glide slope interception from above.
      gsabove: svg(250, 'Side view: glide slope interception from above. APPR pushbutton, FCU altitude above the aircraft, V/S minus 1500 feet per minute initially, G/S star captures the beam.',
        ln(30, 232, 610, 232, '#3a4a5c', 1.5) + ln(560, 232, 612, 232, W, 6) +
        ln(30, 114, 610, 230, C, 1.5, ' stroke-dasharray="6 4"') +
        ln(40, 85, 420, 192, W, 2.5) + ln(420, 192, 590, 226, G, 2.5) + dot(40, 85, W) +
        '<circle cx="420" cy="192" r="7" fill="none" stroke="' + G + '" stroke-width="2"/>' + t(434, 183, 'G/S*', G, ' font-weight="bold"') +
        t(300, 26, 'APPR pb: ' + sp('G/S', B) + ' armed, ' + sp('LOC', G) + ' engaged') + t(300, 44, 'FCU altitude above aircraft: no ALT*') +
        t(300, 62, 'V/S ' + sp('−1500 ft/min', C) + ' initially') + t(300, 80, 'Above 2000 ft/min: speed rises towards VFE', A) +
        t(300, 98, 'V/S keeps the A/THR in SPEED mode') + t(300, 116, 'At G/S*: set the go-around altitude on the FCU') + t(300, 134, 'Monitor the capture: pitch and G/S deviation') +
        t(36, 190, 'Only when established on the LOC') + t(36, 208, 'Gear, flaps as required (CONF 2 at least)')),
      // FCTM p6-7/26 and p3/26: autoland system particulars by height.
      autoland: svg(285, 'Autoland height ladder: FMS data frozen below 700 feet RA, FCU frozen below 400, LAND at 350, AUTOLAND light below 200, alert height 100, CAT 3 SINGLE minimum DH 50, flare at or below 40, THR IDLE at or below 30, RETARD at 10 feet.',
        ln(132, 20, 132, 268, D, 2) +
        [[34, 'below 700 ft RA', 'FMS data frozen, e.g. ILS tune inhibit', W], [60, 'below 400 ft RA', 'FCU frozen', W], [86, 'at 350 ft', sp('LAND', G) + ' must be displayed on the FMA', W],
         [112, 'below 200 ft', 'AUTOLAND red light if: both APs trip off, excessive beam deviation,', R], [158, '100 ft', 'Alert height (CAT 3 DUAL)', W], [184, '50 ft', 'CAT 3 SINGLE: minimum DH', W],
         [210, 'at or below 40 ft', sp('FLARE', G), W], [236, 'at or below 30 ft', 'THR IDLE', W], [262, 'at 10 ft', 'RETARD call in autoland (20 ft in manual landing)', W]].map(function (r) {
          return dot(132, r[0] - 4, r[3] === R ? R : (r[3] === W ? C : G), 4) + t(118, r[0], r[1], C, ' text-anchor="end" font-weight="bold"') + t(150, r[0], r[2], r[3] === R ? R : W);
        }).join('') + t(150, 130, 'LOC or G/S transmitter or receiver fails, RA discrepancy of 15 ft or more', R)),
      // FCTM p11-13/26: FINAL APP from the final descent point to the MAP.
      finalapp: svg(280, 'Vertical profile, FINAL APP: APP NAV and FINAL armed, FINAL APP engages at the final descent point, monitor V/DEV and XTK, minimum with the altitude turning amber, at the MAP the FD reverts to HDG V/S.',
        ln(30, 195, 640, 195, '#3a4a5c', 1.5) + ln(572, 195, 626, 195, W, 6) +
        ln(40, 70, 250, 70, W, 2.5) + ln(250, 70, 545, 180, G, 2.5) + dot(250, 70, B, 6) + dot(455, 146, A, 6) + dot(545, 180, W, 6) +
        t(40, 50, sp('APP NAV', G) + ' · ' + sp('FINAL', B) + ' armed') + t(258, 50, 'FDP: ' + sp('FINAL APP', G) + ' engages') +
        t(40, 120, 'Monitor VDEV, XTK, GPS PRIMARY', W) + t(300, 224, 'Minimum: the PM calls “MINIMUM”,', A) + t(300, 242, 'the altitude turns amber', A) +
        t(300, 260, 'Visual: continue. Not visual: missed approach', W) +
        t(632, 76, 'MAP: the FD reverts to HDG V/S.', W, ' text-anchor="end"') + t(632, 94, 'Disconnect the AP at the latest', W, ' text-anchor="end"') + t(632, 112, 'at the MAP or minimum use height', W, ' text-anchor="end"') +
        ln(455, 146, 455, 208, A, 1, ' stroke-dasharray="3 3"')),
      // FCTM p14/26: FPA preset and pull before the final descent point.
      fpa: svg(230, 'Vertical profile, FPA approach: preset the FPA on the FCU at the latest 1 NM before the final descent point, pull the FPA selector 0.3 NM before it.',
        ln(30, 130, 330, 130, W, 2.5) + ln(330, 130, 610, 205, W, 2.5, ' stroke-dasharray="7 4"') +
        ln(130, 130, 130, 62, C, 1.2) + ln(270, 130, 270, 62, C, 1.2) + ln(330, 130, 330, 150, D, 1.2) +
        dot(130, 130, C, 5) + dot(270, 130, C, 5) + dot(330, 130, W, 5) +
        t(130, 30, 'Preset the FPA on the FCU', W, ' text-anchor="middle"') + t(130, 48, '1 NM before the FDP at the latest', C, ' text-anchor="middle"') +
        t(270, 30, 'Pull the FPA selector', W, ' text-anchor="start"') + t(270, 48, '0.3 NM before the FDP', C, ' text-anchor="start"') +
        t(330, 168, 'FDP', W, ' text-anchor="middle" font-weight="bold"') +
        ln(130, 190, 330, 190, D, 1) + ln(130, 185, 130, 195, D, 1) + ln(330, 185, 330, 195, D, 1) + ln(270, 185, 270, 195, D, 1) +
        t(230, 210, '1 NM', D, ' text-anchor="middle"') + t(300, 210, '0.3', D, ' text-anchor="middle"') +
        t(612, 120, 'Monitor altitude / distance (raw data)', W, ' text-anchor="end"'))
    };
  })();
  window.NP_FIGS = FIG;

  var CONFIG = [
    S('FLAPS/FLAPS', '1', 'FLAPS 1 — speed checked', 'Check the speed is below VFE for the new configuration (230 kt) before selecting. The amber = on the speed tape is VFE next.', { who: 'PM', speak: ['Flaps 1', 'Speed checked, flaps 1'], sim: { alt: 2250, dme: 7.0, cas: 180, tgt: 180, vls: 143, vmax: 230, vfen: 200 } }),
    S('FLAPS/FLAPS', '2', 'FLAPS 2 — speed checked', 'Speed below VFE for flaps 2 (200 kt) before selecting.', { who: 'PM', speak: ['Flaps 2', 'Speed checked, flaps 2'], sim: { alt: 2000, dme: 6.3, cas: 160, tgt: 160, vls: 133, vmax: 200, vfen: 185 } }),
    S('LGLEVER/Landing gear lever', 'DOWN', 'GEAR DOWN — speed checked', 'Speed below VLO (250 kt) before selecting. Then GND SPLRS ARM.', { who: 'PM', speak: ['Gear down', 'Speed checked, gear down'], sim: { alt: 1800, dme: 5.7, cas: 155, tgt: 155, vmax: 200, vfen: 185 } }),
    S('FLAPS/FLAPS', '3', 'FLAPS 3 — speed checked', 'Speed below VFE for flaps 3 (185 kt) before selecting.', { who: 'PM', speak: ['Flaps 3', 'Speed checked, flaps 3'], sim: { alt: 1600, dme: 5.0, cas: 145, tgt: 145, vls: 128, vmax: 185, vfen: 177 } }),
    S('FLAPS/FLAPS', 'FULL', 'FLAPS FULL — speed checked', 'Speed below VFE for flaps full (177 kt) before selecting. The target is VAPP 130 kt: VLS 123 plus a third of the 21 kt headwind, with the ground speed mini (109 kt) holding the ground speed up. Landing checklist.', { who: 'PM', speak: ['Flaps full', 'Speed checked, flaps full'], sim: { alt: 1450, dme: 4.6, cas: 130, tgt: 130, vls: 123, vmax: 177, vfen: null } })
  ];
  // The automatic callout at 20 ft RA, repeated until the thrust levers are at idle.
  var RETARD_CALL = C('About 20 ft: "Retard" — "Retard" — "Retard"', 'Automatic callout at 20 ft RA, repeated until the thrust levers are at idle.', { sim: { alt: 20, dme: 0.03 }, gap: 900 });
  // The landing checklist, done before 1000 ft. The E/WD shows the LDG memo below 2000 ft RA (ewd: 'ldg', js/np.js).
  var LANDING_CL = L('LANDING', [['ECAM MEMO', 'LANDING NO BLUE']], { ewd: 'ldg' });
  // The PM's calls on the roll-out. The lower display shows the F/CTL page at "Spoilers" and the E/WD with REV green at "Reverse green"; "Decel" leaves it (js/np.js).
  var ROLLOUT_CALLS = C('"Spoilers" — "Reverse green" — "Decel"', 'The PM\'s calls on the roll-out. The lower display shows the F/CTL page at "Spoilers" and the E/WD with REV green in the N1 gauges at "Reverse green"; at "Decel" look at the speed tape.', { who: 'PM', sd: ['F/CTL', 'EWD', null] });
  var REVERSE = S('THR/Thrust lever 1', ['REV IDLE', 'MAX REV'], 'REV THRUST — IDLE or FULL', 'Select reverse thrust on both thrust levers: REV IDLE, or FULL if the situation needs it.', { who: 'PF', nohl: true, fig: n4Reverse(), also: 'THR/Thrust lever 2', after: [['THR/Thrust lever 2', { cur: 4 }]] });
  // The same configuration steps flown level at 3000 ft, before the final descent starts (RNAV and selected approaches).
  var LEVEL_DME = [12.0, 11.6, 11.2, 10.8, 10.4];
  var CONFIG_LEVEL = CONFIG.map(function (st, k) { return Object.assign({}, st, { sim: Object.assign({}, st.sim, { alt: 3000, dme: LEVEL_DME[k] }) }); });
  var RETARD = S('THR/Thrust lever 1', 'IDLE', 'RETARD — IDLE', 'Bring both thrust levers back to IDLE.', { who: 'PF', nohl: true, fig: n4Flare(), also: 'THR/Thrust lever 2', sim: { alt: 20, dme: 0, cas: 126, thr: '' }, after: [['THR/Thrust lever 2', { cur: 3 }], ['FCU/A/THR', { lo: false }]] });

  var PRACTICE = [
    {
      id: 'p-ils', from: 'appr', pre: IN_APPR, title: 'ILS CAT I — practise', phase: 'Approach',
      // sim0 and each step's sim: what the PFD and ND beside the panels show (js/np.js). RWY 14L, course 143°, level at 3000 ft (FCU altitude 3000) on a 113° intercept heading.
      sim0: { type: 'ILS', alt: 3000, dme: 9.4, cas: 200, tgt: 200, vls: 155, vfen: 230, hdgNow: 113, hdgSel: true, crs: 143, fcuAlt: 3000, thr: 'SPEED', vert: 'ALT', lat: 'HDG', ap: ['AP1'], loc: 1.8, gs: 2.2, vs: 0 },
      steps: [
        S('EFISL/LS', true, 'LS — ON', 'Both pilots: ILS scales on the PFD.', { sim: { ls: true } }),
        S('EFISL/ND MODE', ['LS', 'ARC'], 'ROSE LS or ARC', 'ARC (used most of the time) or ROSE LS. The ND shows the flight plan with the final approach and the ILS ident at the top.', { sim: { nd: true } }),
        S('MCDU1/RAD\nNAV', 'press', 'RAD NAV — ILS ident, frequency and course checked', 'The RADIO NAV page shows them. They match the chart. Identify the ILS on the PFD.', { mcdu: 'RADNAV' }),
        S('MCDU1/PERF', 'press', 'PERF — APPR page', 'The approach page: QNH, temperature, wind, minimum and speeds. ACTIVATE APPR PHASE is at the bottom, in blue.', { who: 'PM', mcdu: 'PERFAPPR_PRE' }),
        S('MCDU1/LSK 6L', 'press', 'ACTIVATE APPR PHASE', 'The title goes green: the approach phase is active.', { who: 'PM', mcdu: 'PERFAPPR_ILS_SCR' }),
        S('MCDU1/LSK 2R', 'press', 'BARO minimum — 210', 'The BARO minimum (the DA from the chart, 210 ft here) is in the scratchpad: press the key beside BARO (2R). It must be set to get the "Minimum" call.', { who: 'PM', hold: 3000, mcdu: 'PERFAPPR_ILS', sim: { min: 'BARO 210' } }),
        S('FCU/APPR', true, 'Arm the Approach', 'On an intercept heading with the approach clearance. FMA: G/S and LOC blue, CAT 1 (or better).', { who: 'PF', fig: FIG.hazel, sim: { arm: 'G/S', armLat: 'LOC', cap: 'CAT1' } }),
        C('LOC* — localiser capture', 'PF reads the FMA change, PM confirms ("Checked"). The deviation diamond is moving to the centre of the scale.', { sim: { lat: 'LOC*', armLat: '', hdgSel: false, hdgNow: 132, loc: 0.4, dme: 9.5 }, auto: 4000 }),
        C('LOC — localiser tracking', 'The aircraft is on the final approach course.', { sim: { lat: 'LOC', loc: 0, hdgNow: 143 }, auto: 4000 }),
        C('G/S* — glideslope capture', 'The glideslope diamond comes down to the centre as the aircraft meets the beam.', { sim: { vert: 'G/S*', arm: '', gs: 0.3, alt: 2980, dme: 9.4, vs: -500 }, auto: 4000 }),
        S('FCU/ALT knob', 'press', 'At G/S* — set go-around altitude', 'The missed approach altitude on the FCU, as the G/S* mode engages.', { who: 'PF', sim: { fcuAlt: 3000 } }),
        C('G/S — glideslope tracking', 'Descending on the beam at about 700 ft/min. FMA: G/S, LOC green.', { sim: { vert: 'G/S', gs: 0, alt: 2900, dme: 9.1, vs: -700 }, auto: 4000 }),
      ].concat(CONFIG, [
        LANDING_CL,
        C('1000 ft — "Stabilised"', '', { sim: { alt: 1000, dme: 3.1 } }),
        C('BARO 310 ft: "Hundred above"', 'Automatic callout, 100 ft above the minimum. It is called from the barometric altitude, not the radio altitude.', { sim: { alt: 310, dme: 1.0 } }),
        C('BARO 210 ft (DA): "Minimum" — "Continue"', 'Called from the barometric altitude (the BARO minimum entered on the PERF page), not the radio altitude.', { sim: { alt: 210, dme: 0.7 } }),
        S('CONSL/Takeover pushbutton', 'press', 'AP — OFF', 'Manual landing: takeover pushbutton on the sidestick.', { who: 'PF', sim: { ap: [], alt: 190, dme: 0.6 }, after: [['FCU/AP1', { lo: false }], ['FCU/AP2', { lo: false }]] }),
        RETARD_CALL,
        RETARD,
        REVERSE,
        ROLLOUT_CALLS
      ])
    },
    {
      id: 'p-lvo', from: 'appr', pre: IN_APPR, title: 'CAT III autoland — practise', phase: 'Approach',
      // As the ILS flow (RWY 14L, course 143°, level at 3000 ft), with CAT 3 SINGLE then DUAL, a radio DH of 50 ft, LAND at 400 ft, FLARE and ROLL OUT.
      sim0: { type: 'ILS', alt: 3000, dme: 9.4, cas: 200, tgt: 200, vls: 155, vfen: 230, hdgNow: 113, hdgSel: true, crs: 143, fcuAlt: 3000, thr: 'SPEED', vert: 'ALT', lat: 'HDG', ap: ['AP1'], loc: 1.8, gs: 2.2, vs: 0 },
      steps: [
        S('EFISL/LS', true, 'LS — ON', 'Both pilots: ILS scales on the PFD.', { sim: { ls: true } }),
        S('EFISL/ND MODE', ['LS', 'ARC'], 'ROSE LS or ARC', 'ARC (used most of the time) or ROSE LS. The ND shows the flight plan with the final approach and the ILS ident at the top.', { sim: { nd: true } }),
        S('MCDU1/RAD\nNAV', 'press', 'RAD NAV — ILS ident, frequency and course checked', 'The RADIO NAV page shows them. They match the chart. Identify the ILS on the PFD.', { mcdu: 'RADNAV' }),
        S('MCDU1/PERF', 'press', 'PERF — APPR page', 'The approach page: QNH, temperature, wind, minimum and speeds. ACTIVATE APPR PHASE is at the bottom, in blue.', { who: 'PM', mcdu: 'PERFAPPR_PRE' }),
        S('MCDU1/LSK 6L', 'press', 'ACTIVATE APPR PHASE', 'The title goes green: the approach phase is active.', { who: 'PM', mcdu: 'PERFAPPR_CAT3_SCR' }),
        S('MCDU1/LSK 3R', 'press', 'RADIO minimum — 50', 'The RADIO minimum (the DH from the chart, 50 ft here, or NO DH) is in the scratchpad: press the key beside RADIO (3R).', { who: 'PM', hold: 3000, mcdu: 'PERFAPPR_CAT3', sim: { min: 'DH 50' } }),
        S('FCU/APPR', true, 'Arm the Approach', 'On an intercept heading with the approach clearance. FMA: G/S and LOC blue; CAT 3 SINGLE with one autopilot.', { who: 'PF', sim: { arm: 'G/S', armLat: 'LOC', cap: 'CAT3', cap2: 'SINGLE' } }),
        S('FCU/AP2', true, 'AP2 — ON', 'Second autopilot: available once APPR is armed. FMA shows CAT 3 DUAL with both APs and A/THR.', { who: 'PF', sim: { ap: ['AP1', 'AP2'], cap2: 'DUAL' } }),
        C('FMA: CAT 3 DUAL, DH (or NO DH) — checked', 'PF announces the capability and minimum; PM crosschecks against the briefing.'),
        C('LOC* — localiser capture', 'The deviation diamond is moving to the centre of the scale.', { sim: { lat: 'LOC*', armLat: '', hdgSel: false, hdgNow: 132, loc: 0.4, dme: 9.5 }, auto: 4000 }),
        C('LOC — localiser tracking', 'The aircraft is on the final approach course.', { sim: { lat: 'LOC', loc: 0, hdgNow: 143 }, auto: 4000 }),
        C('G/S* — glideslope capture', 'The glideslope diamond comes down to the centre as the aircraft meets the beam.', { sim: { vert: 'G/S*', arm: '', gs: 0.3, alt: 2980, dme: 9.4, vs: -500 }, auto: 4000 }),
        S('FCU/ALT knob', 'press', 'At G/S* — set go-around altitude', 'The missed approach altitude on the FCU, as the G/S* mode engages.', { who: 'PF', sim: { fcuAlt: 3000 } }),
        C('G/S — glideslope tracking', 'Descending on the beam at about 700 ft/min. FMA: G/S, LOC green.', { sim: { vert: 'G/S', gs: 0, alt: 2900, dme: 9.1, vs: -700 }, auto: 4000 }),
      ].concat(CONFIG, [
        LANDING_CL,
        C('1000 ft — "Stabilised"', '', { sim: { alt: 1000, dme: 3.1 } }),
        C('400 ft RA: LAND', 'LAND green on the FMA. If LAND does not appear: no autoland ◆.', { sim: { vert: 'LAND', alt: 400, dme: 1.3 }, auto: 4000 }),
        C('150 ft: "Hundred above"', 'Automatic callout, 100 ft above the DH of 50 ft.', { sim: { alt: 150, dme: 0.47 } }),
        C('Alert height 100 ft', 'CAT 3 DUAL: below the AH a single failure does not need a go-around.', { fig: FIG.autoland, sim: { alt: 100, dme: 0.3 }, auto: 4000 }),
        C('"Minimum" — "Land" (or "Go around – flaps")', 'With a DH: decide at the "Minimum" callout. No DH: continue unless the AUTO LAND light comes on.', { sim: { alt: 50, dme: 0.15 } }),
        C('About 30 ft: FLARE', 'The autopilot raises the nose: FLARE green on the FMA.', { sim: { vert: 'FLARE', alt: 30, dme: 0.1, vs: -400 }, auto: 4000 }),
        RETARD_CALL,
        S('THR/Thrust lever 1', 'IDLE', 'RETARD — IDLE', '"RETARD" at 10 ft RA in autoland. Bring both thrust levers back to IDLE.', { who: 'PF', nohl: true, also: 'THR/Thrust lever 2', sim: { alt: 10, dme: 0.05, cas: 126, thr: '' }, after: [['THR/Thrust lever 2', { cur: 3 }], ['FCU/A/THR', { lo: false }]] }),
        C('Touchdown: ROLL OUT', 'ROLL OUT green on the FMA. The AP keeps the centreline on the localiser.', { sim: { lat: 'ROLL OUT', vert: '', alt: 0, dme: 0, cas: 118, vs: 0 }, auto: 4000 }),
        REVERSE,
        ROLLOUT_CALLS,
        S('CONSL/Takeover pushbutton', 'press', 'AP — OFF', 'Disconnect the AP when the crew has sufficient visual contact: takeover pushbutton on the sidestick.', { who: 'PF', sim: { ap: [] }, after: [['FCU/AP1', { lo: false }], ['FCU/AP2', { lo: false }]] })
      ])
    },
    {
      id: 'p-rnav', from: 'appr', pre: IN_APPR, title: 'RNAV (GNSS) FINAL APP — practise', phase: 'Approach',
      // RWY 14L, final track 143°, level at 3000 ft; the final descent point (FDP) is 9.4 NM from the threshold.
      sim0: { type: 'RNAV', alt: 3000, dme: 12.5, cas: 200, tgt: 200, vls: 155, vfen: 230, hdgNow: 143, hdgSel: false, crs: 143, fcuAlt: 3000, thr: 'SPEED', vert: 'ALT', lat: 'NAV', ap: ['AP1'], loc: 0, gs: 0, vs: 0 },
      steps: [
        S('EFISL/LS', false, 'LS — OFF', 'No LS for a FINAL APP approach.'),
        S('EFISL/ND MODE', ['NAV', 'ARC'], 'ROSE NAV or ARC', 'ARC (used most of the time) or ROSE NAV shows the flight plan with the final approach.', { sim: { nd: true } }),
        S('MCDU1/PROG', 'press', 'PROG — GPS PRIMARY, RNP 0.3', 'REQUIRED 0.3 NM ◆ and ACCUR HIGH. GPS PRIMARY on both NDs.', { mcdu: 'PROG_RNAV' }),
        S('MCDU1/F-PLN', 'press', 'F-PLN — approach checked', 'Approach not modified between the FAF and the MAP: waypoints, altitudes and the FPA against the chart.', { mcdu: 'FPLN_RNAV' }),
        S('MCDU1/PERF', 'press', 'PERF — APPR page', 'The approach page: QNH, temperature, wind, minimum and speeds. ACTIVATE APPR PHASE is at the bottom, in blue.', { who: 'PM', mcdu: 'PERFAPPR_FLS_PRE' }),
        S('MCDU1/LSK 6L', 'press', 'ACTIVATE APPR PHASE', 'The title goes green: the approach phase is active.', { who: 'PM', mcdu: 'PERFAPPR_FLS_SCR' }),
        S('MCDU1/LSK 2R', 'press', 'BARO minimum — 410', 'The BARO minimum (MDA + add-on as DA (CDFA) ◆, or the LNAV/VNAV DA; 410 ft here) is in the scratchpad: press the key beside BARO (2R).', { who: 'PM', hold: 3000, mcdu: 'PERFAPPR_FLS', sim: { min: 'BARO 410' } }),
        S('FCU/APPR', true, 'Arm the Approach', 'FMA: APP NAV (green), FINAL (blue).', { who: 'PF', sim: { lat: 'APP NAV', arm: 'FINAL' } })
      ].concat(CONFIG_LEVEL, [
        C('FDP: FINAL APP engages', 'FMA FINAL APP green. The aircraft starts down on the FMS vertical path.', { fig: FIG.finalapp, sim: { vert: 'FINAL APP', arm: '', alt: 2940, dme: 9.3, vs: -700 }, auto: 4000 }),
        S('FCU/ALT knob', 'press', 'At FINAL APP — set go-around altitude', 'The missed approach altitude on the FCU, once FINAL APP is engaged.', { who: 'PF', sim: { fcuAlt: 3000 } }),
        C('Monitor: V/DEV, XTK, GPS PRIMARY', 'Go around if XTK exceeds 0.3 NM, V/DEV is excessive (½ dot ◆) or GPS PRIMARY is lost on both NDs.', { sim: { alt: 1500, dme: 4.7 } }),
        LANDING_CL,
        C('1000 ft — "Stabilised"', '', { sim: { alt: 1000, dme: 3.1 } }),
        C('BARO 510 ft: "Hundred above"', 'Automatic callout, 100 ft above the minimum. It is called from the barometric altitude, not the radio altitude.', { sim: { alt: 510, dme: 1.6 } }),
        C('BARO 410 ft (MDA): "Minimum" — "Continue"', 'Called from the barometric altitude (the BARO minimum entered on the PERF page), not the radio altitude.', { sim: { alt: 410, dme: 1.3 } }),
        S('CONSL/Takeover pushbutton', 'press', 'AP — OFF', 'At or before the minimum: takeover pushbutton on the sidestick.', { who: 'PF', sim: { ap: [], alt: 400, dme: 1.25 }, after: [['FCU/AP1', { lo: false }], ['FCU/AP2', { lo: false }]] }),
        RETARD_CALL,
        RETARD,
        REVERSE,
        ROLLOUT_CALLS
      ])
    },
    {
      id: 'p-fls', from: 'appr', pre: IN_APPR, title: 'FLS — practise', phase: 'Approach',
      // Display after Safety first #40 (July 2025): F-APP in the FMA once LS is pressed, F-G/S and F-LOC armed then engaged, double diamonds, RWY / slope / course on the PFD.
      sim0: { type: 'FLS', alt: 3000, dme: 9.4, cas: 200, tgt: 200, vls: 155, vfen: 230, hdgNow: 113, hdgSel: true, crs: 143, fcuAlt: 3000, thr: 'SPEED', vert: 'ALT', lat: 'HDG', ap: ['AP1'], loc: 1.8, gs: 2.2, vs: 0 },
      steps: [
        S('EFISL/LS', true, 'LS — ON (FLS)', 'For an FLS approach the LS pushbutton shows the FLS beam: F-LOC and F-G/S scales with double diamonds, and F-APP in the FMA.', { sim: { ls: true, cap: 'F-APP' } }),
        S('EFISR/LS', true, 'LS — ON'),
        S('EFISL/ND MODE', ['LS', 'ARC'], 'ROSE LS or ARC', 'ARC (used most of the time) or ROSE LS. The ND shows the flight plan with the final approach and the FLS ident at the top.', { sim: { nd: true } }),
        C('FLS data on the PFD vs chart', 'FLS ident, course and slope. Course ±1°, overlay ±3°, slope ±0.1°: outside these, the FLS must not be used.'),
        C('Capability: F-APP / F-APP + RAW / RAW ONLY', 'F-APP + RAW: show the raw data needles. RAW ONLY: the FLS must not be used.'),
        S('MCDU1/PERF', 'press', 'PERF — APPR page', 'The approach page: QNH, temperature, wind, minimum and speeds. ACTIVATE APPR PHASE is at the bottom, in blue.', { who: 'PM', mcdu: 'PERFAPPR_FLS_PRE' }),
        S('MCDU1/LSK 6L', 'press', 'ACTIVATE APPR PHASE', 'The title goes green: the approach phase is active.', { who: 'PM', mcdu: 'PERFAPPR_FLS_SCR' }),
        S('MCDU1/LSK 2R', 'press', 'BARO minimum — 410', 'The BARO minimum (410 ft here) is in the scratchpad: press the key beside BARO (2R). The FLS also corrects the glideslope for cold from the temperature on this page.', { who: 'PM', hold: 3000, mcdu: 'PERFAPPR_FLS', sim: { min: 'BARO 410' } }),
        S('FCU/APPR', true, 'Arm the Approach', 'FMA: F-G/S and F-LOC blue (LOC and F-G/S for a localiser approach).', { who: 'PF', sim: { arm: 'F-G/S', armLat: 'F-LOC' } }),
        C('F-LOC* — capture', 'The double diamond is moving to the centre of the scale.', { sim: { lat: 'F-LOC*', armLat: '', hdgSel: false, hdgNow: 132, loc: 0.4, dme: 9.5 }, auto: 4000 }),
        C('F-LOC — tracking', 'The aircraft is on the final approach course.', { sim: { lat: 'F-LOC', loc: 0, hdgNow: 143 }, auto: 4000 }),
        C('F-G/S* — capture', '', { sim: { vert: 'F-G/S*', arm: '', gs: 0.3, alt: 2980, dme: 9.4, vs: -500 }, auto: 4000 }),
        S('FCU/ALT knob', 'press', 'At F-G/S* — set go-around altitude', 'The missed approach altitude on the FCU, as the G/S* mode engages.', { who: 'PF', sim: { fcuAlt: 3000 } }),
        C('F-G/S — tracking', 'FMA: F-G/S, F-LOC green.', { sim: { vert: 'F-G/S', gs: 0, alt: 2900, dme: 9.1, vs: -700 }, auto: 4000 })
      ].concat(CONFIG, [
        LANDING_CL,
        C('1000 ft — "Stabilised"', '', { sim: { alt: 1000, dme: 3.1 } }),
        C('BARO 510 ft: "Hundred above"', 'Automatic callout, 100 ft above the minimum. It is called from the barometric altitude, not the radio altitude.', { sim: { alt: 510, dme: 1.6 } }),
        C('BARO 410 ft (MDA): "Minimum" — "Continue"', 'Called from the barometric altitude (the BARO minimum entered on the PERF page), not the radio altitude.', { sim: { alt: 410, dme: 1.3 } }),
        S('CONSL/Takeover pushbutton', 'press', 'AP — OFF', 'Takeover pushbutton on the sidestick.', { who: 'PF', sim: { ap: [], alt: 400, dme: 1.25 }, after: [['FCU/AP1', { lo: false }], ['FCU/AP2', { lo: false }]] }),
        RETARD_CALL,
        RETARD,
        REVERSE,
        ROLLOUT_CALLS
      ])
    },
    {
      id: 'p-sel', from: 'appr', pre: IN_APPR, title: 'Selected NPA (TRK-FPA) — practise', phase: 'Approach',
      // A VOR approach to RWY 14L on the 143° track, level at 3000 ft; the final descent point (FDP) is 9.4 NM from the threshold.
      sim0: { type: 'NPA', alt: 3000, dme: 12.5, cas: 200, tgt: 200, vls: 155, vfen: 230, hdgNow: 143, hdgSel: false, crs: 143, fcuAlt: 3000, thr: 'SPEED', vert: 'ALT', lat: 'HDG', ap: ['AP1'], loc: 0, gs: 0, vs: 0 },
      steps: [
        S('EFISL/ADF/VOR 1', 'VOR', 'VOR 1 needle', 'Raw data for the approach on the ND.', { sim: { vor: true } }),
        S('EFISL/ND MODE', ['VOR', 'ARC'], 'ROSE VOR or ARC', 'ARC (used most of the time) or ROSE VOR, with the VOR needle.', { sim: { nd: true } }),
        S('MCDU1/RAD\nNAV', 'press', 'RAD NAV — VOR frequency, ident and course checked', 'The RADIO NAV page shows the VOR: frequency, ident and course. They match the chart.', { mcdu: 'RADNAV_VOR' }),
        S('MCDU1/PERF', 'press', 'PERF — APPR page', 'The approach page: QNH, temperature, wind, minimum and speeds. ACTIVATE APPR PHASE is at the bottom, in blue.', { who: 'PM', mcdu: 'PERFAPPR_PRE' }),
        S('MCDU1/LSK 6L', 'press', 'ACTIVATE APPR PHASE', 'The title goes green: the approach phase is active.', { who: 'PM', mcdu: 'PERFAPPR_NPA_SCR' }),
        S('MCDU1/LSK 2R', 'press', 'BARO minimum — 410', 'The BARO minimum (MDA + add-on as DA (CDFA) ◆; 410 ft here) is in the scratchpad: press the key beside BARO (2R).', { who: 'PM', hold: 3000, mcdu: 'PERFAPPR_NPA', sim: { min: 'BARO 410' } })
      ].concat(CONFIG_LEVEL, [
        C('Landing configuration and VAPP before the FDP', 'Early stabilised technique for a selected approach.'),
        S('FCU/HDG-V/S / TRK-FPA', 'press', 'TRK-FPA', 'The flight path vector (bird) shows on the PFD. FCU windows show TRK and FPA.', { who: 'PF', sim: { bird: true, fd: false } }),
        S('FCU/HDG knob', 'press', 'Final TRK — pull', 'Set the final approach course corrected for drift, and pull.', { who: 'PF', sim: { lat: 'TRACK' } }),
        S('FCU/V/S knob', 'press', 'FPA −3.0 — pull', 'About 0.3 NM before the FDP for a 3° path ◆. FMA: FPA green. Check −3.0 in FPA, not V/S.', { who: 'PF', fig: FIG.fpa, sim: { vert: 'FPA -3.0°', fpa: -3, alt: 2940, dme: 9.3, vs: -700 } }),
        S('FCU/ALT knob', 'press', 'Go-around altitude — set', 'Once descending below the missed approach altitude.', { who: 'PF', sim: { fcuAlt: 3000 } }),
        C('Distance / altitude checks', 'PM calls the check heights each mile; PF adjusts the FPA to regain the path.', { who: 'PM', sim: { alt: 1500, dme: 4.7 } }),
        LANDING_CL,
        C('1000 ft — "Stabilised"', '', { sim: { alt: 1000, dme: 3.1 } }),
        C('BARO 510 ft: "Hundred above"', 'Automatic callout, 100 ft above the minimum. It is called from the barometric altitude, not the radio altitude.', { sim: { alt: 510, dme: 1.6 } }),
        C('BARO 410 ft (MDA): "Minimum" — "Continue"', 'Called from the barometric altitude. No level-off at the MDA: continue only with the visual reference, otherwise go around.', { sim: { alt: 410, dme: 1.3 } }),
        S('CONSL/Takeover pushbutton', 'press', 'AP — OFF', 'Takeover pushbutton on the sidestick.', { who: 'PF', sim: { ap: [], alt: 400, dme: 1.25 }, after: [['FCU/AP1', { lo: false }], ['FCU/AP2', { lo: false }]] }),
        RETARD_CALL,
        RETARD,
        REVERSE,
        ROLLOUT_CALLS
      ])
    }
  ];

  // Names for controls whose panel legend alone is unclear (the fuel pumps are just 1 and 2).
  var LABELS = {};
  FUEL.forEach(function (f) { LABELS[f[0]] = f[1]; });
  LABELS['THR/Thrust lever 1'] = 'Thrust levers';

  /* MCDU pages shown by the flows' steps (mcdu: key). 14 rows: title, six label and data pairs, scratchpad.
   * Cell: [text, colour, L | R | C | position across 0..1, small label]. Layout of the APPR page after Safety first #40;
   * the DES and RADIO NAV pages are drawn from general knowledge: to be checked against the FCOM. */
  var APPR_ROWS = function (fls, baro, radio, pre, scratch) {
    return [[['APPR', pre ? 'w' : 'g', 'C']], [['QNH', 'w', 'L', 1]].concat(fls ? [['FLS/FINAL APP*', 'c', 'R']] : []), [['1013', 'c', 'L']],
      [['TEMP', 'w', 'L', 1], ['BARO', 'w', 'R', 1]], [['10°', 'c', 'L'], [baro, 'c', 'R']],
      [['MAG WIND', 'w', 'L', 1]].concat(radio ? [['RADIO', 'w', 'R', 1]] : []), [['163°/23', 'c', 'L']].concat(radio ? [[radio, 'c', 'R']] : []), [['TRANS ALT', 'w', 'L', 1]], [['4000', 'c', 'L']],
      [['VAPP', 'w', 'L', 1], ['VLS', 'w', 0.3, 1], ['LDG CONF', 'w', 'R', 1]], [['130', 'c', 'L'], ['123', 'g', 0.3], ['FULL/CONF3*', 'c', 'R']],
      pre ? [] : [['PREV', 'w', 'L', 1], ['NEXT', 'w', 'R', 1]], pre ? [['<ACTIVATE APPR PHASE', 'c', 'L']] : [['<PHASE', 'w', 'L'], ['PHASE>', 'w', 'R']], scratch ? [[scratch, 'w', 'L']] : []];
  };
  var MCDU = {
    RADNAV_VOR: [[['RADIO NAV', 'w', 'C']], [['VOR1/FREQ', 'w', 'L', 1], ['FREQ/VOR2', 'w', 'R', 1]], [['POL/115.10', 'm', 'L'], ['[   ]/[ ]', 'c', 'R']],
      [['CRS', 'w', 'L', 1], ['CRS', 'w', 'R', 1]], [['143', 'm', 'L'], ['[ ]', 'c', 'R']],
      [['ILS /FREQ', 'w', 'L', 1], ['CRS', 'w', 'R', 1]], [['[ ]/[   ]', 'c', 'L'], ['[ ]', 'c', 'R']],
      [['ADF1/FREQ', 'w', 'L', 1], ['FREQ/ADF2', 'w', 'R', 1]], [['[ ]/[   ]', 'c', 'L'], ['[   ]/[ ]', 'c', 'R']], [], [], [], [], []],
    PROG_RNAV: [[['APPR', 'g', 'C']], [], [], [], [], [], [['GPS PRIMARY', 'g', 'C']], [], [['REQUIRED', 'w', 'L', 1], ['ESTIMATED', 'w', 'R', 1]], [['0.3NM', 'c', 'L'], ['0.05NM', 'g', 'R']], [['ACCUR', 'w', 'R', 1]], [['HIGH', 'g', 'R']], [], []],
    FPLN_RNAV: [[['FROM', 'w', 'L', 1], ['TIME', 'w', 0.52, 1], ['SPD/ALT', 'w', 'R', 1]],
      [['SOMRA', 'g', 'L'], ['0212', 'w', 0.52], ['/3000', 'g', 'R']], [['ELBEK', 'g', 'L'], ['0214', 'w', 0.52], ['/3000', 'm', 'R']], [['RW14L', 'g', 'L'], ['0217', 'w', 0.52], ['/ 40', 'm', 'R']], [['NIVRO', 'g', 'L'], ['0219', 'w', 0.52], ['/3000', 'g', 'R']], [], [], [], [], [], [], [], [], []],
    RADNAV: [[['RADIO NAV', 'w', 'C']], [['VOR1/FREQ', 'w', 'L', 1], ['FREQ/VOR2', 'w', 'R', 1]], [['[ ]/[   ]', 'c', 'L'], ['[   ]/[ ]', 'c', 'R']],
      [['CRS', 'w', 'L', 1], ['CRS', 'w', 'R', 1]], [['[ ]', 'c', 'L'], ['[ ]', 'c', 'R']],
      [['ILS /FREQ', 'w', 'L', 1], ['CRS', 'w', 'R', 1]], [['IBX/109.50', 'm', 'L'], ['143', 'm', 'R']],
      [['ADF1/FREQ', 'w', 'L', 1], ['FREQ/ADF2', 'w', 'R', 1]], [['[ ]/[   ]', 'c', 'L'], ['[   ]/[ ]', 'c', 'R']], [], [], [], [], []],
    PERFAPPR_PRE: APPR_ROWS(false, '[   ]', '[   ]', true),
    PERFAPPR_ILS_SCR: APPR_ROWS(false, '[   ]', '[   ]', false, '210'),
    PERFAPPR_ILS: APPR_ROWS(false, '210', '[   ]'),
    PERFAPPR_CAT3_SCR: APPR_ROWS(false, '[   ]', '[   ]', false, '50'),
    PERFAPPR_CAT3: APPR_ROWS(false, '[   ]', '50'),
    PERFAPPR_FLS_PRE: APPR_ROWS(true, '[   ]', null, true),
    PERFAPPR_NPA_SCR: APPR_ROWS(false, '[   ]', '[   ]', false, '410'),
    PERFAPPR_NPA: APPR_ROWS(false, '410', '[   ]'),
    PERFAPPR_FLS_SCR: APPR_ROWS(true, '[   ]', null, false, '410'),
    PERFAPPR_FLS: APPR_ROWS(true, '410')
  };

  // Every callout in quotes in a check step ("Stabilised", "Minimum", "Continue", "Spoilers"...) is spoken when the step comes up (speak: in js/np.js), 2 seconds apart, and the step moves on by itself.
  PRACTICE.forEach(function (f) {
    f.steps.forEach(function (st) {
      if (st.k !== 'check' || st.speak) return;
      var q = (st.say || '').replace(/\([^)]*\)/g, '').match(/"[^"]+"/g);
      if (!q) return;
      // a callout tied to an altitude is spoken once the aircraft has glided there (3 s, see js/np.js); the step moves on 2 s after the last one
      var delay = st.sim && 'alt' in st.sim ? 3000 : 0, gap = st.gap || 2000;
      st.speak = q.map(function (x) { return x.slice(1, -1); });
      st.auto = Math.max(4000, delay + gap * (q.length - 1) + 2000);
    });
  });

  window.NP_FLOWS = { INITIAL: INITIAL, FLOWS: FLOWS, PRACTICE: PRACTICE, LABELS: LABELS, MCDU: MCDU };
})();
